import html
import json
import os
import requests


def send_telegram_briefing_summary(date_str, processed_data, stats_msg, web_app_url=None, top_n=5):
    """
    發送精簡版 HTML 情報摘要至 Telegram，並附上「開啟完整網頁儀表板」按鈕。
    """
    token = os.getenv("TELEGRAM_BOT_TOKEN")
    chat_id = os.getenv("TELEGRAM_CHAT_ID")

    if not token or not chat_id:
        print("⚠️ 未設定 Telegram Token 或 Chat ID，跳過摘要發送。")
        return False

    # 依重要性評分 (高 -> 低) 與時間排序，取出 Top N 重點頭條
    sorted_news = sorted(
        processed_data or [],
        key=lambda x: (x.get("importance_score", 0), x.get("date", "")),
        reverse=True,
    )
    top_items = sorted_news[:top_n]

    lines = [
        f"🌐 <b>{html.escape(date_str)} 每日情報精選</b>",
        f"📊 {html.escape(stats_msg)}",
        "",
    ]

    if top_items:
        lines.append("<b>🔥 今日焦點頭條</b>")
        for idx, item in enumerate(top_items, 1):
            score = item.get("importance_score", 4)
            stars = "★" * min(max(int(score), 1), 5)
            region = html.escape(str(item.get("region", "")))
            title = html.escape(str(item.get("title_cn", "無標題")))
            url = item.get("url", "")
            if url:
                lines.append(f'{idx}. [{region}] <a href="{html.escape(url, quote=True)}">{title}</a> ({stars})')
            else:
                lines.append(f"{idx}. [{region}] {title} ({stars})")
    else:
        lines.append("本日無重大高優先級新聞。")

    message_text = "\n".join(lines)

    payload = {
        "chat_id": chat_id,
        "text": message_text,
        "parse_mode": "HTML",
        "disable_web_page_preview": True,
    }

    if web_app_url:
        clean_url = web_app_url.rstrip("/")
        dashboard_link = f"{clean_url}/?date={date_str}"
        payload["reply_markup"] = json.dumps({
            "inline_keyboard": [
                [{"text": "📊 開啟完整情報儀表板與股市看板", "url": dashboard_link}]
            ]
        })

    url = f"https://api.telegram.org/bot{token}/sendMessage"
    print("📨 正在發送精簡情報摘要至 Telegram ...")

    try:
        response = requests.post(url, data=payload, timeout=30)
        if response.status_code == 200:
            print("✅ Telegram 精簡摘要發送成功。")
            return True
        else:
            print(f"❌ 摘要發送失敗: {response.text}")
            return False
    except Exception as e:
        print(f"❌ Telegram 連線錯誤: {e}")
        return False


def send_telegram_file(file_path, caption="", custom_filename=None):
    """
    將檔案作為附件發送到 Telegram
    :param file_path: 本地實際檔案路徑
    :param caption: 訊息文字
    :param custom_filename: (選填) 發送給 TG 時顯示的檔名，例如 "report_1216.txt"
    """
    token = os.getenv("TELEGRAM_BOT_TOKEN")
    chat_id = os.getenv("TELEGRAM_CHAT_ID")
    
    if not token or not chat_id:
        print("⚠️ 未設定 Telegram Token 或 Chat ID，跳過發送。")
        return False

    if not os.path.exists(file_path):
        print(f"❌ 找不到檔案: {file_path}")
        return False

    url = f"https://api.telegram.org/bot{token}/sendDocument"
    
    print(f"📨 正在發送檔案至 Telegram ...")
    
    try:
        # 開啟檔案並發送
        # 如果有指定 custom_filename，我們就告訴 Telegram 用這個名字，否則用原本檔名
        with open(file_path, 'rb') as f:
            if custom_filename:
                # 格式: ('顯示的檔名', 檔案物件)
                files = {'document': (custom_filename, f)}
            else:
                files = {'document': f}
                
            data = {'chat_id': chat_id, 'caption': caption}
            
            response = requests.post(url, data=data, files=files, timeout=30)
            
            if response.status_code == 200:
                print(f"✅ Telegram 檔案發送成功 (顯示名稱: {custom_filename or file_path})。")
                return True
            else:
                print(f"❌ 發送失敗: {response.text}")
                return False
                
    except Exception as e:
        print(f"❌ Telegram 連線錯誤: {e}")
        return False