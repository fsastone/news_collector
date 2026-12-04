export type MarketFreshness = "live" | "extended" | "prev_day" | "demo";

export interface IndicatorDef {
  id: string;
  symbol: string;
  name: string;
  category: "台股" | "亞股" | "美股" | "能源" | "避險" | "匯率";
  unit: string;
  source: "yahoo" | "cnyes_txf";
  fallbackPrice: number;
  fallbackChangePct: number;
  fallbackSparkline: number[];
}

export interface MarketIndicator {
  id: string;
  symbol: string;
  name: string;
  category: IndicatorDef["category"];
  unit: string;
  price: number;
  prevClose: number;
  change: number;
  changePercent: number;
  sparkline: number[];
  isLive: boolean;
  freshness: MarketFreshness;
  freshnessLabel: string;
  lastTradeTimeStr: string;
}

export interface TwStockTile {
  code: string;
  name: string;
  sector: string;
  weight: number;
  price: number;
  prevClose: number;
  changePercent: number;
  isLive: boolean;
}

export interface TwSectorGroup {
  sector: string;
  weightedChangePercent: number;
  totalWeight: number;
  stocks: TwStockTile[];
}

export interface StockHoverDetail {
  code: string;
  intraday: number[];
  prevClose: number;
  high: number;
  low: number;
  returns: {
    d1: number | null;
    d5: number | null;
    m1: number | null;
    m3: number | null;
    m6: number | null;
  };
  isLive: boolean;
}

export const INDICATOR_CATALOG: IndicatorDef[] = [
  {
    id: "taiex",
    symbol: "^TWII",
    name: "台股加權",
    category: "台股",
    unit: "點",
    source: "yahoo",
    fallbackPrice: 23145.6,
    fallbackChangePct: 0.84,
    fallbackSparkline: [22950, 22980, 23010, 22990, 23045, 23090, 23110, 23085, 23130, 23145.6],
  },
  {
    id: "txf",
    symbol: "TWF:TXF",
    name: "台指期",
    category: "台股",
    unit: "點",
    source: "cnyes_txf",
    fallbackPrice: 23188.0,
    fallbackChangePct: 0.92,
    fallbackSparkline: [22975, 23010, 23035, 23020, 23070, 23120, 23145, 23130, 23172, 23188],
  },
  {
    id: "spx",
    symbol: "^GSPC",
    name: "S&P 500",
    category: "美股",
    unit: "點",
    source: "yahoo",
    fallbackPrice: 6048.2,
    fallbackChangePct: 0.42,
    fallbackSparkline: [6022, 6028, 6019, 6031, 6035, 6040, 6037, 6044, 6046, 6048.2],
  },
  {
    id: "nasdaq",
    symbol: "^IXIC",
    name: "NASDAQ",
    category: "美股",
    unit: "點",
    source: "yahoo",
    fallbackPrice: 19480.5,
    fallbackChangePct: 0.96,
    fallbackSparkline: [19295, 19320, 19310, 19365, 19390, 19415, 19402, 19445, 19462, 19480.5],
  },
  {
    id: "dji",
    symbol: "^DJI",
    name: "道瓊指數",
    category: "美股",
    unit: "點",
    source: "yahoo",
    fallbackPrice: 44782.0,
    fallbackChangePct: 0.18,
    fallbackSparkline: [44702, 44718, 44695, 44730, 44745, 44740, 44760, 44755, 44770, 44782],
  },
  {
    id: "n225",
    symbol: "^N225",
    name: "日經 225",
    category: "亞股",
    unit: "點",
    source: "yahoo",
    fallbackPrice: 39248.8,
    fallbackChangePct: 0.65,
    fallbackSparkline: [38995, 39040, 39085, 39060, 39110, 39155, 39180, 39210, 39230, 39248.8],
  },
  {
    id: "kospi",
    symbol: "^KS11",
    name: "南韓綜合",
    category: "亞股",
    unit: "點",
    source: "yahoo",
    fallbackPrice: 2498.4,
    fallbackChangePct: -0.32,
    fallbackSparkline: [2506, 2504, 2508, 2502, 2499, 2501, 2497, 2496, 2499, 2498.4],
  },
  {
    id: "csi300",
    symbol: "000300.SS",
    name: "滬深 300",
    category: "亞股",
    unit: "點",
    source: "yahoo",
    fallbackPrice: 3942.6,
    fallbackChangePct: 0.48,
    fallbackSparkline: [3924, 3928, 3925, 3932, 3936, 3934, 3939, 3941, 3940, 3942.6],
  },
  {
    id: "brent",
    symbol: "BZ=F",
    name: "布蘭特原油",
    category: "能源",
    unit: "USD",
    source: "yahoo",
    fallbackPrice: 73.45,
    fallbackChangePct: 1.56,
    fallbackSparkline: [72.3, 72.4, 72.55, 72.5, 72.8, 73.0, 73.1, 73.25, 73.3, 73.45],
  },
  {
    id: "wti",
    symbol: "CL=F",
    name: "WTI 原油",
    category: "能源",
    unit: "USD",
    source: "yahoo",
    fallbackPrice: 69.82,
    fallbackChangePct: 1.38,
    fallbackSparkline: [68.85, 68.9, 69.05, 69.1, 69.3, 69.45, 69.5, 69.62, 69.75, 69.82],
  },
  {
    id: "ng",
    symbol: "NG=F",
    name: "天然氣 NG",
    category: "能源",
    unit: "USD",
    source: "yahoo",
    fallbackPrice: 3.18,
    fallbackChangePct: -1.85,
    fallbackSparkline: [3.24, 3.25, 3.22, 3.23, 3.21, 3.2, 3.19, 3.2, 3.19, 3.18],
  },
  {
    id: "gold",
    symbol: "GC=F",
    name: "現貨黃金",
    category: "避險",
    unit: "USD",
    source: "yahoo",
    fallbackPrice: 2658.4,
    fallbackChangePct: 0.74,
    fallbackSparkline: [2639, 2642, 2640, 2645, 2648, 2651, 2649, 2654, 2656, 2658.4],
  },
  {
    id: "vix",
    symbol: "^VIX",
    name: "VIX 恐慌指數",
    category: "避險",
    unit: "指數",
    source: "yahoo",
    fallbackPrice: 13.85,
    fallbackChangePct: -3.42,
    fallbackSparkline: [14.34, 14.28, 14.2, 14.15, 14.08, 14.02, 13.98, 13.92, 13.88, 13.85],
  },
  {
    id: "dxy",
    symbol: "DX-Y.NYB",
    name: "美元指數 DXY",
    category: "匯率",
    unit: "指數",
    source: "yahoo",
    fallbackPrice: 106.25,
    fallbackChangePct: -0.24,
    fallbackSparkline: [106.5, 106.48, 106.42, 106.45, 106.38, 106.35, 106.3, 106.32, 106.28, 106.25],
  },
  {
    id: "usdtwd",
    symbol: "TWD=X",
    name: "美元 / 台幣",
    category: "匯率",
    unit: "TWD",
    source: "yahoo",
    fallbackPrice: 32.42,
    fallbackChangePct: -0.15,
    fallbackSparkline: [32.47, 32.46, 32.48, 32.45, 32.44, 32.45, 32.43, 32.44, 32.43, 32.42],
  },
];

// 預設顯示 10 個指標（1920x1080 5欄 x 2列剛好一眼看完）
export const DEFAULT_SELECTED_INDICATOR_IDS = [
  "taiex",
  "txf",
  "spx",
  "nasdaq",
  "dji",
  "n225",
  "brent",
  "gold",
  "vix",
  "usdtwd",
];

const SELECTED_INDICATORS_STORAGE_KEY = "news_collector_selected_indicators_v1";

export function loadSelectedIndicatorIds(): string[] {
  try {
    const raw = localStorage.getItem(SELECTED_INDICATORS_STORAGE_KEY);
    if (!raw) return [...DEFAULT_SELECTED_INDICATOR_IDS];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      const validIds = new Set(INDICATOR_CATALOG.map((d) => d.id));
      const filtered = parsed.filter((id): id is string => typeof id === "string" && validIds.has(id));
      if (filtered.length > 0) return filtered;
    }
  } catch {
    // ignore storage errors
  }
  return [...DEFAULT_SELECTED_INDICATOR_IDS];
}

export function saveSelectedIndicatorIds(ids: string[]): void {
  try {
    localStorage.setItem(SELECTED_INDICATORS_STORAGE_KEY, JSON.stringify(ids));
  } catch {
    // ignore storage errors
  }
}

interface StockSeed {
  code: string;
  name: string;
  sector: string;
  weight: number;
  fallbackPrice: number;
  fallbackChangePct: number;
}

// FinLab Studio 風格：依台股真實市值權重分層（半導體最大，電子零組件、金融保險次之，再來電腦週邊、航運、塑膠石化、通信）
const TW_STOCK_SEEDS: StockSeed[] = [
  // 1. 半導體（最大區塊，企業最多）
  { code: "2330", name: "台積電", sector: "半導體", weight: 32, fallbackPrice: 1055, fallbackChangePct: 1.93 },
  { code: "2454", name: "聯發科", sector: "半導體", weight: 14, fallbackPrice: 1310, fallbackChangePct: 1.16 },
  { code: "3711", name: "日月光", sector: "半導體", weight: 9, fallbackPrice: 162.5, fallbackChangePct: 0.62 },
  { code: "2303", name: "聯電", sector: "半導體", weight: 8, fallbackPrice: 44.2, fallbackChangePct: -0.45 },
  { code: "3034", name: "聯詠", sector: "半導體", weight: 7, fallbackPrice: 512, fallbackChangePct: 0.39 },
  { code: "2379", name: "瑞昱", sector: "半導體", weight: 6, fallbackPrice: 495, fallbackChangePct: 0.81 },
  { code: "3661", name: "世芯-KY", sector: "半導體", weight: 6, fallbackPrice: 2380, fallbackChangePct: 2.36 },
  { code: "3443", name: "創意", sector: "半導體", weight: 5, fallbackPrice: 1295, fallbackChangePct: -0.77 },
  { code: "2408", name: "南亞科", sector: "半導體", weight: 5, fallbackPrice: 36.8, fallbackChangePct: -1.34 },
  { code: "6415", name: "矽力-KY", sector: "半導體", weight: 4, fallbackPrice: 412, fallbackChangePct: 1.48 },

  // 2. 電子零組件（次大區塊）
  { code: "2308", name: "台達電", sector: "電子零組件", weight: 14, fallbackPrice: 405, fallbackChangePct: 1.0 },
  { code: "2345", name: "智邦", sector: "電子零組件", weight: 9, fallbackPrice: 642, fallbackChangePct: 2.23 },
  { code: "2383", name: "台光電", sector: "電子零組件", weight: 8, fallbackPrice: 538, fallbackChangePct: 1.51 },
  { code: "3017", name: "奇鋐", sector: "電子零組件", weight: 7, fallbackPrice: 668, fallbackChangePct: 0.91 },
  { code: "2327", name: "國巨", sector: "電子零組件", weight: 7, fallbackPrice: 560, fallbackChangePct: -0.53 },
  { code: "3037", name: "欣興", sector: "電子零組件", weight: 6, fallbackPrice: 151, fallbackChangePct: -1.31 },

  // 3. 金融保險（次大區塊）
  { code: "2881", name: "富邦金", sector: "金融保險", weight: 12, fallbackPrice: 91.5, fallbackChangePct: 0.55 },
  { code: "2882", name: "國泰金", sector: "金融保險", weight: 11, fallbackPrice: 68.4, fallbackChangePct: 0.29 },
  { code: "2891", name: "中信金", sector: "金融保險", weight: 9, fallbackPrice: 38.2, fallbackChangePct: -0.26 },
  { code: "2886", name: "兆豐金", sector: "金融保險", weight: 8, fallbackPrice: 39.8, fallbackChangePct: 0.0 },
  { code: "2884", name: "玉山金", sector: "金融保險", weight: 7, fallbackPrice: 27.6, fallbackChangePct: 0.36 },
  { code: "2885", name: "元大金", sector: "金融保險", weight: 7, fallbackPrice: 33.4, fallbackChangePct: 0.6 },

  // 4. 電腦及週邊
  { code: "2317", name: "鴻海", sector: "電腦及週邊", weight: 16, fallbackPrice: 199.5, fallbackChangePct: 1.27 },
  { code: "2382", name: "廣達", sector: "電腦及週邊", weight: 11, fallbackPrice: 294, fallbackChangePct: 0.68 },
  { code: "3231", name: "緯創", sector: "電腦及週邊", weight: 7, fallbackPrice: 114.5, fallbackChangePct: -0.87 },
  { code: "2357", name: "華碩", sector: "電腦及週邊", weight: 7, fallbackPrice: 598, fallbackChangePct: 0.5 },
  { code: "2356", name: "英業達", sector: "電腦及週邊", weight: 5, fallbackPrice: 49.6, fallbackChangePct: -0.4 },

  // 5. 航運
  { code: "2603", name: "長榮", sector: "航運", weight: 11, fallbackPrice: 229, fallbackChangePct: 2.69 },
  { code: "2609", name: "陽明", sector: "航運", weight: 7, fallbackPrice: 74.8, fallbackChangePct: 1.91 },
  { code: "2615", name: "萬海", sector: "航運", weight: 7, fallbackPrice: 86.2, fallbackChangePct: 1.41 },
  { code: "2618", name: "長榮航", sector: "航運", weight: 6, fallbackPrice: 42.1, fallbackChangePct: -0.71 },

  // 6. 塑膠與油電石化
  { code: "6505", name: "台塑化", sector: "塑膠與油電石化", weight: 10, fallbackPrice: 42.6, fallbackChangePct: 2.15 },
  { code: "1301", name: "台塑", sector: "塑膠與油電石化", weight: 8, fallbackPrice: 41.8, fallbackChangePct: 1.46 },
  { code: "1303", name: "南亞", sector: "塑膠與油電石化", weight: 8, fallbackPrice: 37.9, fallbackChangePct: 1.07 },
  { code: "1326", name: "台化", sector: "塑膠與油電石化", weight: 7, fallbackPrice: 34.5, fallbackChangePct: 0.88 },

  // 7. 通信網路
  { code: "2412", name: "中華電", sector: "通信網路", weight: 10, fallbackPrice: 123.5, fallbackChangePct: 0.0 },
  { code: "3045", name: "台灣大", sector: "通信網路", weight: 7, fallbackPrice: 112.5, fallbackChangePct: 0.45 },
  { code: "4904", name: "遠傳", sector: "通信網路", weight: 6, fallbackPrice: 89.4, fallbackChangePct: 0.22 },
];

const PROXY_BASE =
  (import.meta.env.VITE_MARKET_PROXY_URL as string | undefined)?.replace(/\/$/, "") || "";

export function yahooUrl(path: string): string {
  return `${PROXY_BASE}/api/yahoo${path}`;
}

function twseMisUrl(path: string): string {
  return `${PROXY_BASE}/api/twse-mis${path}`;
}

function twseOpenUrl(path: string): string {
  return `${PROXY_BASE}/api/twse-open${path}`;
}

function cnyesWsUrl(path: string): string {
  return `${PROXY_BASE}/api/cnyes-ws${path}`;
}

export function downsample(values: number[], maxPoints: number): number[] {
  if (values.length <= maxPoints) return values;
  const step = (values.length - 1) / (maxPoints - 1);
  const out: number[] = [];
  for (let i = 0; i < maxPoints; i++) {
    out.push(values[Math.round(i * step)]);
  }
  return out;
}

function formatTwDateShort(epochSec: number): string {
  const d = new Date(epochSec * 1000);
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${m}/${day}`;
}

function formatTwDateTime(epochSec: number): string {
  const d = new Date(epochSec * 1000);
  return d.toLocaleString("zh-TW", {
    hour12: false,
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function isSameTaipeiDay(epochSec: number): boolean {
  const fmt = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Taipei" });
  return fmt.format(new Date(epochSec * 1000)) === fmt.format(new Date());
}

function classifyFreshness(
  marketState?: string,
  regularMarketTime?: number
): { freshness: MarketFreshness; freshnessLabel: string; lastTradeTimeStr: string } {
  const nowSec = Math.floor(Date.now() / 1000);
  const tradeSec = regularMarketTime || nowSec;
  const ageMinutes = (nowSec - tradeSec) / 60;
  const timeStr = formatTwDateTime(tradeSec);
  const state = (marketState || "").toUpperCase();

  if (state === "REGULAR" && ageMinutes <= 35) {
    return {
      freshness: "live",
      freshnessLabel: "即時",
      lastTradeTimeStr: `最新成交 ${timeStr}`,
    };
  }
  if (state === "PRE" || state === "PREPRE") {
    return {
      freshness: "extended",
      freshnessLabel: "盤前",
      lastTradeTimeStr: `盤前報價 ${timeStr}`,
    };
  }
  if (state === "POST" || state === "POSTPOST") {
    return {
      freshness: "extended",
      freshnessLabel: "盤後",
      lastTradeTimeStr: `盤後報價 ${timeStr}`,
    };
  }
  if (isSameTaipeiDay(tradeSec) && ageMinutes <= 180) {
    return {
      freshness: "extended",
      freshnessLabel: "今日收",
      lastTradeTimeStr: `今日收盤 ${timeStr}`,
    };
  }
  return {
    freshness: "prev_day",
    freshnessLabel: `前日 ${formatTwDateShort(tradeSec)}`,
    lastTradeTimeStr: `前一交易日收盤 ${timeStr}`,
  };
}

function buildFallbackIndicator(def: IndicatorDef): MarketIndicator {
  const prevClose = def.fallbackPrice / (1 + def.fallbackChangePct / 100);
  return {
    id: def.id,
    symbol: def.symbol,
    name: def.name,
    category: def.category,
    unit: def.unit,
    price: def.fallbackPrice,
    prevClose,
    change: def.fallbackPrice - prevClose,
    changePercent: def.fallbackChangePct,
    sparkline: def.fallbackSparkline,
    isLive: false,
    freshness: "demo",
    freshnessLabel: "模擬",
    lastTradeTimeStr: "離線模擬資料",
  };
}

async function fetchCnyesTxfIndicator(def: IndicatorDef): Promise<MarketIndicator> {
  try {
    const res = await fetch(
      cnyesWsUrl("/ws/api/v1/quote/quotes/TWF:TXF:FUTURES"),
      { signal: AbortSignal.timeout(7000) }
    );
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = await res.json();
    const q = json?.data?.[0];
    // cnyes quote fields: "6" = last price, "21" = prev close, "11" = change, "56" = changePercent, "200007" = timestamp
    const price = Number(q?.["6"]);
    const prevClose = Number(q?.["21"]);
    if (!Number.isFinite(price) || !Number.isFinite(prevClose) || prevClose <= 0) {
      throw new Error("Invalid cnyes TXF payload");
    }
    const change = price - prevClose;
    const changePercent = (change / prevClose) * 100;
    const tradeTs = Number(q?.["200007"]) || Math.floor(Date.now() / 1000);
    const ageMin = (Date.now() / 1000 - tradeTs) / 60;
    const freshness: MarketFreshness = ageMin <= 25 ? "live" : "prev_day";
    const freshnessLabel =
      freshness === "live" ? "即時" : `前日 ${formatTwDateShort(tradeTs)}`;

    // Try intraday history for sparkline
    let sparkline = [prevClose, price];
    try {
      const nowSec = Math.floor(Date.now() / 1000);
      const histRes = await fetch(
        cnyesWsUrl(
          `/ws/api/v1/charting/history?symbol=TWF:TXF:FUTURES&resolution=15&from=${nowSec}&to=${nowSec - 86400}`
        ),
        { signal: AbortSignal.timeout(5000) }
      );
      if (histRes.ok) {
        const histJson = await histRes.json();
        const closes: number[] = histJson?.data?.c ?? [];
        if (Array.isArray(closes) && closes.length > 2) {
          sparkline = downsample([...closes].reverse(), 28);
        }
      }
    } catch {
      // keep 2-point fallback sparkline
    }

    return {
      id: def.id,
      symbol: def.symbol,
      name: def.name,
      category: def.category,
      unit: def.unit,
      price,
      prevClose,
      change,
      changePercent,
      sparkline,
      isLive: true,
      freshness,
      freshnessLabel,
      lastTradeTimeStr: `最新成交 ${formatTwDateTime(tradeTs)}`,
    };
  } catch {
    return buildFallbackIndicator(def);
  }
}

async function fetchYahooIndicator(def: IndicatorDef): Promise<MarketIndicator> {
  const encoded = encodeURIComponent(def.symbol);
  try {
    const res = await fetch(
      yahooUrl(`/v8/finance/chart/${encoded}?interval=15m&range=1d`),
      { signal: AbortSignal.timeout(7000) }
    );
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    const result = data?.chart?.result?.[0];
    const meta = result?.meta;
    if (!meta || typeof meta.regularMarketPrice !== "number") {
      throw new Error("Invalid Yahoo chart payload");
    }

    const price = Number(meta.regularMarketPrice);
    const prevClose = Number(
      meta.chartPreviousClose ?? meta.previousClose ?? price
    );
    const change = price - prevClose;
    const changePercent = prevClose > 0 ? (change / prevClose) * 100 : 0;

    const rawCloses: Array<number | null> =
      result?.indicators?.quote?.[0]?.close ?? [];
    const cleanCloses = rawCloses.filter(
      (v): v is number => typeof v === "number" && Number.isFinite(v)
    );
    const sparkline =
      cleanCloses.length > 2 ? downsample(cleanCloses, 28) : [prevClose, price];

    const { freshness, freshnessLabel, lastTradeTimeStr } = classifyFreshness(
      meta.marketState,
      meta.regularMarketTime
    );

    return {
      id: def.id,
      symbol: def.symbol,
      name: def.name,
      category: def.category,
      unit: def.unit,
      price,
      prevClose,
      change,
      changePercent,
      sparkline,
      isLive: true,
      freshness,
      freshnessLabel,
      lastTradeTimeStr,
    };
  } catch {
    return buildFallbackIndicator(def);
  }
}

/**
 * 嚴格按需讀取：只對使用者勾選的 selectedIds 發出 API 請求，未勾選的不讀取。
 */
export async function fetchSelectedIndicators(
  selectedIds: string[]
): Promise<{ indicators: MarketIndicator[]; anyLive: boolean }> {
  const selectedDefs = selectedIds
    .map((id) => INDICATOR_CATALOG.find((d) => d.id === id))
    .filter((d): d is IndicatorDef => Boolean(d));

  const indicators = await Promise.all(
    selectedDefs.map((def) =>
      def.source === "cnyes_txf"
        ? fetchCnyesTxfIndicator(def)
        : fetchYahooIndicator(def)
    )
  );

  return {
    indicators,
    anyLive: indicators.some((i) => i.isLive),
  };
}

function groupIntoSectors(tiles: TwStockTile[]): TwSectorGroup[] {
  const map = new Map<string, TwStockTile[]>();
  for (const tile of tiles) {
    const list = map.get(tile.sector) ?? [];
    list.push(tile);
    map.set(tile.sector, list);
  }

  const groups: TwSectorGroup[] = [];
  for (const [sector, stocks] of map.entries()) {
    const totalWeight = stocks.reduce((sum, s) => sum + s.weight, 0);
    const weightedChangePercent =
      totalWeight > 0
        ? stocks.reduce((sum, s) => sum + s.changePercent * s.weight, 0) /
          totalWeight
        : 0;
    groups.push({
      sector,
      weightedChangePercent,
      totalWeight,
      stocks,
    });
  }
  return groups;
}

function buildFallbackTiles(): TwStockTile[] {
  return TW_STOCK_SEEDS.map((seed) => {
    const prevClose = seed.fallbackPrice / (1 + seed.fallbackChangePct / 100);
    return {
      code: seed.code,
      name: seed.name,
      sector: seed.sector,
      weight: seed.weight,
      price: seed.fallbackPrice,
      prevClose,
      changePercent: seed.fallbackChangePct,
      isLive: false,
    };
  });
}

async function fetchTwseMisQuotes(): Promise<{
  tiles: TwStockTile[];
  live: boolean;
  label: string;
} | null> {
  const exCh = TW_STOCK_SEEDS.map((s) => `tse_${s.code}.tw`).join("|");
  try {
    const res = await fetch(
      twseMisUrl(
        `/stock/api/getStockInfo.jsp?ex_ch=${encodeURIComponent(exCh)}&json=1&delay=0`
      ),
      { signal: AbortSignal.timeout(7000) }
    );
    if (!res.ok) return null;
    const data = await res.json();
    const rows: Array<Record<string, string>> = data?.msgArray ?? [];
    if (rows.length === 0) return null;

    const byCode = new Map<string, Record<string, string>>();
    for (const row of rows) {
      if (row.c) byCode.set(row.c, row);
    }

    let liveHits = 0;
    const tiles: TwStockTile[] = TW_STOCK_SEEDS.map((seed) => {
      const row = byCode.get(seed.code);
      if (row) {
        const prevClose = parseFloat(row.y);
        let price = parseFloat(row.z);
        if (!Number.isFinite(price)) {
          const bid = parseFloat((row.b || "").split("_")[0]);
          price = Number.isFinite(bid) ? bid : prevClose;
        }
        if (Number.isFinite(price) && Number.isFinite(prevClose) && prevClose > 0) {
          liveHits += 1;
          return {
            code: seed.code,
            name: seed.name,
            sector: seed.sector,
            weight: seed.weight,
            price,
            prevClose,
            changePercent: ((price - prevClose) / prevClose) * 100,
            isLive: true,
          };
        }
      }
      const prev = seed.fallbackPrice / (1 + seed.fallbackChangePct / 100);
      return {
        code: seed.code,
        name: seed.name,
        sector: seed.sector,
        weight: seed.weight,
        price: seed.fallbackPrice,
        prevClose: prev,
        changePercent: seed.fallbackChangePct,
        isLive: false,
      };
    });

    if (liveHits >= Math.floor(TW_STOCK_SEEDS.length * 0.5)) {
      return { tiles, live: true, label: "TWSE 即時報價" };
    }
    return null;
  } catch {
    return null;
  }
}

async function fetchTwseOpenApiQuotes(): Promise<{
  tiles: TwStockTile[];
  live: boolean;
  label: string;
} | null> {
  try {
    const res = await fetch(twseOpenUrl("/v1/exchangeReport/STOCK_DAY_ALL"), {
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return null;
    const rows: Array<{
      Code: string;
      ClosingPrice: string;
      Change: string;
    }> = await res.json();
    if (!Array.isArray(rows) || rows.length === 0) return null;

    const byCode = new Map(rows.map((r) => [r.Code, r]));
    let hits = 0;

    const tiles: TwStockTile[] = TW_STOCK_SEEDS.map((seed) => {
      const row = byCode.get(seed.code);
      if (row) {
        const close = parseFloat(row.ClosingPrice);
        const change = parseFloat(row.Change);
        if (Number.isFinite(close) && Number.isFinite(change)) {
          const prevClose = close - change;
          if (prevClose > 0) {
            hits += 1;
            return {
              code: seed.code,
              name: seed.name,
              sector: seed.sector,
              weight: seed.weight,
              price: close,
              prevClose,
              changePercent: (change / prevClose) * 100,
              isLive: true,
            };
          }
        }
      }
      const prev = seed.fallbackPrice / (1 + seed.fallbackChangePct / 100);
      return {
        code: seed.code,
        name: seed.name,
        sector: seed.sector,
        weight: seed.weight,
        price: seed.fallbackPrice,
        prevClose: prev,
        changePercent: seed.fallbackChangePct,
        isLive: false,
      };
    });

    if (hits >= Math.floor(TW_STOCK_SEEDS.length * 0.5)) {
      return { tiles, live: true, label: "TWSE 盤後官方行情" };
    }
    return null;
  } catch {
    return null;
  }
}

export async function fetchTaiwanHeatmap(): Promise<{
  sectors: TwSectorGroup[];
  heatmapLive: boolean;
  heatmapSourceLabel: string;
}> {
  let heatmapRes = await fetchTwseMisQuotes();
  if (!heatmapRes) {
    heatmapRes = await fetchTwseOpenApiQuotes();
  }
  const tiles = heatmapRes ? heatmapRes.tiles : buildFallbackTiles();
  return {
    sectors: groupIntoSectors(tiles),
    heatmapLive: Boolean(heatmapRes?.live),
    heatmapSourceLabel: heatmapRes?.label ?? "Demo 模擬行情",
  };
}

// 懸浮視窗個股細節快取（5 分鐘 TTL）
const hoverCache = new Map<string, { ts: number; data: StockHoverDetail }>();

function pctReturn(current: number, past?: number): number | null {
  if (!Number.isFinite(current) || !past || !Number.isFinite(past) || past <= 0) {
    return null;
  }
  return ((current - past) / past) * 100;
}

export async function fetchStockHoverDetail(
  tile: TwStockTile
): Promise<StockHoverDetail> {
  const cached = hoverCache.get(tile.code);
  if (cached && Date.now() - cached.ts < 5 * 60_000) {
    return cached.data;
  }

  const symbol = `${tile.code}.TW`;
  try {
    const [intradayRes, histRes] = await Promise.all([
      fetch(yahooUrl(`/v8/finance/chart/${encodeURIComponent(symbol)}?interval=5m&range=1d`), {
        signal: AbortSignal.timeout(6000),
      }),
      fetch(yahooUrl(`/v8/finance/chart/${encodeURIComponent(symbol)}?interval=1d&range=6mo`), {
        signal: AbortSignal.timeout(6000),
      }),
    ]);

    let intraday: number[] = [];
    let prevClose = tile.prevClose;
    let high = tile.price;
    let low = tile.price;

    if (intradayRes.ok) {
      const iJson = await intradayRes.json();
      const iResult = iJson?.chart?.result?.[0];
      const closes: Array<number | null> = iResult?.indicators?.quote?.[0]?.close ?? [];
      const clean = closes.filter((v): v is number => typeof v === "number" && Number.isFinite(v));
      if (clean.length > 1) {
        intraday = downsample(clean, 32);
        high = Math.max(...clean);
        low = Math.min(...clean);
      }
      if (typeof iResult?.meta?.chartPreviousClose === "number") {
        prevClose = iResult.meta.chartPreviousClose;
      }
    }

    let returns = {
      d1: tile.changePercent as number | null,
      d5: null as number | null,
      m1: null as number | null,
      m3: null as number | null,
      m6: null as number | null,
    };

    if (histRes.ok) {
      const hJson = await histRes.json();
      const hResult = hJson?.chart?.result?.[0];
      const closes: Array<number | null> = hResult?.indicators?.quote?.[0]?.close ?? [];
      const clean = closes.filter((v): v is number => typeof v === "number" && Number.isFinite(v));
      if (clean.length > 5) {
        const latest = tile.price || clean[clean.length - 1];
        const idx5 = Math.max(0, clean.length - 6);
        const idx21 = Math.max(0, clean.length - 22);
        const idx63 = Math.max(0, clean.length - 64);
        returns = {
          d1: tile.changePercent,
          d5: pctReturn(latest, clean[idx5]),
          m1: pctReturn(latest, clean[idx21]),
          m3: pctReturn(latest, clean[idx63]),
          m6: pctReturn(latest, clean[0]),
        };
      }
    }

    const detail: StockHoverDetail = {
      code: tile.code,
      intraday: intraday.length > 1 ? intraday : [prevClose, tile.price],
      prevClose,
      high,
      low,
      returns,
      isLive: true,
    };
    hoverCache.set(tile.code, { ts: Date.now(), data: detail });
    return detail;
  } catch {
    // Deterministic realistic fallback sparkline & multi-period returns
    const seed = Number(tile.code) % 17;
    const base = tile.prevClose;
    const step = (tile.price - base) / 9;
    const intraday = Array.from({ length: 10 }, (_, idx) => {
      const wave = Math.sin(idx * 0.9 + seed) * base * 0.004;
      return idx === 9 ? tile.price : Number((base + step * idx + wave).toFixed(2));
    });
    const detail: StockHoverDetail = {
      code: tile.code,
      intraday,
      prevClose: base,
      high: Math.max(...intraday),
      low: Math.min(...intraday),
      returns: {
        d1: tile.changePercent,
        d5: Number((tile.changePercent * 1.6 + ((seed % 5) - 2) * 0.7).toFixed(2)),
        m1: Number((tile.changePercent * 2.4 + ((seed % 7) - 3) * 1.2).toFixed(2)),
        m3: Number((((seed % 9) - 3) * 2.8).toFixed(2)),
        m6: Number((((seed % 11) - 4) * 3.9).toFixed(2)),
      },
      isLive: false,
    };
    hoverCache.set(tile.code, { ts: Date.now(), data: detail });
    return detail;
  }
}
