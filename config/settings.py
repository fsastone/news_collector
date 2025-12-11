import os
from dotenv import load_dotenv

# 載入 .env 檔案
load_dotenv()

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")
OUTPUT_FILENAME = "daily_news_report.md"

# 模型設定：這裡做一個簡單的切換邏輯
# 開發時用 Lite，正式時用 Flash
USE_LITE_MODEL = False 

if USE_LITE_MODEL:
    MODEL_NAME = "gemini-2.5-flash-lite-preview-09-2025"
else:
    MODEL_NAME = "gemini-2.5-flash"

# 為了節省配額，極大化單次處理量
MAX_CHARS_PER_CHUNK = 200000  # 設大一點，盡量一次 API 搞定