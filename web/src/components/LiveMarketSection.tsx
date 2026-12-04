import { useCallback, useEffect, useState } from "react";
import { Activity, RefreshCw, Flame, BarChart3 } from "lucide-react";
import {
  fetchLiveMarketSnapshot,
  type LiveMarketSnapshot,
  type MarketIndicator,
  type TwStockTile,
} from "../lib/marketData";

function formatPrice(value: number): string {
  if (value >= 1000) {
    return value.toLocaleString("en-US", {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    });
  }
  if (value >= 100) {
    return value.toFixed(2);
  }
  return value.toFixed(2);
}

function formatSignedPercent(pct: number): string {
  const sign = pct > 0 ? "+" : "";
  return `${sign}${pct.toFixed(2)}%`;
}

function getHeatmapTileStyle(pct: number): {
  bg: string;
  border: string;
  text: string;
} {
  // 台股習慣：紅漲綠跌
  if (pct >= 3) {
    return {
      bg: "bg-rose-600/85 hover:bg-rose-600",
      border: "border-rose-400/50",
      text: "text-white",
    };
  }
  if (pct >= 1.2) {
    return {
      bg: "bg-rose-600/55 hover:bg-rose-600/70",
      border: "border-rose-500/40",
      text: "text-rose-50",
    };
  }
  if (pct > 0.15) {
    return {
      bg: "bg-rose-500/25 hover:bg-rose-500/40",
      border: "border-rose-500/30",
      text: "text-rose-100",
    };
  }
  if (pct <= -3) {
    return {
      bg: "bg-emerald-600/85 hover:bg-emerald-600",
      border: "border-emerald-400/50",
      text: "text-white",
    };
  }
  if (pct <= -1.2) {
    return {
      bg: "bg-emerald-600/55 hover:bg-emerald-600/70",
      border: "border-emerald-500/40",
      text: "text-emerald-50",
    };
  }
  if (pct < -0.15) {
    return {
      bg: "bg-emerald-500/25 hover:bg-emerald-500/40",
      border: "border-emerald-500/30",
      text: "text-emerald-100",
    };
  }
  return {
    bg: "bg-slate-800/80 hover:bg-slate-700/80",
    border: "border-slate-700/80",
    text: "text-slate-200",
  };
}

function SparklineChart({
  values,
  prevClose,
  isUp,
  isFlat,
  id,
}: {
  values: number[];
  prevClose: number;
  isUp: boolean;
  isFlat: boolean;
  id: string;
}) {
  const width = 140;
  const height = 40;
  const padY = 4;

  const points = values.length >= 2 ? values : [prevClose, prevClose];
  const minVal = Math.min(...points, prevClose);
  const maxVal = Math.max(...points, prevClose);
  const span = maxVal - minVal || 1;

  const toY = (v: number) =>
    height - padY - ((v - minVal) / span) * (height - padY * 2);

  const coords = points.map((v, idx) => {
    const x = (idx / (points.length - 1)) * width;
    return { x, y: toY(v) };
  });

  const linePath = coords
    .map((p, idx) => `${idx === 0 ? "M" : "L"}${p.x.toFixed(1)},${p.y.toFixed(1)}`)
    .join(" ");

  const areaPath = `${linePath} L${width},${height} L0,${height} Z`;
  const prevY = toY(prevClose);

  const strokeColor = isFlat
    ? "#94a3b8"
    : isUp
      ? "#fb7185" // rose-400 (台股漲為紅)
      : "#34d399"; // emerald-400 (台股跌為綠)

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="h-10 w-full overflow-visible"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`grad-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={strokeColor} stopOpacity="0.28" />
          <stop offset="100%" stopColor={strokeColor} stopOpacity="0.0" />
        </linearGradient>
      </defs>
      <line
        x1={0}
        y1={prevY}
        x2={width}
        y2={prevY}
        stroke="#475569"
        strokeWidth="0.8"
        strokeDasharray="2.5 2.5"
      />
      <path d={areaPath} fill={`url(#grad-${id})`} />
      <path
        d={linePath}
        fill="none"
        stroke={strokeColor}
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function IndicatorCard({ item }: { item: MarketIndicator }) {
  const isUp = item.changePercent > 0.005;
  const isDown = item.changePercent < -0.005;
  const isFlat = !isUp && !isDown;

  const toneText = isFlat
    ? "text-slate-300"
    : isUp
      ? "text-rose-400"
      : "text-emerald-400";

  const toneBadge = isFlat
    ? "bg-slate-800 text-slate-300"
    : isUp
      ? "bg-rose-500/15 text-rose-300"
      : "bg-emerald-500/15 text-emerald-300";

  return (
    <div className="flex flex-col justify-between rounded-xl border border-slate-800/90 bg-slate-900/75 p-3.5 transition hover:border-slate-700">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="truncate text-xs font-semibold text-slate-100">
            {item.name}
          </div>
          <div className="text-[10px] text-slate-500">{item.symbol}</div>
        </div>
        <span className="shrink-0 rounded bg-slate-800/80 px-1.5 py-0.5 text-[10px] text-slate-400">
          {item.category}
        </span>
      </div>

      <div className="mt-2.5 flex items-baseline justify-between gap-2">
        <div className="font-mono text-lg font-bold tracking-tight text-white tabular-nums">
          {formatPrice(item.price)}
        </div>
        <span
          className={`inline-flex items-center rounded px-1.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums ${toneBadge}`}
        >
          {isUp ? "▲" : isDown ? "▼" : "—"}{" "}
          {formatSignedPercent(item.changePercent)}
        </span>
      </div>

      <div className={`mt-0.5 font-mono text-[11px] tabular-nums ${toneText}`}>
        {item.change > 0 ? "+" : ""}
        {item.change.toFixed(2)} {item.unit}
      </div>

      <div className="mt-2">
        <SparklineChart
          id={item.id}
          values={item.sparkline}
          prevClose={item.prevClose}
          isUp={isUp}
          isFlat={isFlat}
        />
      </div>
    </div>
  );
}

export function LiveMarketSection() {
  const [snapshot, setSnapshot] = useState<LiveMarketSnapshot | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [hoveredStock, setHoveredStock] = useState<TwStockTile | null>(null);

  const loadMarket = useCallback(async () => {
    setRefreshing(true);
    try {
      const data = await fetchLiveMarketSnapshot();
      setSnapshot(data);
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadMarket();
    const timer = window.setInterval(() => {
      void loadMarket();
    }, 60_000);
    return () => window.clearInterval(timer);
  }, [loadMarket]);

  return (
    <section className="space-y-4 rounded-2xl border border-slate-800/90 bg-slate-900/45 p-4 sm:p-5">
      {/* Section Header: 明確區分「即時資訊」 */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 pb-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
            <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
            即時市場資訊
          </span>
          <h2 className="text-base font-bold text-white sm:text-lg">
            全球主要指標與台股產業熱力圖
          </h2>
        </div>

        <div className="flex items-center gap-2 text-xs text-slate-400">
          {snapshot && (
            <span className="hidden rounded-md border border-slate-800 bg-slate-950/70 px-2 py-1 text-[11px] text-slate-400 sm:inline-flex sm:items-center sm:gap-1.5">
              <Activity className="h-3 w-3 text-sky-400" />
              {snapshot.indicatorsLive || snapshot.heatmapLive
                ? `即時連線 (${snapshot.heatmapSourceLabel})`
                : "Demo 擬真行情"}
              <span className="text-slate-600">·</span>
              <span>{snapshot.updatedAt}</span>
            </span>
          )}
          <button
            type="button"
            onClick={() => void loadMarket()}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs font-medium text-slate-200 transition hover:border-slate-600 hover:bg-slate-800 disabled:opacity-50"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${refreshing ? "animate-spin text-amber-400" : ""}`}
            />
            更新行情
          </button>
        </div>
      </div>

      {/* Part 1: 主要指標變化 (鉅亨網 ChartQ 風格卡片牆) */}
      <div>
        <div className="mb-2.5 flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-300">
            <BarChart3 className="h-3.5 w-3.5 text-amber-400" />
            主要指標變化（ChartQ 視圖）
          </div>
          <span className="text-[11px] text-slate-500">
            紅漲綠跌 · 虛線為昨收參考價
          </span>
        </div>

        {!snapshot ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7">
            {Array.from({ length: 7 }).map((_, i) => (
              <div
                key={i}
                className="h-36 animate-pulse rounded-xl border border-slate-800 bg-slate-900/60"
              />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7">
            {snapshot.indicators.map((ind) => (
              <IndicatorCard key={ind.id} item={ind} />
            ))}
          </div>
        )}
      </div>

      {/* Part 2: 台股即時產業熱力圖 (FinLab Studio 風格) */}
      <div className="pt-1">
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-300">
            <Flame className="h-3.5 w-3.5 text-rose-400" />
            台股即時產業熱力圖
          </div>

          <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-400">
            {hoveredStock ? (
              <span className="rounded-md border border-slate-700 bg-slate-950 px-2.5 py-0.5 font-mono text-slate-200">
                {hoveredStock.code} {hoveredStock.name}（{hoveredStock.sector}）
                · 現價 {formatPrice(hoveredStock.price)} ·{" "}
                <span
                  className={
                    hoveredStock.changePercent > 0
                      ? "text-rose-400"
                      : hoveredStock.changePercent < 0
                        ? "text-emerald-400"
                        : "text-slate-300"
                  }
                >
                  {formatSignedPercent(hoveredStock.changePercent)}
                </span>
              </span>
            ) : (
              <span className="hidden text-slate-500 sm:inline">
                滑鼠移至個股方塊可檢視即時價位
              </span>
            )}

            {/* Color Legend */}
            <div className="flex items-center gap-1 text-[10px]">
              <span className="text-emerald-400">-3%</span>
              <span className="h-2.5 w-3 rounded-xs bg-emerald-600/85" />
              <span className="h-2.5 w-3 rounded-xs bg-emerald-500/35" />
              <span className="h-2.5 w-3 rounded-xs bg-slate-700" />
              <span className="h-2.5 w-3 rounded-xs bg-rose-500/35" />
              <span className="h-2.5 w-3 rounded-xs bg-rose-600/85" />
              <span className="text-rose-400">+3%</span>
            </div>
          </div>
        </div>

        {!snapshot ? (
          <div className="h-56 animate-pulse rounded-xl border border-slate-800 bg-slate-900/60" />
        ) : (
          <div className="grid gap-2.5 md:grid-cols-2 lg:grid-cols-3">
            {snapshot.sectors.map((group) => {
              const secUp = group.weightedChangePercent > 0.005;
              const secDown = group.weightedChangePercent < -0.005;
              return (
                <div
                  key={group.sector}
                  className="flex flex-col rounded-xl border border-slate-800/90 bg-slate-950/60 p-2.5"
                >
                  <div className="mb-2 flex items-center justify-between px-0.5">
                    <span className="text-xs font-semibold text-slate-200">
                      {group.sector}
                    </span>
                    <span
                      className={`font-mono text-[11px] font-semibold tabular-nums ${
                        secUp
                          ? "text-rose-400"
                          : secDown
                            ? "text-emerald-400"
                            : "text-slate-400"
                      }`}
                    >
                      {formatSignedPercent(group.weightedChangePercent)}
                    </span>
                  </div>

                  <div className="flex flex-1 flex-wrap gap-1.5">
                    {group.stocks.map((stock) => {
                      const style = getHeatmapTileStyle(stock.changePercent);
                      // Proportionally size tiles by relative weight
                      const basisPct = Math.max(
                        28,
                        Math.round((stock.weight / group.totalWeight) * 100)
                      );
                      return (
                        <button
                          key={stock.code}
                          type="button"
                          onMouseEnter={() => setHoveredStock(stock)}
                          onFocus={() => setHoveredStock(stock)}
                          onMouseLeave={() => setHoveredStock(null)}
                          style={{
                            flexGrow: stock.weight,
                            flexBasis: `${Math.min(basisPct, 48)}%`,
                          }}
                          className={`flex min-h-[58px] flex-col items-center justify-center rounded-lg border px-2 py-1.5 text-center transition ${style.bg} ${style.border} ${style.text}`}
                        >
                          <span className="text-xs font-bold leading-tight">
                            {stock.name}
                          </span>
                          <span className="mt-0.5 font-mono text-[11px] font-semibold leading-tight tabular-nums">
                            {formatSignedPercent(stock.changePercent)}
                          </span>
                          <span className="text-[10px] opacity-75">
                            {stock.code}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
