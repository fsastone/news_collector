import { useMemo } from "react";
import { Calendar, Clock, Newspaper } from "lucide-react";
import { BriefingCard } from "../components/BriefingCard";
import { LiveMarketSection } from "../components/LiveMarketSection";
import type { DailyBriefing } from "../types";

interface DashboardPageProps {
  briefings: DailyBriefing[];
  selectedDate: string;
  onSelectDate: (date: string) => void;
  onSelectStockForWatchlist?: (code: string, name: string) => void;
}

export function DashboardPage({
  briefings,
  selectedDate,
  onSelectDate,
  onSelectStockForWatchlist,
}: DashboardPageProps) {
  const currentBriefing = useMemo(() => {
    return (
      briefings.find((b) => b.date === selectedDate) || briefings[0] || null
    );
  }, [briefings, selectedDate]);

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

  return (
    <div className="space-y-8">
      {/* 區塊一：即時市場資訊（主要指標 ChartQ + 台股產業熱力圖） */}
      <LiveMarketSection onSelectStockForWatchlist={onSelectStockForWatchlist} />

      {/* 區塊二：非即時資訊（每日 AI 精選 RSS / API 新聞日報） */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 pb-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/35 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-amber-300">
              <Clock className="h-3 w-3" />
              非即時・每日定時彙整
            </span>
            <h2 className="text-base font-bold text-white sm:text-lg">
              {currentBriefing
                ? `${currentBriefing.date} AI 精選新聞日報`
                : "每日 AI 精選新聞日報"}
            </h2>
            {currentBriefing && (
              <span className="rounded-md bg-slate-800/80 px-2 py-0.5 text-xs font-medium text-slate-300">
                共 {sortedItems.length} 則
              </span>
            )}
          </div>

          {currentBriefing && (
            <div className="relative">
              <Calendar className="pointer-events-none absolute left-2.5 top-2 h-4 w-4 text-slate-400" />
              <select
                value={currentBriefing.date}
                onChange={(e) => onSelectDate(e.target.value)}
                aria-label="選擇日報日期"
                className="rounded-lg border border-slate-700 bg-slate-900 py-1.5 pl-8 pr-3 text-xs font-medium text-slate-100 focus:border-amber-400 focus:outline-none"
              >
                {briefings.map((b) => (
                  <option key={b.date} value={b.date}>
                    {b.date}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {!currentBriefing ? (
          <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-12 text-center">
            <Newspaper className="mx-auto mb-3 h-10 w-10 text-slate-600" />
            <h3 className="text-base font-semibold text-slate-200">
              尚無每日情報資料
            </h3>
            <p className="mt-1 text-sm text-slate-400">
              請執行一次 GitHub Actions 排程或本地 <code>python main.py</code>
              ，資料將自動同步至此儀表板。
            </p>
          </div>
        ) : sortedItems.length === 0 ? (
          <div className="rounded-xl border border-slate-800 bg-slate-900/40 p-10 text-center text-sm text-slate-400">
            當日尚無精選新聞。
          </div>
        ) : (
          <>
            <div className="grid gap-4 md:grid-cols-2">
              {sortedItems.map((item) => (
                <BriefingCard
                  key={`${item.original_id}-${item.title_cn}`}
                  item={item}
                />
              ))}
            </div>

            {/* 工程端統計摘要：縮小收納於日報區底部，不干擾主視覺 */}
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
      </section>
    </div>
  );
}
