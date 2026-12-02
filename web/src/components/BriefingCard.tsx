import { useState } from "react";
import { Clock, ExternalLink, Globe2, Languages, Star } from "lucide-react";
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
  const [showOriginal, setShowOriginal] = useState(false);
  const regionBadge =
    REGION_STYLES[item.region] || "bg-slate-700/60 text-slate-300 border-slate-600";
  const isCritical = item.importance_score >= 5;

  return (
    <article
      className={`group flex flex-col justify-between rounded-xl border p-5 transition-all duration-200 ${
        isCritical
          ? "border-amber-500/35 bg-slate-900/90 shadow-lg shadow-amber-950/20 hover:border-amber-400/60"
          : "border-slate-800 bg-slate-900/60 hover:border-slate-700 hover:bg-slate-900/85"
      }`}
    >
      <div>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium ${regionBadge}`}
            >
              {item.region}
            </span>
            <span
              className={`inline-flex items-center gap-0.5 rounded-md px-2 py-0.5 text-xs font-semibold ${
                isCritical
                  ? "bg-amber-500/20 text-amber-300"
                  : "bg-slate-800 text-slate-300"
              }`}
              title={`重要性評分：${item.importance_score}/5`}
            >
              {Array.from({ length: Math.min(Math.max(item.importance_score, 1), 5) }).map(
                (_, i) => (
                  <Star
                    key={i}
                    className={`h-3 w-3 ${
                      isCritical ? "fill-amber-400 text-amber-400" : "fill-sky-400 text-sky-400"
                    }`}
                  />
                )
              )}
            </span>
          </div>

          <div className="flex items-center gap-3 text-xs text-slate-400">
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3 w-3" />
              {item.date}
            </span>
          </div>
        </div>

        <h3 className="mb-2.5 text-base font-semibold leading-snug text-slate-100 group-hover:text-amber-200">
          <a
            href={item.url}
            target="_blank"
            rel="noopener noreferrer"
            className="hover:underline"
          >
            {item.title_cn}
          </a>
        </h3>

        <p className="text-sm leading-relaxed text-slate-300">{item.summary}</p>

        {showOriginal && item.original_title && (
          <div className="mt-3 rounded-lg border border-slate-800 bg-slate-950/70 px-3 py-2 text-xs text-slate-400">
            <span className="font-medium text-slate-500">Original Headline: </span>
            {item.original_title}
          </div>
        )}
      </div>

      <div className="mt-4 flex items-center justify-between border-t border-slate-800/80 pt-3 text-xs">
        <div className="flex items-center gap-2 text-slate-400">
          <Globe2 className="h-3.5 w-3.5 text-slate-500" />
          <span className="truncate max-w-[180px]" title={item.source}>
            {item.source}
          </span>
          {item.original_title && (
            <button
              type="button"
              onClick={() => setShowOriginal((prev) => !prev)}
              className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-slate-400 transition hover:bg-slate-800 hover:text-slate-200"
            >
              <Languages className="h-3 w-3" />
              {showOriginal ? "隱藏原文" : "原文標題"}
            </button>
          )}
        </div>

        <a
          href={item.url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 font-medium text-amber-400 transition hover:text-amber-300"
        >
          閱讀原文
          <ExternalLink className="h-3.5 w-3.5" />
        </a>
      </div>
    </article>
  );
}
