import requests
import os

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
        return

    if not os.path.exists(file_path):
        print(f"❌ 找不到檔案: {file_path}")
        return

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
            else:
                print(f"❌ 發送失敗: {response.text}")
                
    except Exception as e:
        print(f"❌ Telegram 連線錯誤: {e}")