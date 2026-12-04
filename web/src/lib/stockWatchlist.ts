import { yahooUrl, type MarketFreshness } from "./marketData";

export type ChartMode = "intraday" | "technical";
export type TechnicalTimeframe = "3m" | "6m" | "1y" | "3y";

export interface WatchlistEntry {
  symbol: string; // e.g. "8358.TWO", "2330.TW"
  name: string;   // e.g. "金居", "台積電"
}

export interface IntradayPoint {
  time: number;
  price: number;
  volume: number;
  vwap: number;
}

export interface CandlePoint {
  time: number;
  dateLabel: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  ma5: number | null;
  ma10: number | null;
  ma20: number | null;
}

export interface InstitutionalDay {
  date: string;
  foreign: number; // 外資 (張)
  trust: number;   // 投信 (張)
  dealer: number;  // 自營商 (張)
  total: number;   // 合計 (張)
}

export interface StockWatchData {
  symbol: string;
  code: string;
  name: string;
  price: number;
  prevClose: number;
  change: number;
  changePercent: number;
  open: number;
  high: number;
  low: number;
  totalVolume: number; // 股數
  freshness: MarketFreshness;
  freshnessLabel: string;
  intraday: IntradayPoint[];
  candles: CandlePoint[];
  indicators: {
    rsi14: number | null;
    k9: number | null;
    d9: number | null;
    ma5: number | null;
    ma10: number | null;
    ma20: number | null;
  };
  institutional: InstitutionalDay[] | null;
  isLive: boolean;
}

export const DEFAULT_WATCHLIST: WatchlistEntry[] = [
  { symbol: "8358.TWO", name: "金居" },
  { symbol: "2330.TW", name: "台積電" },
  { symbol: "2454.TW", name: "聯發科" },
  { symbol: "2317.TW", name: "鴻海" },
  { symbol: "6505.TW", name: "台塑化" },
  { symbol: "2603.TW", name: "長榮" },
];

export const KNOWN_TW_NAMES: Record<string, string> = {
  "8358": "金居",
  "2330": "台積電",
  "2454": "聯發科",
  "2317": "鴻海",
  "2382": "廣達",
  "2308": "台達電",
  "6505": "台塑化",
  "1301": "台塑",
  "1303": "南亞",
  "1326": "台化",
  "2603": "長榮",
  "2609": "陽明",
  "2615": "萬海",
  "2881": "富邦金",
  "2882": "國泰金",
  "2891": "中信金",
  "3711": "日月光",
  "2303": "聯電",
  "3034": "聯詠",
  "2379": "瑞昱",
  "3661": "世芯-KY",
  "3443": "創意",
  "2345": "智邦",
  "2383": "台光電",
  "3017": "奇鋐",
  "2327": "國巨",
  "3037": "欣興",
  "3231": "緯創",
  "2357": "華碩",
  "2412": "中華電",
  "2002": "中鋼",
};

const WATCHLIST_STORAGE_KEY = "news_collector_stock_watchlist_v1";
const PROXY_BASE =
  (import.meta.env.VITE_MARKET_PROXY_URL as string | undefined)?.replace(/\/$/, "") || "";

function finmindUrl(path: string): string {
  return `${PROXY_BASE}/api/finmind${path}`;
}

export function loadWatchlist(): WatchlistEntry[] {
  try {
    const raw = localStorage.getItem(WATCHLIST_STORAGE_KEY);
    if (!raw) return [...DEFAULT_WATCHLIST];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed.filter(
        (x): x is WatchlistEntry =>
          x && typeof x.symbol === "string" && typeof x.name === "string"
      );
    }
  } catch {
    // ignore
  }
  return [...DEFAULT_WATCHLIST];
}

export function saveWatchlist(entries: WatchlistEntry[]): void {
  try {
    localStorage.setItem(WATCHLIST_STORAGE_KEY, JSON.stringify(entries));
  } catch {
    // ignore
  }
}

export function extractStockCode(symbol: string): string {
  return symbol.replace(/\.(TW|TWO)$/i, "").toUpperCase();
}

/**
 * 若使用者只輸入 4~6 碼台股代號（如 8358 或 2330），自動嘗試 .TW 與 .TWO
 */
export async function resolveStockSymbol(
  input: string,
  customName?: string
): Promise<WatchlistEntry> {
  const cleaned = input.trim().toUpperCase();
  if (!cleaned) {
    throw new Error("請輸入股票代號");
  }

  if (cleaned.includes(".")) {
    const code = extractStockCode(cleaned);
    return {
      symbol: cleaned,
      name: customName?.trim() || KNOWN_TW_NAMES[code] || code,
    };
  }

  // 純數字（台股代號）：先測 .TW，再測 .TWO
  if (/^\d{4,6}[A-Z]?$/.test(cleaned)) {
    for (const suffix of [".TW", ".TWO"]) {
      const candidate = `${cleaned}${suffix}`;
      try {
        const res = await fetch(
          yahooUrl(`/v8/finance/chart/${encodeURIComponent(candidate)}?interval=1d&range=5d`),
          { signal: AbortSignal.timeout(4500) }
        );
        if (res.ok) {
          const data = await res.json();
          const meta = data?.chart?.result?.[0]?.meta;
          if (meta && typeof meta.regularMarketPrice === "number") {
            return {
              symbol: candidate,
              name:
                customName?.trim() ||
                KNOWN_TW_NAMES[cleaned] ||
                meta.shortName ||
                cleaned,
            };
          }
        }
      } catch {
        // try next suffix
      }
    }
    // 離線狀態 fallback：已知上櫃代號給 .TWO，其餘給 .TW
    const fallbackSuffix = cleaned === "8358" ? ".TWO" : ".TW";
    return {
      symbol: `${cleaned}${fallbackSuffix}`,
      name: customName?.trim() || KNOWN_TW_NAMES[cleaned] || cleaned,
    };
  }

  // 美股或其他代碼（例如 NVDA, TSM）
  return {
    symbol: cleaned,
    name: customName?.trim() || cleaned,
  };
}

function calcSMA(values: number[], idx: number, period: number): number | null {
  if (idx < period - 1) return null;
  let sum = 0;
  for (let i = idx - period + 1; i <= idx; i++) {
    sum += values[i];
  }
  return sum / period;
}

function calcRSI14(closes: number[]): number | null {
  const period = 14;
  if (closes.length <= period) return null;
  let gains = 0;
  let losses = 0;
  for (let i = 1; i <= period; i++) {
    const diff = closes[i] - closes[i - 1];
    if (diff >= 0) gains += diff;
    else losses -= diff;
  }
  let avgGain = gains / period;
  let avgLoss = losses / period;
  for (let i = period + 1; i < closes.length; i++) {
    const diff = closes[i] - closes[i - 1];
    avgGain = (avgGain * (period - 1) + (diff > 0 ? diff : 0)) / period;
    avgLoss = (avgLoss * (period - 1) + (diff < 0 ? -diff : 0)) / period;
  }
  if (avgLoss === 0) return 100;
  const rs = avgGain / avgLoss;
  return 100 - 100 / (1 + rs);
}

function calcKD9(candles: Array<{ high: number; low: number; close: number }>): {
  k9: number | null;
  d9: number | null;
} {
  if (candles.length < 9) return { k9: null, d9: null };
  let k = 50;
  let d = 50;
  for (let i = 8; i < candles.length; i++) {
    let highest = -Infinity;
    let lowest = Infinity;
    for (let j = i - 8; j <= i; j++) {
      if (candles[j].high > highest) highest = candles[j].high;
      if (candles[j].low < lowest) lowest = candles[j].low;
    }
    const rsv =
      highest === lowest
        ? 50
        : ((candles[i].close - lowest) / (highest - lowest)) * 100;
    k = (2 / 3) * k + (1 / 3) * rsv;
    d = (2 / 3) * d + (1 / 3) * k;
  }
  return { k9: k, d9: d };
}

function getTimeframeParams(tf: TechnicalTimeframe): { range: string; interval: string } {
  switch (tf) {
    case "3m":
      return { range: "3mo", interval: "1d" };
    case "6m":
      return { range: "6mo", interval: "1d" };
    case "1y":
      return { range: "1y", interval: "1wk" };
    case "3y":
      return { range: "3y", interval: "1mo" };
  }
}

function formatCandleDate(epochSec: number, tf: TechnicalTimeframe): string {
  const d = new Date(epochSec * 1000);
  const y = String(d.getFullYear()).slice(-2);
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return tf === "3y" ? `${y}/${m}` : `${m}/${day}`;
}

export async function fetchInstitutionalInvestors(
  code: string
): Promise<InstitutionalDay[] | null> {
  if (!/^\d{4,6}$/.test(code)) return null;
  const start = new Date(Date.now() - 16 * 86400_000).toISOString().slice(0, 10);
  try {
    const res = await fetch(
      finmindUrl(
        `/api/v4/data?dataset=TaiwanStockInstitutionalInvestorsBuySell&data_id=${encodeURIComponent(code)}&start_date=${start}`
      ),
      { signal: AbortSignal.timeout(6500) }
    );
    if (!res.ok) return null;
    const json = await res.json();
    const rows: Array<{
      date: string;
      name: string;
      buy: number;
      sell: number;
    }> = json?.data ?? [];
    if (!Array.isArray(rows) || rows.length === 0) return null;

    const byDate = new Map<string, { foreign: number; trust: number; dealer: number }>();
    for (const r of rows) {
      const netLots = (Number(r.buy) - Number(r.sell)) / 1000;
      const cur = byDate.get(r.date) ?? { foreign: 0, trust: 0, dealer: 0 };
      const nm = r.name || "";
      if (nm.includes("Foreign")) cur.foreign += netLots;
      else if (nm.includes("Investment_Trust")) cur.trust += netLots;
      else if (nm.includes("Dealer")) cur.dealer += netLots;
      byDate.set(r.date, cur);
    }

    const sortedDates = Array.from(byDate.keys()).sort().slice(-5);
    return sortedDates.map((date) => {
      const d = byDate.get(date)!;
      const foreign = Math.round(d.foreign);
      const trust = Math.round(d.trust);
      const dealer = Math.round(d.dealer);
      return {
        date: date.slice(5), // MM-DD
        foreign,
        trust,
        dealer,
        total: foreign + trust + dealer,
      };
    });
  } catch {
    return null;
  }
}

function buildFallbackWatchData(
  entry: WatchlistEntry,
  timeframe: TechnicalTimeframe,
  includeInstitutional: boolean
): StockWatchData {
  const code = extractStockCode(entry.symbol);
  const seed = Array.from(code).reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const basePrices: Record<string, number> = {
    "8358": 58.6,
    "2330": 1055,
    "2454": 1310,
    "2317": 199.5,
    "6505": 42.6,
    "2603": 229,
  };
  const basePrice = basePrices[code] ?? 65 + (seed % 140);
  const pct = Number((((seed % 9) - 3.5) * 0.65).toFixed(2));
  const prevClose = Number((basePrice / (1 + pct / 100)).toFixed(2));
  const change = Number((basePrice - prevClose).toFixed(2));

  // Intraday points
  const nowSec = Math.floor(Date.now() / 1000);
  let cumPV = 0;
  let cumV = 0;
  const intraday: IntradayPoint[] = Array.from({ length: 30 }, (_, i) => {
    const progress = i / 29;
    const wave = Math.sin(i * 0.45 + seed) * prevClose * 0.006;
    const price =
      i === 29
        ? basePrice
        : Number((prevClose + change * progress + wave).toFixed(2));
    const volume = Math.round(80000 + Math.abs(Math.cos(i + seed)) * 220000);
    cumPV += price * volume;
    cumV += volume;
    return {
      time: nowSec - (29 - i) * 300,
      price,
      volume,
      vwap: Number((cumPV / cumV).toFixed(2)),
    };
  });

  // Historical candles (48 bars)
  const barCount = timeframe === "3m" ? 45 : 52;
  const rawCandles: Array<{
    time: number;
    dateLabel: string;
    open: number;
    high: number;
    low: number;
    close: number;
    volume: number;
  }> = [];
  let cursor = basePrice * 0.92;
  for (let i = 0; i < barCount; i++) {
    const drift = (basePrice - cursor) / Math.max(4, barCount - i);
    const swing = Math.sin(i * 0.55 + seed) * basePrice * 0.018;
    const open = Number(cursor.toFixed(2));
    const close =
      i === barCount - 1
        ? basePrice
        : Number(Math.max(5, open + drift + swing).toFixed(2));
    const high = Number((Math.max(open, close) * 1.012).toFixed(2));
    const low = Number((Math.min(open, close) * 0.988).toFixed(2));
    const t = nowSec - (barCount - 1 - i) * 86400;
    rawCandles.push({
      time: t,
      dateLabel: formatCandleDate(t, timeframe),
      open,
      high,
      low,
      close,
      volume: Math.round(1500000 + Math.abs(Math.sin(i + seed)) * 3200000),
    });
    cursor = close;
  }

  const closes = rawCandles.map((c) => c.close);
  const candles: CandlePoint[] = rawCandles.map((c, idx) => ({
    ...c,
    ma5: calcSMA(closes, idx, 5),
    ma10: calcSMA(closes, idx, 10),
    ma20: calcSMA(closes, idx, 20),
  }));

  const lastCandle = candles[candles.length - 1];
  const { k9, d9 } = calcKD9(candles);
  const rsi14 = calcRSI14(closes);

  const institutional: InstitutionalDay[] | null = includeInstitutional
    ? Array.from({ length: 5 }, (_, i) => {
        const d = new Date(Date.now() - (5 - i) * 86400_000);
        const date = `${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
        const foreign = Math.round(Math.sin(i * 1.3 + seed) * 1200);
        const trust = Math.round(Math.cos(i * 0.9 + seed) * 450);
        const dealer = Math.round(Math.sin(i * 2.1 + seed) * 220);
        return { date, foreign, trust, dealer, total: foreign + trust + dealer };
      })
    : null;

  return {
    symbol: entry.symbol,
    code,
    name: entry.name,
    price: basePrice,
    prevClose,
    change,
    changePercent: pct,
    open: intraday[0].price,
    high: Math.max(...intraday.map((p) => p.price)),
    low: Math.min(...intraday.map((p) => p.price)),
    totalVolume: intraday.reduce((s, p) => s + p.volume, 0),
    freshness: "demo",
    freshnessLabel: "模擬",
    intraday,
    candles,
    indicators: {
      rsi14,
      k9,
      d9,
      ma5: lastCandle?.ma5 ?? null,
      ma10: lastCandle?.ma10 ?? null,
      ma20: lastCandle?.ma20 ?? null,
    },
    institutional,
    isLive: false,
  };
}

export async function fetchStockWatchData(
  entry: WatchlistEntry,
  timeframe: TechnicalTimeframe,
  includeInstitutional: boolean
): Promise<StockWatchData> {
  const code = extractStockCode(entry.symbol);
  const { range, interval } = getTimeframeParams(timeframe);

  try {
    const [intradayRes, histRes, instRes] = await Promise.all([
      fetch(
        yahooUrl(
          `/v8/finance/chart/${encodeURIComponent(entry.symbol)}?interval=5m&range=1d`
        ),
        { signal: AbortSignal.timeout(7000) }
      ),
      fetch(
        yahooUrl(
          `/v8/finance/chart/${encodeURIComponent(entry.symbol)}?interval=${interval}&range=${range}`
        ),
        { signal: AbortSignal.timeout(7000) }
      ),
      includeInstitutional ? fetchInstitutionalInvestors(code) : Promise.resolve(null),
    ]);

    if (!intradayRes.ok && !histRes.ok) {
      throw new Error("Both Yahoo endpoints failed");
    }

    const iData = intradayRes.ok ? await intradayRes.json() : null;
    const hData = histRes.ok ? await histRes.json() : null;

    const iResult = iData?.chart?.result?.[0];
    const hResult = hData?.chart?.result?.[0];
    const meta = iResult?.meta || hResult?.meta;

    if (!meta || typeof meta.regularMarketPrice !== "number") {
      throw new Error("Missing stock meta");
    }

    const price = Number(meta.regularMarketPrice);
    const prevClose = Number(
      meta.chartPreviousClose ?? meta.previousClose ?? price
    );
    const change = price - prevClose;
    const changePercent = prevClose > 0 ? (change / prevClose) * 100 : 0;

    // Build intraday series + VWAP
    const iTs: number[] = iResult?.timestamp ?? [];
    const iQuote = iResult?.indicators?.quote?.[0] ?? {};
    const iCloses: Array<number | null> = iQuote.close ?? [];
    const iVols: Array<number | null> = iQuote.volume ?? [];
    const intraday: IntradayPoint[] = [];
    let cumPV = 0;
    let cumV = 0;
    for (let i = 0; i < iTs.length; i++) {
      const p = iCloses[i];
      if (typeof p !== "number" || !Number.isFinite(p)) continue;
      const v = typeof iVols[i] === "number" && Number.isFinite(iVols[i]) ? iVols[i]! : 0;
      cumPV += p * (v || 1);
      cumV += v || 1;
      intraday.push({
        time: iTs[i],
        price: p,
        volume: v,
        vwap: cumPV / cumV,
      });
    }

    // Build technical K-line candles
    const hTs: number[] = hResult?.timestamp ?? [];
    const hQuote = hResult?.indicators?.quote?.[0] ?? {};
    const hOpens: Array<number | null> = hQuote.open ?? [];
    const hHighs: Array<number | null> = hQuote.high ?? [];
    const hLows: Array<number | null> = hQuote.low ?? [];
    const hCloses: Array<number | null> = hQuote.close ?? [];
    const hVols: Array<number | null> = hQuote.volume ?? [];

    const rawCandles: Array<{
      time: number;
      dateLabel: string;
      open: number;
      high: number;
      low: number;
      close: number;
      volume: number;
    }> = [];
    for (let i = 0; i < hTs.length; i++) {
      const o = hOpens[i];
      const h = hHighs[i];
      const l = hLows[i];
      const c = hCloses[i];
      if (
        typeof o !== "number" ||
        typeof h !== "number" ||
        typeof l !== "number" ||
        typeof c !== "number"
      ) {
        continue;
      }
      rawCandles.push({
        time: hTs[i],
        dateLabel: formatCandleDate(hTs[i], timeframe),
        open: o,
        high: h,
        low: l,
        close: c,
        volume: typeof hVols[i] === "number" ? hVols[i]! : 0,
      });
    }

    const closes = rawCandles.map((c) => c.close);
    const candlesWithMA: CandlePoint[] = rawCandles.map((c, idx) => ({
      ...c,
      ma5: calcSMA(closes, idx, 5),
      ma10: calcSMA(closes, idx, 10),
      ma20: calcSMA(closes, idx, 20),
    }));

    // Keep last 55 bars for clear visibility
    const visibleCandles = candlesWithMA.slice(-55);
    const lastCandle = candlesWithMA[candlesWithMA.length - 1];
    const rsi14 = calcRSI14(closes);
    const { k9, d9 } = calcKD9(candlesWithMA);

    const state = String(meta.marketState || "").toUpperCase();
    const freshness: MarketFreshness =
      state === "REGULAR" ? "live" : state === "POST" || state === "PRE" ? "extended" : "prev_day";
    const freshnessLabel =
      freshness === "live" ? "盤中即時" : freshness === "extended" ? "盤後" : "收盤";

    const open =
      typeof meta.regularMarketOpen === "number"
        ? meta.regularMarketOpen
        : intraday[0]?.price ?? price;
    const high =
      typeof meta.regularMarketDayHigh === "number"
        ? meta.regularMarketDayHigh
        : intraday.length > 0
          ? Math.max(...intraday.map((p) => p.price))
          : price;
    const low =
      typeof meta.regularMarketDayLow === "number"
        ? meta.regularMarketDayLow
        : intraday.length > 0
          ? Math.min(...intraday.map((p) => p.price))
          : price;
    const totalVolume =
      typeof meta.regularMarketVolume === "number"
        ? meta.regularMarketVolume
        : intraday.reduce((s, p) => s + p.volume, 0);

    return {
      symbol: entry.symbol,
      code,
      name: entry.name || KNOWN_TW_NAMES[code] || meta.shortName || code,
      price,
      prevClose,
      change,
      changePercent,
      open,
      high,
      low,
      totalVolume,
      freshness,
      freshnessLabel,
      intraday,
      candles: visibleCandles,
      indicators: {
        rsi14,
        k9,
        d9,
        ma5: lastCandle?.ma5 ?? null,
        ma10: lastCandle?.ma10 ?? null,
        ma20: lastCandle?.ma20 ?? null,
      },
      institutional: instRes,
      isLive: true,
    };
  } catch {
    return buildFallbackWatchData(entry, timeframe, includeInstitutional);
  }
}
