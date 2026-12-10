import { useMemo, useState } from "react";
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  ExternalLink,
  Loader2,
  Newspaper,
  Radio,
  RefreshCw,
  Sparkles,
  XCircle,
} from "lucide-react";
import { BriefingCard } from "../components/BriefingCard";
import { LiveMarketSection } from "../components/LiveMarketSection";
import type { DailyBriefing, RssDiagnosticsReport } from "../types";

const DAILY_WORKFLOW_URL =
  "https://github.com/fsastone/news_collector/actions/workflows/daily_run.yml";

interface DashboardPageProps {
  briefings: DailyBriefing[];
  selectedDate: string;
  onSelectDate: (date: string) => void;
  onSelectStockForWatchlist?: (code: string, name: string) => void;
  onRefreshBriefings?: () => Promise<void>;
  isLocalDevTestMode?: boolean;
  rssDiagnostics?: RssDiagnosticsReport | null;
  onLocalPipelineFinished?: (
    newBriefings: DailyBriefing[],
    newDiagnostics: RssDiagnosticsReport | null
  ) => void;
}

export function DashboardPage({
  briefings,
  selectedDate,
  onSelectDate,
  onSelectStockForWatchlist,
  onRefreshBriefings,
  isLocalDevTestMode = false,
  rssDiagnostics = null,
  onLocalPipelineFinished,
}: DashboardPageProps) {
  const [reloadingBriefings, setReloadingBriefings] = useState(false);
  const [runningMode, setRunningMode] = useState<
    "full" | "fetch_only" | "ai_only" | null
  >(null);
  const [confirmSplit, setConfirmSplit] = useState(false);
  const [runMessage, setRunMessage] = useState<{
    type: "ok" | "error";
    text: string;
    logs?: string;
  } | null>(null);
  const [showLogs, setShowLogs] = useState(false);
  const [diagFilter, setDiagFilter] = useState<"all" | "error" | "empty">("all");
  const [diagExpanded, setDiagExpanded] = useState(true);

  const recentRssMinutes = useMemo(() => {
    if (!rssDiagnostics?.generated_at) return null;
    const ts = Date.parse(rssDiagnostics.generated_at);
    if (!Number.isFinite(ts)) return null;
    const diffMin = Math.floor((Date.now() - ts) / 60_000);
    return diffMin >= 0 && diffMin < 60 ? diffMin : null;
  }, [rssDiagnostics]);

  // 嚴格依 date 去重並由新到舊排序，保證下拉選單絕不出現重複日期
  const uniqueBriefings = useMemo(() => {
    const byDate = new Map<string, DailyBriefing>();
    for (const b of briefings) {
      if (!byDate.has(b.date)) {
        byDate.set(b.date, b);
      }
    }
    return Array.from(byDate.values()).sort((a, b) =>
      b.date.localeCompare(a.date)
    );
  }, [briefings]);

  const currentBriefing = useMemo(() => {
    return (
      uniqueBriefings.find((b) => b.date === selectedDate) ||
      uniqueBriefings[0] ||
      null
    );
  }, [uniqueBriefings, selectedDate]);

  const sortedItems = useMemo(() => {
    if (!currentBriefing) return [];
    return [...currentBriefing.items].sort(
      (a, b) =>
        b.importance_score - a.importance_score ||
        b.date.localeCompare(a.date)
    );
  }, [currentBriefing]);

  const noiseReduction =
    currentBriefing && currentBriefing.raw_total_count > 0
      ? Math.max(
          0,
          Math.round(
            (1 -
              currentBriefing.selected_count /
                currentBriefing.raw_total_count) *
              100
          )
        )
      : null;

  async function handleRunLocalPipeline(mode: "full" | "fetch_only" | "ai_only") {
    setConfirmSplit(false);
    setRunningMode(mode);
    setRunMessage(null);
    setShowLogs(false);
    try {
      const res = await fetch("/api/local-dev/run-pipeline", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode }),
      });
      const data = await res.json();
      if (Array.isArray(data.briefings) || data.diagnostics) {
        onLocalPipelineFinished?.(
          Array.isArray(data.briefings) ? data.briefings : [],
          data.diagnostics ?? null
        );
      }
      if (!data.ok) {
        const hint =
          typeof data.logs === "string" && data.logs.includes("未讀取到 GEMINI_API_KEY")
            ? "未偵測到 GEMINI_API_KEY：請在專案根目錄建立 .env 檔並填入 GEMINI_API_KEY=你的金鑰（或改按「僅測 RSS 來源」）。"
            : data.error || `執行失敗 (exit code ${data.exitCode})，請點右側檢視詳細日誌。`;
        setRunMessage({
          type: "error",
          text: hint,
          logs: typeof data.logs === "string" ? data.logs : undefined,
        });
      } else {
        setRunMessage({
          type: "ok",
          text:
            mode === "full"
              ? "RSS 抓取與 AI 精選測試完成！當日資料已原地覆寫更新（不重複產生日期）。"
              : mode === "ai_only"
                ? "已直接沿用最近一次抓取的 RSS 資料完成 AI 精選！當日日報已更新。"
                : "RSS 來源健康檢查完成！請見下方各來源連線狀態表。",
          logs: typeof data.logs === "string" ? data.logs : undefined,
        });
        if (mode !== "ai_only") setDiagExpanded(true);
      }
    } catch (err) {
      setRunMessage({
        type: "error",
        text:
          err instanceof Error
            ? `無法連線至本地測試橋接服務：${err.message}`
            : "執行失敗",
      });
    } finally {
      setRunningMode(null);
    }
  }

  function handleClickAiRefreshButton() {
    if (recentRssMinutes !== null) {
      setConfirmSplit(true);
    } else {
      void handleRunLocalPipeline("full");
    }
  }

  const filteredDiagnostics = useMemo(() => {
    if (!rssDiagnostics) return [];
    const list = rssDiagnostics.sources ?? [];
    if (diagFilter === "error") return list.filter((s) => s.status === "error");
    if (diagFilter === "empty") return list.filter((s) => s.status === "empty");
    return list;
  }, [rssDiagnostics, diagFilter]);

  return (
    <div className="space-y-4">
      {/* 區塊一：即時市場資訊（主要指標 ChartQ + 台股產業熱力圖） */}
      <LiveMarketSection onSelectStockForWatchlist={onSelectStockForWatchlist} />

      {/* 區塊二：非即時資訊（每日 AI 精選 RSS / API 新聞日報） */}
      <section className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/70 pb-2">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/35 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-amber-300">
              <Clock className="h-3 w-3" />
              非即時・每日定時彙整
            </span>
            <h2 className="text-base font-bold text-white sm:text-lg">
              AI 精選新聞日報
            </h2>
            {currentBriefing && (
              <span className="rounded-md bg-slate-800/80 px-2 py-0.5 text-xs font-medium text-slate-300">
                共 {sortedItems.length} 則
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* 僅本地測試模式顯示的手動測試按鈕（部署 Firebase 後自動隱藏） */}
            {isLocalDevTestMode && (
              <>
                <button
                  type="button"
                  disabled={runningMode !== null}
                  onClick={() => void handleRunLocalPipeline("fetch_only")}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-200 transition hover:border-sky-500/60 hover:text-sky-300 disabled:opacity-50"
                >
                  {runningMode === "fetch_only" ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-sky-400" />
                  ) : (
                    <Radio className="h-3.5 w-3.5 text-sky-400" />
                  )}
                  {runningMode === "fetch_only" ? "更新 RSS 中..." : "更新 RSS 來源"}
                </button>
                {confirmSplit && runningMode === null ? (
                  <div
                    title={`距上次抓取 RSS 僅 ${recentRssMinutes} 分鐘，請選擇執行方式`}
                    className="inline-flex items-center overflow-hidden rounded-lg border border-amber-500/60 bg-slate-900 text-xs"
                  >
                    <button
                      type="button"
                      onClick={() => void handleRunLocalPipeline("full")}
                      className="px-2.5 py-1.5 font-semibold text-amber-300 transition hover:bg-amber-500/20"
                    >
                      完整更新
                    </button>
                    <span className="h-4 w-px bg-amber-500/35" />
                    <button
                      type="button"
                      onClick={() => void handleRunLocalPipeline("ai_only")}
                      className="bg-amber-500/15 px-2.5 py-1.5 font-semibold text-amber-200 transition hover:bg-amber-500/30"
                    >
                      僅 AI 精選
                    </button>
                    <span className="h-4 w-px bg-amber-500/35" />
                    <button
                      type="button"
                      onClick={() => setConfirmSplit(false)}
                      title="取消"
                      className="px-1.5 py-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
                    >
                      ×
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={runningMode !== null}
                    onClick={handleClickAiRefreshButton}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/50 bg-amber-500/15 px-3 py-1.5 text-xs font-semibold text-amber-300 transition hover:bg-amber-500/25 disabled:opacity-50"
                  >
                    {runningMode === "full" || runningMode === "ai_only" ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="h-3.5 w-3.5" />
                    )}
                    {runningMode === "full"
                      ? "抓取並 AI 精選中..."
                      : runningMode === "ai_only"
                        ? "AI 精選分析中..."
                        : "手動更新 RSS + AI 精選"}
                  </button>
                )}
              </>
            )}

            {/* 正式站（Firebase Hosting）：保留手動更新 AI 日報按鈕（開啟 GitHub Actions 一鍵執行）與重新載入按鈕 */}
            {!isLocalDevTestMode && (
              <>
                <a
                  href={DAILY_WORKFLOW_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  title="開啟 GitHub Actions 手動觸發最新 RSS 抓取與 AI 精選日報"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/50 bg-amber-500/15 px-3 py-1.5 text-xs font-semibold text-amber-300 transition hover:bg-amber-500/25"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  手動更新 AI 日報
                  <ExternalLink className="h-3 w-3 opacity-75" />
                </a>
                {onRefreshBriefings && (
                  <button
                    type="button"
                    disabled={reloadingBriefings}
                    onClick={() => {
                      setReloadingBriefings(true);
                      void onRefreshBriefings().finally(() =>
                        setReloadingBriefings(false)
                      );
                    }}
                    title="從雲端重新載入最新日報"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-slate-800 disabled:opacity-50"
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 ${
                        reloadingBriefings ? "animate-spin text-amber-400" : ""
                      }`}
                    />
                    重新載入
                  </button>
                )}
              </>
            )}

            {currentBriefing && (
              <div className="relative">
                <Calendar className="pointer-events-none absolute left-2.5 top-2 h-4 w-4 text-slate-400" />
                <select
                  value={currentBriefing.date}
                  onChange={(e) => onSelectDate(e.target.value)}
                  aria-label="選擇日報日期"
                  className="rounded-lg border border-slate-700 bg-slate-900 py-1.5 pl-8 pr-3 text-xs font-medium text-slate-100 focus:border-amber-400 focus:outline-none"
                >
                  {uniqueBriefings.map((b) => (
                    <option key={b.date} value={b.date}>
                      {b.date}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        </div>

        {/* 本地測試執行結果訊息（含詳細錯誤日誌展開） */}
        {runMessage && (
          <div
            className={`space-y-2 rounded-xl border px-3.5 py-2.5 text-xs ${
              runMessage.type === "ok"
                ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-200"
                : "border-rose-500/40 bg-rose-500/10 text-rose-200"
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="break-all">{runMessage.text}</span>
              <div className="flex items-center gap-3">
                {runMessage.logs && (
                  <button
                    type="button"
                    onClick={() => setShowLogs((v) => !v)}
                    className="text-[11px] underline opacity-85 hover:opacity-100"
                  >
                    {showLogs ? "隱藏詳細日誌" : "檢視詳細日誌"}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setRunMessage(null)}
                  className="text-[11px] opacity-75 hover:opacity-100"
                >
                  關閉
                </button>
              </div>
            </div>
            {showLogs && runMessage.logs && (
              <pre className="max-h-56 overflow-auto rounded-lg bg-slate-950/90 p-2.5 font-mono text-[11px] leading-relaxed text-slate-300">
                {runMessage.logs}
              </pre>
            )}
          </div>
        )}

        {!currentBriefing ? (
          <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-12 text-center">
            <Newspaper className="mx-auto mb-3 h-10 w-10 text-slate-600" />
            <h3 className="text-base font-semibold text-slate-200">
              尚無每日情報資料
            </h3>
            <p className="mt-1 text-sm text-slate-400">
              請點擊上方「手動更新 RSS + AI 精選」或執行 <code>python main.py</code>。
            </p>
          </div>
        ) : sortedItems.length === 0 ? (
          <div className="rounded-xl border border-slate-800 bg-slate-900/40 p-10 text-center text-sm text-slate-400">
            當日尚無精選新聞。
          </div>
        ) : (
          <>
            <div className="divide-y divide-slate-800/80 overflow-hidden rounded-xl border border-slate-800/90 bg-slate-950/40">
              {sortedItems.map((item) => (
                <BriefingCard
                  key={`${item.original_id}-${item.title_cn}`}
                  item={item}
                />
              ))}
            </div>

            {/* 工程端統計摘要：縮小收納於日報區底部 */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800/60 bg-slate-900/30 px-3.5 py-2 text-[11px] text-slate-500">
              <span>
                系統統計：精選 {currentBriefing.selected_count} / 原始{" "}
                {currentBriefing.raw_total_count || "—"} 則
                {noiseReduction !== null ? `（雜訊過濾率 ${noiseReduction}%）` : ""}
              </span>
              <span>
                {currentBriefing.stats} · 模型：{currentBriefing.model_name}
              </span>
            </div>
          </>
        )}

        {/* 測試期專用：RSS / API 來源健康檢查面板（上線 Firebase 後自動關閉） */}
        {isLocalDevTestMode && rssDiagnostics && (
          <div className="rounded-2xl border border-slate-800/90 bg-slate-900/45 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setDiagExpanded((v) => !v)}
                className="flex items-center gap-2 text-left"
              >
                <span className="rounded-full border border-sky-500/40 bg-sky-500/10 px-2 py-0.5 text-[10px] font-semibold text-sky-300">
                  測試期專用
                </span>
                <span className="text-sm font-bold text-white">
                  RSS / API 來源健康狀態（{rssDiagnostics.date}）
                </span>
                {diagExpanded ? (
                  <ChevronUp className="h-4 w-4 text-slate-400" />
                ) : (
                  <ChevronDown className="h-4 w-4 text-slate-400" />
                )}
              </button>

              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/15 px-2 py-0.5 font-mono text-emerald-300">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  正常 {rssDiagnostics.summary.ok}
                </span>
                <span className="inline-flex items-center gap-1 rounded-md bg-amber-500/15 px-2 py-0.5 font-mono text-amber-300">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  24h無新文 {rssDiagnostics.summary.empty}
                </span>
                <span className="inline-flex items-center gap-1 rounded-md bg-rose-500/15 px-2 py-0.5 font-mono text-rose-300">
                  <XCircle className="h-3.5 w-3.5" />
                  損壞/失敗 {rssDiagnostics.summary.error}
                </span>
                <span className="text-[11px] text-slate-500">
                  共抓得 {rssDiagnostics.summary.total_kept} 則
                </span>
              </div>
            </div>

            {diagExpanded && (
              <div className="mt-3 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    {(
                      [
                        ["all", `全部 (${rssDiagnostics.summary.total})`],
                        ["error", `僅看損壞/失敗 (${rssDiagnostics.summary.error})`],
                        ["empty", `僅看 24h 無新文 (${rssDiagnostics.summary.empty})`],
                      ] as const
                    ).map(([key, label]) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setDiagFilter(key)}
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-medium transition ${
                          diagFilter === key
                            ? "bg-slate-700 text-white"
                            : "bg-slate-900 text-slate-400 hover:text-slate-200"
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    disabled={runningMode !== null}
                    onClick={() => void handleRunLocalPipeline("fetch_only")}
                    className="inline-flex items-center gap-1 text-[11px] text-sky-400 hover:text-sky-300 disabled:opacity-50"
                  >
                    <RefreshCw className="h-3 w-3" />
                    重新檢測來源
                  </button>
                </div>

                <div className="max-h-72 overflow-y-auto rounded-xl border border-slate-800 bg-slate-950/70">
                  <table className="w-full text-left text-xs">
                    <thead className="sticky top-0 bg-slate-900/95 text-[11px] text-slate-400">
                      <tr>
                        <th className="px-3 py-2">狀態</th>
                        <th className="px-3 py-2">來源名稱</th>
                        <th className="px-3 py-2">地區</th>
                        <th className="px-3 py-2">原始 → 24h → 保留</th>
                        <th className="px-3 py-2">耗時</th>
                        <th className="px-3 py-2">備註 / 錯誤訊息</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/70">
                      {filteredDiagnostics.map((src) => (
                        <tr
                          key={`${src.region}-${src.name}`}
                          className="hover:bg-slate-900/50"
                        >
                          <td className="whitespace-nowrap px-3 py-1.5">
                            {src.status === "ok" ? (
                              <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                                正常
                              </span>
                            ) : src.status === "empty" ? (
                              <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300">
                                無新文
                              </span>
                            ) : (
                              <span className="rounded bg-rose-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-rose-300">
                                失敗
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-1.5 font-medium text-slate-200">
                            {src.name}
                          </td>
                          <td className="whitespace-nowrap px-3 py-1.5 text-slate-400">
                            {src.region}
                          </td>
                          <td className="whitespace-nowrap px-3 py-1.5 font-mono text-[11px] text-slate-300">
                            {src.raw_count} → {src.fresh_count} →{" "}
                            <span className="text-amber-300">
                              {src.kept_count}/{src.max_items}
                            </span>
                          </td>
                          <td className="whitespace-nowrap px-3 py-1.5 font-mono text-[11px] text-slate-500">
                            {src.duration_ms}ms
                          </td>
                          <td className="max-w-xs truncate px-3 py-1.5 text-[11px] text-rose-300/90">
                            {src.error || "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
