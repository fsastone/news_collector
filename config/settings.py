import os
from dotenv import load_dotenv

# 載入 .env 檔案
load_dotenv()

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")
OUTPUT_FILENAME = "daily_news_report.md"

# 模型設定：預設使用 gemini-3-flash-preview（免費額度 + 最適合本專案 Prompt）
USE_LITE_MODEL = True

if USE_LITE_MODEL:
    MODEL_NAME = "gemini-3-flash-preview"
else:
    MODEL_NAME = "gemini-3.8-flash"

# 為了節省配額，極大化單次處理量
MAX_CHARS_PER_CHUNK = 200000  # 設大一點，盡量一次 API 搞定