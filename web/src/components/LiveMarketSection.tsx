import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  BarChart3,
  Check,
  Flame,
  Loader2,
  RefreshCw,
  RotateCcw,
  Settings2,
  X,
} from "lucide-react";
import {
  DEFAULT_SELECTED_INDICATOR_IDS,
  fetchSelectedIndicators,
  fetchStockHoverDetail,
  fetchTaiwanHeatmap,
  INDICATOR_CATALOG,
  loadSelectedIndicatorIds,
  saveSelectedIndicatorIds,
  type MarketFreshness,
  type MarketIndicator,
  type StockHoverDetail,
  type TwSectorGroup,
  type TwStockTile,
} from "../lib/marketData";

interface LiveMarketSectionProps {
  onSelectStockForWatchlist?: (code: string, name: string) => void;
}

function formatPrice(value: number): string {
  if (value >= 1000) {
    return value.toLocaleString("en-US", {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    });
  }
  return value.toFixed(2);
}

function formatSignedPercent(pct: number | null): string {
  if (pct === null || !Number.isFinite(pct)) return "—";
  const sign = pct > 0 ? "+" : "";
  return `${sign}${pct.toFixed(2)}%`;
}

function getFreshnessPillClass(freshness: MarketFreshness): string {
  switch (freshness) {
    case "live":
      return "border-emerald-500/40 bg-emerald-500/15 text-emerald-300";
    case "extended":
      return "border-amber-500/40 bg-amber-500/15 text-amber-300";
    case "prev_day":
      return "border-slate-700 bg-slate-800/90 text-slate-400";
    default:
      return "border-slate-700/80 bg-slate-900 text-slate-500";
  }
}

function getHeatmapTileStyle(pct: number): {
  bg: string;
  border: string;
  text: string;
} {
  // 台股紅漲綠跌色系
  if (pct >= 3) {
    return {
      bg: "bg-rose-600/90 hover:bg-rose-600",
      border: "border-rose-400/50",
      text: "text-white",
    };
  }
  if (pct >= 1.2) {
    return {
      bg: "bg-rose-600/55 hover:bg-rose-600/75",
      border: "border-rose-500/40",
      text: "text-rose-50",
    };
  }
  if (pct > 0.15) {
    return {
      bg: "bg-rose-500/25 hover:bg-rose-500/45",
      border: "border-rose-500/30",
      text: "text-rose-100",
    };
  }
  if (pct <= -3) {
    return {
      bg: "bg-emerald-600/90 hover:bg-emerald-600",
      border: "border-emerald-400/50",
      text: "text-white",
    };
  }
  if (pct <= -1.2) {
    return {
      bg: "bg-emerald-600/55 hover:bg-emerald-600/75",
      border: "border-emerald-500/40",
      text: "text-emerald-50",
    };
  }
  if (pct < -0.15) {
    return {
      bg: "bg-emerald-500/25 hover:bg-emerald-500/45",
      border: "border-emerald-500/30",
      text: "text-emerald-100",
    };
  }
  return {
    bg: "bg-slate-800/85 hover:bg-slate-700/85",
    border: "border-slate-700/80",
    text: "text-slate-200",
  };
}

// FinLab 風格：依台股產業市值配置 12 欄非對稱比例
const SECTOR_GRID_SPAN: Record<string, string> = {
  半導體: "lg:col-span-6 lg:row-span-2",
  電子零組件: "lg:col-span-3",
  金融保險: "lg:col-span-3",
  電腦及週邊: "lg:col-span-6",
  航運: "lg:col-span-4",
  塑膠與油電石化: "lg:col-span-5",
  通信網路: "lg:col-span-3",
};

function SparklineChart({
  values,
  prevClose,
  isUp,
  isFlat,
  id,
  heightClass = "h-8",
}: {
  values: number[];
  prevClose: number;
  isUp: boolean;
  isFlat: boolean;
  id: string;
  heightClass?: string;
}) {
  const width = 140;
  const height = 36;
  const padY = 3;

  const points = values.length >= 2 ? values : [prevClose, prevClose];
  const minVal = Math.min(...points, prevClose);
  const maxVal = Math.max(...points, prevClose);
  const span = maxVal - minVal || 1;

  const toY = (v: number) =>
    height - padY - ((v - minVal) / span) * (height - padY * 2);

  const coords = points.map((v, idx) => ({
    x: (idx / (points.length - 1)) * width,
    y: toY(v),
  }));

  const linePath = coords
    .map((p, idx) => `${idx === 0 ? "M" : "L"}${p.x.toFixed(1)},${p.y.toFixed(1)}`)
    .join(" ");
  const areaPath = `${linePath} L${width},${height} L0,${height} Z`;
  const prevY = toY(prevClose);

  const strokeColor = isFlat
    ? "#94a3b8"
    : isUp
      ? "#fb7185"
      : "#34d399";

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className={`${heightClass} w-full overflow-visible`}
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
        strokeWidth="1.65"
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

  const toneBadge = isFlat
    ? "bg-slate-800 text-slate-300"
    : isUp
      ? "bg-rose-500/15 text-rose-300"
      : "bg-emerald-500/15 text-emerald-300";

  return (
    <div className="flex flex-col justify-between rounded-xl border border-slate-800/90 bg-slate-900/75 px-3 py-2.5 transition hover:border-slate-700">
      <div className="flex items-center justify-between gap-1.5">
        <div className="min-w-0">
          <div className="truncate text-xs font-semibold text-slate-100">
            {item.name}
          </div>
        </div>
        <span
          title={item.lastTradeTimeStr}
          className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-1.5 py-0.5 text-[10px] font-medium leading-none ${getFreshnessPillClass(item.freshness)}`}
        >
          {item.freshness === "live" && (
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
          )}
          {item.freshnessLabel}
        </span>
      </div>

      <div className="mt-1.5 flex items-baseline justify-between gap-1.5">
        <div className="font-mono text-base font-bold tracking-tight text-white tabular-nums">
          {formatPrice(item.price)}
        </div>
        <span
          className={`inline-flex items-center rounded px-1.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums ${toneBadge}`}
        >
          {isUp ? "▲" : isDown ? "▼" : "—"}{" "}
          {formatSignedPercent(item.changePercent)}
        </span>
      </div>

      <div className="mt-1.5">
        <SparklineChart
          id={`ind-${item.id}`}
          values={item.sparkline}
          prevClose={item.prevClose}
          isUp={isUp}
          isFlat={isFlat}
          heightClass="h-8"
        />
      </div>
    </div>
  );
}

export function LiveMarketSection({
  onSelectStockForWatchlist,
}: LiveMarketSectionProps) {
  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    loadSelectedIndicatorIds()
  );
  const [showSettings, setShowSettings] = useState(false);

  const [indicators, setIndicators] = useState<MarketIndicator[]>([]);
  const [indicatorsLive, setIndicatorsLive] = useState(false);
  const [sectors, setSectors] = useState<TwSectorGroup[]>([]);
  const [heatmapLive, setHeatmapLive] = useState(false);
  const [heatmapSourceLabel, setHeatmapSourceLabel] = useState("載入中");
  const [updatedAt, setUpdatedAt] = useState<string>("");
  const [refreshing, setRefreshing] = useState(false);

  // Floating Hover Popover state
  const [hoveredTile, setHoveredTile] = useState<TwStockTile | null>(null);
  const [hoverPos, setHoverPos] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [hoverDetail, setHoverDetail] = useState<StockHoverDetail | null>(null);
  const [hoverLoading, setHoverLoading] = useState(false);
  const hoverTimerRef = useRef<number | null>(null);

  const loadIndicatorsOnly = useCallback(async (ids: string[]) => {
    const res = await fetchSelectedIndicators(ids);
    setIndicators(res.indicators);
    setIndicatorsLive(res.anyLive);
  }, []);

  const loadAllMarket = useCallback(
    async (ids: string[]) => {
      setRefreshing(true);
      try {
        const [indRes, hmRes] = await Promise.all([
          fetchSelectedIndicators(ids),
          fetchTaiwanHeatmap(),
        ]);
        setIndicators(indRes.indicators);
        setIndicatorsLive(indRes.anyLive);
        setSectors(hmRes.sectors);
        setHeatmapLive(hmRes.heatmapLive);
        setHeatmapSourceLabel(hmRes.heatmapSourceLabel);
        setUpdatedAt(
          new Date().toLocaleTimeString("zh-TW", {
            hour12: false,
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
          })
        );
      } finally {
        setRefreshing(false);
      }
    },
    []
  );

  // 初次載入與每 60 秒自動刷新（僅讀取已選指標）
  useEffect(() => {
    void loadAllMarket(selectedIds);
    const timer = window.setInterval(() => {
      void loadAllMarket(selectedIds);
    }, 60_000);
    return () => window.clearInterval(timer);
  }, [loadAllMarket, selectedIds]);

  function toggleIndicatorId(id: string) {
    setSelectedIds((prev) => {
      const exists = prev.includes(id);
      if (exists && prev.length <= 1) return prev; // 至少保留 1 個
      const next = exists ? prev.filter((x) => x !== id) : [...prev, id];
      saveSelectedIndicatorIds(next);
      return next;
    });
  }

  function handleResetDefaultIndicators() {
    const next = [...DEFAULT_SELECTED_INDICATOR_IDS];
    saveSelectedIndicatorIds(next);
    setSelectedIds(next);
    void loadIndicatorsOnly(next);
  }

  function handleSelectAllIndicators() {
    const next = INDICATOR_CATALOG.map((d) => d.id);
    saveSelectedIndicatorIds(next);
    setSelectedIds(next);
    void loadIndicatorsOnly(next);
  }

  function handleTileMouseEnter(
    tile: TwStockTile,
    e: React.MouseEvent<HTMLButtonElement>
  ) {
    const rect = e.currentTarget.getBoundingClientRect();
    const popW = 320;
    const popH = 310;
    const margin = 12;

    let x = rect.right + margin;
    if (x + popW > window.innerWidth - margin) {
      x = Math.max(margin, rect.left - popW - margin);
    }
    let y = rect.top;
    if (y + popH > window.innerHeight - margin) {
      y = Math.max(margin, window.innerHeight - popH - margin);
    }

    setHoveredTile(tile);
    setHoverPos({ x, y });
    setHoverDetail(null);

    if (hoverTimerRef.current) window.clearTimeout(hoverTimerRef.current);
    hoverTimerRef.current = window.setTimeout(() => {
      setHoverLoading(true);
      void fetchStockHoverDetail(tile)
        .then((detail) => {
          setHoverDetail(detail);
        })
        .finally(() => {
          setHoverLoading(false);
        });
    }, 150);
  }

  function handleTileMouseLeave() {
    if (hoverTimerRef.current) {
      window.clearTimeout(hoverTimerRef.current);
      hoverTimerRef.current = null;
    }
    setHoveredTile(null);
    setHoverDetail(null);
    setHoverLoading(false);
  }

  const peerStocks = useMemo(() => {
    if (!hoveredTile) return [];
    const group = sectors.find((s) => s.sector === hoveredTile.sector);
    if (!group) return [];
    return group.stocks
      .filter((s) => s.code !== hoveredTile.code)
      .slice(0, 4);
  }, [hoveredTile, sectors]);

  const categories = ["台股", "美股", "亞股", "能源", "避險", "匯率"] as const;

  return (
    <section className="space-y-4 rounded-2xl border border-slate-800/90 bg-slate-900/45 p-4 sm:p-5">
      {/* Header: 明確標示「即時市場資訊」 */}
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

        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
          {updatedAt && (
            <span className="hidden rounded-md border border-slate-800 bg-slate-950/70 px-2.5 py-1 text-[11px] text-slate-400 sm:inline-flex sm:items-center sm:gap-1.5">
              <Activity className="h-3 w-3 text-sky-400" />
              {indicatorsLive || heatmapLive
                ? `即時連線 (${heatmapSourceLabel})`
                : "Demo 擬真行情"}
              <span className="text-slate-600">·</span>
              <span>{updatedAt}</span>
            </span>
          )}

          <button
            type="button"
            onClick={() => setShowSettings(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs font-medium text-slate-200 transition hover:border-amber-500/60 hover:text-amber-300"
          >
            <Settings2 className="h-3.5 w-3.5" />
            指標設定 ({selectedIds.length}/{INDICATOR_CATALOG.length})
          </button>

          <button
            type="button"
            onClick={() => void loadAllMarket(selectedIds)}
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

      {/* Part 1: 主要指標變化（1920x1080 一次顯示 10 個：5欄 x 2列） */}
      <div>
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-300">
            <BarChart3 className="h-3.5 w-3.5 text-amber-400" />
            主要指標變化（ChartQ 視圖 · 僅讀取已勾選項目）
          </div>
          <div className="flex flex-wrap items-center gap-2 text-[10px] text-slate-500">
            <span className="inline-flex items-center gap-1">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              即時
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
              盤前/盤後
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-1.5 w-1.5 rounded-full bg-slate-500" />
              前日收盤（休市/時差）
            </span>
          </div>
        </div>

        {indicators.length === 0 ? (
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5">
            {Array.from({ length: Math.min(selectedIds.length, 10) }).map((_, i) => (
              <div
                key={i}
                className="h-28 animate-pulse rounded-xl border border-slate-800 bg-slate-900/60"
              />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5">
            {indicators.map((ind) => (
              <IndicatorCard key={ind.id} item={ind} />
            ))}
          </div>
        )}
      </div>

      {/* Part 2: 台股即時產業熱力圖（FinLab Studio 比例面積 + 懸浮視窗） */}
      <div className="pt-1">
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-300">
            <Flame className="h-3.5 w-3.5 text-rose-400" />
            台股即時產業熱力圖（依產業市值比例排布）
          </div>

          <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-400">
            <span className="hidden text-slate-500 sm:inline">
              懸停查看當日走勢與區間漲跌 · 點擊個股可直接開啟「個股看盤」
            </span>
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

        {sectors.length === 0 ? (
          <div className="h-64 animate-pulse rounded-xl border border-slate-800 bg-slate-900/60" />
        ) : (
          <div className="grid grid-cols-1 gap-2.5 lg:grid-cols-12">
            {sectors.map((group) => {
              const secUp = group.weightedChangePercent > 0.005;
              const secDown = group.weightedChangePercent < -0.005;
              const spanClass = SECTOR_GRID_SPAN[group.sector] || "lg:col-span-4";
              const isLargest = group.sector === "半導體";

              return (
                <div
                  key={group.sector}
                  className={`flex flex-col rounded-xl border border-slate-800/90 bg-slate-950/65 p-2.5 ${spanClass}`}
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
                      const isMega = stock.code === "2330";
                      const basisPct = isMega
                        ? 44
                        : Math.max(
                            isLargest ? 22 : 29,
                            Math.min(
                              47,
                              Math.round((stock.weight / group.totalWeight) * 105)
                            )
                          );

                      return (
                        <button
                          key={stock.code}
                          type="button"
                          onMouseEnter={(e) => handleTileMouseEnter(stock, e)}
                          onMouseLeave={handleTileMouseLeave}
                          onClick={() =>
                            onSelectStockForWatchlist?.(stock.code, stock.name)
                          }
                          style={{
                            flexGrow: stock.weight,
                            flexBasis: `${basisPct}%`,
                          }}
                          className={`flex flex-col items-center justify-center rounded-lg border px-2 py-2 text-center transition ${
                            isMega ? "min-h-[112px]" : isLargest ? "min-h-[68px]" : "min-h-[58px]"
                          } ${style.bg} ${style.border} ${style.text}`}
                        >
                          <span
                            className={`font-bold leading-tight ${
                              isMega ? "text-base" : "text-xs"
                            }`}
                          >
                            {stock.name}
                          </span>
                          <span
                            className={`mt-0.5 font-mono font-semibold leading-tight tabular-nums ${
                              isMega ? "text-sm" : "text-[11px]"
                            }`}
                          >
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

      {/* FinLab 風格：個股懸浮詳細視窗 */}
      {hoveredTile && (
        <div
          style={{ left: hoverPos.x, top: hoverPos.y }}
          className="pointer-events-none fixed z-50 w-[320px] rounded-2xl border border-slate-700/90 bg-slate-950/95 p-3.5 shadow-2xl shadow-black/70 backdrop-blur"
        >
          <div className="flex items-start justify-between gap-2 border-b border-slate-800 pb-2">
            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-sm font-bold text-white">
                  {hoveredTile.name}
                </span>
                <span className="font-mono text-xs text-slate-400">
                  {hoveredTile.code}
                </span>
              </div>
              <div className="text-[11px] text-slate-500">
                {hoveredTile.sector}
              </div>
            </div>
            <div className="text-right">
              <div className="font-mono text-base font-bold text-white tabular-nums">
                {formatPrice(hoveredTile.price)}
              </div>
              <div
                className={`font-mono text-xs font-semibold tabular-nums ${
                  hoveredTile.changePercent > 0
                    ? "text-rose-400"
                    : hoveredTile.changePercent < 0
                      ? "text-emerald-400"
                      : "text-slate-300"
                }`}
              >
                {formatSignedPercent(hoveredTile.changePercent)}
              </div>
            </div>
          </div>

          {/* 當日股價走勢 */}
          <div className="mt-2.5">
            <div className="mb-1 flex items-center justify-between text-[10px] text-slate-400">
              <span>當日股價走勢</span>
              {hoverDetail && (
                <span className="font-mono">
                  高 {formatPrice(hoverDetail.high)} / 低{" "}
                  {formatPrice(hoverDetail.low)}
                </span>
              )}
            </div>
            {hoverLoading || !hoverDetail ? (
              <div className="flex h-12 items-center justify-center rounded-lg bg-slate-900/70 text-[11px] text-slate-500">
                <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin text-amber-400" />
                載入當日走勢與區間漲跌...
              </div>
            ) : (
              <div className="rounded-lg bg-slate-900/70 px-2 py-1.5">
                <SparklineChart
                  id={`hover-${hoveredTile.code}`}
                  values={hoverDetail.intraday}
                  prevClose={hoverDetail.prevClose}
                  isUp={hoveredTile.changePercent > 0}
                  isFlat={Math.abs(hoveredTile.changePercent) < 0.005}
                  heightClass="h-11"
                />
              </div>
            )}
          </div>

          {/* 各日期區間漲跌 */}
          {hoverDetail && (
            <div className="mt-2.5">
              <div className="mb-1 text-[10px] text-slate-400">各期間漲跌幅</div>
              <div className="grid grid-cols-5 gap-1 text-center">
                {(
                  [
                    ["1日", hoverDetail.returns.d1],
                    ["5日", hoverDetail.returns.d5],
                    ["1月", hoverDetail.returns.m1],
                    ["3月", hoverDetail.returns.m3],
                    ["6月", hoverDetail.returns.m6],
                  ] as const
                ).map(([label, val]) => (
                  <div
                    key={label}
                    className="rounded-md border border-slate-800 bg-slate-900/80 py-1"
                  >
                    <div className="text-[10px] text-slate-500">{label}</div>
                    <div
                      className={`font-mono text-[10px] font-semibold tabular-nums ${
                        val === null
                          ? "text-slate-500"
                          : val > 0
                            ? "text-rose-400"
                            : val < 0
                              ? "text-emerald-400"
                              : "text-slate-300"
                      }`}
                    >
                      {formatSignedPercent(val)}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 同產業相關個股走勢 */}
          {peerStocks.length > 0 && (
            <div className="mt-2.5 border-t border-slate-800/80 pt-2">
              <div className="mb-1 text-[10px] text-slate-400">
                同產業相關個股今日表現
              </div>
              <div className="grid grid-cols-2 gap-1">
                {peerStocks.map((peer) => (
                  <div
                    key={peer.code}
                    className="flex items-center justify-between rounded bg-slate-900/70 px-2 py-1 text-[11px]"
                  >
                    <span className="truncate text-slate-300">
                      {peer.name}
                    </span>
                    <span
                      className={`font-mono font-semibold tabular-nums ${
                        peer.changePercent > 0
                          ? "text-rose-400"
                          : peer.changePercent < 0
                            ? "text-emerald-400"
                            : "text-slate-400"
                      }`}
                    >
                      {formatSignedPercent(peer.changePercent)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* 主要指標設定 Modal */}
      {showSettings && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
          onClick={() => setShowSettings(false)}
        >
          <div
            className="w-full max-w-2xl rounded-2xl border border-slate-700 bg-slate-950 p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h3 className="text-base font-bold text-white">
                  主要指標顯示設定
                </h3>
                <p className="mt-0.5 text-xs text-slate-400">
                  僅對已勾選的指標發送資料請求；建議選擇 10 項以符合 1920×1080 雙列最佳排版。
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowSettings(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 max-h-[60vh] space-y-4 overflow-y-auto pr-1">
              {categories.map((cat) => {
                const items = INDICATOR_CATALOG.filter((d) => d.category === cat);
                return (
                  <div key={cat}>
                    <div className="mb-1.5 text-xs font-semibold text-slate-400">
                      {cat}
                    </div>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                      {items.map((def) => {
                        const checked = selectedIds.includes(def.id);
                        return (
                          <button
                            key={def.id}
                            type="button"
                            onClick={() => toggleIndicatorId(def.id)}
                            className={`flex items-center justify-between rounded-xl border px-3 py-2 text-left text-xs transition ${
                              checked
                                ? "border-amber-500/60 bg-amber-500/10 text-amber-100"
                                : "border-slate-800 bg-slate-900/60 text-slate-400 hover:border-slate-700 hover:text-slate-200"
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="truncate font-semibold">
                                {def.name}
                              </div>
                              <div className="font-mono text-[10px] opacity-70">
                                {def.symbol}
                              </div>
                            </div>
                            <span
                              className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                                checked
                                  ? "border-amber-400 bg-amber-500 text-slate-950"
                                  : "border-slate-600 bg-slate-950"
                              }`}
                            >
                              {checked && <Check className="h-3 w-3" />}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleResetDefaultIndicators}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-slate-300 hover:bg-slate-800"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  恢復預設 10 項
                </button>
                <button
                  type="button"
                  onClick={handleSelectAllIndicators}
                  className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-slate-300 hover:bg-slate-800"
                >
                  全部選取 ({INDICATOR_CATALOG.length})
                </button>
              </div>
              <button
                type="button"
                onClick={() => setShowSettings(false)}
                className="rounded-lg bg-amber-500 px-4 py-1.5 text-xs font-semibold text-slate-950 hover:bg-amber-400"
              >
                完成（已選 {selectedIds.length} 項）
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
