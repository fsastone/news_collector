import argparse
import json
import os
import sys
import time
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

def main():
    start_time = time.time()  # 開始計時
    parser = argparse.ArgumentParser(description="AI 新聞蒐集系統 v2.0")
    parser.add_argument("--mode", choices=["full", "fetch_only", "ai_only"], default="full", 
                        help="執行模式")
    
    args = parser.parse_args()
    raw_news = []

    # --- 階段一：RSS 抓取 ---
    if args.mode in ["full", "fetch_only"]:
        
        print("🚀 進入階段一：RSS 資料蒐集")
        raw_news = fetch_all_news(SOURCE_CONFIG)
        save_checkpoint(raw_news, RAW_NEWS_FILE)
        
        if args.mode == "fetch_only":
            end_time = time.time()
            print(f"🏁 模式 fetch_only 執行結束。耗時: {end_time - start_time:.2f} 秒")
            return

    # --- 階段二：AI 處理 (更新這部分) ---
    if args.mode in ["full", "ai_only"]:
        print("\n🚀 進入階段二：AI 篩選與報告生成")
        
        if args.mode == "ai_only":
            raw_news = load_checkpoint(RAW_NEWS_FILE)
            
        if not raw_news:
            print("❌ 沒有新聞資料可處理！")
            return

        # 1. 呼叫 AI 進行過濾與翻譯 (消耗 1 次 Quota)
        processed_data = generate_news_report_data(raw_news)
        
        if processed_data:
            # 備份 AI 處理後的結構化資料 (除錯用)
            save_checkpoint(processed_data, os.path.join(DATA_DIR, "processed_news.json"))
        
            # 2. 使用 Python 進行排版 (不消耗 Quota)
            report_content = format_markdown_report(processed_data)
            
            # 3. 輸出最終檔案
            with open(OUTPUT_FILENAME, "w", encoding="utf-8") as f:
                f.write(report_content)
                
            print(f"\n🎉 報告已生成: {OUTPUT_FILENAME}")
            
            # 4. 發送通知 (Telegram)
            # 如果是 full 模式或 ai_only 模式，且有生成內容
            # 這裡我們發送生成的 .md 檔案 (或 .txt，看你的設定)
            # caption 可以寫簡單的通知
            notification_msg = f"📊 {time.strftime('%Y-%m-%d')} 國際貿易日報已生成"
            send_telegram_file(OUTPUT_FILENAME, caption=notification_msg)
            
        else:
            print("⚠️ AI 未回傳任何有效資料，或篩選後無新聞。")
    end_time = time.time() # 結束計時
    print(f"\n🏁 程序執行完畢。總耗時: {end_time - start_time:.2f} 秒")

if __name__ == "__main__":
    main()