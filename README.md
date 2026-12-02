# AI 國際貿易與石化產業日報系統 (AI News Reporter)
> **透過 AI 自動化篩選、翻譯與摘要，為決策者產出高信噪比的國際貿易情報，將每日數百則雜訊轉化為核心商業動見。**

## 問題陳述 (Problem Statement)
在快速動盪的國際貿易與石化產業中，決策者面臨資訊過載（Information Overload）的挑戰：
*   **雜訊過多**：傳統媒體充滿與貿易無關的社會、演藝或無意義的金融雜訊。
*   **語言隔閡**：核心第一手消息多為英文，手動翻譯與彙整耗時費力。
*   **時效性壓力**：地緣政治衝突（如紅海危機）或港口罷工需在第一時間掌握，以調整供應鏈策略。

本工具旨在解決上述痛點，實現從「資料採集」到「情報產出」的完全自動化。

## 系統架構 (Solution Architecture)

本系統採用模組化設計，確保資料流的高效與穩定。透過 **Python** 驅動整個生命週期，並利用 **Gemini API** 進行深度語義分析。

```mermaid
graph TD
    A[新聞來源: RSS / Google News] -->|抓取原始資料| B(RSS Fetcher 模組)
    B -->|JSON 格式化| C{AI Processor}
    C -->|Gemini API: 篩選、翻譯、去重| D(結構化報告資料)
    D -->|Markdown 生成| E[本地封存/備份]
    D -->|API 發送| F[Telegram Bot 頻道通知]
    
    subgraph Automation
        G[GitHub Actions] -->|每日定時觸發| A
    end
```

##  技術棧 (Tech Stack)
*   **核心語言**: Python 3.x
*   **人工智慧**: Google Gemini AI (利用 `gemini-3-flash-preview` 進行高效能語義處理)
*   **資料獲取**: Feedparser (RSS 協議解析), Requests
*   **自動化與部署**: GitHub Actions (CI/CD 與 Docker 自動觸發)
*   **通訊整合**: Telegram Bot API
*   **環境管理**: Python-dotenv

##  核心功能 (Key Features)
*   **智慧篩選引擎**：自定義「國際貿易與石化產業首席編輯」，針對原油、石化產品、航運指數、地緣政治進行精準過濾。
*   **多源資料聚合**：整合 S&P Global, BBC World, CNBC, 航運報及 Google News 動態關鍵字追蹤。
*   **自動化去重與聚類**：AI 自動識別不同媒體對同一事件的報導，僅保留資訊最完整的版本。
*   **專業翻譯與摘要**：將英文報導精煉為 100 字內的繁體中文專業摘要，保留核心數據與事件重點。
*   **多管道傳輸**：自動生成 Markdown 報告並透過 Telegram 即時推送至指定頻道或群組。

##  影響力與成效 (Impact / Results)
*   **效率提升**：將每日新聞瀏覽時間從原本的 3 小時縮短至 **3 分鐘**。
*   **資訊覆蓋率**：自動追蹤全球 **30+** 個權威新聞源。
*   **定量結果**：
    *   每日處理原始新聞量：約 500 則。
    *   AI 篩選後高價值新聞量：約 15 - 20 則。
    *   **雜訊過濾率：高達 97%**。

##  快速上手 (Setup & Usage)

### 1. 環境配置
在根目錄建立 `.env` 檔案並填入必要的 API 金鑰：
```env
GEMINI_API_KEY=your_gemini_api_key
TELEGRAM_BOT_TOKEN=your_bot_token
TELEGRAM_CHAT_ID=your_chat_id
```

### 2. 安裝依賴
```bash
pip install -r requirements.txt
```

### 3. 執行系統
```bash
# 執行完整流程 (抓取 + AI 處理 + 發送通知)
python main.py

# 僅執行資料抓取／AI 處理 (開發測試用)
python main.py --mode fetch_only
python main.py --mode ai_only
```

## 📂 專案結構 (Project Structure)
```text
.
├── main.py                # 系統入口點，協調整體工作流
├── config/
│   ├── settings.py        # 全域設定與模型參數
│   └── sources.py         # 新聞來源清單與 RSS 配置
├── modules/
│   ├── ai_processor.py    # Gemini API 交互邏輯與 Prompt Engineering
│   ├── rss_fetcher.py     # RSS 抓取與初步資料清洗
│   ├── storage.py         # Firebase Firestore 資料層（含本地 JSON Fallback）
│   └── notifier.py        # Telegram 精簡頭條與檔案通知模組
├── web/                   # React + Vite + Tailwind 情報儀表板前端
├── tests/                 # Pytest 自動化單元測試
├── firebase.json          # Firebase Hosting 與 Firestore 設定
├── firestore.rules        # 單人白名單存取安全規則
├── DEPLOYMENT.md          # Firebase Spark 免費方案上線指南
├── .github/workflows/     # GitHub Actions 自動化腳本
└── requirements.txt       # 專案依賴清單
```

## v2.0 雲端情報儀表板升級亮點
- **網頁情報中心 (`web/`)**：提供分區卡片排版、英文原標題預覽、14 天歷史日報回溯，並內嵌即時能源／匯率／股市行情列（Brent、WTI、天然氣、DXY、USD/TWD、S&P 500、台股加權）。
- **Prompt 與 RSS 來源線上管理**：將 Prompt 與來源設定抽離至 Firestore，直接在網頁修改並支援歷史版本還原，**免改程式碼、免重跑 CI/CD**。
- **隨選題材探勘（On-Demand Rescan）**：每日 50+ 來源的原始 RSS 全量留存 14 天，可在網頁輸入臨時題材即時呼叫 Gemini 重篩。
- 詳細部署步驟請參閱 [`DEPLOYMENT.md`](DEPLOYMENT.md)。

---
*本專案僅供商業策略參考，不構成任何投資建議。*
