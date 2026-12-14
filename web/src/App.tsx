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
  RssDiagnosticsReport,
  RssSourceItem,
} from "./types";

type ActiveTab = "dashboard" | "watchlist" | "explorer" | "studio";

const IS_LOCAL_DEV_TEST_MODE = !isFirebaseConfigured && import.meta.env.DEV;

function mergeBriefingsByDate(
  primary: DailyBriefing[],
  fallback: DailyBriefing[]
): DailyBriefing[] {
  const byDate = new Map<string, DailyBriefing>();
  for (const b of fallback) {
    if (b?.date) byDate.set(b.date, b);
  }
  for (const b of primary) {
    if (b?.date) byDate.set(b.date, b);
  }
  return Array.from(byDate.values()).sort((a, b) =>
    b.date.localeCompare(a.date)
  );
}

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
  const [rssDiagnostics, setRssDiagnostics] =
    useState<RssDiagnosticsReport | null>(null);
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

  const loadAllData = useCallback(async (options?: { selectLatest?: boolean }) => {
    if (isFirebaseConfigured && !user) {
      setLoadingData(false);
      return;
    }
    setLoadingData(true);
    try {
      const [bList, cfg, profs, srcs] = await Promise.all([
        fetchRecentBriefings(90),
        fetchActiveConfig(),
        fetchProfiles(),
        fetchSources(),
      ]);

      let mergedBriefings = mergeBriefingsByDate(bList, []);

      // 本地測試階段自動讀取 ../data/daily_briefings 與 rss_diagnostics（上線 Firebase 後自動關閉）
      if (IS_LOCAL_DEV_TEST_MODE) {
        try {
          const localRes = await fetch("/api/local-dev/briefings");
          if (localRes.ok) {
            const localJson = (await localRes.json()) as {
              briefings?: DailyBriefing[];
              diagnostics?: RssDiagnosticsReport | null;
            };
            if (Array.isArray(localJson.briefings) && localJson.briefings.length > 0) {
              mergedBriefings = mergeBriefingsByDate(localJson.briefings, bList);
            }
            if (localJson.diagnostics) {
              setRssDiagnostics(localJson.diagnostics);
            }
          }
        } catch {
          // ignore if bridge unavailable
        }
      }

      setBriefings(mergedBriefings);
      setActiveConfig(cfg);
      setProfiles(profs);
      setSources(srcs);

      const todayTw = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Taipei",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(new Date());

      if (options?.selectLatest && mergedBriefings.length > 0) {
        const todayItem = mergedBriefings.find((b) => b.date === todayTw);
        setSelectedDate(todayItem ? todayItem.date : mergedBriefings[0].date);
      } else {
        const urlDate = new URLSearchParams(window.location.search).get("date");
        if (urlDate && mergedBriefings.some((b) => b.date === urlDate)) {
          setSelectedDate(urlDate);
        } else if (mergedBriefings.length > 0) {
          setSelectedDate((prev) => prev || mergedBriefings[0].date);
        }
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
  }, [user]);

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
      <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-slate-950/95 backdrop-blur">
        <div className="flex w-full flex-wrap items-center justify-between gap-2 px-2.5 py-1.5 sm:px-3">
          <div className="order-1 flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-500/15 text-amber-400 ring-1 ring-amber-500/30">
              <Globe className="h-4 w-4" />
            </div>
            <div className="flex items-baseline gap-2">
              <h1 className="text-sm font-bold tracking-tight text-white">
                News Collector 2.0
              </h1>
              <p className="hidden text-[11px] text-slate-400 md:inline">
                AI 財經與市場情報儀表板
              </p>
            </div>
          </div>

          {/* Auth / Mode Pill（手機版置於右上角與標題同行，避免貼近分頁按鈕誤觸） */}
          <div className="order-2 flex items-center gap-2 md:order-3">
            {!isFirebaseConfigured ? (
              <span className="rounded-full border border-amber-500/40 bg-amber-500/10 px-2.5 py-0.5 text-xs font-medium text-amber-300">
                Demo 預覽模式
              </span>
            ) : user ? (
              <div className="flex items-center gap-2">
                <span className="hidden text-xs text-slate-400 lg:inline">
                  {user.email}
                </span>
                <button
                  type="button"
                  onClick={() => void logoutUser()}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-slate-300 hover:bg-slate-800"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  登出
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => void handleLogin()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-2.5 py-1 text-xs font-semibold text-slate-950 hover:bg-amber-400"
              >
                <LogIn className="h-3.5 w-3.5" />
                Google 登入
              </button>
            )}
          </div>

          {/* Tabs */}
          <nav className="order-3 flex w-full items-center justify-between gap-1 overflow-x-auto rounded-lg border border-slate-800/80 bg-slate-900/80 p-0.5 md:order-2 md:w-auto md:justify-start">
            <button
              type="button"
              onClick={() => setActiveTab("dashboard")}
              className={`inline-flex flex-1 items-center justify-center gap-1 whitespace-nowrap rounded-md px-2 py-1 text-xs font-medium transition md:flex-none md:px-2.5 ${
                activeTab === "dashboard"
                  ? "bg-amber-500 text-slate-950 shadow"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              <Newspaper className="h-3.5 w-3.5 shrink-0" />
              每日情報
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("watchlist")}
              className={`inline-flex flex-1 items-center justify-center gap-1 whitespace-nowrap rounded-md px-2 py-1 text-xs font-medium transition md:flex-none md:px-2.5 ${
                activeTab === "watchlist"
                  ? "bg-amber-500 text-slate-950 shadow"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              <CandlestickChart className="h-3.5 w-3.5 shrink-0" />
              個股看盤
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("explorer")}
              className={`inline-flex flex-1 items-center justify-center gap-1 whitespace-nowrap rounded-md px-2 py-1 text-xs font-medium transition md:flex-none md:px-2.5 ${
                activeTab === "explorer"
                  ? "bg-amber-500 text-slate-950 shadow"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              <Compass className="h-3.5 w-3.5 shrink-0" />
              隨選探勘
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("studio")}
              className={`inline-flex flex-1 items-center justify-center gap-1 whitespace-nowrap rounded-md px-2 py-1 text-xs font-medium transition md:flex-none md:px-2.5 ${
                activeTab === "studio"
                  ? "bg-amber-500 text-slate-950 shadow"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              <Sliders className="h-3.5 w-3.5 shrink-0" />
              Prompt
            </button>
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main className="w-full px-2 py-2 sm:px-3">
        {authError && (
          <div className="mb-3 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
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
                onRefreshBriefings={loadAllData}
                isLocalDevTestMode={IS_LOCAL_DEV_TEST_MODE}
                rssDiagnostics={rssDiagnostics}
                onLocalPipelineFinished={(newBriefings, newDiagnostics) => {
                  if (newBriefings.length > 0) {
                    setBriefings((prev) =>
                      mergeBriefingsByDate(newBriefings, prev)
                    );
                    setSelectedDate(newBriefings[0].date);
                  }
                  if (newDiagnostics) {
                    setRssDiagnostics(newDiagnostics);
                  }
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
