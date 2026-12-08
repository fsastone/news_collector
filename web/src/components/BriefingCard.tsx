import { Clock, Star } from "lucide-react";
import type { BriefingItem } from "../types";

interface BriefingCardProps {
  item: BriefingItem;
}

const REGION_STYLES: Record<string, string> = {
  全球經濟: "bg-sky-500/15 text-sky-300 border-sky-500/30",
  南美洲地區: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  中東地區: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  南亞地區: "bg-purple-500/15 text-purple-300 border-purple-500/30",
  東南亞地區: "bg-teal-500/15 text-teal-300 border-teal-500/30",
  亞洲港口災害預警: "bg-rose-500/15 text-rose-300 border-rose-500/30",
};

export function BriefingCard({ item }: BriefingCardProps) {
  const regionBadge =
    REGION_STYLES[item.region] || "bg-slate-700/60 text-slate-300 border-slate-600";
  const isCritical = item.importance_score >= 5;
  const originalTooltip = item.original_title
    ? `原文標題：${item.original_title}`
    : undefined;

  return (
    <article
      className={`group flex flex-col rounded-xl border px-3.5 py-3 transition-all duration-150 ${
        isCritical
          ? "border-amber-500/35 bg-slate-900/90 shadow-md shadow-amber-950/20 hover:border-amber-400/60"
          : "border-slate-800/90 bg-slate-900/60 hover:border-slate-700 hover:bg-slate-900/85"
      }`}
    >
      {/* 精簡頂列：地區 + 評分 + 時間 */}
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <span
            className={`inline-flex items-center rounded border px-1.5 py-0.5 text-[10px] font-medium leading-none ${regionBadge}`}
          >
            {item.region}
          </span>
          <span
            className={`inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[10px] font-semibold leading-none ${
              isCritical
                ? "bg-amber-500/20 text-amber-300"
                : "bg-slate-800 text-slate-300"
            }`}
            title={`重要性評分：${item.importance_score}/5`}
          >
            {Array.from({
              length: Math.min(Math.max(item.importance_score, 1), 5),
            }).map((_, i) => (
              <Star
                key={i}
                className={`h-2.5 w-2.5 ${
                  isCritical
                    ? "fill-amber-400 text-amber-400"
                    : "fill-sky-400 text-sky-400"
                }`}
              />
            ))}
          </span>
        </div>

        <span className="inline-flex shrink-0 items-center gap-1 font-mono text-[11px] text-slate-500">
          <Clock className="h-3 w-3" />
          {item.date}
        </span>
      </div>

      {/* 標題與來源同行（來源靠右對齊，原文標題以 Tooltip 呈現） */}
      <div className="mb-1.5 flex items-baseline justify-between gap-3">
        <h3 className="min-w-0 flex-1 text-sm font-semibold leading-snug text-slate-100 group-hover:text-amber-200">
          <a
            href={item.url}
            target="_blank"
            rel="noopener noreferrer"
            title={originalTooltip}
            className="hover:underline"
          >
            {item.title_cn}
          </a>
        </h3>
        <span
          className="max-w-[130px] shrink-0 truncate text-right text-[11px] text-slate-400"
          title={item.source}
        >
          {item.source}
        </span>
      </div>

      {/* 精簡摘要 */}
      <p className="text-xs leading-relaxed text-slate-300/95">{item.summary}</p>
    </article>
  );
}
