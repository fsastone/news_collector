import { useCallback, useEffect, useState } from "react";
import type { User } from "firebase/auth";
import {
  CandlestickChart,
  Compass,
  Globe,
  Loader2,
  LogIn,
  LogOut,
  Newspaper,
  Sliders,
} from "lucide-react";
import {
  fetchActiveConfig,
  fetchProfiles,
  fetchRecentBriefings,
  fetchSources,
  isFirebaseConfigured,
  loginWithGoogle,
  logoutUser,
  subscribeAuth,
} from "./lib/firebase";
import { DashboardPage } from "./pages/DashboardPage";
import { PromptStudioPage } from "./pages/PromptStudioPage";
import { StockWatchlistPage } from "./pages/StockWatchlistPage";
import { TopicExplorerPage } from "./pages/TopicExplorerPage";
import type {
  ActiveConfig,
  DailyBriefing,
  PromptProfile,
  RssSourceItem,
} from "./types";

type ActiveTab = "dashboard" | "watchlist" | "explorer" | "studio";

export function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(!isFirebaseConfigured);
  const [activeTab, setActiveTab] = useState<ActiveTab>("dashboard");
  const [pendingWatchStock, setPendingWatchStock] = useState<{
    code: string;
    name: string;
  } | null>(null);

  const [loadingData, setLoadingData] = useState(true);
  const [briefings, setBriefings] = useState<DailyBriefing[]>([]);
  const [selectedDate, setSelectedDate] = useState<string>("");
  const [activeConfig, setActiveConfig] = useState<ActiveConfig | null>(null);
  const [profiles, setProfiles] = useState<PromptProfile[]>([]);
  const [sources, setSources] = useState<RssSourceItem[]>([]);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    const unsub = subscribeAuth((u) => {
      setUser(u);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  const loadAllData = useCallback(async () => {
    if (isFirebaseConfigured && !user) {
      setLoadingData(false);
      return;
    }
    setLoadingData(true);
    try {
      const [bList, cfg, profs, srcs] = await Promise.all([
        fetchRecentBriefings(14),
        fetchActiveConfig(),
        fetchProfiles(),
        fetchSources(),
      ]);
      setBriefings(bList);
      setActiveConfig(cfg);
      setProfiles(profs);
      setSources(srcs);

      const urlDate = new URLSearchParams(window.location.search).get("date");
      if (urlDate && bList.some((b) => b.date === urlDate)) {
        setSelectedDate(urlDate);
      } else if (bList.length > 0 && !selectedDate) {
        setSelectedDate(bList[0].date);
      }
    } catch (err) {
      setAuthError(
        err instanceof Error
          ? `資料讀取失敗（請確認登入 Email 是否符合 firestore.rules 白名單）：${err.message}`
          : "資料讀取失敗"
      );
    } finally {
      setLoadingData(false);
    }
  }, [user, selectedDate]);

  useEffect(() => {
    if (authReady) {
      void loadAllData();
    }
  }, [authReady, user, loadAllData]);

  async function handleLogin() {
    setAuthError(null);
    try {
      await loginWithGoogle();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : "Google 登入失敗");
    }
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      {/* Top Navigation */}
      <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-slate-950/90 backdrop-blur">
        <div className="mx-auto flex max-w-[1760px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400 ring-1 ring-amber-500/30">
              <Globe className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-sm font-bold tracking-tight text-white sm:text-base">
                News Collector 2.0
              </h1>
              <p className="text-[11px] text-slate-400">
                國際貿易與石化產業 AI 情報中心
              </p>
            </div>
          </div>

          {/* Tabs */}
          <nav className="flex flex-wrap items-center gap-1 rounded-xl border border-slate-800 bg-slate-900/80 p-1">
            <button
              type="button"
              onClick={() => setActiveTab("dashboard")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                activeTab === "dashboard"
                  ? "bg-amber-500 text-slate-950 shadow"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              <Newspaper className="h-3.5 w-3.5" />
              每日情報
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("watchlist")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                activeTab === "watchlist"
                  ? "bg-amber-500 text-slate-950 shadow"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              <CandlestickChart className="h-3.5 w-3.5" />
              個股看盤
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("explorer")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                activeTab === "explorer"
                  ? "bg-amber-500 text-slate-950 shadow"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              <Compass className="h-3.5 w-3.5" />
              隨選題材探勘
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("studio")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                activeTab === "studio"
                  ? "bg-amber-500 text-slate-950 shadow"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              <Sliders className="h-3.5 w-3.5" />
              Prompt 與來源
            </button>
          </nav>

          {/* Auth / Mode Pill */}
          <div className="flex items-center gap-2">
            {!isFirebaseConfigured ? (
              <span className="rounded-full border border-amber-500/40 bg-amber-500/10 px-3 py-1 text-xs font-medium text-amber-300">
                Demo 預覽模式
              </span>
            ) : user ? (
              <div className="flex items-center gap-2">
                <span className="hidden text-xs text-slate-400 sm:inline">
                  {user.email}
                </span>
                <button
                  type="button"
                  onClick={() => void logoutUser()}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-300 hover:bg-slate-800"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  登出
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => void handleLogin()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-amber-400"
              >
                <LogIn className="h-3.5 w-3.5" />
                Google 登入
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-[1760px] px-4 py-6 sm:px-6">
        {authError && (
          <div className="mb-5 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs text-rose-300">
            {authError}
          </div>
        )}

        {isFirebaseConfigured && !user && authReady ? (
          <div className="mx-auto mt-12 max-w-md rounded-2xl border border-slate-800 bg-slate-900/80 p-8 text-center">
            <Globe className="mx-auto mb-4 h-12 w-12 text-amber-400" />
            <h2 className="text-xl font-bold text-white">個人情報中心登入</h2>
            <p className="mt-2 text-sm text-slate-400">
              本系統受單人白名單安全規則保護，請使用授權的 Google 帳號登入以檢視每日情報、管理 Prompt 與使用隨選重篩。
            </p>
            <button
              type="button"
              onClick={() => void handleLogin()}
              className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-5 py-3 text-sm font-semibold text-slate-950 transition hover:bg-amber-400"
            >
              <LogIn className="h-4 w-4" />
              使用 Google 帳號登入
            </button>
          </div>
        ) : loadingData ? (
          <div className="flex items-center justify-center py-24 text-slate-400">
            <Loader2 className="mr-2 h-5 w-5 animate-spin text-amber-400" />
            載入情報資料中...
          </div>
        ) : (
          <>
            {activeTab === "dashboard" && (
              <DashboardPage
                briefings={briefings}
                selectedDate={selectedDate}
                onSelectDate={setSelectedDate}
                onSelectStockForWatchlist={(code, name) => {
                  setPendingWatchStock({ code, name });
                  setActiveTab("watchlist");
                }}
              />
            )}
            {activeTab === "watchlist" && (
              <StockWatchlistPage
                externalStockToAdd={pendingWatchStock}
                onExternalStockHandled={() => setPendingWatchStock(null)}
              />
            )}
            {activeTab === "explorer" && (
              <TopicExplorerPage
                profiles={profiles}
                defaultModelName={activeConfig?.model_name || "gemini-3-flash-preview"}
                onGoToSettings={() => setActiveTab("studio")}
              />
            )}
            {activeTab === "studio" && activeConfig && (
              <PromptStudioPage
                activeConfig={activeConfig}
                profiles={profiles}
                sources={sources}
                onDataUpdated={loadAllData}
              />
            )}
          </>
        )}
      </main>
    </div>
  );
}

export default App;
