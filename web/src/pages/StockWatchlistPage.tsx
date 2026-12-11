import { useCallback, useEffect, useState } from "react";
import {
  Activity,
  BarChart2,
  CandlestickChart,
  ChevronDown,
  ChevronUp,
  Layers,
  Loader2,
  Pin,
  Plus,
  RefreshCw,
  Trash2,
  TrendingUp,
} from "lucide-react";
import {
  clearStockCache,
  fetchStockWatchData,
  getCachedWatchlistSnapshot,
  loadWatchlist,
  loadWatchlistUiPrefs,
  repairWatchlistChineseNames,
  resolveStockSymbol,
  saveWatchlist,
  saveWatchlistUiPrefs,
  sortWatchlistPinnedFirst,
  type CandlePoint,
  type ChartMode,
  type IntradayPoint,
  type StockWatchData,
  type TechnicalTimeframe,
  type WatchlistEntry,
} from "../lib/stockWatchlist";

interface StockWatchlistPageProps {
  externalStockToAdd?: { code: string; name: string } | null;
  onExternalStockHandled?: () => void;
}

function fmtPrice(v: number): string {
  if (!Number.isFinite(v)) return "—";
  return v >= 1000
    ? v.toLocaleString("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 })
    : v.toFixed(2);
}

function fmtLots(shares: number): string {
  const lots = Math.round(shares / 1000);
  if (lots >= 10000) return `${(lots / 10000).toFixed(1)}萬張`;
  return `${lots.toLocaleString("en-US")}張`;
}

function fmtSigned(v: number, digits = 2): string {
  const sign = v > 0 ? "+" : "";
  return `${sign}${v.toFixed(digits)}`;
}

function IntradaySvgChart({
  points,
  sessionStart,
  sessionEnd,
  prevClose,
  isUp,
  isFlat,
  id,
}: {
  points: IntradayPoint[];
  sessionStart: number;
  sessionEnd: number;
  prevClose: number;
  isUp: boolean;
  isFlat: boolean;
  id: string;
}) {
  const W = 360;
  const H = 148;
  const priceH = 104;
  const volTop = 112;
  const volH = 32;
  const padX = 4;
  const padY = 6;

  const series =
    points.length >= 1
      ? points
      : [{ time: sessionStart, price: prevClose, volume: 0, vwap: prevClose }];

  const allPrices = series.flatMap((p) => [p.price, p.vwap]);
  allPrices.push(prevClose);
  const minP = Math.min(...allPrices);
  const maxP = Math.max(...allPrices);
  const spanP = maxP - minP || 1;
  const maxVol = Math.max(...series.map((p) => p.volume), 1);
  const spanT = Math.max(1, sessionEnd - sessionStart);

  const toX = (t: number) => {
    const ratio = Math.max(0, Math.min(1, (t - sessionStart) / spanT));
    return padX + ratio * (W - padX * 2);
  };
  const toY = (p: number) =>
    priceH - padY - ((p - minP) / spanP) * (priceH - padY * 2);

  const firstX = toX(series[0].time);
  const lastPt = series[series.length - 1];
  const lastX = toX(lastPt.time);
  const lastY = toY(lastPt.price);

  const pricePath =
    series.length >= 2
      ? series
          .map((p, i) => `${i === 0 ? "M" : "L"}${toX(p.time).toFixed(1)},${toY(p.price).toFixed(1)}`)
          .join(" ")
      : "";
  const vwapPath =
    series.length >= 2
      ? series
          .map((p, i) => `${i === 0 ? "M" : "L"}${toX(p.time).toFixed(1)},${toY(p.vwap).toFixed(1)}`)
          .join(" ")
      : "";
  const areaPath =
    series.length >= 2
      ? `${pricePath} L${lastX.toFixed(1)},${priceH} L${firstX.toFixed(1)},${priceH} Z`
      : "";
  const prevY = toY(prevClose);

  const strokeColor = isFlat ? "#94a3b8" : isUp ? "#fb7185" : "#34d399";
  const barW = Math.max(2, Math.min(5, (W - padX * 2) / 54));

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-[152px] w-full">
      <defs>
        <linearGradient id={`intra-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={strokeColor} stopOpacity="0.28" />
          <stop offset="100%" stopColor={strokeColor} stopOpacity="0.0" />
        </linearGradient>
      </defs>

      {/* Price Grid Lines */}
      <line x1={0} y1={padY} x2={W} y2={padY} stroke="#1e293b" strokeWidth="0.8" />
      <line x1={0} y1={priceH / 2} x2={W} y2={priceH / 2} stroke="#1e293b" strokeWidth="0.8" />
      <line x1={0} y1={priceH} x2={W} y2={priceH} stroke="#334155" strokeWidth="0.8" />

      {/* Prev Close Reference Line (100% session width) */}
      <line
        x1={0}
        y1={prevY}
        x2={W}
        y2={prevY}
        stroke="#64748b"
        strokeWidth="1"
        strokeDasharray="3 3"
      />

      {/* Area & Price Curve */}
      {areaPath && <path d={areaPath} fill={`url(#intra-${id})`} />}
      {pricePath && (
        <path
          d={pricePath}
          fill="none"
          stroke={strokeColor}
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}

      {/* VWAP Line */}
      {vwapPath && (
        <path
          d={vwapPath}
          fill="none"
          stroke="#f59e0b"
          strokeWidth="1.1"
          strokeDasharray="2.5 2"
          opacity="0.85"
        />
      )}

      {/* Current Price Dot */}
      <circle cx={lastX} cy={lastY} r="2.6" fill={strokeColor} />

      {/* Volume Bars positioned by actual timestamp */}
      {series.map((p, i) => {
        const h = (p.volume / maxVol) * volH;
        const x = toX(p.time) - barW / 2;
        const barUp = i === 0 ? p.price >= prevClose : p.price >= series[i - 1].price;
        return (
          <rect
            key={i}
            x={x}
            y={volTop + (volH - h)}
            width={barW}
            height={Math.max(1, h)}
            fill={barUp ? "rgba(251, 113, 133, 0.55)" : "rgba(52, 211, 153, 0.55)"}
            rx={0.5}
          />
        );
      })}

      {/* High / Low Labels */}
      <text x={4} y={13} fill="#94a3b8" fontSize="9" fontFamily="monospace">
        {fmtPrice(maxP)}
      </text>
      <text x={4} y={priceH - 3} fill="#94a3b8" fontSize="9" fontFamily="monospace">
        {fmtPrice(minP)}
      </text>
    </svg>
  );
}

function TechnicalKLineSvgChart({ candles }: { candles: CandlePoint[] }) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const W = 360;
  const H = 162;
  const priceH = 110;
  const volTop = 116;
  const volH = 30;
  const padX = 6;
  const padY = 8;

  if (candles.length === 0) {
    return (
      <div className="flex h-[162px] items-center justify-center text-xs text-slate-500">
        暫無歷史 K 線資料
      </div>
    );
  }

  const allLows = candles.map((c) => c.low);
  const allHighs = candles.map((c) => c.high);
  for (const c of candles) {
    if (c.ma5) { allLows.push(c.ma5); allHighs.push(c.ma5); }
    if (c.ma10) { allLows.push(c.ma10); allHighs.push(c.ma10); }
    if (c.ma20) { allLows.push(c.ma20); allHighs.push(c.ma20); }
  }

  const minP = Math.min(...allLows);
  const maxP = Math.max(...allHighs);
  const spanP = maxP - minP || 1;
  const maxVol = Math.max(...candles.map((c) => c.volume), 1);

  const slotW = (W - padX * 2) / candles.length;
  const candleW = Math.max(2, Math.min(6.5, slotW * 0.65));
  const toX = (i: number) => padX + (i + 0.5) * slotW;
  const toY = (p: number) =>
    priceH - padY - ((p - minP) / spanP) * (priceH - padY * 2);

  const buildMaPath = (key: "ma5" | "ma10" | "ma20") => {
    let d = "";
    candles.forEach((c, i) => {
      const val = c[key];
      if (val === null) return;
      const cmd = d === "" ? "M" : "L";
      d += `${cmd}${toX(i).toFixed(1)},${toY(val).toFixed(1)} `;
    });
    return d;
  };

  function handleMouseMove(e: React.MouseEvent<SVGSVGElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0) return;
    const relX = ((e.clientX - rect.left) / rect.width) * W;
    const idx = Math.floor((relX - padX) / slotW);
    const clamped = Math.max(0, Math.min(candles.length - 1, idx));
    setHoverIdx(clamped);
  }

  const firstLabel = candles[0]?.dateLabel || "";
  const midLabel = candles[Math.floor(candles.length / 2)]?.dateLabel || "";
  const lastLabel = candles[candles.length - 1]?.dateLabel || "";

  const hovered = hoverIdx !== null ? candles[hoverIdx] : null;
  const prevOfHovered =
    hoverIdx !== null && hoverIdx > 0 ? candles[hoverIdx - 1] : null;
  const hoverPct =
    hovered && prevOfHovered && prevOfHovered.close > 0
      ? ((hovered.close - prevOfHovered.close) / prevOfHovered.close) * 100
      : null;

  const crossX = hoverIdx !== null ? toX(hoverIdx) : 0;
  const crossY = hovered ? toY(hovered.close) : 0;
  const isPriceInUpperHalf = hovered ? crossY < priceH * 0.48 : false;
  const priceTagW = 44;
  const dateTagW = 36;
  const clampedDateX = Math.max(
    dateTagW / 2 + 2,
    Math.min(W - dateTagW / 2 - 2, crossX)
  );

  return (
    <div className="relative select-none">
      {/* 懸浮 OHLC 價位提示條：動態避讓 K 線與水平準心線（價位偏上放下方，偏下放上方） */}
      {hovered && (
        <div
          className={`pointer-events-none absolute right-1 left-1 z-10 flex flex-wrap items-center justify-between gap-1 rounded-md border border-slate-700/90 bg-slate-950/92 px-2 py-0.5 font-mono text-[10px] shadow-lg backdrop-blur-xs ${
            isPriceInUpperHalf ? "bottom-4" : "top-0.5"
          }`}
        >
          <span className="font-semibold text-amber-300">
            {hovered.dateLabel}
          </span>
          <span className="text-white">
            收 <b>{fmtPrice(hovered.close)}</b>
            {hoverPct !== null && (
              <span
                className={`ml-1 ${
                  hoverPct > 0
                    ? "text-rose-400"
                    : hoverPct < 0
                      ? "text-emerald-400"
                      : "text-slate-400"
                }`}
              >
                ({fmtSigned(hoverPct)}%)
              </span>
            )}
          </span>
          <span className="text-slate-400">
            開{fmtPrice(hovered.open)} 高{fmtPrice(hovered.high)} 低
            {fmtPrice(hovered.low)}
          </span>
          <span className="text-slate-400">{fmtLots(hovered.volume)}</span>
        </div>
      )}

      <svg
        viewBox={`0 0 ${W} ${H}`}
        onMouseMove={handleMouseMove}
        onMouseLeave={() => setHoverIdx(null)}
        className="h-[162px] w-full cursor-crosshair"
      >
        {/* Grid */}
        <line x1={0} y1={padY} x2={W} y2={padY} stroke="#1e293b" strokeWidth="0.8" />
        <line x1={0} y1={priceH / 2} x2={W} y2={priceH / 2} stroke="#1e293b" strokeWidth="0.8" />
        <line x1={0} y1={priceH} x2={W} y2={priceH} stroke="#334155" strokeWidth="0.8" />

        {/* Candlesticks & Volume */}
        {candles.map((c, i) => {
          const x = toX(i);
          const isUp = c.close >= c.open;
          const color = isUp ? "#fb7185" : "#34d399";
          const yHigh = toY(c.high);
          const yLow = toY(c.low);
          const yOpen = toY(c.open);
          const yClose = toY(c.close);
          const bodyTop = Math.min(yOpen, yClose);
          const bodyH = Math.max(1.2, Math.abs(yClose - yOpen));
          const vH = (c.volume / maxVol) * volH;
          const isHoveredBar = hoverIdx === i;

          return (
            <g key={c.time + "-" + i}>
              <line
                x1={x}
                y1={yHigh}
                x2={x}
                y2={yLow}
                stroke={color}
                strokeWidth={isHoveredBar ? "1.5" : "1"}
              />
              <rect
                x={x - candleW / 2}
                y={bodyTop}
                width={candleW}
                height={bodyH}
                fill={color}
                rx={0.4}
                opacity={hoverIdx === null || isHoveredBar ? 1 : 0.85}
              />
              <rect
                x={x - candleW / 2}
                y={volTop + (volH - vH)}
                width={candleW}
                height={Math.max(1, vH)}
                fill={
                  isUp
                    ? isHoveredBar
                      ? "rgba(251, 113, 133, 0.9)"
                      : "rgba(251, 113, 133, 0.45)"
                    : isHoveredBar
                      ? "rgba(52, 211, 153, 0.9)"
                      : "rgba(52, 211, 153, 0.45)"
                }
              />
            </g>
          );
        })}

        {/* Moving Averages: MA5 (amber), MA10 (sky), MA20 (purple) */}
        <path d={buildMaPath("ma5")} fill="none" stroke="#fbbf24" strokeWidth="1.2" />
        <path d={buildMaPath("ma10")} fill="none" stroke="#38bdf8" strokeWidth="1.2" />
        <path d={buildMaPath("ma20")} fill="none" stroke="#c084fc" strokeWidth="1.2" />

        {/* Crosshair 十字對照線 + 日期/價格標籤 */}
        {hovered && (
          <g className="pointer-events-none">
            <line
              x1={crossX}
              y1={0}
              x2={crossX}
              y2={volTop + volH}
              stroke="#94a3b8"
              strokeWidth="0.9"
              strokeDasharray="3 2.5"
            />
            <line
              x1={0}
              y1={crossY}
              x2={W}
              y2={crossY}
              stroke="#94a3b8"
              strokeWidth="0.9"
              strokeDasharray="3 2.5"
            />
            <circle
              cx={crossX}
              cy={crossY}
              r="3"
              fill="#fbbf24"
              stroke="#0f172a"
              strokeWidth="1"
            />
            {/* 右側價格水準標籤 */}
            <rect
              x={W - priceTagW}
              y={Math.max(2, Math.min(priceH - 14, crossY - 7))}
              width={priceTagW}
              height={14}
              rx={2.5}
              fill="#f59e0b"
            />
            <text
              x={W - priceTagW / 2}
              y={Math.max(12, Math.min(priceH - 4, crossY + 3))}
              textAnchor="middle"
              fill="#020617"
              fontSize="8.5"
              fontWeight="bold"
              fontFamily="monospace"
            >
              {fmtPrice(hovered.close)}
            </text>
            {/* 底部日期標籤 */}
            <rect
              x={clampedDateX - dateTagW / 2}
              y={H - 13}
              width={dateTagW}
              height={13}
              rx={2.5}
              fill="#334155"
            />
            <text
              x={clampedDateX}
              y={H - 3.5}
              textAnchor="middle"
              fill="#f8fafc"
              fontSize="8.5"
              fontWeight="bold"
              fontFamily="monospace"
            >
              {hovered.dateLabel}
            </text>
          </g>
        )}

        {/* Price Axis Labels */}
        {!hovered && (
          <>
            <text x={4} y={14} fill="#94a3b8" fontSize="9" fontFamily="monospace">
              {fmtPrice(maxP)}
            </text>
            <text x={4} y={priceH - 3} fill="#94a3b8" fontSize="9" fontFamily="monospace">
              {fmtPrice(minP)}
            </text>
          </>
        )}

        {/* Date Labels */}
        {!hovered && (
          <>
            <text x={6} y={H - 2} fill="#64748b" fontSize="8.5" fontFamily="monospace">
              {firstLabel}
            </text>
            <text x={W / 2 - 14} y={H - 2} fill="#64748b" fontSize="8.5" fontFamily="monospace">
              {midLabel}
            </text>
            <text x={W - 36} y={H - 2} fill="#64748b" fontSize="8.5" fontFamily="monospace">
              {lastLabel}
            </text>
          </>
        )}
      </svg>
    </div>
  );
}

function StockWatchCard({
  data,
  mode,
  showChips,
  onRemove,
  canDrag,
  isDragging,
  isPinned,
  onTogglePin,
  canMoveUp,
  canMoveDown,
  onMoveUp,
  onMoveDown,
  isDragOver,
  onDragStart,
  onDragOver,
  onDrop,
  onDragEnd,
}: {
  data: StockWatchData;
  mode: ChartMode;
  showChips: boolean;
  onRemove: (symbol: string) => void;
  isPinned: boolean;
  onTogglePin: (symbol: string) => void;
  canMoveUp: boolean;
  canMoveDown: boolean;
  onMoveUp: () => void;
  onMoveDown: () => void;
  canDrag: boolean;
  isDragging: boolean;
  isDragOver: boolean;
  onDragStart: () => void;
  onDragOver: (e: React.DragEvent) => void;
  onDrop: () => void;
  onDragEnd: () => void;
}) {
  const isUp = data.changePercent > 0.005;
  const isDown = data.changePercent < -0.005;
  const isFlat = !isUp && !isDown;
  const toneText = isFlat ? "text-slate-300" : isUp ? "text-rose-400" : "text-emerald-400";
  const toneBadge = isFlat
    ? "bg-slate-800 text-slate-300"
    : isUp
      ? "bg-rose-500/15 text-rose-300"
      : "bg-emerald-500/15 text-emerald-300";

  const latestInst =
    data.institutional && data.institutional.length > 0
      ? data.institutional[data.institutional.length - 1]
      : null;

  return (
    <article
      draggable={canDrag}
      onDragStart={canDrag ? onDragStart : undefined}
      onDragOver={canDrag ? onDragOver : undefined}
      onDrop={canDrag ? onDrop : undefined}
      onDragEnd={canDrag ? onDragEnd : undefined}
      className={`flex flex-col rounded-2xl border bg-slate-900/70 p-3.5 transition ${
        canDrag ? "cursor-grab active:cursor-grabbing" : ""
      } ${
        isDragOver
          ? "border-amber-400 ring-2 ring-amber-400/35"
          : isDragging
            ? "border-slate-600 opacity-45"
            : isPinned
              ? "border-amber-500/45 hover:border-amber-400/70"
              : "border-slate-800/90 hover:border-slate-700"
      }`}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-1.5 border-b border-slate-800/80 pb-2.5">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <h3
              title={data.name}
              className="min-w-0 truncate text-sm font-bold text-white"
            >
              {data.name}
            </h3>
            <span className="shrink-0 font-mono text-[11px] text-slate-400">
              {data.symbol}
            </span>
            <span
              className={`shrink-0 whitespace-nowrap rounded-full px-1.5 py-0.5 text-[10px] font-medium ${
                data.freshness === "live"
                  ? "bg-emerald-500/15 text-emerald-300"
                  : data.freshness === "demo"
                    ? "bg-slate-800 text-slate-500"
                    : "bg-slate-800 text-slate-400"
              }`}
            >
              {data.freshnessLabel}
            </span>
          </div>
          <div className="mt-1 flex flex-wrap items-baseline gap-1.5">
            <span className="font-mono text-xl font-bold text-white tabular-nums">
              {fmtPrice(data.price)}
            </span>
            <span className={`font-mono text-xs font-semibold tabular-nums ${toneText}`}>
              {isUp ? "▲" : isDown ? "▼" : "—"} {fmtSigned(data.change)}
            </span>
            <span
              className={`rounded px-1.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums ${toneBadge}`}
            >
              {fmtSigned(data.changePercent)}%
            </span>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-0.5">
          {!canDrag && (
            <>
              <button
                type="button"
                disabled={!canMoveUp}
                onClick={onMoveUp}
                title="上移"
                aria-label="上移"
                className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-800 hover:text-white disabled:opacity-25"
              >
                <ChevronUp className="h-4 w-4" />
              </button>
              <button
                type="button"
                disabled={!canMoveDown}
                onClick={onMoveDown}
                title="下移"
                aria-label="下移"
                className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-800 hover:text-white disabled:opacity-25"
              >
                <ChevronDown className="h-4 w-4" />
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => onTogglePin(data.symbol)}
            title={isPinned ? "取消置頂" : "置頂此個股"}
            aria-label={isPinned ? "取消置頂" : "置頂此個股"}
            className={`rounded-lg p-1 transition ${
              isPinned
                ? "bg-amber-500/15 text-amber-400 hover:bg-amber-500/25"
                : "text-slate-500 hover:bg-slate-800 hover:text-amber-300"
            }`}
          >
            <Pin
              className={`h-3.5 w-3.5 ${isPinned ? "fill-current" : ""}`}
            />
          </button>
          <button
            type="button"
            onClick={() => onRemove(data.symbol)}
            title="從自選股移除"
            aria-label="從自選股移除"
            className="rounded-lg p-1 text-slate-500 transition hover:bg-slate-800 hover:text-rose-400"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Chart Area（禁止觸發卡片拖曳，保留給十字線查價互動） */}
      <div
        draggable
        onDragStart={(e) => {
          e.preventDefault();
          e.stopPropagation();
        }}
        className="mt-2.5 cursor-default rounded-xl border border-slate-800/70 bg-slate-950/70 p-2"
      >
        {mode === "intraday" ? (
          <>
            <div className="mb-1 flex items-center justify-between text-[10px] text-slate-400">
              <span className="flex items-center gap-2">
                <span>當日走勢</span>
                <span className="text-amber-400">--- 均價 VWAP</span>
              </span>
              <span>--- 昨收 {fmtPrice(data.prevClose)}</span>
            </div>
            <IntradaySvgChart
              id={data.code}
              points={data.intraday}
              sessionStart={data.sessionStart}
              sessionEnd={data.sessionEnd}
              prevClose={data.prevClose}
              isUp={isUp}
              isFlat={isFlat}
            />
          </>
        ) : (
          <>
            <div className="mb-1 flex flex-wrap items-center justify-between gap-1 text-[10px] font-mono">
              <div className="flex items-center gap-2">
                <span className="text-amber-400">
                  MA5 {data.indicators.ma5 ? fmtPrice(data.indicators.ma5) : "—"}
                </span>
                <span className="text-sky-400">
                  MA10 {data.indicators.ma10 ? fmtPrice(data.indicators.ma10) : "—"}
                </span>
                <span className="text-purple-400">
                  MA20 {data.indicators.ma20 ? fmtPrice(data.indicators.ma20) : "—"}
                </span>
              </div>
              <div className="flex items-center gap-2 text-slate-400">
                <span>
                  K9 {data.indicators.k9 !== null ? data.indicators.k9.toFixed(1) : "—"}
                </span>
                <span>
                  D9 {data.indicators.d9 !== null ? data.indicators.d9.toFixed(1) : "—"}
                </span>
                <span>
                  RSI {data.indicators.rsi14 !== null ? data.indicators.rsi14.toFixed(1) : "—"}
                </span>
              </div>
            </div>
            <TechnicalKLineSvgChart candles={data.candles} />
          </>
        )}
      </div>

      {/* Key Stats Row */}
      <div className="mt-2 grid grid-cols-4 gap-1.5 rounded-lg bg-slate-950/50 px-2 py-1.5 text-center text-[11px]">
        <div>
          <div className="text-[10px] text-slate-500">開盤</div>
          <div className="font-mono font-medium text-slate-200 tabular-nums">
            {fmtPrice(data.open)}
          </div>
        </div>
        <div>
          <div className="text-[10px] text-slate-500">最高</div>
          <div className="font-mono font-medium text-rose-300 tabular-nums">
            {fmtPrice(data.high)}
          </div>
        </div>
        <div>
          <div className="text-[10px] text-slate-500">最低</div>
          <div className="font-mono font-medium text-emerald-300 tabular-nums">
            {fmtPrice(data.low)}
          </div>
        </div>
        <div>
          <div className="text-[10px] text-slate-500">成交量</div>
          <div className="font-mono font-medium text-slate-200 tabular-nums">
            {fmtLots(data.totalVolume)}
          </div>
        </div>
      </div>

      {/* Institutional Chips (三大法人近 5 日買賣超) */}
      {showChips && (
        <div className="mt-2 rounded-lg border border-slate-800/70 bg-slate-950/40 px-2.5 py-2 text-[11px]">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-slate-400">
              三大法人買賣超 (張)
            </span>
            {latestInst ? (
              <span className="font-mono text-[10px] text-slate-500">
                最新 {latestInst.date}
              </span>
            ) : (
              <span className="text-[10px] text-slate-600">暫無籌碼資料</span>
            )}
          </div>

          {latestInst && data.institutional && (
            <>
              <div className="mt-1.5 grid grid-cols-4 gap-1 text-center font-mono text-[11px] tabular-nums">
                {(
                  [
                    ["外資", latestInst.foreign],
                    ["投信", latestInst.trust],
                    ["自營", latestInst.dealer],
                    ["合計", latestInst.total],
                  ] as const
                ).map(([label, val]) => (
                  <div key={label} className="rounded bg-slate-900/80 py-1">
                    <div className="text-[9px] text-slate-500">{label}</div>
                    <div
                      className={`font-semibold ${
                        val > 0
                          ? "text-rose-400"
                          : val < 0
                            ? "text-emerald-400"
                            : "text-slate-400"
                      }`}
                    >
                      {val > 0 ? `+${val}` : val}
                    </div>
                  </div>
                ))}
              </div>

              {/* 5-day mini bar strip */}
              <div className="mt-1.5 flex items-center justify-between gap-1 pt-1">
                {data.institutional.map((d) => (
                  <div
                    key={d.date}
                    title={`${d.date} 合計 ${d.total > 0 ? "+" : ""}${d.total}張 (外資${d.foreign}/投信${d.trust}/自營${d.dealer})`}
                    className="flex flex-1 flex-col items-center rounded bg-slate-900/60 py-0.5 text-[9px]"
                  >
                    <span className="text-slate-500">{d.date}</span>
                    <span
                      className={`font-mono font-semibold ${
                        d.total > 0
                          ? "text-rose-400"
                          : d.total < 0
                            ? "text-emerald-400"
                            : "text-slate-400"
                      }`}
                    >
                      {d.total > 0 ? `+${d.total}` : d.total}
                    </span>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      )}
    </article>
  );
}

const TIMEFRAMES: Array<{ id: TechnicalTimeframe; label: string }> = [
  { id: "3m", label: "日K 3月" },
  { id: "1y", label: "週K 1年" },
  { id: "3y", label: "月K 3年" },
];

export function StockWatchlistPage({
  externalStockToAdd,
  onExternalStockHandled,
}: StockWatchlistPageProps) {
  const [watchlist, setWatchlist] = useState<WatchlistEntry[]>(() => loadWatchlist());
  const initialPrefs = loadWatchlistUiPrefs();
  const [chartMode, setChartMode] = useState<ChartMode>(() => initialPrefs.chartMode);
  const [timeframe, setTimeframe] = useState<TechnicalTimeframe>(() => initialPrefs.timeframe);
  const [gridCols, setGridCols] = useState<2 | 3 | 4 | 5>(() => initialPrefs.gridCols);
  const [showChips, setShowChips] = useState<boolean>(() => initialPrefs.showChips);

  useEffect(() => {
    saveWatchlistUiPrefs({ chartMode, timeframe, gridCols, showChips });
  }, [chartMode, timeframe, gridCols, showChips]);

  // 自動將既有英文簡稱的台股（如先前 TPEx 快取缺失的 .TWO 個股）修復為官方中文名稱
  useEffect(() => {
    let active = true;
    void repairWatchlistChineseNames(watchlist).then((repaired) => {
      if (active && repaired) {
        setWatchlist(repaired);
      }
    });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 僅桌面精細指標裝置允許拖曳排序（手機/觸控裝置禁用防誤觸）
  const [canDrag, setCanDrag] = useState(false);
  const [draggedSymbol, setDraggedSymbol] = useState<string | null>(null);
  const [dragOverSymbol, setDragOverSymbol] = useState<string | null>(null);

  useEffect(() => {
    const mq = window.matchMedia("(pointer: fine) and (min-width: 768px)");
    const update = () => setCanDrag(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  function handleDropStock(targetSymbol: string) {
    if (!draggedSymbol || draggedSymbol === targetSymbol) {
      setDraggedSymbol(null);
      setDragOverSymbol(null);
      return;
    }
    setWatchlist((prev) => {
      const fromIdx = prev.findIndex((x) => x.symbol === draggedSymbol);
      const toIdx = prev.findIndex((x) => x.symbol === targetSymbol);
      if (fromIdx < 0 || toIdx < 0) return prev;
      const next = [...prev];
      const [moved] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, moved);
      const normalized = sortWatchlistPinnedFirst(next);
      saveWatchlist(normalized);
      return normalized;
    });
    setDraggedSymbol(null);
    setDragOverSymbol(null);
  }

  function handleMoveStock(symbol: string, direction: "up" | "down") {
    setWatchlist((prev) => {
      const idx = prev.findIndex((x) => x.symbol === symbol);
      if (idx < 0) return prev;
      const targetIdx = direction === "up" ? idx - 1 : idx + 1;
      if (targetIdx < 0 || targetIdx >= prev.length) return prev;
      // 置頂群組與未置頂群組各自獨立移動，避免跨區跳動
      if (Boolean(prev[idx].pinned) !== Boolean(prev[targetIdx].pinned)) {
        return prev;
      }
      const next = [...prev];
      const tmp = next[idx];
      next[idx] = next[targetIdx];
      next[targetIdx] = tmp;
      saveWatchlist(next);
      return next;
    });
  }

  const [inputSymbol, setInputSymbol] = useState("");
  const [inputName, setInputName] = useState("");
  const [adding, setAdding] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [stockDataMap, setStockDataMap] = useState<Record<string, StockWatchData>>(
    () => getCachedWatchlistSnapshot(watchlist, timeframe, showChips).map
  );
  const [loadingAll, setLoadingAll] = useState(false);
  const [updatedAt, setUpdatedAt] = useState<string>(
    () => getCachedWatchlistSnapshot(watchlist, timeframe, showChips).updatedAt
  );

  const loadAllStocks = useCallback(
    async (
      list: WatchlistEntry[],
      tf: TechnicalTimeframe,
      withChips: boolean,
      forceRefresh = false
    ) => {
      if (list.length === 0) return;
      setLoadingAll(true);
      try {
        const results = await Promise.all(
          list.map((entry) =>
            fetchStockWatchData(entry, tf, withChips, forceRefresh)
          )
        );
        const nextMap: Record<string, StockWatchData> = {};
        for (const r of results) {
          nextMap[r.symbol] = r;
        }
        setStockDataMap(nextMap);
        setUpdatedAt(
          new Date().toLocaleTimeString("zh-TW", {
            hour12: false,
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
          })
        );
      } finally {
        setLoadingAll(false);
      }
    },
    []
  );

  // 處理從熱力圖點擊跳轉過來的個股
  useEffect(() => {
    if (!externalStockToAdd) return;
    const { code, name } = externalStockToAdd;
    void (async () => {
      const resolved = await resolveStockSymbol(code, name);
      setWatchlist((prev) => {
        if (prev.some((x) => x.symbol === resolved.symbol)) return prev;
        const next = sortWatchlistPinnedFirst([resolved, ...prev]);
        saveWatchlist(next);
        return next;
      });
      onExternalStockHandled?.();
    })();
  }, [externalStockToAdd, onExternalStockHandled]);

  // 切換分頁或條件時優先讀快取，快取有效則零請求；過期或缺資料才抓
  useEffect(() => {
    const snap = getCachedWatchlistSnapshot(watchlist, timeframe, showChips);
    if (Object.keys(snap.map).length > 0) {
      setStockDataMap(snap.map);
      if (snap.updatedAt) setUpdatedAt(snap.updatedAt);
    }
    if (!snap.allFresh) {
      void loadAllStocks(watchlist, timeframe, showChips, false);
    }
  }, [watchlist, timeframe, showChips, loadAllStocks]);

  // 網頁閒置不自動更新；切回瀏覽器分頁且快取過期 (>3分) 才更新
  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        const snap = getCachedWatchlistSnapshot(watchlist, timeframe, showChips);
        if (!snap.allFresh) {
          void loadAllStocks(watchlist, timeframe, showChips, false);
        }
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [watchlist, timeframe, showChips, loadAllStocks]);

  async function handleAddStock(e: React.FormEvent) {
    e.preventDefault();
    if (!inputSymbol.trim()) return;
    setErrorMsg(null);
    setAdding(true);
    try {
      const resolved = await resolveStockSymbol(inputSymbol, inputName);
      if (watchlist.some((x) => x.symbol === resolved.symbol)) {
        setErrorMsg(`${resolved.name} (${resolved.symbol}) 已在自選股清單中`);
        return;
      }
      const next = sortWatchlistPinnedFirst([resolved, ...watchlist]);
      saveWatchlist(next);
      setWatchlist(next);
      setInputSymbol("");
      setInputName("");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "新增股票失敗");
    } finally {
      setAdding(false);
    }
  }

  function handleTogglePin(symbol: string) {
    setWatchlist((prev) => {
      const target = prev.find((x) => x.symbol === symbol);
      if (!target) return prev;
      const others = prev.filter((x) => x.symbol !== symbol);
      const nextPinned = !target.pinned;
      const updated: WatchlistEntry = nextPinned
        ? { ...target, pinned: true }
        : { symbol: target.symbol, name: target.name };
      const reordered = nextPinned
        ? [updated, ...others]
        : sortWatchlistPinnedFirst([...others.filter((x) => x.pinned), updated, ...others.filter((x) => !x.pinned)]);
      const normalized = sortWatchlistPinnedFirst(reordered);
      saveWatchlist(normalized);
      return normalized;
    });
  }

  function handleRemoveStock(symbol: string) {
    clearStockCache(symbol);
    setStockDataMap((prev) => {
      const nextMap = { ...prev };
      delete nextMap[symbol];
      return nextMap;
    });
    const next = watchlist.filter((x) => x.symbol !== symbol);
    saveWatchlist(next);
    setWatchlist(next);
  }

  const gridClass =
    gridCols === 2
      ? "grid-cols-1 lg:grid-cols-2"
      : gridCols === 4
        ? "grid-cols-1 md:grid-cols-2 xl:grid-cols-4"
        : gridCols === 5
          ? "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5"
          : "grid-cols-1 md:grid-cols-2 xl:grid-cols-3";

  return (
    <div className="space-y-2.5">
      {/* Top Control Panel */}
      <div className="border-b border-slate-800/80 pb-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          {/* 手機版隱藏標題與說明（分頁名稱已具說明作用） */}
          <div className="hidden md:block">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
                <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
                個股即時看盤室
              </span>
              <h2 className="text-sm font-bold text-white sm:text-base">
                多股同步走勢・技術分析・法人籌碼
              </h2>
            </div>
            <p className="mt-0.5 text-xs text-slate-400">
              單一輕量頁面同時監控多檔上市/上櫃個股（支援 <code>5274.TWO</code>、<code>2330</code> 自動辨識）。
            </p>
          </div>

          {/* 第一列（手機版三個按鈕精簡排在同一行） */}
          <div className="flex w-full items-center justify-between gap-1 md:w-auto md:justify-start md:gap-2">
            {/* 全域一鍵切換：走勢圖 <-> 技術分析 */}
            <div className="flex shrink-0 items-center rounded-lg border border-slate-700 bg-slate-950 p-0.5 md:rounded-xl md:p-1">
              <button
                type="button"
                onClick={() => setChartMode("intraday")}
                className={`inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2 py-1 text-[11px] font-semibold transition md:gap-1.5 md:rounded-lg md:px-3 md:py-1.5 md:text-xs ${
                  chartMode === "intraday"
                    ? "bg-amber-500 text-slate-950 shadow"
                    : "text-slate-300 hover:text-white"
                }`}
              >
                <TrendingUp className="h-3 w-3 md:h-3.5 md:w-3.5" />
                <span className="md:hidden">即時走勢圖</span>
                <span className="hidden md:inline">全部切換：即時走勢圖</span>
              </button>
              <button
                type="button"
                onClick={() => setChartMode("technical")}
                className={`inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2 py-1 text-[11px] font-semibold transition md:gap-1.5 md:rounded-lg md:px-3 md:py-1.5 md:text-xs ${
                  chartMode === "technical"
                    ? "bg-amber-500 text-slate-950 shadow"
                    : "text-slate-300 hover:text-white"
                }`}
              >
                <CandlestickChart className="h-3 w-3 md:h-3.5 md:w-3.5" />
                <span className="md:hidden">K線分析</span>
                <span className="hidden md:inline">全部切換：技術分析 K 線</span>
              </button>
            </div>

            {/* 籌碼開關 */}
            <button
              type="button"
              onClick={() => setShowChips((v) => !v)}
              className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border px-2 py-1 text-[11px] font-medium transition md:gap-1.5 md:rounded-xl md:px-3 md:py-1.5 md:text-xs ${
                showChips
                  ? "border-sky-500/50 bg-sky-500/15 text-sky-300"
                  : "border-slate-700 bg-slate-900 text-slate-400 hover:text-slate-200"
              }`}
            >
              <Layers className="h-3 w-3 md:h-3.5 md:w-3.5" />
              <span className="md:hidden">法人籌碼</span>
              <span className="hidden md:inline">三大法人籌碼</span>
            </button>

            {/* 更新按鈕（手機版不顯示最後更新時間） */}
            <button
              type="button"
              onClick={() => void loadAllStocks(watchlist, timeframe, showChips, true)}
              disabled={loadingAll}
              className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] font-medium text-slate-200 hover:bg-slate-800 disabled:opacity-50 md:gap-1.5 md:rounded-xl md:px-3 md:py-1.5 md:text-xs"
            >
              <RefreshCw
                className={`h-3 w-3 md:h-3.5 md:w-3.5 ${loadingAll ? "animate-spin text-amber-400" : ""}`}
              />
              <span className="md:hidden">更新</span>
              <span className="hidden md:inline">
                更新 {updatedAt ? `(${updatedAt})` : ""}
              </span>
            </button>
          </div>
        </div>

        {/* Second Toolbar: Add Stock（手機版兩輸入框＋加入按鈕同行）+ Timeframe + Grid Density */}
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/70 pt-2">
          <form
            onSubmit={handleAddStock}
            className="flex w-full items-center gap-1.5 md:w-auto md:gap-2"
          >
            <input
              type="text"
              value={inputSymbol}
              onChange={(e) => setInputSymbol(e.target.value)}
              placeholder="輸入代號（5274.TWO / 2330）"
              className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-amber-400 focus:outline-none md:w-60 md:flex-none md:px-3"
            />
            <input
              type="text"
              value={inputName}
              onChange={(e) => setInputName(e.target.value)}
              placeholder="名稱(選填)"
              className="w-20 shrink-0 rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-amber-400 focus:outline-none md:w-32 md:px-3"
            />
            <button
              type="submit"
              disabled={adding || !inputSymbol.trim()}
              className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg bg-amber-500 px-2.5 py-1.5 text-xs font-semibold text-slate-950 transition hover:bg-amber-400 disabled:opacity-50 md:px-3"
            >
              {adding ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Plus className="h-3.5 w-3.5" />
              )}
              <span className="md:hidden">加入</span>
              <span className="hidden md:inline">加入自選</span>
            </button>
            {errorMsg && <span className="hidden text-xs text-rose-400 md:inline">{errorMsg}</span>}
          </form>
          {errorMsg && <p className="w-full text-xs text-rose-400 md:hidden">{errorMsg}</p>}

          <div className="flex flex-wrap items-center gap-3">
            {/* 全域 K 線週期（技術分析模式下啟用） */}
            {chartMode === "technical" && (
              <div className="flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-950 p-0.5">
                <BarChart2 className="ml-1.5 h-3.5 w-3.5 text-slate-500" />
                {TIMEFRAMES.map((tf) => (
                  <button
                    key={tf.id}
                    type="button"
                    onClick={() => setTimeframe(tf.id)}
                    className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition ${
                      timeframe === tf.id
                        ? "bg-slate-800 text-amber-300"
                        : "text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    {tf.label}
                  </button>
                ))}
              </div>
            )}

            {/* 單頁欄數密度切換（精準對齊 2 / 3 / 4 / 5 欄圖示） */}
            <div className="hidden items-center gap-1 rounded-lg border border-slate-800 bg-slate-950 p-0.5 md:flex">
              {([2, 3, 4, 5] as const).map((cols) => (
                <button
                  key={cols}
                  type="button"
                  onClick={() => setGridCols(cols)}
                  title={`每列 ${cols} 檔`}
                  className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium transition ${
                    gridCols === cols
                      ? "bg-slate-800 text-amber-300"
                      : "text-slate-500 hover:text-slate-300"
                  }`}
                >
                  <svg
                    viewBox="0 0 16 12"
                    className="h-3 w-4"
                    fill="currentColor"
                    aria-hidden="true"
                  >
                    {Array.from({ length: cols }).map((_, idx) => {
                      const gap = 1.5;
                      const w = (16 - gap * (cols - 1)) / cols;
                      const x = idx * (w + gap);
                      return (
                        <rect
                          key={idx}
                          x={x}
                          y={1}
                          width={w}
                          height={10}
                          rx={1}
                        />
                      );
                    })}
                  </svg>
                  <span>{cols}欄</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Stock Cards Grid */}
      {watchlist.length === 0 ? (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-12 text-center">
          <Activity className="mx-auto mb-3 h-10 w-10 text-slate-600" />
          <h3 className="text-base font-semibold text-slate-200">自選股清單是空的</h3>
          <p className="mt-1 text-xs text-slate-400">
            請在上方輸入股票代號（如 5274.TWO、2330）加入監控，或從每日情報頁的台股熱力圖直接點擊個股加入。
          </p>
        </div>
      ) : (
        <div className={`grid gap-2.5 ${gridClass}`}>
          {watchlist.map((entry, idx) => {
            const data = stockDataMap[entry.symbol];
            const canMoveUp =
              idx > 0 && Boolean(watchlist[idx - 1].pinned) === Boolean(entry.pinned);
            const canMoveDown =
              idx < watchlist.length - 1 &&
              Boolean(watchlist[idx + 1].pinned) === Boolean(entry.pinned);
            if (!data) {
              return (
                <div
                  key={entry.symbol}
                  className="flex h-72 flex-col items-center justify-center rounded-2xl border border-slate-800 bg-slate-900/50 text-xs text-slate-400"
                >
                  <Loader2 className="mb-2 h-5 w-5 animate-spin text-amber-400" />
                  載入 {entry.name} ({entry.symbol})...
                </div>
              );
            }
            return (
              <StockWatchCard
                key={entry.symbol}
                data={data}
                mode={chartMode}
                showChips={showChips}
                onRemove={handleRemoveStock}
                isPinned={Boolean(entry.pinned)}
                onTogglePin={handleTogglePin}
                canMoveUp={canMoveUp}
                canMoveDown={canMoveDown}
                onMoveUp={() => handleMoveStock(entry.symbol, "up")}
                onMoveDown={() => handleMoveStock(entry.symbol, "down")}
                canDrag={canDrag}
                isDragging={draggedSymbol === entry.symbol}
                isDragOver={
                  dragOverSymbol === entry.symbol && draggedSymbol !== entry.symbol
                }
                onDragStart={() => setDraggedSymbol(entry.symbol)}
                onDragOver={(e) => {
                  e.preventDefault();
                  if (dragOverSymbol !== entry.symbol) {
                    setDragOverSymbol(entry.symbol);
                  }
                }}
                onDrop={() => handleDropStock(entry.symbol)}
                onDragEnd={() => {
                  setDraggedSymbol(null);
                  setDragOverSymbol(null);
                }}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}
