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
  isTaiwanStockMarketOpenNow,
  loadSelectedIndicatorIds,
  saveSelectedIndicatorIds,
  type MarketFreshness,
  type MarketIndicator,
  type SparkPoint,
  type StockHoverDetail,
  type TwSectorGroup,
  type TwStockTile,
} from "../lib/marketData";
import { computeSquarifiedTreemap } from "../lib/treemap";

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

function getHeatmapTileColor(pct: number): { bg: string; text: string } {
  // 11 階台股紅漲綠跌熱力色階（5 綠 + 1 平盤 + 5 紅：-9/-7/-5/-2.5/-0.5 / 平 / +0.5/+2.5/+5/+7/+9）
  if (pct >= 9) return { bg: "bg-[#ff2e4c] hover:bg-[#ff4761]", text: "text-white" };
  if (pct >= 7) return { bg: "bg-[#e11d48] hover:bg-[#f43f5e]", text: "text-white" };
  if (pct >= 5) return { bg: "bg-[#be123c] hover:bg-[#e11d48]", text: "text-white" };
  if (pct >= 2.5) return { bg: "bg-[#9f1239] hover:bg-[#be123c]", text: "text-rose-50" };
  if (pct >= 0.5) return { bg: "bg-[#5c162b] hover:bg-[#881337]", text: "text-rose-100" };
  if (pct <= -9) return { bg: "bg-[#00c853] hover:bg-[#00e676]", text: "text-slate-950" };
  if (pct <= -7) return { bg: "bg-[#059669] hover:bg-[#10b981]", text: "text-white" };
  if (pct <= -5) return { bg: "bg-[#047857] hover:bg-[#059669]", text: "text-white" };
  if (pct <= -2.5) return { bg: "bg-[#065f46] hover:bg-[#047857]", text: "text-emerald-50" };
  if (pct <= -0.5) return { bg: "bg-[#0b3d30] hover:bg-[#064e3b]", text: "text-emerald-100" };
  return { bg: "bg-slate-800 hover:bg-slate-700", text: "text-slate-200" };
}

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
      <circle cx={lastCoord.x} cy={lastCoord.y} r="2.1" fill={strokeColor} />
    </svg>
  );
}

function IndicatorCard({
  item,
  canDrag,
  isDragging,
  isDragOver,
  onDragStart,
  onDragOver,
  onDrop,
  onDragEnd,
}: {
  item: MarketIndicator;
  canDrag: boolean;
  isDragging: boolean;
  isDragOver: boolean;
  onDragStart: () => void;
  onDragOver: (e: React.DragEvent) => void;
  onDrop: () => void;
  onDragEnd: () => void;
}) {
  const isUp = item.changePercent > 0.005;
  const isDown = item.changePercent < -0.005;
  const isFlat = !isUp && !isDown;

  const toneBadge = isFlat
    ? "bg-slate-800 text-slate-300"
    : isUp
      ? "bg-rose-500/15 text-rose-300"
      : "bg-emerald-500/15 text-emerald-300";

  return (
    <div
      draggable={canDrag}
      onDragStart={canDrag ? onDragStart : undefined}
      onDragOver={canDrag ? onDragOver : undefined}
      onDrop={canDrag ? onDrop : undefined}
      onDragEnd={canDrag ? onDragEnd : undefined}
      title={canDrag ? "可拖曳卡片調整顯示順序" : undefined}
      className={`flex flex-col justify-between rounded-lg border bg-slate-900/75 px-1.5 py-1.5 transition select-none sm:rounded-xl sm:px-2.5 sm:py-2 ${
        canDrag ? "cursor-grab active:cursor-grabbing" : ""
      } ${
        isDragOver
          ? "border-amber-400 ring-2 ring-amber-400/35"
          : isDragging
            ? "border-slate-600 opacity-45"
            : "border-slate-800/90 hover:border-slate-700"
      }`}
    >
      <div className="flex items-center justify-between gap-1">
        <div className="truncate text-[10px] font-semibold text-slate-100 sm:text-[11px]">
          {item.name}
        </div>
        {/* 手機版精簡為狀態小圓點，節省空間以容納 3 欄；sm 以上顯示完整文字標籤 */}
        <span
          title={item.lastTradeTimeStr}
          className={`h-1.5 w-1.5 shrink-0 rounded-full sm:hidden ${
            item.freshness === "live"
              ? "animate-pulse bg-emerald-400"
              : item.freshness === "extended"
                ? "bg-amber-400"
                : "bg-slate-500"
          }`}
        />
        <span
          title={item.lastTradeTimeStr}
          className={`hidden shrink-0 items-center gap-1 rounded-full border px-1.5 py-0.5 text-[9px] font-medium leading-none sm:inline-flex ${getFreshnessPillClass(item.freshness)}`}
        >
          {item.freshness === "live" && (
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
          )}
          {item.freshnessLabel}
        </span>
      </div>

      <div className="mt-0.5 flex flex-wrap items-baseline justify-between gap-x-1 gap-y-0.5 sm:mt-1 sm:flex-nowrap">
        {item.freshness === "loading" || !Number.isFinite(item.price) ? (
          <>
            <div className="font-mono text-xs font-bold text-slate-500 sm:text-sm">—</div>
            <span className="shrink-0 rounded bg-slate-800/80 px-1 py-0.5 font-mono text-[9px] text-slate-500 sm:text-[10px]">
              —
            </span>
          </>
        ) : (
          <>
            <div className="truncate font-mono text-xs font-bold tracking-tight text-white tabular-nums sm:text-sm">
              {formatPrice(item.price)}
            </div>
            <span
              className={`shrink-0 rounded px-1 py-0.5 font-mono text-[9px] font-semibold tabular-nums sm:text-[10px] ${toneBadge}`}
            >
              {isUp ? "▲" : isDown ? "▼" : ""}
              {formatSignedPercent(item.changePercent)}
            </span>
          </>
        )}
      </div>

      <div className="mt-1">
        {item.freshness === "loading" || item.sparkline.length === 0 ? (
          <div className="flex h-5 items-center justify-center rounded bg-slate-950/50 text-[9px] text-slate-500 sm:h-7 sm:text-[10px]">
            同步中…
          </div>
        ) : (
          <SparklineChart
            id={`ind-${item.id}`}
            points={item.sparkline}
            sessionStart={item.sessionStart}
            sessionEnd={item.sessionEnd}
            prevClose={item.prevClose}
            isUp={isUp}
            isFlat={isFlat}
            heightClass="h-5 sm:h-7"
          />
        )}
      </div>
    </div>
  );
}

const TREEMAP_VIRTUAL_W = 1600;
const TREEMAP_VIRTUAL_H = 470;
const SECTOR_HEADER_H = 22;

const MOBILE_TREEMAP_W = 390;
const MOBILE_TREEMAP_H = 440;
const MOBILE_SECTOR_HEADER_H = 15;

export function LiveMarketSection({
  onSelectStockForWatchlist,
}: LiveMarketSectionProps) {
  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    loadSelectedIndicatorIds()
  );
  const [showSettings, setShowSettings] = useState(false);

  // 僅桌面精細指標裝置允許拖曳排序（手機/觸控裝置禁用，避免滑動誤觸）
  const [canDrag, setCanDrag] = useState(false);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);

  useEffect(() => {
    const mq = window.matchMedia("(pointer: fine) and (min-width: 768px)");
    const update = () => setCanDrag(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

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

  const lastAutoRefreshRef = useRef<number>(Date.now());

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
        if (hmRes.sectors.length > 0 || !heatmapLive) {
          setSectors(hmRes.sectors);
          setHeatmapLive(hmRes.heatmapLive);
        }
        setUpdatedAt(indRes.updatedAt || hmRes.updatedAt);
        lastAutoRefreshRef.current = Date.now();
      } finally {
        setRefreshing(false);
      }
    },
    [heatmapLive]
  );

  const loadIndicatorsOnly = useCallback(
    async (ids: string[], forceRefresh = false) => {
      setRefreshing(true);
      try {
        const indRes = await fetchSelectedIndicators(ids, forceRefresh);
        setIndicators(indRes.indicators);
        setIndicatorsLive(indRes.anyLive);
        setUpdatedAt(indRes.updatedAt);
        lastAutoRefreshRef.current = Date.now();
      } finally {
        setRefreshing(false);
      }
    },
    []
  );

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

  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        const cached = getCachedDashboardMarket(selectedIds);
        if (!cached.isFresh) {
          if (isTaiwanStockMarketOpenNow() || sectors.length === 0) {
            void loadAllMarket(selectedIds, false);
          } else {
            void loadIndicatorsOnly(selectedIds, false);
          }
        }
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [selectedIds, sectors.length, loadAllMarket, loadIndicatorsOnly]);

  // 智慧動態自動更新（僅頁面可見時執行）：
  // - 台股開盤時間（週一~五 08:55-13:35）：每 5 分鐘更新主要指標 + 台股熱力圖
  // - 非台股開盤時間：每 30 分鐘僅更新主要指標（不重抓已收盤之台股熱力圖）
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      const twOpen = isTaiwanStockMarketOpenNow();
      const intervalMs = twOpen ? 5 * 60_000 : 30 * 60_000;
      if (Date.now() - lastAutoRefreshRef.current < intervalMs) return;
      if (twOpen) {
        void loadAllMarket(selectedIds, true);
      } else {
        void loadIndicatorsOnly(selectedIds, true);
      }
    }, 60_000);
    return () => window.clearInterval(timer);
  }, [selectedIds, loadAllMarket, loadIndicatorsOnly]);

  function toggleIndicatorId(id: string) {
    setSelectedIds((prev) => {
      const exists = prev.includes(id);
      if (exists && prev.length <= 1) return prev;
      const next = exists ? prev.filter((x) => x !== id) : [...prev, id];
      saveSelectedIndicatorIds(next);
      return next;
    });
  }

  function handleDropIndicator(targetId: string) {
    if (!draggedId || draggedId === targetId) {
      setDraggedId(null);
      setDragOverId(null);
      return;
    }
    setSelectedIds((prev) => {
      const fromIdx = prev.indexOf(draggedId);
      const toIdx = prev.indexOf(targetId);
      if (fromIdx < 0 || toIdx < 0) return prev;
      const next = [...prev];
      const [moved] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, moved);
      saveSelectedIndicatorIds(next);
      setIndicators((cur) => {
        const byId = new Map(cur.map((i) => [i.id, i]));
        const reordered = next
          .map((nid) => byId.get(nid))
          .filter((x): x is MarketIndicator => Boolean(x));
        return reordered.length > 0 ? reordered : cur;
      });
      return next;
    });
    setDraggedId(null);
    setDragOverId(null);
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

  // 兩層無縫 Squarified Treemap（產業依總市值^0.38、個股依市值^0.33，兼顧大股辨識度與小股可讀性）
  const treemapSectors = useMemo(() => {
    if (sectors.length === 0) return [];
    const sectorInputs = sectors.map((group) => ({
      id: group.sector,
      value: Math.pow(Math.max(1200, group.totalWeight), 0.38),
      data: group,
    }));
    const sectorRects = computeSquarifiedTreemap(
      sectorInputs,
      TREEMAP_VIRTUAL_W,
      TREEMAP_VIRTUAL_H
    );

    return sectorRects.map((sRect) => {
      const innerH = Math.max(36, sRect.h - SECTOR_HEADER_H);
      const stockInputs = sRect.data.stocks.map((st) => ({
        id: st.code,
        value: Math.pow(Math.max(90, st.marketCapB), 0.33),
        data: st,
      }));
      const stockRects = computeSquarifiedTreemap(stockInputs, sRect.w, innerH);
      return {
        ...sRect,
        stockRects,
      };
    });
  }, [sectors]);

  // 手機版直向無縫 Squarified Treemap（參考 FinLab Studio：緊湊呈現整體熱力分佈，小方塊自動隱藏文字）
  const mobileTreemapSectors = useMemo(() => {
    if (sectors.length === 0) return [];
    const sectorInputs = sectors.map((group) => ({
      id: group.sector,
      value: Math.pow(Math.max(1200, group.totalWeight), 0.42),
      data: group,
    }));
    const sectorRects = computeSquarifiedTreemap(
      sectorInputs,
      MOBILE_TREEMAP_W,
      MOBILE_TREEMAP_H
    );

    return sectorRects.map((sRect) => {
      const innerH = Math.max(20, sRect.h - MOBILE_SECTOR_HEADER_H);
      const stockInputs = sRect.data.stocks.map((st) => ({
        id: st.code,
        value: Math.pow(Math.max(60, st.marketCapB), 0.38),
        data: st,
      }));
      const stockRects = computeSquarifiedTreemap(stockInputs, sRect.w, innerH);
      return {
        ...sRect,
        stockRects,
      };
    });
  }, [sectors]);

  function handleTileMouseEnter(
    tile: TwStockTile,
    e: React.MouseEvent<HTMLButtonElement>
  ) {
    const rect = e.currentTarget.getBoundingClientRect();
    const popW = 320;
    const popH = 340;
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
      <section className="space-y-2.5">
        {/* Header（手機版標題與行情/設定按鈕同行，移除標籤與時間節省空間） */}
        <div className="flex items-center justify-between gap-1.5 border-b border-slate-800/70 pb-2 md:flex-wrap md:gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="hidden items-center gap-1.5 rounded-full border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300 md:inline-flex">
              <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
              即時市場資訊
            </span>
            <h2 className="truncate text-xs font-bold text-white sm:text-base md:text-lg">
              全球主要指標與台股產業熱力圖
            </h2>
          </div>

          <div className="flex shrink-0 items-center gap-1 text-xs md:gap-2">
            <button
              type="button"
              onClick={() => void loadAllMarket(selectedIds, true)}
              disabled={refreshing}
              className="group inline-flex items-center justify-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] font-medium text-slate-200 transition hover:border-amber-500/60 hover:bg-slate-800 hover:text-amber-300 disabled:opacity-60 md:min-w-[144px] md:gap-1.5 md:px-3 md:py-1.5 md:text-xs"
            >
              {refreshing ? (
                <>
                  <RefreshCw className="h-3 w-3 animate-spin text-amber-400 md:h-3.5 md:w-3.5" />
                  <span className="md:hidden">更新中</span>
                  <span className="hidden md:inline">更新行情中...</span>
                </>
              ) : (
                <>
                  <span className="inline-flex items-center gap-1 md:gap-1.5 md:group-hover:hidden">
                    <Activity
                      className={`h-3 w-3 md:h-3.5 md:w-3.5 ${isLiveConnected ? "text-emerald-400" : "text-slate-400"}`}
                    />
                    <span className="md:hidden">
                      {isLiveConnected ? "即時" : "行情"}
                    </span>
                    <span className="hidden font-mono tabular-nums md:inline">
                      {isLiveConnected ? "即時連線" : "模擬行情"}{" "}
                      {updatedAt || "--:--:--"}
                    </span>
                  </span>
                  <span className="hidden items-center gap-1.5 md:group-hover:inline-flex">
                    <RefreshCw className="h-3.5 w-3.5 text-amber-400" />
                    <span>更新行情</span>
                  </span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setShowSettings(true)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] font-medium text-slate-200 transition hover:border-amber-500/60 hover:text-amber-300 md:gap-1.5 md:px-3 md:py-1.5 md:text-xs"
            >
              <Settings2 className="h-3 w-3 md:h-3.5 md:w-3.5" />
              <span className="md:hidden">設定</span>
              <span className="hidden md:inline">指標設定</span>
            </button>
          </div>
        </div>

        {/* Part 1: 主要指標變化（桌面可拖曳調整順序，手機停用拖曳防誤觸） */}
        <div>
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-300">
              <BarChart3 className="h-3.5 w-3.5 text-amber-400" />
              主要指標變化
            </div>
            <div className="flex flex-wrap items-center gap-2 text-[10px] text-slate-500">
              {canDrag && (
                <span className="hidden text-slate-500 xl:inline">
                  可拖曳卡片調整順序 ·
                </span>
              )}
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
                休市 / 前日
              </span>
            </div>
          </div>

          {indicators.length === 0 ? (
            <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-4 sm:gap-2 md:grid-cols-5 2xl:grid-cols-10">
              {Array.from({ length: Math.min(selectedIds.length, 10) }).map(
                (_, i) => (
                  <div
                    key={i}
                    className="h-20 animate-pulse rounded-lg border border-slate-800 bg-slate-900/60 sm:h-24 sm:rounded-xl"
                  />
                )
              )}
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-4 sm:gap-2 md:grid-cols-5 2xl:grid-cols-10">
              {indicators.map((ind) => (
                <IndicatorCard
                  key={ind.id}
                  item={ind}
                  canDrag={canDrag}
                  isDragging={draggedId === ind.id}
                  isDragOver={dragOverId === ind.id && draggedId !== ind.id}
                  onDragStart={() => setDraggedId(ind.id)}
                  onDragOver={(e) => {
                    e.preventDefault();
                    if (dragOverId !== ind.id) setDragOverId(ind.id);
                  }}
                  onDrop={() => handleDropIndicator(ind.id)}
                  onDragEnd={() => {
                    setDraggedId(null);
                    setDragOverId(null);
                  }}
                />
              ))}
            </div>
          )}
        </div>

        {/* Part 2: 台股即時產業熱力圖（FinLab Studio 無縫緊湊 Squarified Treemap） */}
        <div className="pt-0.5">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-300">
              <Flame className="h-3.5 w-3.5 text-rose-400" />
              台股即時產業熱力圖
            </div>

            <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-400">
              <span className="hidden text-slate-500 sm:inline">
                依動態市值比例繪製 · 懸停看詳情 · 點擊開啟個股看盤
              </span>
              <div className="flex items-center gap-1 text-[10px]">
                <span className="text-emerald-400">-9%</span>
                <span className="h-2.5 w-2.5 rounded-xs bg-[#00c853]" title="-9% 以下" />
                <span className="h-2.5 w-2.5 rounded-xs bg-[#059669]" title="-7%" />
                <span className="h-2.5 w-2.5 rounded-xs bg-[#047857]" title="-5%" />
                <span className="h-2.5 w-2.5 rounded-xs bg-[#065f46]" title="-2.5%" />
                <span className="h-2.5 w-2.5 rounded-xs bg-[#0b3d30]" title="-0.5%" />
                <span className="h-2.5 w-2.5 rounded-xs bg-slate-800" title="平盤" />
                <span className="h-2.5 w-2.5 rounded-xs bg-[#5c162b]" title="+0.5%" />
                <span className="h-2.5 w-2.5 rounded-xs bg-[#9f1239]" title="+2.5%" />
                <span className="h-2.5 w-2.5 rounded-xs bg-[#be123c]" title="+5%" />
                <span className="h-2.5 w-2.5 rounded-xs bg-[#e11d48]" title="+7%" />
                <span className="h-2.5 w-2.5 rounded-xs bg-[#ff2e4c]" title="+9% 以上" />
                <span className="text-rose-400">+9%</span>
              </div>
            </div>
          </div>

          {sectors.length === 0 ? (
            <div className="flex h-[460px] flex-col items-center justify-center gap-2 rounded-xl border border-slate-800/80 bg-slate-900/40 text-xs text-slate-400">
              <Loader2 className="h-5 w-5 animate-spin text-slate-400" />
              <span>台股產業熱力圖讀取中…</span>
            </div>
          ) : (
            <>
              {/* 桌面版：無縫緊湊 FinLab Studio 風格 Treemap（固定總高度、零產業間距） */}
              <div className="relative hidden h-[440px] w-full overflow-hidden rounded-xl border border-slate-950 bg-slate-950 md:block lg:h-[470px]">
                {treemapSectors.map((sRect) => {
                  const secUp = sRect.data.weightedChangePercent > 0.005;
                  const secDown = sRect.data.weightedChangePercent < -0.005;
                  return (
                    <div
                      key={sRect.id}
                      style={{
                        left: `${sRect.leftPct}%`,
                        top: `${sRect.topPct}%`,
                        width: `${sRect.widthPct}%`,
                        height: `${sRect.heightPct}%`,
                      }}
                      className="absolute flex flex-col border-r-2 border-b-2 border-slate-950 bg-slate-950"
                    >
                      {/* 緊湊產業標題條 */}
                      <div className="flex h-[20px] shrink-0 items-center justify-between gap-1 bg-slate-900/95 px-1.5 text-[10px] leading-none">
                        <span className="truncate font-bold text-slate-200">
                          {sRect.data.sector}
                        </span>
                        <span
                          className={`shrink-0 font-mono font-semibold tabular-nums ${
                            secUp
                              ? "text-rose-400"
                              : secDown
                                ? "text-emerald-400"
                                : "text-slate-400"
                          }`}
                        >
                          {formatSignedPercent(sRect.data.weightedChangePercent)}
                        </span>
                      </div>

                      {/* 產業內無縫個股 Treemap */}
                      <div className="relative flex-1 overflow-hidden">
                        {sRect.stockRects.map((stRect) => {
                          const stock = stRect.data;
                          const color = getHeatmapTileColor(stock.changePercent);
                          // 依方塊實際面積與短邊動態計算字級（台積電 ~32px、聯發科 ~24-26px、小股 9-11px）
                          const effDim = Math.min(stRect.w * 0.85, stRect.h * 1.25);
                          const nameFontPx = Math.max(
                            9,
                            Math.min(34, Math.round(effDim * 0.165))
                          );
                          const pctFontPx = Math.max(
                            8,
                            Math.min(20, Math.round(nameFontPx * 0.62))
                          );
                          const showPct = stRect.h >= 24 && stRect.w >= 34;
                          const showCode = stRect.h >= 62 && stRect.w >= 76;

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
                                left: `${stRect.leftPct}%`,
                                top: `${stRect.topPct}%`,
                                width: `${stRect.widthPct}%`,
                                height: `${stRect.heightPct}%`,
                              }}
                              className={`absolute flex flex-col items-center justify-center overflow-hidden border-r border-b border-slate-950/90 px-0.5 text-center transition ${color.bg} ${color.text}`}
                            >
                              <span
                                style={{ fontSize: `${nameFontPx}px` }}
                                className="w-full truncate font-bold leading-tight"
                              >
                                {stock.name}
                              </span>
                              {showPct && (
                                <span
                                  style={{ fontSize: `${pctFontPx}px` }}
                                  className="w-full truncate font-mono font-semibold leading-tight tabular-nums opacity-95"
                                >
                                  {formatSignedPercent(stock.changePercent)}
                                </span>
                              )}
                              {showCode && (
                                <span className="mt-0.5 text-[10px] leading-none opacity-75">
                                  {stock.code}
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* 手機版：參考 FinLab Studio 直向緊湊 Squarified Treemap（純熱力展示，關閉點擊跳轉避免誤觸） */}
              <div className="relative h-[440px] w-full overflow-hidden rounded-lg border border-slate-950 bg-slate-950 md:hidden">
                {mobileTreemapSectors.map((sRect) => {
                  const secUp = sRect.data.weightedChangePercent > 0.005;
                  const secDown = sRect.data.weightedChangePercent < -0.005;
                  const showSecPct = sRect.w >= 76;
                  return (
                    <div
                      key={sRect.id}
                      style={{
                        left: `${sRect.leftPct}%`,
                        top: `${sRect.topPct}%`,
                        width: `${sRect.widthPct}%`,
                        height: `${sRect.heightPct}%`,
                      }}
                      className="absolute flex flex-col overflow-hidden border border-slate-950 bg-slate-950"
                    >
                      <div className="flex h-[15px] shrink-0 items-center justify-between gap-1 bg-slate-900 px-1 text-[9px] leading-none">
                        <span className="truncate font-semibold text-slate-200">
                          {sRect.data.sector}
                        </span>
                        {showSecPct && (
                          <span
                            className={`shrink-0 font-mono font-semibold tabular-nums ${
                              secUp
                                ? "text-rose-400"
                                : secDown
                                  ? "text-emerald-400"
                                  : "text-slate-400"
                            }`}
                          >
                            {formatSignedPercent(sRect.data.weightedChangePercent)}
                          </span>
                        )}
                      </div>

                      <div className="relative flex-1 bg-slate-950">
                        {sRect.stockRects.map((stRect) => {
                          const stock = stRect.data;
                          const color = getHeatmapTileColor(stock.changePercent);
                          const showName = stRect.w >= 16 && stRect.h >= 12;
                          // 僅對具備足夠垂直高度的方塊（如方形／直立矩形：緯創、華碩、創意、信驊等）加顯示漲跌幅，
                          // 扁平橫向矩形（如長榮航、陽明、金像電）維持僅顯示名稱，保持顏色為主、文字為輔的視覺比例
                          const showPct = stRect.h >= 34 && stRect.w >= 30;
                          const charCount = Math.max(2, stock.name.length);
                          const maxWFont = (stRect.w - 3) / charCount;
                          const maxHFont = showPct ? stRect.h * 0.34 : stRect.h * 0.56;
                          const scaleFont = Math.min(stRect.w, stRect.h) * 0.22;
                          const nameFontPx = Number(
                            Math.max(
                              6.5,
                              Math.min(17, Math.max(scaleFont, 7.5), maxWFont, maxHFont)
                            ).toFixed(1)
                          );
                          const maxPctWFont = (stRect.w - 3) / 3.7;
                          const pctFontPx = Number(
                            Math.max(
                              6.5,
                              Math.min(11.5, nameFontPx * 0.74, maxPctWFont)
                            ).toFixed(1)
                          );
                          return (
                            <div
                              key={stock.code}
                              style={{
                                left: `${stRect.leftPct}%`,
                                top: `${stRect.topPct}%`,
                                width: `${stRect.widthPct}%`,
                                height: `${stRect.heightPct}%`,
                              }}
                              className={`absolute flex flex-col items-center justify-center overflow-hidden border-r border-b border-slate-950/90 px-0.5 text-center ${color.bg} ${color.text}`}
                            >
                              {showName && (
                                <span
                                  style={{ fontSize: `${nameFontPx}px` }}
                                  className="w-full truncate font-bold leading-[1.12] tracking-tight"
                                >
                                  {stock.name}
                                </span>
                              )}
                              {showPct && (
                                <span
                                  style={{ fontSize: `${pctFontPx}px` }}
                                  className="w-full truncate font-mono font-semibold leading-[1.12] tabular-nums opacity-90"
                                >
                                  {formatSignedPercent(stock.changePercent)}
                                </span>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      </section>

      {/* 個股懸浮詳細視窗（Portal 脫離排版流，零高度跳動） */}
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
                    僅對已勾選的指標發送資料請求；順序可直接於主畫面拖曳卡片調整。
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
                  const items = INDICATOR_CATALOG.filter(
                    (d) => d.category === cat
                  );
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
