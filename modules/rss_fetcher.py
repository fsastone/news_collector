import feedparser
import requests
import time
from datetime import datetime, timezone, timedelta
from typing import List, Dict
import calendar
from config.sources import NewsSource

def fetch_all_news(sources: List[NewsSource]) -> List[Dict]:
    """主函數：依據來源清單抓取所有新聞 (條列式日誌版)"""
    all_news = []
    headers = {'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)'}
    
    time_limit_utc = datetime.now(timezone.utc) - timedelta(hours=24)
    gmt8_tz = timezone(timedelta(hours=8))

    print(f"--- 階段一：RSS 資料蒐集 (來源數: {len(sources)}) ---")
    
    for idx, source in enumerate(sources, 1):
        target_url = source.get_url()
        news_count = 0
        raw_entries_count = 0 # 用來記錄 RSS 裡原本有多少則
        
        try:
            # 設定 timeout，避免卡住太久
            response = requests.get(target_url, headers=headers, timeout=10)
            feed = feedparser.parse(response.text)
            
            # 取得原始總數量 (用於報告顯示)
            raw_entries_count = len(feed.entries)
            fresh_entries_count = 0 # 統計 24 小時內的新聞
            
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
                
                # 達到限制數量則停止該來源
                if news_count >= source.max_items:
                    break
            
            # --- 修正後的 Log 格式 ---
            # 呈現漏斗：來源總數 -> 24h內新鮮數 -> 最終截斷數
            # 格式：➡️  [地區] RSS (原始數) | 今日數 >>> 保留/上限
            print(f"➡️  [{source.region}] {source.name} (R{raw_entries_count}) | {fresh_entries_count} >>> {news_count}/{source.max_items}")
            
        except Exception as e:
            # --- 失敗時印出錯誤訊息 ---
            print(f"❌ [{source.region} | {source.name}] 抓取失敗: {str(e)[:50]}")
            continue

    print("-" * 60)
    print(f"✅ 抓取完成，共蒐集到 {len(all_news)} 則有效新聞。")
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