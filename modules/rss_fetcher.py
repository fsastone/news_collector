import feedparser
import html
import re
import requests
from requests.adapters import HTTPAdapter
import threading
import time
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timezone, timedelta
from typing import List, Dict, Tuple, Optional
from urllib.parse import urlparse
import calendar
from config.sources import NewsSource

_HTML_TAG_RE = re.compile(r"<[^>]+>")

_DEFAULT_HEADERS = {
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


def _build_http_session(pool_size: int = 24) -> requests.Session:
    session = requests.Session()
    adapter = HTTPAdapter(pool_connections=pool_size, pool_maxsize=pool_size)
    session.mount("http://", adapter)
    session.mount("https://", adapter)
    session.headers.update(_DEFAULT_HEADERS)
    return session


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


def _fetch_single_source(
    source: NewsSource,
    time_limit_utc: datetime,
    gmt8_tz: timezone,
    session: Optional[requests.Session] = None,
    host_semaphores: Optional[Dict[str, threading.Semaphore]] = None,
    host_lock: Optional[threading.Lock] = None,
) -> Tuple[List[Dict], Dict]:
    target_url = source.get_url()
    src_type = getattr(source, "source_type", "rss")
    t0 = time.time()

    sem = None
    if host_semaphores is not None and host_lock is not None:
        host = (urlparse(target_url).netloc or "").lower()
        if host:
            with host_lock:
                sem = host_semaphores.get(host)
                if sem is None:
                    # 同一網域最多同時 2 條連線，避免觸發 Google News / Cloudflare 429 封鎖
                    sem = threading.Semaphore(2)
                    host_semaphores[host] = sem

    try:
        req_headers = dict(_DEFAULT_HEADERS)
        if src_type == "cnyes_api":
            req_headers['Referer'] = 'https://news.cnyes.com/'
        client = session or requests
        if sem is not None:
            with sem:
                response = client.get(target_url, headers=req_headers, timeout=(3, 5))
        else:
            response = client.get(target_url, headers=req_headers, timeout=(3, 5))
        response.raise_for_status()

        if src_type == "cnyes_api":
            collected, raw_entries_count, fresh_entries_count = _parse_cnyes_api_response(
                response.json(), source, time_limit_utc, gmt8_tz
            )
            news_count = len(collected)
            print(f"➡️  [{source.region}] {source.name} (API {raw_entries_count}) | {fresh_entries_count} >>> {news_count}/{source.max_items}")
            diag = {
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
            }
            return collected, diag

        feed = feedparser.parse(response.text)
        raw_entries_count = len(feed.entries)
        fresh_entries_count = 0
        collected: List[Dict] = []

        for entry in feed.entries:
            published_time_utc = None
            if hasattr(entry, 'published_parsed') and entry.published_parsed:
                published_time_utc = datetime.fromtimestamp(calendar.timegm(entry.published_parsed), tz=timezone.utc)
            elif hasattr(entry, 'updated_parsed') and entry.updated_parsed:
                published_time_utc = datetime.fromtimestamp(calendar.timegm(entry.updated_parsed), tz=timezone.utc)

            if not published_time_utc or published_time_utc < time_limit_utc:
                continue

            fresh_entries_count += 1
            if len(collected) < source.max_items:
                content = getattr(entry, 'summary', '') or getattr(entry, 'description', '')
                collected.append({
                    'title': getattr(entry, 'title', 'No Title'),
                    'url': getattr(entry, 'link', ''),
                    'content': content,
                    'published_utc': published_time_utc.isoformat(),
                    'published_gmt8_str': published_time_utc.astimezone(gmt8_tz).strftime("%m/%d %H:%M"),
                    'region': source.region,
                    'source_name': source.name
                })

        news_count = len(collected)
        print(f"➡️  [{source.region}] {source.name} (R{raw_entries_count}) | {fresh_entries_count} >>> {news_count}/{source.max_items}")
        status = "ok" if news_count > 0 else ("empty" if raw_entries_count > 0 else "error")
        error_msg = "" if status != "error" else "RSS 回傳 0 筆內容（可能網址失效或被阻擋）"
        diag = {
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
        }
        return collected, diag

    except Exception as e:
        err_str = str(e)
        print(f"❌ [{source.region}] {source.name} 抓取失敗: {err_str[:50]}")
        diag = {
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
        }
        return [], diag


def fetch_all_news(sources: List[NewsSource], return_diagnostics: bool = False):
    """主函數：依據來源清單平行抓取所有新聞 (ThreadPoolExecutor 加速)"""
    all_news: List[Dict] = []
    time_limit_utc = datetime.now(timezone.utc) - timedelta(hours=24)
    gmt8_tz = timezone(timedelta(hours=8))

    print(f"--- 階段一：RSS / API 平行資料蒐集 (來源數: {len(sources)}) ---")

    if not sources:
        return ([], []) if return_diagnostics else []

    results_by_idx: Dict[int, Tuple[List[Dict], Dict]] = {}
    max_workers = min(18, len(sources))
    session = _build_http_session(pool_size=max(24, max_workers + 4))
    host_semaphores: Dict[str, threading.Semaphore] = {}
    host_lock = threading.Lock()
    try:
        with ThreadPoolExecutor(max_workers=max_workers) as executor:
            future_to_idx = {
                executor.submit(
                    _fetch_single_source,
                    src,
                    time_limit_utc,
                    gmt8_tz,
                    session,
                    host_semaphores,
                    host_lock,
                ): idx
                for idx, src in enumerate(sources)
            }
            for future in as_completed(future_to_idx):
                idx = future_to_idx[future]
                try:
                    results_by_idx[idx] = future.result()
                except Exception as e:
                    src = sources[idx]
                    results_by_idx[idx] = (
                        [],
                        {
                            "name": src.name,
                            "region": src.region,
                            "source_type": getattr(src, "source_type", "rss"),
                            "url": src.get_url(),
                            "status": "error",
                            "raw_count": 0,
                            "fresh_count": 0,
                            "kept_count": 0,
                            "max_items": src.max_items,
                            "duration_ms": 0,
                            "error": str(e)[:160],
                        },
                    )
    finally:
        session.close()

    diagnostics: List[Dict] = []
    for idx in range(len(sources)):
        items, diag = results_by_idx[idx]
        all_news.extend(items)
        diagnostics.append(diag)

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