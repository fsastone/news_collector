import requests
import os

def send_telegram_file(file_path, caption=""):
    """
    將檔案作為附件發送到 Telegram
    :param file_path: 檔案路徑
    :param caption: 檔案下方的附註文字 (選填)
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
    
    print(f"📨 正在發送檔案至 Telegram: {file_path} ...")
    
    try:
        # 開啟檔案並發送
        with open(file_path, 'rb') as f:
            files = {'document': f}
            data = {'chat_id': chat_id, 'caption': caption}
            
            response = requests.post(url, data=data, files=files, timeout=30)
            
            if response.status_code == 200:
                print("✅ Telegram 檔案發送成功。")
            else:
                print(f"❌ 發送失敗: {response.text}")
                
    except Exception as e:
        print(f"❌ Telegram 連線錯誤: {e}")