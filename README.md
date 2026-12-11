# News Collector 2.0 — AI 財經情報與台股即時看盤儀表板

> **零成本雲端架構（Firebase Spark + GitHub Actions + Cloudflare Worker），整合 AI 每日高信噪比國際財經簡報、全球主要指標、台股動態市值熱力圖與多股同步 K 線看盤室。**

![News Collector 2.0 Dashboard Preview](docs/dashboard_preview.png)

---

## 核心特色 (Key Features)

### 1. 即時市場資訊與台股產業熱力圖
- **全球主要指標（15 選自訂、支援桌面拖曳排序）**：涵蓋台股加權、台指期（含夜盤）、S&P 500、NASDAQ、道瓊、日經 225、布蘭特／WTI 原油、天然氣、黃金、VIX 恐慌指數、美元指數與美元／台幣匯率；支援 24H 滾動曲線與依交易所開收盤區間繪製之分時走勢。
- **台股動態市值熱力圖**：無間隙二層 Squarified Treemap，結合證交所／櫃買中心官方發行股數與盤中報價即時計算動態市值排序、11 階漲跌幅漸層配色與連續動態字級，懸浮即可查看當日走勢、市值、成交值與多週期績效。

### 2. 多股同步即時看盤室
- 支援上市（`.TW`）與上櫃（`.TWO`）自動辨識與官方中文簡稱解析，單頁提供 **2 / 3 / 4 / 5 欄**高密度無邊框排版、桌面拖曳排序與一鍵置頂。
- 一鍵全域切換 **當日分時走勢（含 VWAP 均價線）** 與 **技術分析 K 線（日K 3月 / 週K 1年 / 月K 3年）**，內建完整連續 `MA5 / MA10 / MA20`、`KD9`、`RSI14`、十字準心動態避讓查價，以及 FinMind 三大法人近 5 日買賣超籌碼。

### 3. AI 精選新聞日報與隨選題材探勘
- **平行抓取與 AI 降噪**：透過 `ThreadPoolExecutor` 平行抓取數十個國際與台灣財經新聞來源（RSS / 鉅亨網 JSON API），由 **Google Gemini (`gemini-3-flash-preview`)** 自動去重、分類、翻譯與評分，雜訊過濾率達 95%+。
- **隨選題材探勘（On-Demand Rescan）**：每日全量原始新聞留存 14 天，隨時可在網頁端輸入臨時關注題材重新篩選。
- **Prompt 與新聞來源線上管理**：支援多組 Profile、Prompt 版本歷史還原，以及新聞來源 **JSON 批次匯入／匯出**，修改即時寫入 Firestore、無須重新部署。

---

## 系統架構 (Zero-Cost Cloud Architecture)

```mermaid
flowchart LR
    subgraph Automation["GitHub Actions (免費排程 & CI/CD)"]
        CRON["平日 07:00 排程 / 手動觸發"] --> PY["Python Pipeline\n(RSS Fetcher + Gemini AI)"]
        PR["PR / Merge to main"] --> CD["Firebase Hosting\n& Rules 自動部署"]
    end

    subgraph Cloud["Firebase Spark (免費方案)"]
        FS[("Firestore Database\n日報 / 原始新聞 / Prompt / 來源")]
        AUTH["Firebase Auth\n(Google 單人白名單)"]
        HOST["Firebase Hosting\n(React + Vite + Tailwind)"]
    end

    subgraph Proxy["Cloudflare Worker (免費 CORS 代理)"]
        CF["market-proxy.js\n白名單轉發 6 大行情端點"]
    end

    PY -->|"寫入精選日報 & 原始新聞"| FS
    CD -->|"部署靜態前端 & 安全規則"| HOST
    HOST <-->|"登入驗證 & 讀寫設定"| AUTH
    HOST <-->|"讀取日報 / 線上編修"| FS
    HOST <-->|"即時指標 / 熱力圖 / K線 / 籌碼"| CF
```

---

## 技術棧 (Tech Stack)
- **前端儀表板**：React 19, TypeScript, Vite 6, Tailwind CSS 4, Lucide Icons
- **後端爬蟲與 AI**：Python 3.12, `google-genai` (`gemini-3-flash-preview`), `feedparser`, `firebase-admin`, `pytest`
- **雲端與自動化**：Firebase Hosting / Firestore / Auth (Spark 免費方案)、GitHub Actions (CI/CD + 每日排程)、Cloudflare Workers (免費行情 CORS 代理)
- **行情與籌碼資料源**：Yahoo Finance Chart API、台灣證交所 MIS / OpenAPI、櫃買中心 OpenAPI、鉅亨網 API、FinMind API

---

## 快速開始 (Local Development)

### 1. 後端 Python 測試
```bash
pip install -r requirements.txt pytest
python -m pytest -v tests/
```
*(本機開發可於 `.env` 填入 `GEMINI_API_KEY`，並透過 gitignored 的 `config/private_prompt.py` 與 `config/private_sources.py` 覆寫私人設定。)*

### 2. 前端儀表板開發（免設定即可啟動 Demo 預覽模式）
```bash
cd web
npm install
npm run dev
```
- 未建立 `web/.env.local` 時，自動進入免登入 **Demo 預覽模式**。
- 欲連接自己的 Firebase 專案與部署上線，請參閱 [`DEPLOYMENT.md`](DEPLOYMENT.md) 與 [`cloudflare-worker/market-proxy.js`](cloudflare-worker/market-proxy.js)。

---

## 專案結構 (Project Structure)
```text
.
├── main.py                         # 爬蟲與 AI 精選主流程入口
├── config/
│   ├── settings.py                 # 模型與全域設定
│   └── sources.py                  # 公開預設來源範本（支援 private_sources.py 覆寫）
├── modules/
│   ├── rss_fetcher.py              # 多執行緒 RSS / API 抓取與健康診斷
│   ├── ai_processor.py             # Gemini API 結構化篩選與翻譯
│   └── storage.py                  # Firestore 雲端儲存與本地 JSON Fallback
├── web/                            # React + Vite + Tailwind 前端儀表板
├── cloudflare-worker/
│   └── market-proxy.js             # 免費 Cloudflare Worker 即時行情 CORS 代理
├── tests/                          # Pytest 自動化單元測試
├── firebase.json                   # Firebase Hosting & Firestore 設定
├── firestore.rules                 # 單人白名單存取規則範本（由 CI 注入 OWNER_EMAIL）
├── DEPLOYMENT.md                   # Firebase Spark 免費方案部署指南
└── .github/workflows/
    ├── daily_run.yml               # 平日 07:00 自動日報排程與手動觸發
    └── deploy_web.yml              # PR 7 天預覽 + main 自動上線 CI/CD
```

---

*本專案僅供資訊彙整與研究參考，不構成任何投資建議。*
