import { useMemo, useState } from "react";
import { Calendar, Filter, Flame, Newspaper, Search, ShieldAlert } from "lucide-react";
import { BriefingCard } from "../components/BriefingCard";
import { DEFAULT_REGIONS, type DailyBriefing } from "../types";

interface DashboardPageProps {
  briefings: DailyBriefing[];
  selectedDate: string;
  onSelectDate: (date: string) => void;
}

export function DashboardPage({
  briefings,
  selectedDate,
  onSelectDate,
}: DashboardPageProps) {
  const [activeRegion, setActiveRegion] = useState<string>("全部");
  const [onlyCritical, setOnlyCritical] = useState(false);
  const [keyword, setKeyword] = useState("");

  const currentBriefing = useMemo(() => {
    return (
      briefings.find((b) => b.date === selectedDate) || briefings[0] || null
    );
  }, [briefings, selectedDate]);

  const availableRegions = useMemo(() => {
    if (!currentBriefing) return ["全部"];
    const present = new Set(currentBriefing.items.map((i) => i.region));
    const ordered = DEFAULT_REGIONS.filter((r) => present.has(r));
    const extra = Array.from(present).filter((r) => !DEFAULT_REGIONS.includes(r));
    return ["全部", ...ordered, ...extra];
  }, [currentBriefing]);

  const filteredItems = useMemo(() => {
    if (!currentBriefing) return [];
    const q = keyword.trim().toLowerCase();
    return currentBriefing.items
      .filter((item) => {
        if (activeRegion !== "全部" && item.region !== activeRegion) return false;
        if (onlyCritical && item.importance_score < 5) return false;
        if (q) {
          const hay = `${item.title_cn} ${item.summary} ${item.original_title ?? ""} ${item.source}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort(
        (a, b) =>
          b.importance_score - a.importance_score ||
          b.date.localeCompare(a.date)
      );
  }, [currentBriefing, activeRegion, onlyCritical, keyword]);

  if (!currentBriefing) {
    return (
      <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-12 text-center">
        <Newspaper className="mx-auto mb-3 h-10 w-10 text-slate-600" />
        <h2 className="text-lg font-semibold text-slate-200">尚無每日情報資料</h2>
        <p className="mt-1 text-sm text-slate-400">
          請執行一次 GitHub Actions 排程或本地 <code>python main.py</code>，資料將自動同步至此儀表板。
        </p>
      </div>
    );
  }

  const criticalCount = currentBriefing.items.filter(
    (i) => i.importance_score >= 5
  ).length;
  const noiseReduction =
    currentBriefing.raw_total_count > 0
      ? Math.max(
          0,
          Math.round(
            (1 - currentBriefing.selected_count / currentBriefing.raw_total_count) *
              100
          )
        )
      : 97;

  return (
    <div className="space-y-6">
      {/* Top Bar: Date selector & KPI Stats */}
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-900/70 p-5 lg:col-span-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-amber-400">
                Daily Intelligence Briefing
              </p>
              <h2 className="mt-1 text-xl font-bold text-white">
                {currentBriefing.date} 情報總覽
              </h2>
            </div>

            <div className="relative">
              <Calendar className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
              <select
                value={currentBriefing.date}
                onChange={(e) => {
                  onSelectDate(e.target.value);
                  setActiveRegion("全部");
                }}
                className="rounded-lg border border-slate-700 bg-slate-950 py-2 pl-8 pr-3 text-sm text-slate-100 focus:border-amber-400 focus:outline-none"
              >
                {briefings.map((b) => (
                  <option key={b.date} value={b.date}>
                    {b.date}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <p className="mt-3 text-xs text-slate-400">
            {currentBriefing.stats} · 模型：{currentBriefing.model_name}
          </p>
        </div>

        <div className="grid grid-cols-3 gap-3 lg:col-span-7">
          <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <Newspaper className="h-4 w-4 text-sky-400" />
              精選情報
            </div>
            <div className="mt-2 text-2xl font-bold text-white">
              {currentBriefing.selected_count}
              <span className="ml-1 text-xs font-normal text-slate-400">
                / {currentBriefing.raw_total_count || "—"} 原始
              </span>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <Flame className="h-4 w-4 text-amber-400" />
              最高優先 (5★)
            </div>
            <div className="mt-2 text-2xl font-bold text-amber-300">
              {criticalCount}
              <span className="ml-1 text-xs font-normal text-slate-400">則</span>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <ShieldAlert className="h-4 w-4 text-emerald-400" />
              雜訊過濾率
            </div>
            <div className="mt-2 text-2xl font-bold text-emerald-300">
              {noiseReduction}%
            </div>
          </div>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-800/80 bg-slate-900/50 p-3.5 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-wrap items-center gap-1.5">
          {availableRegions.map((region) => {
            const count =
              region === "全部"
                ? currentBriefing.items.length
                : currentBriefing.items.filter((i) => i.region === region).length;
            const active = activeRegion === region;
            return (
              <button
                key={region}
                type="button"
                onClick={() => setActiveRegion(region)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  active
                    ? "bg-amber-500 text-slate-950 shadow"
                    : "bg-slate-800/80 text-slate-300 hover:bg-slate-800 hover:text-white"
                }`}
              >
                {region} ({count})
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setOnlyCritical((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
              onlyCritical
                ? "border-amber-400/60 bg-amber-500/20 text-amber-300"
                : "border-slate-700 bg-slate-950 text-slate-300 hover:border-slate-600"
            }`}
          >
            <Filter className="h-3.5 w-3.5" />
            僅看 5★ 焦點
          </button>

          <div className="relative flex-1 md:w-56">
            <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder="搜尋標題、摘要或來源..."
              className="w-full rounded-lg border border-slate-700 bg-slate-950 py-1.5 pl-8 pr-3 text-xs text-slate-100 placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* Cards Grid */}
      {filteredItems.length === 0 ? (
        <div className="rounded-xl border border-slate-800 bg-slate-900/40 p-10 text-center text-sm text-slate-400">
          目前篩選條件下沒有符合的新聞。
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filteredItems.map((item) => (
            <BriefingCard key={`${item.original_id}-${item.title_cn}`} item={item} />
          ))}
        </div>
      )}
    </div>
  );
}
