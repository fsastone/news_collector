import argparse
import json
import os
import sys
import time
from datetime import datetime, timezone, timedelta
from config.settings import OUTPUT_FILENAME
from modules.rss_fetcher import fetch_all_news
from modules.ai_processor import generate_news_report_data, format_markdown_report
from modules.notifier import send_telegram_briefing_summary, send_telegram_file
from modules.storage import StorageClient

# 設定暫存檔路徑
DATA_DIR = "data"
RAW_NEWS_FILE = os.path.join(DATA_DIR, "raw_news.json")
tw_tz = timezone(timedelta(hours=8))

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

    raw_news = []

    # --- 階段一：RSS 抓取 ---
    if args.mode in ["full", "fetch_only"]:
        print("🚀 進入階段一：RSS 資料蒐集")
        active_sources = storage.load_sources()
        raw_news, source_diagnostics = fetch_all_news(active_sources, return_diagnostics=True)
        if not raw_news:
            print("❌ 未抓取到任何新聞")
        save_checkpoint(raw_news, RAW_NEWS_FILE)
        diagnostics_payload = {
            "date": current_date_str,
            "generated_at": tw_now.isoformat(),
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
        storage.save_raw_articles(current_date_str, raw_news)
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
            
        if not raw_news:
            print("❌ 沒有新聞資料可處理！")
            return

        # 1. 呼叫 AI 進行過濾與翻譯 (動態帶入 Firestore 的 Prompt / Model / Regions)
        processed_data = generate_news_report_data(
            raw_news,
            system_instruction=active_profile.get("system_instruction"),
            model_name=active_profile.get("model_name") or active_config.get("model_name"),
            region_order=active_profile.get("region_order"),
        )
        
        if processed_data:
            # 備份 AI 處理後的結構化資料 (除錯用)
            save_checkpoint(processed_data, os.path.join(DATA_DIR, "processed_news.json"))
        
            # 2. 生成 Markdown 報告
            report_content = format_markdown_report(processed_data)
            
            # 存檔
            with open(OUTPUT_FILENAME, "w", encoding="utf-8") as f:
                f.write(report_content)
            
            # 3. 準備精簡版統計數據並寫入 Firestore
            stats_msg = calculate_statistics(processed_data)
            print(f"\n📊 新聞組成：{stats_msg}")

            storage.save_daily_briefing(
                date_str=current_date_str,
                processed_data=processed_data,
                stats_msg=stats_msg,
                profile_id=active_profile.get("id", "petrochem_default"),
                model_name=active_profile.get("model_name") or active_config.get("model_name") or "",
                raw_total_count=len(raw_news),
            )
            
            # 4. 發送 Telegram 通知（現階段預設關閉，可透過 ENABLE_TELEGRAM_NOTIFICATIONS=true 開啟）
            if enable_telegram_flag:
                send_telegram_briefing_summary(
                    date_str=current_date_str,
                    processed_data=processed_data,
                    stats_msg=stats_msg,
                    web_app_url=web_app_url,
                )

                # 5. (可選，預設保留向下相容) 發送 Markdown/TXT 附件
                if send_file_flag:
                    caption_msg = f"📎 {current_date_str} 完整日報文字檔\n{stats_msg}"
                    date_suffix = tw_now.strftime('%m%d')
                    tg_filename = f"news_report_{date_suffix}.txt"
                    send_telegram_file(OUTPUT_FILENAME, caption=caption_msg, custom_filename=tg_filename)
            else:
                print("🔕 Telegram 通知目前已關閉 (ENABLE_TELEGRAM_NOTIFICATIONS=false)，略過發送。")
            
        else:
            print("❌ [錯誤] AI 未回傳任何有效資料，本次未更新當日日報。")
            sys.exit(2)

    end_time = time.time()
    print(f"\n🏁 程序執行完畢。總耗時: {end_time - start_time:.2f} 秒")

if __name__ == "__main__":
    main()