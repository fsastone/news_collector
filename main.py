import argparse
import json
import os
import sys
import time
from datetime import datetime, timezone, timedelta
from config.settings import OUTPUT_FILENAME
from config.sources import SOURCE_CONFIG
from modules.rss_fetcher import fetch_all_news
from modules.ai_processor import generate_news_report_data, format_markdown_report
from modules.notifier import send_telegram_file

# 設定暫存檔路徑
DATA_DIR = "data"
RAW_NEWS_FILE = os.path.join(DATA_DIR, "raw_news.json")
# 若你希望預設輸出是 txt 讓 Word 好開啟，可以在這裡強制修改 (或去 settings.py 改)
# OUTPUT_FILENAME = "daily_news_report.txt"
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
    # 格式： {"原始標籤": "顯示名稱"}
    target_regions = {
        "全球經濟": "全球",
        "南美洲地區": "南美"
    }
    
    details = []
    
    # 3. 只計算目標區域的百分比
    for original_name, display_name in target_regions.items():
        count = region_counts.get(original_name, 0)
        if count > 0:
            percent = int((count / total) * 100) # 四捨五入取整數
            details.append(f"{display_name} {percent}%")
            
    # 4. 組合字串
    stats_str = f"總共 {total} 則新聞"
    
    if details:
        return f"{stats_str} | {' '.join(details)}"
    else:
        return stats_str

def main():
    # 程式開始前的環境檢查
    if not os.getenv("GEMINI_API_KEY"):
        print("❌ [錯誤] 未讀取到 GEMINI_API_KEY")
        sys.exit(1)
    
    start_time = time.time()
    
    # 取得現在的台灣時間字串 (用於檔名和標題)
    tw_now = datetime.now(tw_tz)
    current_date_str = tw_now.strftime('%Y-%m-%d')

    parser = argparse.ArgumentParser(description="AI 新聞蒐集系統 v2.1")
    parser.add_argument("--mode", choices=["full", "fetch_only", "ai_only"], default="full")
    args = parser.parse_args()

    raw_news = []

    # --- 階段一：RSS 抓取 ---
    if args.mode in ["full", "fetch_only"]:
        
        print("🚀 進入階段一：RSS 資料蒐集")
        raw_news = fetch_all_news(SOURCE_CONFIG)
        if not raw_news:
            print("❌ 未抓取到任何新聞")
        save_checkpoint(raw_news, RAW_NEWS_FILE)
        
        if args.mode == "fetch_only":
            end_time = time.time()
            print(f"🏁 模式 fetch_only 執行結束。耗時: {end_time - start_time:.2f} 秒")
            return

    # --- 階段二：AI 處理 ---
    if args.mode in ["full", "ai_only"]:
        print("\n🚀 進入階段二：AI 篩選與報告生成")
        
        if args.mode == "ai_only":
            raw_news = load_checkpoint(RAW_NEWS_FILE)
            
        if not raw_news:
            print("❌ 沒有新聞資料可處理！")
            return

        # 1. 呼叫 AI 進行過濾與翻譯
        processed_data = generate_news_report_data(raw_news)
        
        if processed_data:
            # 備份 AI 處理後的結構化資料 (除錯用)
            save_checkpoint(processed_data, os.path.join(DATA_DIR, "processed_news.json"))
        
            # 2. 生成 Markdown 報告
            report_content = format_markdown_report(processed_data)
            
            # 存檔
            with open(OUTPUT_FILENAME, "w", encoding="utf-8") as f:
                f.write(report_content)
            
            # 3. 準備精簡版統計數據
            stats_msg = calculate_statistics(processed_data)
            print(f"\n📊 新聞組成：{stats_msg}")
            
            # 4. 發送 Telegram (Markdown 檔案)
            caption_msg = f"📊 {current_date_str} 日報已生成 \n{stats_msg}"
            
            # 這裡發送 .txt 或 .md 皆可，手機預覽 .txt 可能相容性更好，或保留 .md
            send_telegram_file(OUTPUT_FILENAME, caption=caption_msg)
            # 動態檔名邏輯
            date_suffix = tw_now.strftime('%m%d')
            tg_filename = f"news_report_{date_suffix}.txt"
            send_telegram_file(OUTPUT_FILENAME, caption=caption_msg, custom_filename=tg_filename)
            
        else:
            print("⚠️ [警示] AI 未回傳任何有效資料。")

    end_time = time.time()
    print(f"\n🏁 程序執行完畢。總耗時: {end_time - start_time:.2f} 秒")

if __name__ == "__main__":
    main()