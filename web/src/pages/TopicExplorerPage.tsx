import { useEffect, useMemo, useState } from "react";
import {
  BookmarkPlus,
  CheckCircle2,
  Database,
  ExternalLink,
  KeyRound,
  Loader2,
  Search,
  Sparkles,
} from "lucide-react";
import { BriefingCard } from "../components/BriefingCard";
import {
  fetchAvailableRawDates,
  fetchCustomBriefings,
  fetchRawArticlesByDate,
  isFirebaseConfigured,
  saveCustomBriefing,
} from "../lib/firebase";
import {
  getSavedGeminiKey,
  runDemoLocalRescan,
  runOnDemandGeminiRescan,
} from "../lib/geminiClient";
import type {
  BriefingItem,
  CustomBriefing,
  PromptProfile,
  RawArticleBundle,
} from "../types";

interface TopicExplorerPageProps {
  profiles: PromptProfile[];
  defaultModelName: string;
  onGoToSettings: () => void;
}

const QUICK_TOPICS = [
  "半導體供應鏈、台積電與 AI 伺服器",
  "日本央行、日圓匯率與聯準會利率政策",
  "全球航運運價、紅海與港口罷工",
  "能源轉型、太陽能與再生能源補貼",
];

export function TopicExplorerPage({
  profiles,
  defaultModelName,
  onGoToSettings,
}: TopicExplorerPageProps) {
  const [rawDates, setRawDates] = useState<string[]>([]);
  const [selectedDate, setSelectedDate] = useState<string>("");
  const [bundle, setBundle] = useState<RawArticleBundle | null>(null);
  const [loadingBundle, setLoadingBundle] = useState(false);

  const [mode, setMode] = useState<"custom_topic" | "profile">("custom_topic");
  const [topicQuery, setTopicQuery] = useState("");
  const [selectedProfileId, setSelectedProfileId] = useState(
    profiles[1]?.id || profiles[0]?.id || ""
  );

  const [running, setRunning] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [results, setResults] = useState<BriefingItem[] | null>(null);
  const [savedFlag, setSavedFlag] = useState(false);
  const [customHistory, setCustomHistory] = useState<CustomBriefing[]>([]);

  const [rawSearch, setRawSearch] = useState("");
  const [rawRegion, setRawRegion] = useState("全部");

  useEffect(() => {
    void (async () => {
      const [dates, history] = await Promise.all([
        fetchAvailableRawDates(),
        fetchCustomBriefings(),
      ]);
      setRawDates(dates);
      setCustomHistory(history);
      if (dates.length > 0) {
        setSelectedDate(dates[0]);
      }
    })();
  }, []);

  useEffect(() => {
    if (!selectedDate) return;
    setLoadingBundle(true);
    void fetchRawArticlesByDate(selectedDate)
      .then((b) => setBundle(b))
      .finally(() => setLoadingBundle(false));
  }, [selectedDate]);

  const rawRegions = useMemo(() => {
    if (!bundle) return ["全部"];
    const s = new Set(bundle.articles.map((a) => a.region));
    return ["全部", ...Array.from(s)];
  }, [bundle]);

  const filteredRawArticles = useMemo(() => {
    if (!bundle) return [];
    const q = rawSearch.trim().toLowerCase();
    return bundle.articles.filter((a) => {
      if (rawRegion !== "全部" && a.region !== rawRegion) return false;
      if (q) {
        const hay = `${a.title} ${a.content} ${a.source_name}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [bundle, rawSearch, rawRegion]);

  async function handleRunRescan() {
    if (!bundle || bundle.articles.length === 0) return;
    setErrorMsg(null);
    setSavedFlag(false);

    const apiKey = getSavedGeminiKey();
    const targetProfile = profiles.find((p) => p.id === selectedProfileId);
    const label =
      mode === "custom_topic"
        ? topicQuery.trim()
        : targetProfile?.name || "";

    if (!label) {
      setErrorMsg("請輸入臨時想探索的題材，或選擇一個主題 Profile。");
      return;
    }

    setRunning(true);
    try {
      if (!apiKey) {
        if (!isFirebaseConfigured) {
          // Demo Mode: 允許免 Key 體驗隨選重篩互動
          await new Promise((r) => setTimeout(r, 450));
          const demoResults = runDemoLocalRescan(label, bundle.articles);
          setResults(demoResults);
          return;
        }
        setErrorMsg(
          "尚未設定本機 Gemini API Key，請先至「Prompt 與來源設定」頁填入你的 API Key（僅存於本機瀏覽器）。"
        );
        return;
      }

      const items = await runOnDemandGeminiRescan({
        apiKey,
        modelName: targetProfile?.model_name || defaultModelName,
        topicOrInstruction:
          mode === "custom_topic"
            ? label
            : targetProfile?.system_instruction || label,
        isFullInstruction: mode === "profile",
        rawArticles: bundle.articles,
      });
      setResults(items);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setRunning(false);
    }
  }

  async function handleSaveCustom() {
    if (!results || !bundle) return;
    const targetProfile = profiles.find((p) => p.id === selectedProfileId);
    const label =
      mode === "custom_topic"
        ? topicQuery.trim()
        : `Profile: ${targetProfile?.name || selectedProfileId}`;

    const created = await saveCustomBriefing({
      date: bundle.date,
      topic_query: label,
      created_at: new Date().toISOString(),
      items: results,
    });
    setCustomHistory((prev) => [created, ...prev]);
    setSavedFlag(true);
  }

  const hasApiKey = Boolean(getSavedGeminiKey());

  return (
    <div className="space-y-6">
      {/* On-Demand Rescan Control Panel */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900/75 p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-amber-400">
              <Sparkles className="h-3.5 w-3.5" />
              On-Demand Topic Rescan
            </div>
            <h2 className="mt-1 text-xl font-bold text-white">
              隨選題材探勘（對已入庫原始 RSS 即時重篩）
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              所有 50+ 來源的原始 RSS 均完整保留，不再被寫死的預設題材丟棄。隨時輸入任意主題，即時讓 Gemini 重新撈出重點。
            </p>
          </div>

          <div className="flex items-center gap-2">
            <select
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100 focus:border-amber-400 focus:outline-none"
            >
              {rawDates.map((d) => (
                <option key={d} value={d}>
                  原始新聞庫：{d}
                </option>
              ))}
            </select>
            {!hasApiKey && (
              <button
                type="button"
                onClick={onGoToSettings}
                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs font-medium text-amber-300 transition hover:bg-amber-500/20"
              >
                <KeyRound className="h-3.5 w-3.5" />
                設定 Gemini Key
              </button>
            )}
          </div>
        </div>

        {/* Mode Switch */}
        <div className="mt-5 flex gap-2">
          <button
            type="button"
            onClick={() => setMode("custom_topic")}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-medium transition ${
              mode === "custom_topic"
                ? "bg-amber-500 text-slate-950"
                : "bg-slate-800 text-slate-300 hover:text-white"
            }`}
          >
            輸入臨時題材
          </button>
          <button
            type="button"
            onClick={() => setMode("profile")}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-medium transition ${
              mode === "profile"
                ? "bg-amber-500 text-slate-950"
                : "bg-slate-800 text-slate-300 hover:text-white"
            }`}
          >
            套用已存主題 Profile
          </button>
        </div>

        {mode === "custom_topic" ? (
          <div className="mt-4 space-y-3">
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                type="text"
                value={topicQuery}
                onChange={(e) => setTopicQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") void handleRunRescan();
                }}
                placeholder="例如：今天半導體供應鏈、日圓匯率或航運罷工有什麼消息？"
                className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-4 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
              />
              <button
                type="button"
                disabled={running || loadingBundle || !bundle}
                onClick={() => void handleRunRescan()}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {running ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    AI 篩選中...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" />
                    開始即時重篩 ({bundle?.total_count ?? 0} 則)
                  </>
                )}
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs text-slate-500">快速題材：</span>
              {QUICK_TOPICS.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTopicQuery(t)}
                  className="rounded-full border border-slate-700/80 bg-slate-800/60 px-2.5 py-1 text-xs text-slate-300 transition hover:border-amber-400/50 hover:text-amber-200"
                >
                  {t}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="mt-4 flex flex-col gap-3 sm:flex-row">
            <select
              value={selectedProfileId}
              onChange={(e) => setSelectedProfileId(e.target.value)}
              className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-4 py-2.5 text-sm text-slate-100 focus:border-amber-400 focus:outline-none"
            >
              {profiles.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} — {p.description}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={running || loadingBundle || !bundle}
              onClick={() => void handleRunRescan()}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-amber-400 disabled:opacity-50"
            >
              {running ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  AI 篩選中...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  以此 Profile 重篩今日新聞
                </>
              )}
            </button>
          </div>
        )}

        {errorMsg && (
          <div className="mt-4 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs text-rose-300">
            {errorMsg}
          </div>
        )}
      </section>

      {/* On-Demand Rescan Results */}
      {results !== null && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-bold text-white">
              即時重篩結果（共 {results.length} 則符合）
            </h3>
            {results.length > 0 && (
              <button
                type="button"
                disabled={savedFlag}
                onClick={() => void handleSaveCustom()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-medium text-emerald-300 transition hover:bg-emerald-500/25 disabled:opacity-70"
              >
                {savedFlag ? (
                  <>
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    已收藏至專屬快報
                  </>
                ) : (
                  <>
                    <BookmarkPlus className="h-3.5 w-3.5" />
                    收藏此次快報
                  </>
                )}
              </button>
            )}
          </div>

          {results.length === 0 ? (
            <div className="rounded-xl border border-slate-800 bg-slate-900/40 p-8 text-center text-sm text-slate-400">
              今天的原始新聞庫中未找到與此題材高度相關的報導，建議換個較廣泛的關鍵字試試。
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {results.map((item) => (
                <BriefingCard key={`${item.original_id}-${item.title_cn}`} item={item} />
              ))}
            </div>
          )}
        </section>
      )}

      {/* Saved Custom Briefings History */}
      {customHistory.length > 0 && (
        <section className="rounded-2xl border border-slate-800 bg-slate-900/50 p-5">
          <h3 className="mb-3 text-sm font-semibold text-slate-200">
            已收藏的隨選快報 ({customHistory.length})
          </h3>
          <div className="flex flex-wrap gap-2">
            {customHistory.map((cb) => (
              <button
                key={cb.id}
                type="button"
                onClick={() => {
                  setResults(cb.items);
                  setSavedFlag(true);
                }}
                className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-slate-300 transition hover:border-amber-400/50 hover:text-amber-200"
              >
                [{cb.date}] {cb.topic_query} ({cb.items.length} 則)
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Raw RSS Archive Browser */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <Database className="h-4 w-4 text-sky-400" />
            <h3 className="text-sm font-semibold text-slate-100">
              全量原始 RSS 新聞庫瀏覽（{filteredRawArticles.length} / {bundle?.total_count ?? 0} 則）
            </h3>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={rawRegion}
              onChange={(e) => setRawRegion(e.target.value)}
              className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-200"
            >
              {rawRegions.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={rawSearch}
                onChange={(e) => setRawSearch(e.target.value)}
                placeholder="即時檢索原始標題或來源..."
                className="w-56 rounded-lg border border-slate-700 bg-slate-950 py-1.5 pl-8 pr-3 text-xs text-slate-100 placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
              />
            </div>
          </div>
        </div>

        <div className="max-h-[420px] divide-y divide-slate-800/70 overflow-y-auto pr-1">
          {filteredRawArticles.map((art) => (
            <div
              key={art.id}
              className="flex flex-col justify-between gap-1 py-2.5 sm:flex-row sm:items-center sm:gap-4"
            >
              <div className="min-w-0 flex-1">
                <a
                  href={art.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-200 hover:text-amber-300"
                >
                  <span className="truncate">{art.title}</span>
                  <ExternalLink className="h-3 w-3 shrink-0 text-slate-500" />
                </a>
                {art.content && (
                  <p className="mt-0.5 line-clamp-1 text-xs text-slate-400">
                    {art.content}
                  </p>
                )}
              </div>
              <div className="flex shrink-0 items-center gap-2 text-xs text-slate-500">
                <span className="rounded bg-slate-800 px-2 py-0.5 text-slate-300">
                  {art.source_name}
                </span>
                <span>{art.published_gmt8_str}</span>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
