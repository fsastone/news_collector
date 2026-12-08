import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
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
  getCachedDashboardMarket,
  INDICATOR_CATALOG,
  loadSelectedIndicatorIds,
  saveSelectedIndicatorIds,
  type MarketFreshness,
  type MarketIndicator,
  type SparkPoint,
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

const SECTOR_GRID_SPAN: Record<string, string> = {
  半導體: "lg:col-span-6 lg:row-span-2",
  電子零組件: "lg:col-span-3",
  金融保險: "lg:col-span-3",
  電腦及週邊: "lg:col-span-6",
  通信網路: "lg:col-span-4",
  航運: "lg:col-span-4",
  塑膠與油電石化: "lg:col-span-4",
  生技醫療: "lg:col-span-4",
  鋼鐵: "lg:col-span-4",
  玻璃陶瓷: "lg:col-span-4",
};

function formatMarketCap(capB: number): string {
  if (!Number.isFinite(capB) || capB <= 0) return "—";
  if (capB >= 10000) return `${(capB / 10000).toFixed(2)} 兆`;
  return `${Math.round(capB).toLocaleString("en-US")} 億`;
}

function formatTurnover(turnoverB: number | null): string {
  if (turnoverB === null || !Number.isFinite(turnoverB)) return "—";
  if (turnoverB >= 100) return `${turnoverB.toFixed(1)} 億`;
  return `${turnoverB.toFixed(2)} 億`;
}

/**
 * 冪次壓縮權重（cap^0.35）：
 * - 直接反映真實動態市值（如創意 8,500 億明顯大於旺宏 4,000 億）
 * - 同時壓縮極端值（台積電 27 兆不會吃光全部空間）
 */
function capTileWeight(marketCapB: number): number {
  return Math.pow(Math.max(30, marketCapB), 0.35);
}

/**
 * 將單一產業內的個股依「真實動態市值」由大到小切分為均衡列（每列至少 2 檔，絕不出現孤兒列）。
 */
function packSectorRows(stocks: TwStockTile[], isMegaSector: boolean): TwStockTile[][] {
  const sorted = [...stocks].sort((a, b) => b.marketCapB - a.marketCapB);
  const n = sorted.length;
  if (n <= 3) return [sorted];
  if (n === 4) return [sorted.slice(0, 2), sorted.slice(2, 4)];
  if (n === 5) return [sorted.slice(0, 2), sorted.slice(2, 5)];
  if (n === 6) return [sorted.slice(0, 3), sorted.slice(3, 6)];
  if (n === 7) return [sorted.slice(0, 2), sorted.slice(2, 4), sorted.slice(4, 7)];
  if (n === 8) return [sorted.slice(0, 2), sorted.slice(2, 5), sorted.slice(5, 8)];

  // 大型產業（如半導體 16 檔）：前列 2→3→3→4→4，確保權值大股面積較大且完全無孤兒列
  const pattern = isMegaSector ? [2, 3, 3, 4, 4] : [2, 3, 3, 3, 3];
  const rows: TwStockTile[][] = [];
  let cursor = 0;
  for (const size of pattern) {
    if (cursor >= n) break;
    const remaining = n - cursor;
    // 若剩下的剛好只多 1 檔，併入本列避免產生 1 檔孤兒列
    if (remaining - size === 1) {
      rows.push(sorted.slice(cursor, n));
      cursor = n;
      break;
    }
    rows.push(sorted.slice(cursor, cursor + size));
    cursor += size;
  }
  while (cursor < n) {
    const remaining = n - cursor;
    const take = remaining === 4 ? 2 : Math.min(3, remaining);
    if (remaining - take === 1) {
      rows.push(sorted.slice(cursor, n));
      break;
    }
    rows.push(sorted.slice(cursor, cursor + take));
    cursor += take;
  }
  return rows;
}

/**
 * 依總開盤時間（sessionStart ~ sessionEnd）作為 X 軸 0% ~ 100% 範圍，
 * 讓現有走勢如實繪製在對應的時間比例位置上，不會把少數資料點硬拉滿整張圖。
 */
function SparklineChart({
  points,
  sessionStart,
  sessionEnd,
  prevClose,
  isUp,
  isFlat,
  id,
  heightClass = "h-7",
}: {
  points: SparkPoint[];
  sessionStart: number;
  sessionEnd: number;
  prevClose: number;
  isUp: boolean;
  isFlat: boolean;
  id: string;
  heightClass?: string;
}) {
  const width = 140;
  const height = 34;
  const padY = 3;

  const safePoints =
    points.length >= 1 ? points : [{ time: sessionStart, price: prevClose }];
  const prices = safePoints.map((p) => p.price);
  const minVal = Math.min(...prices, prevClose);
  const maxVal = Math.max(...prices, prevClose);
  const spanY = maxVal - minVal || 1;
  const spanT = Math.max(1, sessionEnd - sessionStart);

  const toX = (t: number) => {
    const ratio = Math.max(0, Math.min(1, (t - sessionStart) / spanT));
    return ratio * width;
  };
  const toY = (v: number) =>
    height - padY - ((v - minVal) / spanY) * (height - padY * 2);

  const coords = safePoints.map((p) => ({
    x: toX(p.time),
    y: toY(p.price),
  }));

  const firstCoord = coords[0];
  const lastCoord = coords[coords.length - 1];
  const linePath =
    coords.length >= 2
      ? coords
          .map((p, idx) => `${idx === 0 ? "M" : "L"}${p.x.toFixed(1)},${p.y.toFixed(1)}`)
          .join(" ")
      : "";
  const areaPath =
    coords.length >= 2
      ? `${linePath} L${lastCoord.x.toFixed(1)},${height} L${firstCoord.x.toFixed(1)},${height} Z`
      : "";
  const prevY = toY(prevClose);

  const strokeColor = isFlat ? "#94a3b8" : isUp ? "#fb7185" : "#34d399";

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className={`${heightClass} w-full overflow-visible`}
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`grad-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={strokeColor} stopOpacity="0.26" />
          <stop offset="100%" stopColor={strokeColor} stopOpacity="0.0" />
        </linearGradient>
      </defs>
      {/* 總開盤時間底軸參考線（滿幅 100%） */}
      <line
        x1={0}
        y1={prevY}
        x2={width}
        y2={prevY}
        stroke="#475569"
        strokeWidth="0.8"
        strokeDasharray="2.5 2.5"
      />
      {areaPath && <path d={areaPath} fill={`url(#grad-${id})`} />}
      {linePath && (
        <path
          d={linePath}
          fill="none"
          stroke={strokeColor}
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
      {/* 最新點位標記，盤中進度一目了然 */}
      <circle
        cx={lastCoord.x}
        cy={lastCoord.y}
        r="2.1"
        fill={strokeColor}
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
    <div className="flex flex-col justify-between rounded-xl border border-slate-800/90 bg-slate-900/75 px-2.5 py-2 transition hover:border-slate-700">
      <div className="flex items-center justify-between gap-1">
        <div className="truncate text-[11px] font-semibold text-slate-100">
          {item.name}
        </div>
        <span
          title={item.lastTradeTimeStr}
          className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-1.5 py-0.5 text-[9px] font-medium leading-none ${getFreshnessPillClass(item.freshness)}`}
        >
          {item.freshness === "live" && (
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
          )}
          {item.freshnessLabel}
        </span>
      </div>

      <div className="mt-1 flex items-baseline justify-between gap-1">
        <div className="truncate font-mono text-sm font-bold tracking-tight text-white tabular-nums">
          {formatPrice(item.price)}
        </div>
        <span
          className={`shrink-0 rounded px-1 py-0.5 font-mono text-[10px] font-semibold tabular-nums ${toneBadge}`}
        >
          {isUp ? "▲" : isDown ? "▼" : ""}
          {formatSignedPercent(item.changePercent)}
        </span>
      </div>

      <div className="mt-1">
        <SparklineChart
          id={`ind-${item.id}`}
          points={item.sparkline}
          sessionStart={item.sessionStart}
          sessionEnd={item.sessionEnd}
          prevClose={item.prevClose}
          isUp={isUp}
          isFlat={isFlat}
          heightClass="h-7"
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

  // 初始化時優先從記憶體快取還原，切分頁零閃爍、不重複抓取
  const initialCache = useMemo(
    () => getCachedDashboardMarket(selectedIds),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  const [indicators, setIndicators] = useState<MarketIndicator[]>(
    initialCache.indicators ?? []
  );
  const [indicatorsLive, setIndicatorsLive] = useState(
    initialCache.indicatorsLive
  );
  const [sectors, setSectors] = useState<TwSectorGroup[]>(
    initialCache.sectors ?? []
  );
  const [heatmapLive, setHeatmapLive] = useState(initialCache.heatmapLive);
  const [updatedAt, setUpdatedAt] = useState<string>(initialCache.updatedAt);
  const [refreshing, setRefreshing] = useState(false);

  // Floating Hover Popover state
  const [hoveredTile, setHoveredTile] = useState<TwStockTile | null>(null);
  const [hoverPos, setHoverPos] = useState<{ x: number; y: number }>({
    x: 0,
    y: 0,
  });
  const [hoverDetail, setHoverDetail] = useState<StockHoverDetail | null>(null);
  const [hoverLoading, setHoverLoading] = useState(false);
  const hoverTimerRef = useRef<number | null>(null);

  const loadAllMarket = useCallback(
    async (ids: string[], forceRefresh = false) => {
      setRefreshing(true);
      try {
        const [indRes, hmRes] = await Promise.all([
          fetchSelectedIndicators(ids, forceRefresh),
          fetchTaiwanHeatmap(forceRefresh),
        ]);
        setIndicators(indRes.indicators);
        setIndicatorsLive(indRes.anyLive);
        setSectors(hmRes.sectors);
        setHeatmapLive(hmRes.heatmapLive);
        setUpdatedAt(indRes.updatedAt || hmRes.updatedAt);
      } finally {
        setRefreshing(false);
      }
    },
    []
  );

  // 初次載入或變更已選指標時：若有有效快取則直接使用，否則抓取
  useEffect(() => {
    const cached = getCachedDashboardMarket(selectedIds);
    if (cached.isFresh && cached.indicators && cached.sectors) {
      setIndicators(cached.indicators);
      setIndicatorsLive(cached.indicatorsLive);
      setSectors(cached.sectors);
      setHeatmapLive(cached.heatmapLive);
      setUpdatedAt(cached.updatedAt);
      return;
    }
    void loadAllMarket(selectedIds, false);
  }, [selectedIds, loadAllMarket]);

  // 智慧更新：網頁閒置/切換至別的分頁時不輪詢；切回本分頁且資料過期 (>3分) 才更新
  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        const cached = getCachedDashboardMarket(selectedIds);
        if (!cached.isFresh) {
          void loadAllMarket(selectedIds, false);
        }
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [selectedIds, loadAllMarket]);

  function toggleIndicatorId(id: string) {
    setSelectedIds((prev) => {
      const exists = prev.includes(id);
      if (exists && prev.length <= 1) return prev;
      const next = exists ? prev.filter((x) => x !== id) : [...prev, id];
      saveSelectedIndicatorIds(next);
      return next;
    });
  }

  function moveIndicator(id: string, delta: -1 | 1) {
    setSelectedIds((prev) => {
      const idx = prev.indexOf(id);
      const target = idx + delta;
      if (idx < 0 || target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      [next[idx], next[target]] = [next[target], next[idx]];
      saveSelectedIndicatorIds(next);
      // 同步即時重排畫面上的指標陣列，不閃爍
      setIndicators((cur) => {
        const byId = new Map(cur.map((i) => [i.id, i]));
        const reordered = next
          .map((nid) => byId.get(nid))
          .filter((x): x is MarketIndicator => Boolean(x));
        return reordered.length > 0 ? reordered : cur;
      });
      return next;
    });
  }

  function handleResetDefaultIndicators() {
    const next = [...DEFAULT_SELECTED_INDICATOR_IDS];
    saveSelectedIndicatorIds(next);
    setSelectedIds(next);
  }

  function handleSelectAllIndicators() {
    const next = INDICATOR_CATALOG.map((d) => d.id);
    saveSelectedIndicatorIds(next);
    setSelectedIds(next);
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
  const isLiveConnected = indicatorsLive || heatmapLive;

  return (
    <>
    <section className="space-y-4 rounded-2xl border border-slate-800/90 bg-slate-900/45 p-4 sm:p-5">
      {/* Header */}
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

        <div className="flex flex-wrap items-center gap-2 text-xs">
          {/* 合併為單一按鈕：平時顯示「即時連線 hh:mm:ss」，懸停切換為「更新行情」 */}
          <button
            type="button"
            onClick={() => void loadAllMarket(selectedIds, true)}
            disabled={refreshing}
            className="group inline-flex min-w-[144px] items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-amber-500/60 hover:bg-slate-800 hover:text-amber-300 disabled:opacity-60"
          >
            {refreshing ? (
              <>
                <RefreshCw className="h-3.5 w-3.5 animate-spin text-amber-400" />
                <span>更新行情中...</span>
              </>
            ) : (
              <>
                <span className="inline-flex items-center gap-1.5 group-hover:hidden">
                  <Activity
                    className={`h-3.5 w-3.5 ${isLiveConnected ? "text-emerald-400" : "text-slate-400"}`}
                  />
                  <span className="font-mono tabular-nums">
                    {isLiveConnected ? "即時連線" : "模擬行情"}{" "}
                    {updatedAt || "--:--:--"}
                  </span>
                </span>
                <span className="hidden items-center gap-1.5 group-hover:inline-flex">
                  <RefreshCw className="h-3.5 w-3.5 text-amber-400" />
                  <span>更新行情</span>
                </span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => setShowSettings(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-amber-500/60 hover:text-amber-300"
          >
            <Settings2 className="h-3.5 w-3.5" />
            指標設定
          </button>
        </div>
      </div>

      {/* Part 1: 主要指標變化（1920x1080 單列一次顯示 10 個：2xl:grid-cols-10） */}
      <div>
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-300">
            <BarChart3 className="h-3.5 w-3.5 text-amber-400" />
            主要指標變化
          </div>
          <div className="flex flex-wrap items-center gap-2 text-[10px] text-slate-500">
            <span className="inline-flex items-center gap-1">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              即時
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
              今日收 / 盤前後
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-1.5 w-1.5 rounded-full bg-slate-500" />
              前日收盤
            </span>
          </div>
        </div>

        {indicators.length === 0 ? (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-10">
            {Array.from({ length: Math.min(selectedIds.length, 10) }).map((_, i) => (
              <div
                key={i}
                className="h-24 animate-pulse rounded-xl border border-slate-800 bg-slate-900/60"
              />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-10">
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
            台股即時產業熱力圖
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
              const spanClass =
                SECTOR_GRID_SPAN[group.sector] || "lg:col-span-4";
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

                  <div className="flex flex-1 flex-col gap-1.5">
                    {packSectorRows(group.stocks, isLargest).map((row, rowIdx) => {
                      const isTopWeightRow = isLargest && rowIdx === 0;
                      const rowHeightClass = isTopWeightRow
                        ? "min-h-[84px]"
                        : isLargest && rowIdx <= 2
                          ? "min-h-[64px]"
                          : "min-h-[54px]";
                      return (
                        <div
                          key={`${group.sector}-row-${rowIdx}`}
                          className="flex flex-1 gap-1.5"
                        >
                          {row.map((stock) => {
                            const style = getHeatmapTileStyle(stock.changePercent);
                            const lWeight = capTileWeight(stock.marketCapB);
                            const isMega = stock.code === "2330";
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
                                  flexGrow: lWeight,
                                  flexBasis: 0,
                                }}
                                className={`flex min-w-0 flex-col items-center justify-center overflow-hidden rounded-lg border px-1.5 py-1.5 text-center transition ${rowHeightClass} ${style.bg} ${style.border} ${style.text}`}
                              >
                                <span
                                  className={`w-full truncate font-bold leading-tight ${
                                    isMega ? "text-sm sm:text-base" : "text-[11px] sm:text-xs"
                                  }`}
                                >
                                  {stock.name}
                                </span>
                                <span
                                  className={`mt-0.5 w-full truncate font-mono font-semibold leading-tight tabular-nums ${
                                    isMega ? "text-xs sm:text-sm" : "text-[10px] sm:text-[11px]"
                                  }`}
                                >
                                  {formatSignedPercent(stock.changePercent)}
                                </span>
                                <span className="hidden w-full truncate text-[10px] opacity-75 sm:block">
                                  {stock.code}
                                </span>
                              </button>
                            );
                          })}
                        </div>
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

      {/* 個股懸浮詳細視窗（使用 Portal 脫離 section 排版流，徹底杜絕底部高度跳動） */}
      {hoveredTile &&
        createPortal(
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

          {/* 動態市值與當日成交值 */}
          <div className="mt-2 grid grid-cols-2 gap-1.5 rounded-lg bg-slate-900/75 px-2.5 py-1.5 text-[11px]">
            <div className="flex items-center justify-between gap-1">
              <span className="text-slate-500">市值</span>
              <span className="font-mono font-semibold text-amber-200 tabular-nums">
                {formatMarketCap(hoveredTile.marketCapB)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-1">
              <span className="text-slate-500">成交值</span>
              <span className="font-mono font-semibold text-sky-200 tabular-nums">
                {formatTurnover(hoveredTile.turnoverB)}
              </span>
            </div>
          </div>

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
                  points={hoverDetail.intraday}
                  sessionStart={hoverDetail.sessionStart}
                  sessionEnd={hoverDetail.sessionEnd}
                  prevClose={hoverDetail.prevClose}
                  isUp={hoveredTile.changePercent > 0}
                  isFlat={Math.abs(hoveredTile.changePercent) < 0.005}
                  heightClass="h-11"
                />
              </div>
            )}
          </div>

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
          </div>,
          document.body
        )}

      {/* 主要指標設定 Modal */}
      {showSettings &&
        createPortal(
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
                  僅對已勾選的指標發送資料請求；1920×1080 螢幕單列可同時顯示 10 項指標。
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

            <div className="mt-4 max-h-[65vh] space-y-4 overflow-y-auto pr-1">
              {/* 已選指標順序調整區 */}
              <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-3">
                <div className="mb-2 flex items-center justify-between text-xs font-semibold text-slate-300">
                  <span>顯示順序（由左至右，點 ◀ / ▶ 調整）</span>
                  <span className="text-[11px] font-normal text-slate-500">
                    共 {selectedIds.length} 項
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {selectedIds.map((id, idx) => {
                    const def = INDICATOR_CATALOG.find((d) => d.id === id);
                    if (!def) return null;
                    return (
                      <div
                        key={id}
                        className="inline-flex items-center gap-1 rounded-lg border border-amber-500/40 bg-amber-500/10 px-2 py-1 text-[11px] text-amber-100"
                      >
                        <span className="font-mono text-[10px] text-amber-400/80">
                          {idx + 1}.
                        </span>
                        <span className="font-medium">{def.name}</span>
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => moveIndicator(id, -1)}
                          title="往前移"
                          className="rounded px-1 text-[10px] text-slate-300 hover:bg-slate-800 hover:text-white disabled:opacity-25"
                        >
                          ◀
                        </button>
                        <button
                          type="button"
                          disabled={idx === selectedIds.length - 1}
                          onClick={() => moveIndicator(id, 1)}
                          title="往後移"
                          className="rounded px-1 text-[10px] text-slate-300 hover:bg-slate-800 hover:text-white disabled:opacity-25"
                        >
                          ▶
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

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
                  全部選取
                </button>
              </div>
              <button
                type="button"
                onClick={() => setShowSettings(false)}
                className="rounded-lg bg-amber-500 px-4 py-1.5 text-xs font-semibold text-slate-950 hover:bg-amber-400"
              >
                完成
              </button>
            </div>
          </div>
          </div>,
          document.body
        )}
    </>
  );
}
