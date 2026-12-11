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
  東南亞地區: "bg-pink-500/15 text-pink-300 border-pink-500/30",
  亞洲港口災害預警: "bg-rose-500/15 text-rose-300 border-rose-500/30",
};

export function BriefingCard({ item }: BriefingCardProps) {
  const regionBadge =
    REGION_STYLES[item.region] || "bg-slate-700/60 text-slate-300 border-slate-600";
  const isCritical = item.importance_score >= 5;

  const starCount = Math.min(Math.max(item.importance_score, 1), 5);

  return (
    <article
      className={`group flex flex-col gap-1.5 border-l-2 px-3 py-2.5 transition-colors hover:bg-slate-800/45 md:gap-1 md:px-3.5 ${
        isCritical ? "border-l-slate-400/70 bg-slate-900/75" : "border-l-transparent bg-slate-900/40"
      }`}
    >
      {/* 手機版專屬排版：左側「區域 / 星號」上下兩行 + 右側全寬標題 → 摘要 → 底部「來源 + 時間」 */}
      <div className="flex items-start gap-2 md:hidden">
        <div className="flex shrink-0 flex-col items-start gap-1 pt-0.5">
          <span
            className={`inline-flex items-center rounded border px-1.5 py-0.5 text-[10px] font-medium leading-none ${regionBadge}`}
          >
            {item.region}
          </span>
          <span
            className="inline-flex items-center gap-0.5 text-slate-400"
            title={`重要性評分：${item.importance_score}/5`}
          >
            {Array.from({ length: starCount }).map((_, i) => (
              <Star
                key={i}
                className="h-2.5 w-2.5 fill-slate-400 text-slate-400"
              />
            ))}
          </span>
        </div>

        <h3 className="min-w-0 flex-1 text-sm font-semibold leading-snug text-slate-100 group-hover:text-amber-200">
          <a
            href={item.url}
            target="_blank"
            rel="noopener noreferrer"
            title={item.original_title || undefined}
            className="hover:underline"
          >
            {item.title_cn}
          </a>
        </h3>
      </div>

      {/* 桌面版排版：維持原本單行緊湊格式 */}
      <div className="hidden flex-wrap items-baseline justify-between gap-x-3 gap-y-1 md:flex">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
          <span
            className={`inline-flex shrink-0 items-center rounded border px-1.5 py-0.5 text-[10px] font-medium leading-none ${regionBadge}`}
          >
            {item.region}
          </span>

          <span
            className="inline-flex shrink-0 items-center gap-0.5 text-slate-400"
            title={`重要性評分：${item.importance_score}/5`}
          >
            {Array.from({ length: starCount }).map((_, i) => (
              <Star
                key={i}
                className="h-2.5 w-2.5 fill-slate-400 text-slate-400"
              />
            ))}
          </span>

          <h3 className="min-w-0 flex-1 text-sm font-semibold leading-snug text-slate-100 group-hover:text-amber-200">
            <a
              href={item.url}
              target="_blank"
              rel="noopener noreferrer"
              title={item.original_title || undefined}
              className="hover:underline"
            >
              {item.title_cn}
            </a>
          </h3>
        </div>

        <div className="flex shrink-0 items-center gap-2.5 text-[11px] text-slate-400">
          <span
            className="max-w-[160px] truncate text-right"
            title={item.source}
          >
            {item.source}
          </span>
          <span className="inline-flex items-center gap-1 font-mono text-slate-500">
            <Clock className="h-3 w-3" />
            {item.date}
          </span>
        </div>
      </div>

      {/* 摘要 */}
      <p className="text-xs leading-relaxed text-slate-300/95">{item.summary}</p>

      {/* 手機版底部：新聞來源 + 時間（兼作自然段落分隔） */}
      <div className="flex items-center justify-between gap-2 pt-0.5 text-[11px] text-slate-500 md:hidden">
        <span className="min-w-0 truncate" title={item.source}>
          {item.source}
        </span>
        <span className="inline-flex shrink-0 items-center gap-1 font-mono">
          <Clock className="h-3 w-3" />
          {item.date}
        </span>
      </div>
    </article>
  );
}
