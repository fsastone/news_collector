import {
  classifyYahooFreshness,
  tpexOpenUrl,
  twseMisUrl,
  twseOpenUrl,
  yahooUrl,
  type MarketFreshness,
} from "./marketData";

export type ChartMode = "intraday" | "technical";
export type TechnicalTimeframe = "3m" | "1y" | "3y";

export interface WatchlistEntry {
  symbol: string; // e.g. "5274.TWO", "2330.TW"
  name: string;   // e.g. "信驊", "台積電"
  pinned?: boolean;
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
  totalVolume: number;
  freshness: MarketFreshness;
  freshnessLabel: string;
  intraday: IntradayPoint[];
  sessionStart: number;
  sessionEnd: number;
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
  { symbol: "2330.TW", name: "台積電" },
  { symbol: "2454.TW", name: "聯發科" },
  { symbol: "2317.TW", name: "鴻海" },
  { symbol: "2308.TW", name: "台達電" },
  { symbol: "2881.TW", name: "富邦金" },
  { symbol: "2603.TW", name: "長榮" },
];

export const KNOWN_TW_NAMES: Record<string, { name: string; market: "TW" | "TWO" }> = {
  "5274": { name: "信驊", market: "TWO" },
  "2330": { name: "台積電", market: "TW" },
  "2454": { name: "聯發科", market: "TW" },
  "2317": { name: "鴻海", market: "TW" },
  "2382": { name: "廣達", market: "TW" },
  "2308": { name: "台達電", market: "TW" },
  "6505": { name: "台塑化", market: "TW" },
  "1301": { name: "台塑", market: "TW" },
  "1303": { name: "南亞", market: "TW" },
  "1326": { name: "台化", market: "TW" },
  "2603": { name: "長榮", market: "TW" },
  "2609": { name: "陽明", market: "TW" },
  "2615": { name: "萬海", market: "TW" },
  "2881": { name: "富邦金", market: "TW" },
  "2882": { name: "國泰金", market: "TW" },
  "2891": { name: "中信金", market: "TW" },
  "3711": { name: "日月光投控", market: "TW" },
  "2303": { name: "聯電", market: "TW" },
  "3034": { name: "聯詠", market: "TW" },
  "2379": { name: "瑞昱", market: "TW" },
  "3661": { name: "世芯-KY", market: "TW" },
  "3443": { name: "創意", market: "TW" },
  "2345": { name: "智邦", market: "TW" },
  "2383": { name: "台光電", market: "TW" },
  "3017": { name: "奇鋐", market: "TW" },
  "2327": { name: "國巨", market: "TW" },
  "3037": { name: "欣興", market: "TW" },
  "3231": { name: "緯創", market: "TW" },
  "2357": { name: "華碩", market: "TW" },
  "2412": { name: "中華電", market: "TW" },
  "2002": { name: "中鋼", market: "TW" },
};

const WATCHLIST_STORAGE_KEY = "news_collector_stock_watchlist_v1";
const TW_DIR_STORAGE_KEY = "news_collector_tw_stock_directory_v2";
const TW_DIR_TTL_MS = 7 * 24 * 3600_000; // 7 天更新一次官方中文名字典
const STOCK_CACHE_TTL_MS = 3 * 60_000; // 個股報價 3 分鐘記憶體快取

const PROXY_BASE =
  (import.meta.env.VITE_MARKET_PROXY_URL as string | undefined)?.replace(/\/$/, "") || "";

function finmindUrl(path: string): string {
  return `${PROXY_BASE}/api/finmind${path}`;
}

export function sortWatchlistPinnedFirst(list: WatchlistEntry[]): WatchlistEntry[] {
  const pinned: WatchlistEntry[] = [];
  const rest: WatchlistEntry[] = [];
  for (const item of list) {
    if (item.pinned) pinned.push(item);
    else rest.push(item);
  }
  return [...pinned, ...rest];
}

export function loadWatchlist(): WatchlistEntry[] {
  try {
    const raw = localStorage.getItem(WATCHLIST_STORAGE_KEY);
    if (!raw) return [...DEFAULT_WATCHLIST];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      const valid = parsed
        .filter(
          (x): x is WatchlistEntry =>
            x && typeof x.symbol === "string" && typeof x.name === "string"
        )
        .map((x) => ({
          symbol: x.symbol,
          name: x.name,
          ...(x.pinned ? { pinned: true } : {}),
        }));
      if (valid.length > 0) return sortWatchlistPinnedFirst(valid);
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

// =========================================================================
// 官方上市 (TWSE) + 上櫃 (TPEx) 中文名稱對照資料庫（localStorage 7 天快取）
// =========================================================================
type TwStockDir = Record<string, { name: string; market: "TW" | "TWO" }>;
let twDirectoryMem: TwStockDir | null = null;
let twDirectoryPromise: Promise<TwStockDir> | null = null;

function hasChineseChar(text?: string | null): boolean {
  return Boolean(text && /[\u4e00-\u9fff]/.test(text));
}

async function lookupTwMisChineseNames(
  codes: string[]
): Promise<Record<string, { name: string; market: "TW" | "TWO" }>> {
  const unique = Array.from(new Set(codes.filter((c) => /^\d{4,6}[A-Z]?$/.test(c))));
  if (unique.length === 0) return {};
  const result: Record<string, { name: string; market: "TW" | "TWO" }> = {};
  const exCh = unique.flatMap((c) => [`otc_${c}.tw`, `tse_${c}.tw`]).join("|");
  try {
    const res = await fetch(
      twseMisUrl(`/stock/api/getStockInfo.jsp?ex_ch=${encodeURIComponent(exCh)}&json=1&delay=0`),
      { signal: AbortSignal.timeout(6000) }
    );
    if (!res.ok) return result;
    const data = await res.json();
    const rows: Array<Record<string, string>> = data?.msgArray ?? [];
    for (const row of rows) {
      const code = row.c?.trim();
      const name = row.n?.trim();
      if (code && name && hasChineseChar(name)) {
        const market: "TW" | "TWO" = row.ex === "otc" ? "TWO" : "TW";
        result[code] = { name, market };
      }
    }
  } catch {
    // ignore fallback failure
  }
  return result;
}

async function loadTaiwanStockDirectory(): Promise<TwStockDir> {
  if (twDirectoryMem) return twDirectoryMem;

  // 1. 先檢查 localStorage 7 天快取
  try {
    const raw = localStorage.getItem(TW_DIR_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as { ts: number; data: TwStockDir };
      if (parsed?.data && Date.now() - parsed.ts < TW_DIR_TTL_MS) {
        twDirectoryMem = { ...KNOWN_TW_NAMES, ...parsed.data };
        return twDirectoryMem;
      }
    }
  } catch {
    // ignore
  }

  if (twDirectoryPromise) return twDirectoryPromise;

  // 2. 平行向證交所與櫃買中心 OpenAPI（含上櫃報價 + 上櫃公司基本資料）取得完整中文名稱對照表
  twDirectoryPromise = (async () => {
    const dir: TwStockDir = { ...KNOWN_TW_NAMES };
    const [twseRes, tpexQuotesRes, tpexInfoRes] = await Promise.allSettled([
      fetch(twseOpenUrl("/v1/exchangeReport/STOCK_DAY_ALL"), {
        signal: AbortSignal.timeout(8000),
      }),
      fetch(tpexOpenUrl("/v1/tpex_mainboard_quotes"), {
        signal: AbortSignal.timeout(8000),
      }),
      fetch(tpexOpenUrl("/v1/mopsfin_t187ap03_O"), {
        signal: AbortSignal.timeout(8000),
      }),
    ]);

    let twseCount = 0;
    let tpexCount = 0;

    if (twseRes.status === "fulfilled" && twseRes.value.ok) {
      try {
        const rows: Array<{ Code?: string; Name?: string }> =
          await twseRes.value.json();
        if (Array.isArray(rows)) {
          for (const r of rows) {
            const code = r.Code?.trim();
            const name = r.Name?.trim();
            if (code && name) {
              dir[code] = { name, market: "TW" };
              twseCount++;
            }
          }
        }
      } catch {
        // ignore parse error
      }
    }

    if (tpexQuotesRes.status === "fulfilled" && tpexQuotesRes.value.ok) {
      try {
        const rows: Array<{
          SecuritiesCompanyCode?: string;
          CompanyName?: string;
          Name?: string;
        }> = await tpexQuotesRes.value.json();
        if (Array.isArray(rows)) {
          for (const r of rows) {
            const code = r.SecuritiesCompanyCode?.trim();
            const name = (r.CompanyName || r.Name)?.trim();
            if (code && name) {
              dir[code] = { name, market: "TWO" };
              tpexCount++;
            }
          }
        }
      } catch {
        // ignore parse error
      }
    }

    if (tpexInfoRes.status === "fulfilled" && tpexInfoRes.value.ok) {
      try {
        const rows: Array<{
          SecuritiesCompanyCode?: string;
          CompanyAbbreviation?: string;
          CompanyName?: string;
        }> = await tpexInfoRes.value.json();
        if (Array.isArray(rows)) {
          for (const r of rows) {
            const code = r.SecuritiesCompanyCode?.trim();
            const name = (r.CompanyAbbreviation || r.CompanyName)?.trim();
            if (code && name && !dir[code]) {
              dir[code] = { name, market: "TWO" };
              tpexCount++;
            }
          }
        }
      } catch {
        // ignore parse error
      }
    }

    twDirectoryMem = dir;
    // 只有當上市與上櫃兩邊字典皆成功載入時才寫入 7 天快取，避免只快取到上市導致上櫃長期顯示英文
    if (twseCount > 100 && tpexCount > 100) {
      try {
        localStorage.setItem(
          TW_DIR_STORAGE_KEY,
          JSON.stringify({ ts: Date.now(), data: dir })
        );
      } catch {
        // ignore storage quota errors
      }
    }
    twDirectoryPromise = null;
    return dir;
  })();

  return twDirectoryPromise;
}

/**
 * 自動修復既有的台股自選股英文名稱（例如先前因 TPEx 快取缺失而存成 Yahoo 英文簡稱的 .TWO 標的）
 */
export async function repairWatchlistChineseNames(
  entries: WatchlistEntry[]
): Promise<WatchlistEntry[] | null> {
  const needsRepair = entries.filter((e) => {
    const code = extractStockCode(e.symbol);
    return /^\d{4,6}[A-Z]?$/.test(code) && !hasChineseChar(e.name);
  });
  if (needsRepair.length === 0) return null;

  const dir = await loadTaiwanStockDirectory();
  const stillMissing: string[] = [];
  for (const e of needsRepair) {
    const code = extractStockCode(e.symbol);
    if (!dir[code] || !hasChineseChar(dir[code].name)) {
      stillMissing.push(code);
    }
  }
  const misMap =
    stillMissing.length > 0 ? await lookupTwMisChineseNames(stillMissing) : {};

  let changed = false;
  const updated = entries.map((e) => {
    const code = extractStockCode(e.symbol);
    if (!/^\d{4,6}[A-Z]?$/.test(code) || hasChineseChar(e.name)) return e;
    const hit = dir[code] ?? misMap[code];
    if (hit && hasChineseChar(hit.name)) {
      changed = true;
      return { ...e, name: hit.name };
    }
    return e;
  });

  if (!changed) return null;
  saveWatchlist(updated);
  return updated;
}

/**
 * 智慧解析股票代號：
 * - 自動從 TWSE / TPEx 官方字典（與證交所 MIS 即時中文名備援）取得繁體中文名稱與精確的上市 (.TW) / 上櫃 (.TWO) 市場別
 */
export async function resolveStockSymbol(
  input: string,
  customName?: string
): Promise<WatchlistEntry> {
  const cleaned = input.trim().toUpperCase();
  if (!cleaned) {
    throw new Error("請輸入股票代號");
  }

  const code = extractStockCode(cleaned);
  const isTwCode = /^\d{4,6}[A-Z]?$/.test(code);
  const dir = isTwCode ? await loadTaiwanStockDirectory() : KNOWN_TW_NAMES;
  let official = dir[code];

  // 若 OpenAPI 主字典缺漏（例如新上櫃或快取尚未補齊），直接查證交所 MIS 拿官方中文簡稱
  if (isTwCode && (!official || !hasChineseChar(official.name))) {
    const misHit = (await lookupTwMisChineseNames([code]))[code];
    if (misHit) {
      official = misHit;
      if (twDirectoryMem) twDirectoryMem[code] = misHit;
    }
  }

  if (cleaned.includes(".")) {
    return {
      symbol: cleaned,
      name: customName?.trim() || official?.name || code,
    };
  }

  if (isTwCode) {
    if (official) {
      return {
        symbol: `${code}.${official.market}`,
        name: customName?.trim() || official.name,
      };
    }

    // 若不在上市櫃主字典中（例如興櫃或 ETF），再向 Yahoo 測試 .TW / .TWO
    for (const suffix of [".TW", ".TWO"]) {
      const candidate = `${code}${suffix}`;
      try {
        const res = await fetch(
          yahooUrl(
            `/v8/finance/chart/${encodeURIComponent(candidate)}?interval=1d&range=5d`
          ),
          { signal: AbortSignal.timeout(4500) }
        );
        if (res.ok) {
          const data = await res.json();
          const meta = data?.chart?.result?.[0]?.meta;
          if (meta && typeof meta.regularMarketPrice === "number") {
            return {
              symbol: candidate,
              name: customName?.trim() || meta.shortName || code,
            };
          }
        }
      } catch {
        // try next suffix
      }
    }
    return {
      symbol: `${code}.TW`,
      name: customName?.trim() || code,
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

function getTimeframeParams(tf: TechnicalTimeframe): {
  range: string;
  interval: string;
  visibleBars: number;
} {
  switch (tf) {
    case "3m":
      return { range: "6mo", interval: "1d", visibleBars: 60 };
    case "1y":
      return { range: "2y", interval: "1wk", visibleBars: 52 };
    case "3y":
      return { range: "5y", interval: "1mo", visibleBars: 36 };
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
        date: date.slice(5),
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
    "5274": 3680,
    "2330": 1055,
    "2454": 1310,
    "2317": 199.5,
    "2308": 405,
    "2603": 229,
  };
  const basePrice = basePrices[code] ?? 65 + (seed % 140);
  const pct = Number((((seed % 9) - 3.5) * 0.65).toFixed(2));
  const prevClose = Number((basePrice / (1 + pct / 100)).toFixed(2));
  const change = Number((basePrice - prevClose).toFixed(2));

  const nowSec = Math.floor(Date.now() / 1000);
  const sessionStart = nowSec - 16200;
  const sessionEnd = nowSec;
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
      time: Math.round(sessionStart + progress * (sessionEnd - sessionStart)),
      price,
      volume,
      vwap: Number((cumPV / cumV).toFixed(2)),
    };
  });

  const { visibleBars } = getTimeframeParams(timeframe);
  const barCount = visibleBars + 25;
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
  const allCandles: CandlePoint[] = rawCandles.map((c, idx) => ({
    ...c,
    ma5: calcSMA(closes, idx, 5),
    ma10: calcSMA(closes, idx, 10),
    ma20: calcSMA(closes, idx, 20),
  }));
  const candles = allCandles.slice(-visibleBars);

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
    sessionStart,
    sessionEnd,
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

// =========================================================================
// 個股看盤模組層級記憶體快取（切分頁瞬間恢復，不重抓）
// =========================================================================
interface CachedStockItem {
  ts: number;
  data: StockWatchData;
  updatedAt: string;
}

const stockWatchCache = new Map<string, CachedStockItem>();

function cacheKeyFor(symbol: string, tf: TechnicalTimeframe, withChips: boolean): string {
  return `${symbol}|${tf}|${withChips ? "1" : "0"}`;
}

export interface WatchlistUiPrefs {
  chartMode: ChartMode;
  timeframe: TechnicalTimeframe;
  gridCols: 2 | 3 | 4 | 5;
  showChips: boolean;
}

const WATCHLIST_UI_PREFS_KEY = "news_collector_watchlist_ui_prefs_v1";

export function loadWatchlistUiPrefs(): WatchlistUiPrefs {
  try {
    const raw = localStorage.getItem(WATCHLIST_UI_PREFS_KEY);
    if (raw) {
      const p = JSON.parse(raw);
      return {
        chartMode: p.chartMode === "technical" ? "technical" : "intraday",
        timeframe:
          p.timeframe === "1y" || p.timeframe === "3y" ? p.timeframe : "3m",
        gridCols:
          p.gridCols === 2 || p.gridCols === 4 || p.gridCols === 5
            ? p.gridCols
            : 3,
        showChips: typeof p.showChips === "boolean" ? p.showChips : true,
      };
    }
  } catch {
    // ignore
  }
  return { chartMode: "intraday", timeframe: "3m", gridCols: 3, showChips: true };
}

export function saveWatchlistUiPrefs(prefs: WatchlistUiPrefs): void {
  try {
    localStorage.setItem(WATCHLIST_UI_PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // ignore
  }
}

export function clearStockCache(symbol: string): void {
  const prefix = `${symbol}|`;
  for (const key of Array.from(stockWatchCache.keys())) {
    if (key.startsWith(prefix)) {
      stockWatchCache.delete(key);
    }
  }
}

export function getCachedWatchlistSnapshot(
  list: WatchlistEntry[],
  tf: TechnicalTimeframe,
  withChips: boolean
): {
  map: Record<string, StockWatchData>;
  allFresh: boolean;
  updatedAt: string;
} {
  const map: Record<string, StockWatchData> = {};
  let allFresh = list.length > 0;
  let latestUpdatedAt = "";
  const now = Date.now();

  for (const entry of list) {
    const cached = stockWatchCache.get(cacheKeyFor(entry.symbol, tf, withChips));
    if (cached) {
      if (entry.name && cached.data.name !== entry.name) {
        cached.data = { ...cached.data, name: entry.name };
      }
      map[entry.symbol] = cached.data;
      if (!latestUpdatedAt) latestUpdatedAt = cached.updatedAt;
      if (now - cached.ts >= STOCK_CACHE_TTL_MS) {
        allFresh = false;
      }
    } else {
      allFresh = false;
    }
  }
  return { map, allFresh, updatedAt: latestUpdatedAt };
}

export async function fetchStockWatchData(
  entry: WatchlistEntry,
  timeframe: TechnicalTimeframe,
  includeInstitutional: boolean,
  forceRefresh = false
): Promise<StockWatchData> {
  const key = cacheKeyFor(entry.symbol, timeframe, includeInstitutional);
  const cached = stockWatchCache.get(key);
  if (!forceRefresh && cached && Date.now() - cached.ts < STOCK_CACHE_TTL_MS) {
    if (entry.name && cached.data.name !== entry.name) {
      cached.data = { ...cached.data, name: entry.name };
    }
    return cached.data;
  }

  const code = extractStockCode(entry.symbol);
  const { range, interval, visibleBars } = getTimeframeParams(timeframe);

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

    const { freshness, freshnessLabel } = classifyYahooFreshness(
      meta.marketState,
      meta.regularMarketTime,
      false,
      meta.currentTradingPeriod
    );

    // Session bounds: 盤中即時鎖定 X 軸為完整開收盤區間（如 09:00~13:30），收盤後呈現完整當日走勢
    const isLiveNow = freshness === "live";
    const regPeriod =
      iResult?.meta?.currentTradingPeriod?.regular ??
      meta.currentTradingPeriod?.regular;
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
      const v =
        typeof iVols[i] === "number" && Number.isFinite(iVols[i]) ? iVols[i]! : 0;
      cumPV += p * (v || 1);
      cumV += v || 1;
      intraday.push({
        time: iTs[i],
        price: p,
        volume: v,
        vwap: cumPV / cumV,
      });
    }

    const fallbackStart =
      intraday[0]?.time ?? (meta.regularMarketTime || Math.floor(Date.now() / 1000)) - 16200;
    const fallbackEnd =
      intraday.length >= 2
        ? intraday[intraday.length - 1].time
        : fallbackStart + 16200;

    let sessionStart = fallbackStart;
    let sessionEnd = fallbackEnd;
    if (
      isLiveNow &&
      typeof regPeriod?.start === "number" &&
      typeof regPeriod?.end === "number" &&
      regPeriod.end > regPeriod.start
    ) {
      sessionStart = regPeriod.start;
      sessionEnd = regPeriod.end;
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

    const visibleCandles = candlesWithMA.slice(-visibleBars);
    const lastCandle = candlesWithMA[candlesWithMA.length - 1];
    const rsi14 = calcRSI14(closes);
    const { k9, d9 } = calcKD9(candlesWithMA);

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

    const data: StockWatchData = {
      symbol: entry.symbol,
      code,
      name: entry.name || KNOWN_TW_NAMES[code]?.name || meta.shortName || code,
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
      sessionStart,
      sessionEnd,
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

    const updatedAt = new Date().toLocaleTimeString("zh-TW", {
      hour12: false,
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
    stockWatchCache.set(key, { ts: Date.now(), data, updatedAt });
    return data;
  } catch {
    const fallback = buildFallbackWatchData(entry, timeframe, includeInstitutional);
    const updatedAt = new Date().toLocaleTimeString("zh-TW", {
      hour12: false,
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
    stockWatchCache.set(key, { ts: Date.now(), data: fallback, updatedAt });
    return fallback;
  }
}
