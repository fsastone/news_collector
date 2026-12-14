import argparse
import copy
import json
import math
import os
import sys
import time
from datetime import datetime, timezone, timedelta
from typing import Any, Dict, List, Optional, Tuple
from urllib.parse import parse_qsl, urlencode, urlparse, urlunparse
from config.settings import OUTPUT_FILENAME
from config.sources import NewsSource
from modules.rss_fetcher import fetch_all_news
from modules.ai_processor import generate_news_report_data, format_markdown_report
from modules.notifier import send_telegram_briefing_summary, send_telegram_file
from modules.storage import StorageClient

# 設定暫存檔路徑
DATA_DIR = "data"
RAW_NEWS_FILE = os.path.join(DATA_DIR, "raw_news.json")
tw_tz = timezone(timedelta(hours=8))

_TRACKING_QUERY_PARAMS = {
    "utm_source",
    "utm_medium",
    "utm_campaign",
    "utm_term",
    "utm_content",
    "fbclid",
    "gclid",
    "oc",
}


def normalize_article_url(url: Optional[str]) -> str:
    """正規化新聞網址（去除 utm_* 等追蹤參數與結尾斜線），用於精準去重。"""
    if not url or not isinstance(url, str):
        return ""
    raw = url.strip()
    if not raw:
        return ""
    try:
        parsed = urlparse(raw)
        clean_query = [
            (k, v)
            for k, v in parse_qsl(parsed.query, keep_blank_values=False)
            if k.lower() not in _TRACKING_QUERY_PARAMS
        ]
        normalized_path = parsed.path.rstrip("/") or "/"
        return urlunparse((
            parsed.scheme.lower(),
            parsed.netloc.lower(),
            normalized_path,
            "",
            urlencode(clean_query, doseq=True),
            "",
        ))
    except Exception:
        return raw.rstrip("/").lower()


def _normalize_title_key(title: Optional[str]) -> str:
    if not title or not isinstance(title, str):
        return ""
    return " ".join(title.strip().lower().split())


def scale_sources_for_incremental(
    sources: List[NewsSource], ratio: float = 1 / 3
) -> List[NewsSource]:
    """當日已有日報時，將各來源 max_items 縮減為 1/3（至少 1 則），節省 Token 並加速更新。"""
    scaled: List[NewsSource] = []
    for src in sources:
        cloned = copy.copy(src)
        cloned.max_items = max(1, math.ceil(src.max_items * ratio))
        scaled.append(cloned)
    return scaled


def deduplicate_news_against_existing(
    new_articles: List[Dict[str, Any]],
    existing_raw_articles: Optional[List[Dict[str, Any]]] = None,
    existing_briefing_items: Optional[List[Dict[str, Any]]] = None,
) -> Tuple[List[Dict[str, Any]], int]:
    """
    在呼叫 Gemini 前，先用 Python 依正規化 URL 與標題去除當日已抓過的新聞（含本次批次內重複）。
    回傳 (僅包含全新未處理的新聞清單, 被去重排除的筆數)。
    """
    seen_urls = set()
    seen_titles = set()

    for item in existing_raw_articles or []:
        u = normalize_article_url(item.get("url"))
        t = _normalize_title_key(item.get("title"))
        if u:
            seen_urls.add(u)
        if t:
            seen_titles.add(t)

    for item in existing_briefing_items or []:
        u = normalize_article_url(item.get("url"))
        t_orig = _normalize_title_key(item.get("original_title"))
        t_cn = _normalize_title_key(item.get("title_cn"))
        if u:
            seen_urls.add(u)
        if t_orig:
            seen_titles.add(t_orig)
        if t_cn:
            seen_titles.add(t_cn)

    fresh_only: List[Dict[str, Any]] = []
    skipped = 0
    for art in new_articles:
        u = normalize_article_url(art.get("url"))
        t = _normalize_title_key(art.get("title"))
        if (u and u in seen_urls) or (t and t in seen_titles):
            skipped += 1
            continue
        if u:
            seen_urls.add(u)
        if t:
            seen_titles.add(t)
        fresh_only.append(art)

    return fresh_only, skipped


def merge_briefing_items(
    existing_items: List[Dict[str, Any]],
    new_items: List[Dict[str, Any]],
) -> List[Dict[str, Any]]:
    """將同日增量精選結果併入既有的當日日報項目中（依 URL 與標題去重，不產生重複日期）。"""
    seen_urls = set()
    seen_titles = set()
    merged: List[Dict[str, Any]] = []

    for item in list(existing_items) + list(new_items):
        u = normalize_article_url(item.get("url"))
        t_orig = _normalize_title_key(item.get("original_title"))
        t_cn = _normalize_title_key(item.get("title_cn"))
        if (u and u in seen_urls) or (t_orig and t_orig in seen_titles) or (t_cn and t_cn in seen_titles):
            continue
        if u:
            seen_urls.add(u)
        if t_orig:
            seen_titles.add(t_orig)
        if t_cn:
            seen_titles.add(t_cn)
        merged.append(dict(item))

    merged.sort(
        key=lambda x: (int(x.get("importance_score", 0)), str(x.get("date", ""))),
        reverse=True,
    )
    for idx, item in enumerate(merged):
        item["original_id"] = idx
    return merged


def ensure_data_dir():
    if not os.path.exists(DATA_DIR):
        os.makedirs(DATA_DIR)

def save_checkpoint(data, filename):
    ensure_data_dir()
    with open(filename, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
    print(f"💾 資料已備份至: {filename}")

def load_checkpoint(filename):
    if not os.path.exists(filename):
        print(f"❌ 找不到檔案: {filename}")
        sys.exit(1)
    with open(filename, "r", encoding="utf-8") as f:
        return json.load(f)

def calculate_statistics(processed_news):
    """計算新聞統計數據"""
    if not processed_news:
        return "無資料"
        
    total = len(processed_news)
    region_counts = {}
    
    # 1. 統計各區數量
    for news in processed_news:
        r = news.get('region', '其他')
        region_counts[r] = region_counts.get(r, 0) + 1
        
    # 2. 定義我們只想關注的區域與顯示名稱映射
    target_regions = {
        "全球經濟": "全球",
        "南美洲地區": "南美"
    }
    
    details = []
    
    # 3. 只計算目標區域的百分比
    for original_name, display_name in target_regions.items():
        count = region_counts.get(original_name, 0)
        if count > 0:
            percent = int((count / total) * 100)
            details.append(f"{display_name} {percent}%")
            
    # 4. 組合字串
    stats_str = f"總共 {total} 則新聞"
    
    if details:
        return f"{stats_str} | {' '.join(details)}"
    else:
        return stats_str

def main():
    start_time = time.time()
    
    # 取得現在的台灣時間字串 (用於檔名和標題)
    tw_now = datetime.now(tw_tz)
    current_date_str = tw_now.strftime('%Y-%m-%d')

    parser = argparse.ArgumentParser(description="AI 新聞蒐集系統 v2.2 (Firebase 雲端版)")
    parser.add_argument("--mode", choices=["full", "fetch_only", "ai_only"], default="full")
    parser.add_argument("--sync-defaults", action="store_true", help="將預設 Prompt 與 RSS 來源初始化同步至 Firestore")
    parser.add_argument("--force-sync", action="store_true", help="強制覆寫 Firestore 上的預設 Prompt 與 RSS 來源")
    parser.add_argument("--full-quota", action="store_true", help="即使當日已有日報，仍強制以 100% 來源配額抓取")
    parser.add_argument(
        "--trigger-source",
        choices=["scheduled", "manual"],
        default="manual",
        help="觸發來源：scheduled（排程長退避重試）或 manual（手動快速重試）",
    )
    parser.add_argument(
        "--skip-if-exists",
        action="store_true",
        help="補跑防線模式：若今日已有精選日報則直接略過不執行（0 Token 消耗）",
    )
    args = parser.parse_args()

    storage = StorageClient(data_dir=DATA_DIR)

    if args.sync_defaults or args.force_sync:
        res = storage.sync_defaults(force=args.force_sync)
        print(f"☁️ 預設資料同步結果: {res}")
        return

    # 程式開始前的環境檢查 (ai 階段需要 GEMINI_API_KEY)
    if args.mode in ["full", "ai_only"] and not os.getenv("GEMINI_API_KEY"):
        print("❌ [錯誤] 未讀取到 GEMINI_API_KEY")
        sys.exit(1)

    active_config = storage.load_active_config()
    active_profile = storage.load_active_profile()
    web_app_url = os.getenv("WEB_APP_URL") or active_config.get("web_app_url") or ""
    enable_telegram_flag = os.getenv("ENABLE_TELEGRAM_NOTIFICATIONS", "false").lower() in ("true", "1", "yes")
    send_file_flag = os.getenv("SEND_TELEGRAM_FILE", "true").lower() not in ("false", "0", "no")

    # 檢查今日是否已生成過日報（若已生成則自動切換「增量更新模式」：各來源取 1/3 數量 + 去重 + 併入同日）
    existing_briefing = storage.load_daily_briefing(current_date_str)
    existing_briefing_items: List[Dict[str, Any]] = (
        existing_briefing.get("items", []) if isinstance(existing_briefing, dict) else []
    )
    if args.skip_if_exists and existing_briefing_items:
        print(
            f"⏭️ 補跑防線：今日 ({current_date_str}) 已有 {len(existing_briefing_items)} 則精選日報，"
            "略過本次排程執行（無需重複抓取 RSS 或消耗 Gemini Token）。"
        )
        return

    existing_raw_doc = storage.load_raw_articles(current_date_str)
    existing_raw_articles: List[Dict[str, Any]] = (
        existing_raw_doc.get("articles", []) if isinstance(existing_raw_doc, dict) else []
    )
    is_incremental_run = bool(existing_briefing_items) and not args.full_quota

    raw_news: List[Dict[str, Any]] = []
    total_raw_pool_count = len(existing_raw_articles)

    # --- 階段一：RSS 抓取 ---
    if args.mode in ["full", "fetch_only"]:
        print("🚀 進入階段一：RSS 資料蒐集")
        active_sources = storage.load_sources()
        if is_incremental_run:
            active_sources = scale_sources_for_incremental(active_sources, ratio=1 / 3)
            print(
                f"⚡ 偵測到今日 ({current_date_str}) 已有 {len(existing_briefing_items)} 則精選日報，"
                f"自動啟用增量更新模式（各來源抓取上限調整為 1/3，並對今日已抓新聞去重）。"
            )
        fetched_news, source_diagnostics = fetch_all_news(active_sources, return_diagnostics=True)
        if not fetched_news:
            print("❌ 未抓取到任何新聞")

        if is_incremental_run:
            raw_news, skipped_count = deduplicate_news_against_existing(
                fetched_news,
                existing_raw_articles=existing_raw_articles,
                existing_briefing_items=existing_briefing_items,
            )
            print(
                f"🧹 Python URL/標題去重完成：本次抓回 {len(fetched_news)} 則 → "
                f"排除重複 {skipped_count} 則 → 僅送全新 {len(raw_news)} 則進 AI。"
            )
            merged_raw_pool = existing_raw_articles + raw_news
        else:
            raw_news, skipped_count = deduplicate_news_against_existing(fetched_news)
            if skipped_count > 0:
                print(f"🧹 已排除批次內重複新聞 {skipped_count} 則，保留 {len(raw_news)} 則。")
            merged_raw_pool = raw_news

        total_raw_pool_count = len(merged_raw_pool)
        save_checkpoint(raw_news, RAW_NEWS_FILE)
        diagnostics_payload = {
            "date": current_date_str,
            "generated_at": tw_now.isoformat(),
            "incremental": is_incremental_run,
            "summary": {
                "total": len(source_diagnostics),
                "ok": sum(1 for s in source_diagnostics if s["status"] == "ok"),
                "empty": sum(1 for s in source_diagnostics if s["status"] == "empty"),
                "error": sum(1 for s in source_diagnostics if s["status"] == "error"),
                "total_kept": len(raw_news),
            },
            "sources": source_diagnostics,
        }
        save_checkpoint(diagnostics_payload, os.path.join(DATA_DIR, "rss_diagnostics.json"))
        storage.save_raw_articles(current_date_str, merged_raw_pool)
        storage.cleanup_old_raw_articles(
            retention_days=int(active_config.get("retention_days", 14)),
            reference_date=current_date_str,
        )
        
        if args.mode == "fetch_only":
            end_time = time.time()
            print(f"🏁 模式 fetch_only 執行結束。耗時: {end_time - start_time:.2f} 秒")
            return

    # --- 階段二：AI 處理 ---
    if args.mode in ["full", "ai_only"]:
        print("\n🚀 進入階段二：AI 篩選與報告生成")
        print(f"📌 使用 Profile: {active_profile.get('name')} ({active_profile.get('id')})")
        
        if args.mode == "ai_only":
            raw_news = load_checkpoint(RAW_NEWS_FILE)
            total_raw_pool_count = max(total_raw_pool_count, len(raw_news))
            
        if not raw_news:
            if is_incremental_run:
                print("✅ 今日目前尚無新增未處理新聞，維持現有日報不重複呼叫 AI。")
                end_time = time.time()
                print(f"\n🏁 程序執行完畢。總耗時: {end_time - start_time:.2f} 秒")
                return
            print("❌ 沒有新聞資料可處理！")
            return

        # 1. 呼叫 AI 進行過濾與翻譯 (動態帶入 Firestore 的 Prompt / Model / Regions 與觸發來源重試策略)
        processed_data = generate_news_report_data(
            raw_news,
            system_instruction=active_profile.get("system_instruction"),
            model_name=active_profile.get("model_name") or active_config.get("model_name"),
            region_order=active_profile.get("region_order"),
            trigger_source=args.trigger_source,
        )
        
        if processed_data:
            if is_incremental_run and existing_briefing_items:
                final_items = merge_briefing_items(existing_briefing_items, processed_data)
                added_count = max(0, len(final_items) - len(existing_briefing_items))
                print(
                    f"🔀 已將本次新增 {len(processed_data)} 則精選併入今日 ({current_date_str}) 日報"
                    f"（實增 {added_count} 則，合計 {len(final_items)} 則）。"
                )
            else:
                final_items = processed_data

            # 備份 AI 處理後的結構化資料 (除錯用)
            save_checkpoint(final_items, os.path.join(DATA_DIR, "processed_news.json"))
        
            # 2. 生成 Markdown 報告
            report_content = format_markdown_report(final_items)
            
            # 存檔
            with open(OUTPUT_FILENAME, "w", encoding="utf-8") as f:
                f.write(report_content)
            
            # 3. 準備精簡版統計數據並寫入 Firestore（覆寫同日 yyyy-mm-dd 文件，不產生重複日期）
            stats_msg = calculate_statistics(final_items)
            print(f"\n📊 新聞組成：{stats_msg}")

            storage.save_daily_briefing(
                date_str=current_date_str,
                processed_data=final_items,
                stats_msg=stats_msg,
                profile_id=active_profile.get("id", "petrochem_default"),
                model_name=active_profile.get("model_name") or active_config.get("model_name") or "",
                raw_total_count=total_raw_pool_count,
            )
            
            # 4. 發送 Telegram 通知（預設永久關閉）
            if enable_telegram_flag:
                send_telegram_briefing_summary(
                    date_str=current_date_str,
                    processed_data=final_items,
                    stats_msg=stats_msg,
                    web_app_url=web_app_url,
                )

                if send_file_flag:
                    caption_msg = f"📎 {current_date_str} 完整日報文字檔\n{stats_msg}"
                    date_suffix = tw_now.strftime('%m%d')
                    tg_filename = f"news_report_{date_suffix}.txt"
                    send_telegram_file(OUTPUT_FILENAME, caption=caption_msg, custom_filename=tg_filename)
            else:
                print("🔕 Telegram 通知目前已關閉 (ENABLE_TELEGRAM_NOTIFICATIONS=false)，略過發送。")
            
        else:
            if is_incremental_run and existing_briefing_items:
                print("ℹ️ 本次增量新聞經 AI 篩選後無達標新事件，保留今日既有日報。")
            else:
                print("❌ [錯誤] AI 未回傳任何有效資料，本次未更新當日日報。")
                sys.exit(2)

    end_time = time.time()
    print(f"\n🏁 程序執行完畢。總耗時: {end_time - start_time:.2f} 秒")

if __name__ == "__main__":
    main()