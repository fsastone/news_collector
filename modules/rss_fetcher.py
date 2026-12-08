import feedparser
import html
import re
import requests
import time
from datetime import datetime, timezone, timedelta
from typing import List, Dict
import calendar
from config.sources import NewsSource

_HTML_TAG_RE = re.compile(r"<[^>]+>")


def _strip_html(text: str) -> str:
    if not text:
        return ""
    return _HTML_TAG_RE.sub("", html.unescape(text)).strip()


def _parse_cnyes_api_response(
    payload: Dict,
    source: NewsSource,
    time_limit_utc: datetime,
    gmt8_tz: timezone,
):
    """解析鉅亨網官方公開 JSON API (api.cnyes.com/media/api/v1/newslist/...)"""
    data_list = payload.get("items", {}).get("data", []) if isinstance(payload, dict) else []
    raw_entries_count = len(data_list)
    fresh_entries_count = 0
    collected: List[Dict] = []

    for item in data_list:
        publish_at = item.get("publishAt")
        if not publish_at:
            continue
        published_time_utc = datetime.fromtimestamp(int(publish_at), tz=timezone.utc)
        if published_time_utc < time_limit_utc:
            continue

        fresh_entries_count += 1
        if len(collected) < source.max_items:
            news_id = item.get("newsId")
            url = f"https://news.cnyes.com/news/id/{news_id}" if news_id else ""
            raw_content = item.get("summary") or item.get("content") or ""
            collected.append({
                "title": (item.get("title") or "No Title").strip(),
                "url": url,
                "content": _strip_html(raw_content),
                "published_utc": published_time_utc.isoformat(),
                "published_gmt8_str": published_time_utc.astimezone(gmt8_tz).strftime("%m/%d %H:%M"),
                "region": source.region,
                "source_name": source.name,
            })

    return collected, raw_entries_count, fresh_entries_count


def fetch_all_news(sources: List[NewsSource], return_diagnostics: bool = False):
    """主函數：依據來源清單抓取所有新聞 (支援標準 RSS 與鉅亨網 JSON API)"""
    all_news = []
    diagnostics = []
    headers = {
        'User-Agent': (
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) '
            'AppleWebKit/537.36 (KHTML, like Gecko) '
            'Chrome/131.0.0.0 Safari/537.36'
        ),
        'Accept': 'application/rss+xml, application/xml, text/xml, application/json;q=0.9, */*;q=0.8',
        'Accept-Language': 'zh-TW,zh;q=0.9,en-US;q=0.8,en;q=0.7',
        'Cache-Control': 'no-cache',
        'Pragma': 'no-cache',
    }
    last_host = ""

    time_limit_utc = datetime.now(timezone.utc) - timedelta(hours=24)
    gmt8_tz = timezone(timedelta(hours=8))

    print(f"--- 階段一：RSS / API 資料蒐集 (來源數: {len(sources)}) ---")

    for idx, source in enumerate(sources, 1):
        target_url = source.get_url()
        news_count = 0
        raw_entries_count = 0
        fresh_entries_count = 0
        src_type = getattr(source, "source_type", "rss")
        t0 = time.time()

        # 同網域連續請求時稍作間隔，避免觸發 WAF 速率保護
        try:
            current_host = target_url.split("/")[2] if "://" in target_url else ""
            if current_host and current_host == last_host:
                time.sleep(0.35)
            last_host = current_host
        except Exception:
            pass

        try:
            req_headers = dict(headers)
            if src_type == "cnyes_api":
                req_headers['Referer'] = 'https://news.cnyes.com/'
            response = requests.get(target_url, headers=req_headers, timeout=12)
            response.raise_for_status()

            if src_type == "cnyes_api":
                collected, raw_entries_count, fresh_entries_count = _parse_cnyes_api_response(
                    response.json(), source, time_limit_utc, gmt8_tz
                )
                all_news.extend(collected)
                news_count = len(collected)
                print(f"➡️  [{source.region}] {source.name} (API {raw_entries_count}) | {fresh_entries_count} >>> {news_count}/{source.max_items}")
                diagnostics.append({
                    "name": source.name,
                    "region": source.region,
                    "source_type": src_type,
                    "url": target_url,
                    "status": "ok" if news_count > 0 else "empty",
                    "raw_count": raw_entries_count,
                    "fresh_count": fresh_entries_count,
                    "kept_count": news_count,
                    "max_items": source.max_items,
                    "duration_ms": int((time.time() - t0) * 1000),
                    "error": "",
                })
                continue

            feed = feedparser.parse(response.text)
            raw_entries_count = len(feed.entries)
            fresh_entries_count = 0

            for entry in feed.entries:
                # 1. 時間過濾
                published_time_utc = None
                if hasattr(entry, 'published_parsed') and entry.published_parsed:
                    published_time_utc = datetime.fromtimestamp(calendar.timegm(entry.published_parsed), tz=timezone.utc)
                elif hasattr(entry, 'updated_parsed') and entry.updated_parsed:
                    published_time_utc = datetime.fromtimestamp(calendar.timegm(entry.updated_parsed), tz=timezone.utc)

                # 若無法解析時間或時間超過 24 小時，則跳過
                if not published_time_utc or published_time_utc < time_limit_utc:
                    continue

                # 只要通過時間檢查，就是 Fresh News
                fresh_entries_count += 1

                # 只有在「目前收集數量 < 上限」的時候，才把新聞存起來
                if news_count < source.max_items:
                    # 2. 內容提取
                    content = getattr(entry, 'summary', '') or getattr(entry, 'description', '')

                    # 3. 建立資料物件
                    news_item = {
                        'title': getattr(entry, 'title', 'No Title'),
                        'url': getattr(entry, 'link', ''),
                        'content': content,
                        'published_utc': published_time_utc.isoformat(),
                        'published_gmt8_str': published_time_utc.astimezone(gmt8_tz).strftime("%m/%d %H:%M"),
                        'region': source.region,
                        'source_name': source.name
                    }
                    all_news.append(news_item)
                    news_count += 1

            # --- 修正後的 Log 格式 ---
            # 呈現漏斗：來源總數 -> 24h內新鮮數 -> 最終截斷數
            # 格式：➡️  [地區] RSS (原始數) | 今日數 >>> 保留/上限
            print(f"➡️  [{source.region}] {source.name} (R{raw_entries_count}) | {fresh_entries_count} >>> {news_count}/{source.max_items}")
            status = "ok" if news_count > 0 else ("empty" if raw_entries_count > 0 else "error")
            error_msg = "" if status != "error" else "RSS 回傳 0 筆內容（可能網址失效或被阻擋）"
            diagnostics.append({
                "name": source.name,
                "region": source.region,
                "source_type": src_type,
                "url": target_url,
                "status": status,
                "raw_count": raw_entries_count,
                "fresh_count": fresh_entries_count,
                "kept_count": news_count,
                "max_items": source.max_items,
                "duration_ms": int((time.time() - t0) * 1000),
                "error": error_msg,
            })

        except Exception as e:
            # --- 失敗時印出錯誤訊息 ---
            err_str = str(e)
            print(f"❌ [{source.region}] {source.name} 抓取失敗: {err_str[:50]}")
            diagnostics.append({
                "name": source.name,
                "region": source.region,
                "source_type": src_type,
                "url": target_url,
                "status": "error",
                "raw_count": 0,
                "fresh_count": 0,
                "kept_count": 0,
                "max_items": source.max_items,
                "duration_ms": int((time.time() - t0) * 1000),
                "error": err_str[:160],
            })
            continue

    print("-" * 60)
    print(f"✅ 抓取完成，共蒐集到 {len(all_news)} 則有效新聞。")
    if return_diagnostics:
        return all_news, diagnostics
    return all_news


# 這是為了方便測試而加入的區塊
if __name__ == "__main__":
    # 臨時測試：我們手動造一個測試用的來源，不用去讀整個設定檔
    print("🧪 正在進行模組獨立測試...")
    
    test_source = NewsSource(
        name="測試來源: Google News",
        region="測試區",
        google_keywords=["Taiwan", "Semiconductor"],
        max_items=3
    )
    
    # 呼叫抓取函式
    results = fetch_all_news([test_source])
    
    print("\n🧐 測試結果檢視:")
    for news in results:
        print(f"- [{news['published_gmt8_str']}] {news['title']}")
        print(f"  連結: {news['url']}")