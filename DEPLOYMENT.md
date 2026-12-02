# News Collector 2.0 部署與上線指南（Firebase Spark 免費方案）

本指南協助你在 **約 10 分鐘內** 完成 Firebase 設定與上線，全程可使用 **完全免費、免綁信用卡的 Spark 方案**。

---

## 步驟 1：建立 Firebase 專案（約 3 分鐘）

1. 前往 [Firebase Console](https://console.firebase.google.com/)，點擊 **Add project** 建立新專案（例如 `my-news-collector`）。
2. 在左側選單依序啟用以下三個服務：
   - **Authentication（驗證）** → 點擊 Get started → 啟用 **Google** 登入提供者。
   - **Firestore Database** → 建立資料庫 → 選擇 **Production mode** → 區域選 `asia-east1 (Taiwan)` 或 `asia-northeast1 (Tokyo)`。
   - **Hosting** → 點擊 Get started 完成初始化。

---

## 步驟 2：設定單人白名單安全規則

1. 開啟專案根目錄的 [`firestore.rules`](firestore.rules)。
2. 將 `YOUR_EMAIL@gmail.com` 改為**你自己登入 Google 的 Email**：
   ```javascript
   && request.auth.token.email == "你的帳號@gmail.com"
   ```
3. 複製 `.firebaserc.example` 為 `.firebaserc`，並填入你的 Firebase Project ID：
   ```bash
   cp .firebaserc.example .firebaserc
   ```

---

## 步驟 3：取得後端 Service Account 金鑰並填入 GitHub Secrets

1. 在 Firebase Console 左上角齒輪 → **Project settings（專案設定）** → **Service accounts（服務帳戶）** → 點擊 **Generate new private key** 下載 JSON 檔案（**請勿上傳至 GitHub**）。
2. 前往你的 GitHub Repository → **Settings → Secrets and variables → Actions**：
   - 新增 Secret `FIREBASE_SERVICE_ACCOUNT_JSON`：貼上剛才下載的整份 JSON 內容。
   - 新增 Secret `WEB_APP_URL`：填入你的 Firebase Hosting 網址（例如 `https://my-news-collector.web.app`）。
   - *(選填)* 若未來想關閉原本的 `.txt` 附件、只收精簡頭條與網頁按鈕，在 **Variables** 新增 `SEND_TELEGRAM_FILE` 並設為 `false`。

---

## 步驟 4：初始化預設 Prompt 與 RSS 來源至 Firestore

在本機設定好環境變數 `GOOGLE_APPLICATION_CREDENTIALS=/path/to/service-account.json` 後，執行一次同步指令：

```bash
pip install -r requirements.txt
python main.py --sync-defaults
```

此指令會自動將原本程式碼中的預設 Prompt 與 50+ 個 RSS 來源匯入 Firestore；之後你可以直接在網頁後台自由修改，不再需要動程式碼或重跑 CI/CD！

---

## 步驟 5：建置並部署 Web 情報儀表板

1. 在 Firebase Console → **Project settings → General → Your apps**，點擊 `</>` 新增一個 Web App，複製 `firebaseConfig` 參數。
2. 複製 `web/.env.example` 為 `web/.env.local` 並填入上述 6 個參數。
3. 建置並部署至 Firebase Hosting：
   ```bash
   cd web
   npm install
   npm run build
   cd ..
   npx firebase-tools login
   npx firebase-tools deploy --only hosting,firestore:rules
   ```

---

## 步驟 6：測試完整流程

1. 前往 GitHub Repository → **Actions → Daily News Bot → Run workflow** 手動觸發一次排程。
2. 確認 Telegram 收到精簡頭條與「📊 開啟完整情報儀表板與股市看板」按鈕。
3. 點擊按鈕並以你的 Google 帳號登入網頁，即可開始使用：
   - **每日情報**：檢視分區日報、原文標題預覽與即時能源／股市行情。
   - **隨選題材探勘**：至「Prompt 與來源」頁填入你本機專用的 Gemini API Key（僅存於瀏覽器 `localStorage`），即可對當日 500+ 原始 RSS 隨時換題材重篩。
   - **Prompt 與來源**：線上微調 Prompt（附歷史版本還原）與開關 RSS 來源。
