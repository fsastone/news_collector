export type MarketFreshness = "live" | "extended" | "prev_day" | "demo" | "loading";

export interface SparkPoint {
  time: number; // epoch seconds
  price: number;
}

export interface IndicatorDef {
  id: string;
  symbol: string;
  name: string;
  category: "台股" | "亞股" | "美股" | "能源" | "避險" | "匯率";
  unit: string;
  source: "yahoo" | "cnyes_txf";
  is24h?: boolean;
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
  sparkline: SparkPoint[];
  sessionStart: number; // epoch seconds
  sessionEnd: number;   // epoch seconds
  isLive: boolean;
  freshness: MarketFreshness;
  freshnessLabel: string;
  lastTradeTimeStr: string;
  lastTradeSec?: number;
}

export interface TwStockTile {
  code: string;
  name: string;
  sector: string;
  weight: number;
  marketCapB: number;       // 動態市值（億元台幣）
  turnoverB: number | null; // 當日成交值（億元台幣）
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
  intraday: SparkPoint[];
  sessionStart: number;
  sessionEnd: number;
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
    is24h: true,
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
    is24h: true,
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
    is24h: true,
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
    is24h: true,
    fallbackPrice: 2658.4,
    fallbackChangePct: 0.74,
    fallbackSparkline: [2639, 2642, 2640, 2645, 2648, 2651, 2649, 2654, 2656, 2658.4],
  },
  {
    id: "vix",
    symbol: "^VIX",
    name: "VIX 恐慌",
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
    name: "美元指數",
    category: "匯率",
    unit: "指數",
    source: "yahoo",
    is24h: true,
    fallbackPrice: 106.25,
    fallbackChangePct: -0.24,
    fallbackSparkline: [106.5, 106.48, 106.42, 106.45, 106.38, 106.35, 106.3, 106.32, 106.28, 106.25],
  },
  {
    id: "usdtwd",
    symbol: "TWD=X",
    name: "美元/台幣",
    category: "匯率",
    unit: "TWD",
    source: "yahoo",
    is24h: true,
    fallbackPrice: 32.42,
    fallbackChangePct: -0.15,
    fallbackSparkline: [32.47, 32.46, 32.48, 32.45, 32.44, 32.45, 32.43, 32.44, 32.43, 32.42],
  },
];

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
      const filtered = parsed.filter(
        (id): id is string => typeof id === "string" && validIds.has(id)
      );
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
  market?: "tse" | "otc";
  fallbackPrice: number;
  fallbackChangePct: number;
}

const TW_STOCK_SEEDS: StockSeed[] = [
  // 1. 半導體（最大區塊：16 檔）
  { code: "2330", name: "台積電", sector: "半導體", weight: 30, fallbackPrice: 1055, fallbackChangePct: 1.93 },
  { code: "2454", name: "聯發科", sector: "半導體", weight: 14, fallbackPrice: 1310, fallbackChangePct: 1.16 },
  { code: "3711", name: "日月光", sector: "半導體", weight: 9, fallbackPrice: 162.5, fallbackChangePct: 0.62 },
  { code: "2303", name: "聯電", sector: "半導體", weight: 8, fallbackPrice: 44.2, fallbackChangePct: -0.45 },
  { code: "3034", name: "聯詠", sector: "半導體", weight: 7, fallbackPrice: 512, fallbackChangePct: 0.39 },
  { code: "2379", name: "瑞昱", sector: "半導體", weight: 6, fallbackPrice: 495, fallbackChangePct: 0.81 },
  { code: "3661", name: "世芯-KY", sector: "半導體", weight: 6, fallbackPrice: 2380, fallbackChangePct: 2.36 },
  { code: "5274", name: "信驊", sector: "半導體", weight: 6, market: "otc", fallbackPrice: 3680, fallbackChangePct: 1.65 },
  { code: "3443", name: "創意", sector: "半導體", weight: 5, fallbackPrice: 1295, fallbackChangePct: -0.77 },
  { code: "2449", name: "京元電", sector: "半導體", weight: 5, fallbackPrice: 118.5, fallbackChangePct: 1.28 },
  { code: "6239", name: "力成", sector: "半導體", weight: 5, fallbackPrice: 126, fallbackChangePct: 0.4 },
  { code: "2408", name: "南亞科", sector: "半導體", weight: 5, fallbackPrice: 36.8, fallbackChangePct: -1.34 },
  { code: "6415", name: "矽力-KY", sector: "半導體", weight: 4, fallbackPrice: 412, fallbackChangePct: 1.48 },
  { code: "2344", name: "華邦電", sector: "半導體", weight: 4, fallbackPrice: 18.2, fallbackChangePct: -0.55 },
  { code: "3035", name: "智原", sector: "半導體", weight: 4, fallbackPrice: 248, fallbackChangePct: 0.81 },
  { code: "2337", name: "旺宏", sector: "半導體", weight: 4, fallbackPrice: 21.6, fallbackChangePct: -0.92 },

  // 2. 電子零組件（次大區塊：7 檔）
  { code: "2308", name: "台達電", sector: "電子零組件", weight: 15, fallbackPrice: 405, fallbackChangePct: 1.0 },
  { code: "2383", name: "台光電", sector: "電子零組件", weight: 9, fallbackPrice: 538, fallbackChangePct: 1.51 },
  { code: "3017", name: "奇鋐", sector: "電子零組件", weight: 8, fallbackPrice: 668, fallbackChangePct: 0.91 },
  { code: "2327", name: "國巨", sector: "電子零組件", weight: 8, fallbackPrice: 560, fallbackChangePct: -0.53 },
  { code: "3037", name: "欣興", sector: "電子零組件", weight: 7, fallbackPrice: 151, fallbackChangePct: -1.31 },
  { code: "2368", name: "金像電", sector: "電子零組件", weight: 6, fallbackPrice: 218, fallbackChangePct: 1.87 },
  { code: "2313", name: "華通", sector: "電子零組件", weight: 6, fallbackPrice: 69.5, fallbackChangePct: 0.72 },

  // 3. 金融保險（次大區塊：8 檔）
  { code: "2881", name: "富邦金", sector: "金融保險", weight: 12, fallbackPrice: 91.5, fallbackChangePct: 0.55 },
  { code: "2882", name: "國泰金", sector: "金融保險", weight: 11, fallbackPrice: 68.4, fallbackChangePct: 0.29 },
  { code: "2891", name: "中信金", sector: "金融保險", weight: 9, fallbackPrice: 38.2, fallbackChangePct: -0.26 },
  { code: "2886", name: "兆豐金", sector: "金融保險", weight: 8, fallbackPrice: 39.8, fallbackChangePct: 0.0 },
  { code: "2884", name: "玉山金", sector: "金融保險", weight: 7, fallbackPrice: 27.6, fallbackChangePct: 0.36 },
  { code: "2885", name: "元大金", sector: "金融保險", weight: 7, fallbackPrice: 33.4, fallbackChangePct: 0.6 },
  { code: "2880", name: "華南金", sector: "金融保險", weight: 6, fallbackPrice: 26.5, fallbackChangePct: 0.19 },
  { code: "2892", name: "第一金", sector: "金融保險", weight: 6, fallbackPrice: 27.3, fallbackChangePct: -0.18 },

  // 4. 電腦及週邊（7 檔，含和碩、緯穎）
  { code: "2317", name: "鴻海", sector: "電腦及週邊", weight: 16, fallbackPrice: 199.5, fallbackChangePct: 1.27 },
  { code: "2382", name: "廣達", sector: "電腦及週邊", weight: 11, fallbackPrice: 294, fallbackChangePct: 0.68 },
  { code: "6669", name: "緯穎", sector: "電腦及週邊", weight: 9, fallbackPrice: 2260, fallbackChangePct: 1.57 },
  { code: "3231", name: "緯創", sector: "電腦及週邊", weight: 7, fallbackPrice: 114.5, fallbackChangePct: -0.87 },
  { code: "2357", name: "華碩", sector: "電腦及週邊", weight: 7, fallbackPrice: 598, fallbackChangePct: 0.5 },
  { code: "4938", name: "和碩", sector: "電腦及週邊", weight: 6, fallbackPrice: 96.4, fallbackChangePct: 0.31 },
  { code: "2356", name: "英業達", sector: "電腦及週邊", weight: 5, fallbackPrice: 49.6, fallbackChangePct: -0.4 },

  // 5. 通信網路（6 檔，含智邦、聯亞、昇達科）
  { code: "2412", name: "中華電", sector: "通信網路", weight: 11, fallbackPrice: 123.5, fallbackChangePct: 0.0 },
  { code: "2345", name: "智邦", sector: "通信網路", weight: 10, fallbackPrice: 642, fallbackChangePct: 2.23 },
  { code: "3045", name: "台灣大", sector: "通信網路", weight: 7, fallbackPrice: 112.5, fallbackChangePct: 0.45 },
  { code: "4904", name: "遠傳", sector: "通信網路", weight: 6, fallbackPrice: 89.4, fallbackChangePct: 0.22 },
  { code: "3081", name: "聯亞", sector: "通信網路", weight: 6, market: "otc", fallbackPrice: 318, fallbackChangePct: 2.91 },
  { code: "3491", name: "昇達科", sector: "通信網路", weight: 6, market: "otc", fallbackPrice: 342, fallbackChangePct: 1.78 },

  // 6. 航運（6 檔，含華航、星宇）
  { code: "2603", name: "長榮", sector: "航運", weight: 11, fallbackPrice: 229, fallbackChangePct: 2.69 },
  { code: "2609", name: "陽明", sector: "航運", weight: 7, fallbackPrice: 74.8, fallbackChangePct: 1.91 },
  { code: "2615", name: "萬海", sector: "航運", weight: 7, fallbackPrice: 86.2, fallbackChangePct: 1.41 },
  { code: "2618", name: "長榮航", sector: "航運", weight: 6, fallbackPrice: 42.1, fallbackChangePct: -0.71 },
  { code: "2610", name: "華航", sector: "航運", weight: 6, fallbackPrice: 24.8, fallbackChangePct: 0.81 },
  { code: "2646", name: "星宇", sector: "航運", weight: 5, fallbackPrice: 28.4, fallbackChangePct: 0.35 },

  // 7. 塑膠與油電石化（6 檔，含中石化、國喬）
  { code: "6505", name: "台塑化", sector: "塑膠與油電石化", weight: 10, fallbackPrice: 42.6, fallbackChangePct: 2.15 },
  { code: "1301", name: "台塑", sector: "塑膠與油電石化", weight: 8, fallbackPrice: 41.8, fallbackChangePct: 1.46 },
  { code: "1303", name: "南亞", sector: "塑膠與油電石化", weight: 8, fallbackPrice: 37.9, fallbackChangePct: 1.07 },
  { code: "1326", name: "台化", sector: "塑膠與油電石化", weight: 7, fallbackPrice: 34.5, fallbackChangePct: 0.88 },
  { code: "1314", name: "中石化", sector: "塑膠與油電石化", weight: 5, fallbackPrice: 8.62, fallbackChangePct: -0.35 },
  { code: "1312", name: "國喬", sector: "塑膠與油電石化", weight: 5, fallbackPrice: 12.85, fallbackChangePct: 0.78 },

  // 8. 生技醫療（4 檔）
  { code: "6446", name: "藥華藥", sector: "生技醫療", weight: 9, fallbackPrice: 618, fallbackChangePct: 1.48 },
  { code: "6472", name: "保瑞", sector: "生技醫療", weight: 8, fallbackPrice: 745, fallbackChangePct: 0.95 },
  { code: "1795", name: "美時", sector: "生技醫療", weight: 7, fallbackPrice: 268, fallbackChangePct: -0.74 },
  { code: "4743", name: "合一", sector: "生技醫療", weight: 5, market: "otc", fallbackPrice: 104.5, fallbackChangePct: -1.42 },

  // 9. 鋼鐵（4 檔）
  { code: "2002", name: "中鋼", sector: "鋼鐵", weight: 10, fallbackPrice: 21.4, fallbackChangePct: -1.16 },
  { code: "2027", name: "大成鋼", sector: "鋼鐵", weight: 7, fallbackPrice: 34.6, fallbackChangePct: 0.58 },
  { code: "2006", name: "東和鋼鐵", sector: "鋼鐵", weight: 6, fallbackPrice: 73.2, fallbackChangePct: 0.27 },
  { code: "2014", name: "中鴻", sector: "鋼鐵", weight: 5, fallbackPrice: 20.1, fallbackChangePct: -0.99 },

  // 10. 玻璃陶瓷（3 檔）
  { code: "1802", name: "台玻", sector: "玻璃陶瓷", weight: 9, fallbackPrice: 17.8, fallbackChangePct: 1.14 },
  { code: "1806", name: "冠軍", sector: "玻璃陶瓷", weight: 6, fallbackPrice: 11.4, fallbackChangePct: -0.44 },
  { code: "1810", name: "和成", sector: "玻璃陶瓷", weight: 5, fallbackPrice: 18.6, fallbackChangePct: 0.0 },
];

const PROXY_BASE =
  (import.meta.env.VITE_MARKET_PROXY_URL as string | undefined)?.replace(/\/$/, "") || "";

export function marketProxyUrl(path: string): string {
  return `${PROXY_BASE}${path}`;
}

export function yahooUrl(path: string): string {
  return `${PROXY_BASE}/api/yahoo${path}`;
}

export function twseMisUrl(path: string): string {
  return `${PROXY_BASE}/api/twse-mis${path}`;
}

export function twseOpenUrl(path: string): string {
  return `${PROXY_BASE}/api/twse-open${path}`;
}

export function tpexOpenUrl(path: string): string {
  return `${PROXY_BASE}/api/tpex-open${path}`;
}

function cnyesWsUrl(path: string): string {
  return `${PROXY_BASE}/api/cnyes-ws${path}`;
}

function downsamplePoints(points: SparkPoint[], maxPoints: number): SparkPoint[] {
  if (points.length <= maxPoints) return points;
  const step = (points.length - 1) / (maxPoints - 1);
  const out: SparkPoint[] = [];
  for (let i = 0; i < maxPoints; i++) {
    out.push(points[Math.round(i * step)]);
  }
  return out;
}

function formatTwDateShort(epochSec: number): string {
  const d = new Date(epochSec * 1000);
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Taipei",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(d);
  const m = parts.find((p) => p.type === "month")?.value ?? "01";
  const day = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${m}/${day}`;
}

function formatTwTimeHHMM(epochSec: number): string {
  return new Intl.DateTimeFormat("zh-TW", {
    timeZone: "Asia/Taipei",
    hour12: false,
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(epochSec * 1000));
}

function formatTwDateTime(epochSec: number): string {
  return new Intl.DateTimeFormat("zh-TW", {
    timeZone: "Asia/Taipei",
    hour12: false,
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(epochSec * 1000));
}

function isSameTaipeiDay(epochSec: number): boolean {
  const fmt = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Taipei" });
  return fmt.format(new Date(epochSec * 1000)) === fmt.format(new Date());
}

export interface YahooTradingPeriod {
  start?: number;
  end?: number;
}

export interface YahooCurrentTradingPeriod {
  pre?: YahooTradingPeriod;
  regular?: YahooTradingPeriod;
  post?: YahooTradingPeriod;
}

/**
 * 判斷 Yahoo Chart API 回傳的即時 / 盤前盤後 / 收盤狀態：
 * - 注意：Yahoo `/v8/finance/chart` 通常不會回傳 `meta.marketState`（該欄位主要在 `/v7/finance/quote`），
 *   因此必須以 `meta.currentTradingPeriod.regular.{start, end}` 搭配 `nowSec` 與 `tradeSec` 判斷是否仍在盤中！
 * - 只要 `nowSec` 落在今日正規交易時段 `[reg.start, reg.end)` 且 `tradeSec >= reg.start - 900`（排除假日舊資料），
 *   即判定為「即時」，避免台股/日股在盤中因報價延遲或午休被誤判為「今日收 10:09」。
 */
export function classifyYahooFreshness(
  marketState?: string,
  regularMarketTime?: number,
  is24h = false,
  currentTradingPeriod?: YahooCurrentTradingPeriod
): { freshness: MarketFreshness; freshnessLabel: string; lastTradeTimeStr: string } {
  const nowSec = Math.floor(Date.now() / 1000);
  const tradeSec = regularMarketTime || nowSec;
  const ageMinutes = (nowSec - tradeSec) / 60;
  const timeStr = formatTwDateTime(tradeSec);
  const hhmm = formatTwTimeHHMM(tradeSec);
  const state = (marketState || "").toUpperCase();

  // 23~24 小時商品（原油、黃金、天然氣、VIX、匯率）：考量 Yahoo 免費報價延遲 10-15 分鐘，90 分鐘內有報價皆屬「即時」
  if (is24h) {
    if (ageMinutes <= 90) {
      return {
        freshness: "live",
        freshnessLabel: "即時",
        lastTradeTimeStr: `24H 交易中（最新 ${timeStr}）`,
      };
    }
    return {
      freshness: "prev_day",
      freshnessLabel: `休市 ${formatTwDateShort(tradeSec)}`,
      lastTradeTimeStr: `休市前最後報價 ${timeStr}`,
    };
  }

  const reg = currentTradingPeriod?.regular;
  const pre = currentTradingPeriod?.pre;
  const post = currentTradingPeriod?.post;
  const hasRegBounds =
    typeof reg?.start === "number" &&
    typeof reg?.end === "number" &&
    reg.end > reg.start;
  const inRegularWindow =
    hasRegBounds && nowSec >= reg!.start! && nowSec < reg!.end!;
  const hasTodaySessionTrade = hasRegBounds
    ? tradeSec >= reg!.start! - 900
    : isSameTaipeiDay(tradeSec);

  if (
    (inRegularWindow && hasTodaySessionTrade) ||
    (state === "REGULAR" && ageMinutes <= 35)
  ) {
    return {
      freshness: "live",
      freshnessLabel: "即時",
      lastTradeTimeStr: `盤中最新 ${timeStr}`,
    };
  }

  const inPreWindow =
    typeof pre?.start === "number" &&
    typeof pre?.end === "number" &&
    pre.end > pre.start &&
    nowSec >= pre.start &&
    nowSec < pre.end;
  if (state === "PRE" || state === "PREPRE" || inPreWindow) {
    return {
      freshness: "extended",
      freshnessLabel: `盤前 ${hhmm}`,
      lastTradeTimeStr: `盤前報價 ${timeStr}`,
    };
  }

  const inPostWindow =
    typeof post?.start === "number" &&
    typeof post?.end === "number" &&
    post.end > post.start &&
    nowSec >= post.start &&
    nowSec < post.end;
  if (state === "POST" || state === "POSTPOST" || inPostWindow) {
    return {
      freshness: "extended",
      freshnessLabel: `盤後 ${hhmm}`,
      lastTradeTimeStr: `盤後報價 ${timeStr}`,
    };
  }

  if (isSameTaipeiDay(tradeSec)) {
    return {
      freshness: "extended",
      freshnessLabel: `今日收 ${hhmm}`,
      lastTradeTimeStr: `今日收盤 ${timeStr}`,
    };
  }
  return {
    freshness: "prev_day",
    freshnessLabel: `前日 ${formatTwDateShort(tradeSec)}`,
    lastTradeTimeStr: `前一交易日收盤 ${timeStr}`,
  };
}

export const IS_PRODUCTION_LIVE_ENV =
  Boolean(
    import.meta.env.VITE_FIREBASE_API_KEY &&
      import.meta.env.VITE_FIREBASE_PROJECT_ID
  ) || Boolean(PROXY_BASE);

const STALE_GRACE_TTL_MS = 30 * 60_000; // 30 分鐘內斷線暫用既有真實報價，絕不跳假資料
const STALE_INDICATORS_KEY = "news_collector_last_valid_indicators_v1";
const STALE_HEATMAP_KEY = "news_collector_last_valid_heatmap_v1";

type HeatmapDataSource = "mis" | "openapi" | "mock";

function getTaiwanDateKey(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Taipei",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

/**
 * 判斷目前是否為台股開盤時段（台灣時間週一～週五 08:55 ~ 13:35）
 */
export function isTaiwanStockMarketOpenNow(): boolean {
  const now = new Date();
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Taipei",
    weekday: "short",
    hour12: false,
    hour: "2-digit",
    minute: "2-digit",
  }).formatToParts(now);
  const wd = parts.find((p) => p.type === "weekday")?.value ?? "";
  if (wd === "Sat" || wd === "Sun") return false;
  const hh = Number(parts.find((p) => p.type === "hour")?.value ?? "0");
  const mm = Number(parts.find((p) => p.type === "minute")?.value ?? "0");
  const totalMin = hh * 60 + mm;
  return totalMin >= 8 * 60 + 55 && totalMin <= 13 * 60 + 35;
}

/**
 * 判斷目前是否處於「台股開盤～盤後總表尚未結算」時段（台灣時間週一～週五 08:55 ~ 14:40）。
 * 此區間內 TWSE OpenAPI STOCK_DAY_ALL 仍為前一交易日收盤價，嚴禁作為盤中備援。
 */
function isTaiwanIntradayOrPreSettlementNow(): boolean {
  const now = new Date();
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Taipei",
    weekday: "short",
    hour12: false,
    hour: "2-digit",
    minute: "2-digit",
  }).formatToParts(now);
  const wd = parts.find((p) => p.type === "weekday")?.value ?? "";
  if (wd === "Sat" || wd === "Sun") return false;
  const hh = Number(parts.find((p) => p.type === "hour")?.value ?? "0");
  const mm = Number(parts.find((p) => p.type === "minute")?.value ?? "0");
  const totalMin = hh * 60 + mm;
  return totalMin >= 8 * 60 + 55 && totalMin <= 14 * 60 + 40;
}

function sleepMs(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function loadStaleIndicator(id: string): MarketIndicator | null {
  try {
    const raw = localStorage.getItem(STALE_INDICATORS_KEY);
    if (!raw) return null;
    const map = JSON.parse(raw) as Record<
      string,
      { ts: number; data: MarketIndicator }
    >;
    const hit = map?.[id];
    if (hit && hit.data && Date.now() - hit.ts <= STALE_GRACE_TTL_MS) {
      return hit.data;
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

function saveStaleIndicator(item: MarketIndicator): void {
  if (!item.isLive || !Number.isFinite(item.price)) return;
  try {
    const raw = localStorage.getItem(STALE_INDICATORS_KEY);
    const map: Record<string, { ts: number; data: MarketIndicator }> = raw
      ? JSON.parse(raw)
      : {};
    const prev = map[item.id]?.data;
    const toSave: MarketIndicator =
      item.sparkline.length < 2 && prev && prev.sparkline.length >= 2
        ? {
            ...item,
            sparkline: prev.sparkline,
            sessionStart: prev.sessionStart,
            sessionEnd: prev.sessionEnd,
          }
        : item;
    map[item.id] = { ts: Date.now(), data: toSave };
    localStorage.setItem(STALE_INDICATORS_KEY, JSON.stringify(map));
  } catch {
    // ignore storage errors
  }
}

function loadStaleHeatmap(requireTodayMis = false): {
  sectors: TwSectorGroup[];
  heatmapLive: boolean;
  heatmapSourceLabel: string;
  updatedAt: string;
} | null {
  try {
    const raw = localStorage.getItem(STALE_HEATMAP_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as {
      ts: number;
      dateKey?: string;
      source?: HeatmapDataSource;
      sectors: TwSectorGroup[];
      heatmapSourceLabel: string;
      updatedAt: string;
    };
    if (
      !parsed ||
      !Array.isArray(parsed.sectors) ||
      parsed.sectors.length === 0 ||
      Date.now() - parsed.ts > STALE_GRACE_TTL_MS
    ) {
      return null;
    }
    if (requireTodayMis) {
      if (parsed.dateKey !== getTaiwanDateKey() || parsed.source !== "mis") {
        return null;
      }
    }
    return {
      sectors: parsed.sectors,
      heatmapLive: true,
      heatmapSourceLabel: parsed.heatmapSourceLabel || "稍早即時行情",
      updatedAt: parsed.updatedAt || "",
    };
  } catch {
    // ignore
  }
  return null;
}

function saveStaleHeatmap(
  sectors: TwSectorGroup[],
  heatmapSourceLabel: string,
  updatedAt: string,
  source: HeatmapDataSource
): void {
  try {
    localStorage.setItem(
      STALE_HEATMAP_KEY,
      JSON.stringify({
        ts: Date.now(),
        dateKey: getTaiwanDateKey(),
        source,
        sectors,
        heatmapSourceLabel,
        updatedAt,
      })
    );
  } catch {
    // ignore
  }
}

function buildLoadingIndicator(def: IndicatorDef): MarketIndicator {
  const nowSec = Math.floor(Date.now() / 1000);
  return {
    id: def.id,
    symbol: def.symbol,
    name: def.name,
    category: def.category,
    unit: def.unit,
    price: Number.NaN,
    prevClose: Number.NaN,
    change: 0,
    changePercent: 0,
    sparkline: [],
    sessionStart: nowSec - 3600,
    sessionEnd: nowSec,
    isLive: false,
    freshness: "loading",
    freshnessLabel: "讀取中…",
    lastTradeTimeStr: "行情資料同步中，請稍候",
  };
}

function buildFallbackIndicator(def: IndicatorDef): MarketIndicator {
  const prevClose = def.fallbackPrice / (1 + def.fallbackChangePct / 100);
  const nowSec = Math.floor(Date.now() / 1000);
  const sessionStart = nowSec - 4.5 * 3600;
  const sessionEnd = nowSec;
  const step = (sessionEnd - sessionStart) / Math.max(1, def.fallbackSparkline.length - 1);
  const sparkline: SparkPoint[] = def.fallbackSparkline.map((price, idx) => ({
    time: Math.round(sessionStart + idx * step),
    price,
  }));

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
    sparkline,
    sessionStart,
    sessionEnd,
    isLive: false,
    freshness: "demo",
    freshnessLabel: "模擬",
    lastTradeTimeStr: "離線模擬資料",
  };
}

function resolveIndicatorFailure(def: IndicatorDef): MarketIndicator {
  if (!IS_PRODUCTION_LIVE_ENV) {
    return buildFallbackIndicator(def);
  }
  const stale = loadStaleIndicator(def.id);
  if (stale) {
    return stale;
  }
  return buildLoadingIndicator(def);
}

/**
 * 計算台指期（日盤 08:45-13:45 / 夜盤 15:00-隔日05:00）的開收盤區間（epoch sec）
 */
function getTaifexSessionBounds(tradeSec: number): { start: number; end: number } {
  const d = new Date(tradeSec * 1000);
  // 換算成台北時區小時
  const twHour = Number(
    new Intl.DateTimeFormat("en-US", {
      timeZone: "Asia/Taipei",
      hour12: false,
      hour: "2-digit",
    }).format(d)
  );
  const twDateStr = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Taipei",
  }).format(d);

  if (twHour >= 8 && twHour < 15) {
    // 日盤 08:45 ~ 13:45 (+08:00)
    const start = Math.floor(Date.parse(`${twDateStr}T08:45:00+08:00`) / 1000);
    const end = Math.floor(Date.parse(`${twDateStr}T13:45:00+08:00`) / 1000);
    return { start, end };
  }
  if (twHour >= 15) {
    // 夜盤當天 15:00 ~ 隔日 05:00 (14 小時)
    const start = Math.floor(Date.parse(`${twDateStr}T15:00:00+08:00`) / 1000);
    return { start, end: start + 14 * 3600 };
  }
  // 凌晨 00:00 ~ 05:00（屬於前一日 15:00 開盤的夜盤）
  const end = Math.floor(Date.parse(`${twDateStr}T05:00:00+08:00`) / 1000);
  return { start: end - 14 * 3600, end };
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
    const price = Number(q?.["6"]);
    const prevClose = Number(q?.["21"]);
    if (!Number.isFinite(price) || !Number.isFinite(prevClose) || prevClose <= 0) {
      throw new Error("Invalid cnyes TXF payload");
    }
    const change = price - prevClose;
    const changePercent = (change / prevClose) * 100;
    const tradeTs = Number(q?.["200007"]) || Math.floor(Date.now() / 1000);
    const ageMin = (Date.now() / 1000 - tradeTs) / 60;
    const isToday = isSameTaipeiDay(tradeTs);
    const freshness: MarketFreshness =
      ageMin <= 25 ? "live" : isToday ? "extended" : "prev_day";
    const freshnessLabel =
      freshness === "live"
        ? "即時"
        : isToday
          ? `今日收 ${formatTwTimeHHMM(tradeTs)}`
          : `前日 ${formatTwDateShort(tradeTs)}`;

    const bounds = getTaifexSessionBounds(tradeTs);
    let sessionStart = bounds.start;
    let sessionEnd = bounds.end;
    let sparkline: SparkPoint[] = [{ time: tradeTs, price }];

    try {
      const histRes = await fetch(
        cnyesWsUrl(
          `/ws/api/v1/charting/history?symbol=TWF:TXF:FUTURES&resolution=5&from=${bounds.end}&to=${bounds.start}`
        ),
        { signal: AbortSignal.timeout(5000) }
      );
      if (histRes.ok) {
        const histJson = await histRes.json();
        const tsArr: number[] = histJson?.data?.t ?? [];
        const closeArr: number[] = histJson?.data?.c ?? [];
        const pts: SparkPoint[] = [];
        for (let i = 0; i < Math.min(tsArr.length, closeArr.length); i++) {
          const t = Number(tsArr[i]);
          const p = Number(closeArr[i]);
          if (Number.isFinite(t) && Number.isFinite(p) && t >= bounds.start && t <= bounds.end) {
            pts.push({ time: t, price: p });
          }
        }
        pts.sort((a, b) => a.time - b.time);
        if (pts.length >= 1) {
          sparkline = downsamplePoints(pts, 36);
          if (freshness !== "live" && sparkline.length >= 2) {
            sessionStart = sparkline[0].time;
            sessionEnd = sparkline[sparkline.length - 1].time;
          }
        }
      }
    } catch {
      // keep single-point accurate position on X-axis
    }

    const item: MarketIndicator = {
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
      sessionStart,
      sessionEnd,
      isLive: true,
      freshness,
      freshnessLabel,
      lastTradeTimeStr: `最新成交 ${formatTwDateTime(tradeTs)}`,
    };
    saveStaleIndicator(item);
    return item;
  } catch {
    return resolveIndicatorFailure(def);
  }
}

async function fetchYahooIndicator(def: IndicatorDef): Promise<MarketIndicator> {
  const encoded = encodeURIComponent(def.symbol);
  const cacheBucket = Math.floor(Date.now() / 30_000);
  try {
    const res = await fetch(
      yahooUrl(`/v8/finance/chart/${encoded}?interval=5m&range=1d&_t=${cacheBucket}`),
      { signal: AbortSignal.timeout(7000) }
    );
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    const result = data?.chart?.result?.[0];
    const meta = result?.meta;
    if (!meta || typeof meta.regularMarketPrice !== "number") {
      throw new Error("Invalid Yahoo chart payload");
    }

    const tradeSec = Number(meta.regularMarketTime) || Math.floor(Date.now() / 1000);

    // 防止 Yahoo 邊緣節點在收盤後偶發回傳「前一個交易日」舊快取，覆蓋我們已經拿到的今日收盤資料
    const prevKnown =
      indicatorsMemCache?.indicators.find((i) => i.id === def.id && i.isLive) ??
      loadStaleIndicator(def.id);
    if (
      prevKnown &&
      typeof prevKnown.lastTradeSec === "number" &&
      tradeSec < prevKnown.lastTradeSec - 60
    ) {
      return prevKnown;
    }

    const price = Number(meta.regularMarketPrice);
    const prevClose = Number(
      meta.chartPreviousClose ?? meta.previousClose ?? price
    );
    const change = price - prevClose;
    const changePercent = prevClose > 0 ? (change / prevClose) * 100 : 0;

    const { freshness, freshnessLabel, lastTradeTimeStr } = classifyYahooFreshness(
      meta.marketState,
      meta.regularMarketTime,
      Boolean(def.is24h),
      meta.currentTradingPeriod
    );

    const regularPeriod = meta.currentTradingPeriod?.regular;
    const rawTs: number[] = result?.timestamp ?? [];
    const rawCloses: Array<number | null> =
      result?.indicators?.quote?.[0]?.close ?? [];

    const pts: SparkPoint[] = [];
    for (let i = 0; i < Math.min(rawTs.length, rawCloses.length); i++) {
      const p = rawCloses[i];
      if (typeof p === "number" && Number.isFinite(p)) {
        pts.push({ time: rawTs[i], price: p });
      }
    }

    // 若 range=1d 點數過少（例如期貨換約、假期清淡或剛切換交易日），依序嘗試較寬區間的真實歷史走勢：
    // 15m/5d → 60m/5d → 1d/1mo，絕不以 2 點直線偽造走勢圖
    if (pts.length < 12) {
      const fallbackTiers: Array<{
        interval: string;
        range: string;
        tail: number;
        minAccept: number;
        appendLiveTip: boolean;
      }> = [
        { interval: "15m", range: "5d", tail: 48, minAccept: 3, appendLiveTip: true },
        { interval: "60m", range: "5d", tail: 24, minAccept: 3, appendLiveTip: true },
        { interval: "1d", range: "1mo", tail: 15, minAccept: 2, appendLiveTip: false },
      ];

      let bestFallback: SparkPoint[] = [];
      for (const tier of fallbackTiers) {
        try {
          const fbRes = await fetch(
            yahooUrl(
              `/v8/finance/chart/${encoded}?interval=${tier.interval}&range=${tier.range}`
            ),
            { signal: AbortSignal.timeout(5000) }
          );
          if (!fbRes.ok) continue;
          const fbJson = await fbRes.json();
          const fbResult = fbJson?.chart?.result?.[0];
          const fbTs: number[] = fbResult?.timestamp ?? [];
          const fbCloses: Array<number | null> =
            fbResult?.indicators?.quote?.[0]?.close ?? [];
          const fbPts: SparkPoint[] = [];
          for (let i = 0; i < Math.min(fbTs.length, fbCloses.length); i++) {
            const p = fbCloses[i];
            if (typeof p === "number" && Number.isFinite(p)) {
              fbPts.push({ time: fbTs[i], price: p });
            }
          }
          if (fbPts.length > bestFallback.length) {
            bestFallback = fbPts.slice(-tier.tail);
          }
          if (fbPts.length >= tier.minAccept) {
            const sliced = fbPts.slice(-tier.tail);
            const lastPt = sliced[sliced.length - 1];
            if (
              tier.appendLiveTip &&
              lastPt &&
              tradeSec > lastPt.time + 60 &&
              tradeSec - lastPt.time <= 86400 &&
              Number.isFinite(price)
            ) {
              sliced.push({ time: tradeSec, price });
            }
            pts.length = 0;
            pts.push(...sliced);
            break;
          }
        } catch {
          // try next tier
        }
      }

      if (pts.length < 2 && bestFallback.length >= 2) {
        pts.length = 0;
        pts.push(...bestFallback);
      }
    }

    const fallbackToLastValidCurve = (): {
      pts: SparkPoint[];
      start: number;
      end: number;
    } => {
      // 最壞情況寧願保留上一段真實有效走勢，也不畫虛假的 2 點直線
      if (prevKnown && prevKnown.sparkline.length >= 2) {
        return {
          pts: prevKnown.sparkline,
          start: prevKnown.sessionStart,
          end: prevKnown.sessionEnd,
        };
      }
      return {
        pts: [],
        start: tradeSec - 3600,
        end: tradeSec,
      };
    };

    let finalPts: SparkPoint[];
    let sessionStart: number;
    let sessionEnd: number;

    if (def.is24h) {
      // 23~24H 商品（原油、黃金、天然氣、匯率）：直接呈現最近真實滾動走勢，不鎖空盤
      if (pts.length >= 2) {
        finalPts = downsamplePoints(pts.slice(-48), 40);
        sessionStart = finalPts[0].time;
        sessionEnd = finalPts[finalPts.length - 1].time;
      } else {
        const preserved = fallbackToLastValidCurve();
        finalPts = preserved.pts;
        sessionStart = preserved.start;
        sessionEnd = preserved.end;
      }
    } else if (freshness === "live") {
      // 只有即時盤中才鎖定 X 軸為總開盤時間，忠實呈現當下開盤進度
      const fallbackStart =
        pts[0]?.time ?? tradeSec - 16200;
      const fallbackEnd = Math.max(
        pts[pts.length - 1]?.time ?? fallbackStart + 16200,
        fallbackStart + 16200
      );
      sessionStart =
        typeof regularPeriod?.start === "number" ? regularPeriod.start : fallbackStart;
      sessionEnd =
        typeof regularPeriod?.end === "number" && regularPeriod.end > sessionStart
          ? regularPeriod.end
          : fallbackEnd;

      const inSessionPts = pts.filter(
        (p) => p.time >= sessionStart && p.time <= sessionEnd
      );
      if (inSessionPts.length >= 2) {
        finalPts = downsamplePoints(inSessionPts, 36);
      } else if (pts.length >= 2) {
        finalPts = downsamplePoints(pts, 36);
        sessionStart = finalPts[0].time;
        sessionEnd = finalPts[finalPts.length - 1].time;
      } else {
        const preserved = fallbackToLastValidCurve();
        finalPts = preserved.pts;
        sessionStart = preserved.start;
        sessionEnd = preserved.end;
      }
    } else {
      // 非即時（今日收 / 盤前 / 盤後 / 前日）：呈現完整開收盤真實走勢，不鎖定下一個交易時段
      if (pts.length >= 2) {
        finalPts = downsamplePoints(pts, 36);
        sessionStart = finalPts[0].time;
        sessionEnd = finalPts[finalPts.length - 1].time;
      } else {
        const preserved = fallbackToLastValidCurve();
        finalPts = preserved.pts;
        sessionStart = preserved.start;
        sessionEnd = preserved.end;
      }
    }

    const item: MarketIndicator = {
      id: def.id,
      symbol: def.symbol,
      name: def.name,
      category: def.category,
      unit: def.unit,
      price,
      prevClose,
      change,
      changePercent,
      sparkline: finalPts,
      sessionStart,
      sessionEnd,
      isLive: true,
      freshness,
      freshnessLabel,
      lastTradeTimeStr,
      lastTradeSec: tradeSec,
    };
    saveStaleIndicator(item);
    return item;
  } catch {
    return resolveIndicatorFailure(def);
  }
}

async function fetchIndicatorWithRetry(def: IndicatorDef): Promise<MarketIndicator> {
  const fetchOnce = () =>
    def.source === "cnyes_txf"
      ? fetchCnyesTxfIndicator(def)
      : fetchYahooIndicator(def);
  const first = await fetchOnce();
  if (first.isLive || !IS_PRODUCTION_LIVE_ENV) {
    return first;
  }
  // 正式環境單次異常時先靜默重試一次，避免瞬斷誤降級
  await sleepMs(650);
  return fetchOnce();
}

// =========================================================================
// 模組層級記憶體快取（盤中 4.5 分鐘 / 非盤中 25 分鐘）
// =========================================================================
function getAdaptiveCacheTtlMs(): number {
  return isTaiwanStockMarketOpenNow() ? 4.5 * 60_000 : 25 * 60_000;
}

interface CachedIndicators {
  key: string;
  ts: number;
  indicators: MarketIndicator[];
  anyLive: boolean;
  updatedAt: string;
}

interface CachedHeatmap {
  ts: number;
  dateKey: string;
  source: HeatmapDataSource;
  sectors: TwSectorGroup[];
  heatmapLive: boolean;
  heatmapSourceLabel: string;
  updatedAt: string;
}

let indicatorsMemCache: CachedIndicators | null = null;
let heatmapMemCache: CachedHeatmap | null = null;

function nowTimeStr(): string {
  return new Date().toLocaleTimeString("zh-TW", {
    hour12: false,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

export function getCachedDashboardMarket(selectedIds: string[]): {
  indicators: MarketIndicator[] | null;
  indicatorsLive: boolean;
  sectors: TwSectorGroup[] | null;
  heatmapLive: boolean;
  heatmapSourceLabel: string;
  updatedAt: string;
  isFresh: boolean;
} {
  const key = selectedIds.join(",");
  const now = Date.now();
  const ttl = getAdaptiveCacheTtlMs();
  const indFresh =
    indicatorsMemCache !== null &&
    indicatorsMemCache.key === key &&
    now - indicatorsMemCache.ts < ttl;
  const hmFresh =
    heatmapMemCache !== null && now - heatmapMemCache.ts < ttl;

  return {
    indicators:
      indicatorsMemCache && indicatorsMemCache.key === key
        ? indicatorsMemCache.indicators
        : null,
    indicatorsLive: indicatorsMemCache?.anyLive ?? false,
    sectors: heatmapMemCache?.sectors ?? null,
    heatmapLive: heatmapMemCache?.heatmapLive ?? false,
    heatmapSourceLabel: heatmapMemCache?.heatmapSourceLabel ?? "",
    updatedAt: indicatorsMemCache?.updatedAt || heatmapMemCache?.updatedAt || "",
    isFresh: indFresh && hmFresh,
  };
}

export async function fetchSelectedIndicators(
  selectedIds: string[],
  forceRefresh = false
): Promise<{ indicators: MarketIndicator[]; anyLive: boolean; updatedAt: string }> {
  const key = selectedIds.join(",");
  const ttl = getAdaptiveCacheTtlMs();
  if (
    !forceRefresh &&
    indicatorsMemCache &&
    indicatorsMemCache.key === key &&
    Date.now() - indicatorsMemCache.ts < ttl
  ) {
    return {
      indicators: indicatorsMemCache.indicators,
      anyLive: indicatorsMemCache.anyLive,
      updatedAt: indicatorsMemCache.updatedAt,
    };
  }

  const selectedDefs = selectedIds
    .map((id) => INDICATOR_CATALOG.find((d) => d.id === id))
    .filter((d): d is IndicatorDef => Boolean(d));

  const indicators = await Promise.all(
    selectedDefs.map((def) => fetchIndicatorWithRetry(def))
  );

  const anyLive = indicators.some((i) => i.isLive);
  const updatedAt = nowTimeStr();
  indicatorsMemCache = { key, ts: Date.now(), indicators, anyLive, updatedAt };

  return { indicators, anyLive, updatedAt };
}

const ISSUED_SHARES_STORAGE_KEY = "news_collector_tw_issued_shares_v1";
const ISSUED_SHARES_TTL_MS = 7 * 24 * 3600_000;
let issuedSharesMem: Record<string, number> | null = null;

/**
 * 讀取 TWSE (t187ap03_L) 與 TPEx (mopsfin_t187ap03_O) 官方已發行普通股數，
 * 搭配即時股價計算動態市值：marketCapB (億元) = (已發行股數 × 即時股價) / 1e8
 */
async function loadTaiwanIssuedShares(): Promise<Record<string, number>> {
  if (issuedSharesMem) return issuedSharesMem;

  try {
    const raw = localStorage.getItem(ISSUED_SHARES_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as { ts: number; data: Record<string, number> };
      if (parsed?.data && Date.now() - parsed.ts < ISSUED_SHARES_TTL_MS) {
        issuedSharesMem = parsed.data;
        return issuedSharesMem;
      }
    }
  } catch {
    // ignore
  }

  const sharesMap: Record<string, number> = {};
  const [twseRes, tpexRes] = await Promise.allSettled([
    fetch(twseOpenUrl("/v1/opendata/t187ap03_L"), {
      signal: AbortSignal.timeout(8000),
    }),
    fetch(tpexOpenUrl("/v1/mopsfin_t187ap03_O"), {
      signal: AbortSignal.timeout(8000),
    }),
  ]);

  const parseShareRow = (row: Record<string, string>) => {
    const code = (row["公司代號"] || row["SecuritiesCompanyCode"] || "").trim();
    if (!code) return;
    const rawShares = Number(
      String(row["已發行普通股數或TDR原股發行股數"] || "").replace(/,/g, "")
    );
    if (Number.isFinite(rawShares) && rawShares > 0) {
      sharesMap[code] = rawShares;
      return;
    }
    const rawCapital = Number(String(row["實收資本額"] || "").replace(/,/g, ""));
    if (Number.isFinite(rawCapital) && rawCapital > 0) {
      sharesMap[code] = rawCapital / 10; // 台股面額多為 10 元
    }
  };

  if (twseRes.status === "fulfilled" && twseRes.value.ok) {
    try {
      const rows = (await twseRes.value.json()) as Array<Record<string, string>>;
      if (Array.isArray(rows)) rows.forEach(parseShareRow);
    } catch {
      // ignore
    }
  }
  if (tpexRes.status === "fulfilled" && tpexRes.value.ok) {
    try {
      const rows = (await tpexRes.value.json()) as Array<Record<string, string>>;
      if (Array.isArray(rows)) rows.forEach(parseShareRow);
    } catch {
      // ignore
    }
  }

  if (Object.keys(sharesMap).length > 100) {
    issuedSharesMem = sharesMap;
    try {
      localStorage.setItem(
        ISSUED_SHARES_STORAGE_KEY,
        JSON.stringify({ ts: Date.now(), data: sharesMap })
      );
    } catch {
      // ignore
    }
  }
  return sharesMap;
}

function estimateMarketCapB(
  code: string,
  price: number,
  fallbackWeight: number,
  sharesMap: Record<string, number>
): number {
  const shares = sharesMap[code];
  if (shares && shares > 0 && Number.isFinite(price) && price > 0) {
    return (shares * price) / 1e8;
  }
  // 離線備援估算市值（億元）
  return Math.max(50, fallbackWeight * 400);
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
    // 動態依真實市值（marketCapB）由大到小排序
    const sortedStocks = [...stocks].sort((a, b) => b.marketCapB - a.marketCapB);
    const totalCap = sortedStocks.reduce((sum, s) => sum + s.marketCapB, 0);
    const weightedChangePercent =
      totalCap > 0
        ? sortedStocks.reduce((sum, s) => sum + s.changePercent * s.marketCapB, 0) /
          totalCap
        : 0;
    groups.push({
      sector,
      weightedChangePercent,
      totalWeight: totalCap,
      stocks: sortedStocks,
    });
  }
  return groups;
}

function buildFallbackTiles(sharesMap: Record<string, number>): TwStockTile[] {
  return TW_STOCK_SEEDS.map((seed) => {
    const prevClose = seed.fallbackPrice / (1 + seed.fallbackChangePct / 100);
    const capB = estimateMarketCapB(
      seed.code,
      seed.fallbackPrice,
      seed.weight,
      sharesMap
    );
    return {
      code: seed.code,
      name: seed.name,
      sector: seed.sector,
      weight: seed.weight,
      marketCapB: capB,
      turnoverB: null,
      price: seed.fallbackPrice,
      prevClose,
      changePercent: seed.fallbackChangePct,
      isLive: false,
    };
  });
}

async function fetchTwseMisBatch(
  batchSeeds: typeof TW_STOCK_SEEDS
): Promise<Array<Record<string, string>>> {
  const exCh = batchSeeds
    .map((s) => `${s.market === "otc" ? "otc" : "tse"}_${s.code}.tw`)
    .join("|");
  const url = twseMisUrl(
    `/stock/api/getStockInfo.jsp?ex_ch=${encodeURIComponent(exCh)}&json=1&delay=0`
  );
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(7000) });
      if (res.ok) {
        const data = await res.json();
        const rows: Array<Record<string, string>> = data?.msgArray ?? [];
        if (rows.length > 0) return rows;
      }
    } catch {
      // retry once below
    }
    if (attempt === 0) {
      await sleepMs(500);
    }
  }
  return [];
}

async function fetchTwseMisQuotes(
  sharesMap: Record<string, number>
): Promise<{
  tiles: TwStockTile[];
  live: boolean;
  label: string;
  source: HeatmapDataSource;
} | null> {
  const MIS_BATCH_SIZE = 25;
  try {
    const byCode = new Map<string, Record<string, string>>();
    for (let i = 0; i < TW_STOCK_SEEDS.length; i += MIS_BATCH_SIZE) {
      if (i > 0) {
        await sleepMs(180); // 禮貌間隔避免觸發證交所 MIS 瞬時連線頻率限制
      }
      const chunk = TW_STOCK_SEEDS.slice(i, i + MIS_BATCH_SIZE);
      const rows = await fetchTwseMisBatch(chunk);
      for (const row of rows) {
        if (row.c) byCode.set(row.c, row);
      }
    }
    if (byCode.size === 0) return null;

    const prevLiveByCode = new Map<string, number>();
    if (heatmapMemCache && heatmapMemCache.dateKey === getTaiwanDateKey()) {
      for (const sec of heatmapMemCache.sectors) {
        for (const st of sec.stocks) {
          if (st.isLive && Number.isFinite(st.price) && st.price > 0) {
            prevLiveByCode.set(st.code, st.price);
          }
        }
      }
    }

    const parsePositive = (val?: string): number | null => {
      if (!val) return null;
      const n = parseFloat(val);
      return Number.isFinite(n) && n > 0 ? n : null;
    };

    const parseFirstBookPrice = (book?: string): number | null => {
      if (!book) return null;
      for (const token of book.split("_")) {
        const n = parsePositive(token);
        if (n !== null) return n;
      }
      return null;
    };

    let liveHits = 0;
    const tiles: TwStockTile[] = TW_STOCK_SEEDS.map((seed) => {
      const row = byCode.get(seed.code);
      if (row) {
        const prevClose = parsePositive(row.y);
        // 證交所 MIS 在漲停/跌停鎖死或撮合瞬間，z 可能為 "-" 或 "0"，且 b/a 第一檔偶爾回傳 "0.0000"
        // 因此嚴格要求 > 0，依序 fallback：成交價 z → 委買 b → 委賣 a → 當日高/低/開 → 前次快取即時價 → 昨收
        const price =
          parsePositive(row.z) ??
          parseFirstBookPrice(row.b) ??
          parseFirstBookPrice(row.a) ??
          parsePositive(row.h) ??
          parsePositive(row.l) ??
          parsePositive(row.o) ??
          prevLiveByCode.get(seed.code) ??
          prevClose;
        const lots = parseFloat(row.v); // 累積成交量（張）
        const turnoverB =
          Number.isFinite(lots) && lots >= 0 && price !== null
            ? (lots * 1000 * price) / 1e8
            : null;
        if (price !== null && prevClose !== null) {
          liveHits += 1;
          return {
            code: seed.code,
            name: seed.name,
            sector: seed.sector,
            weight: seed.weight,
            marketCapB: estimateMarketCapB(seed.code, price, seed.weight, sharesMap),
            turnoverB,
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
        marketCapB: estimateMarketCapB(
          seed.code,
          seed.fallbackPrice,
          seed.weight,
          sharesMap
        ),
        turnoverB: null,
        price: seed.fallbackPrice,
        prevClose: prev,
        changePercent: seed.fallbackChangePct,
        isLive: false,
      };
    });

    if (liveHits >= Math.floor(TW_STOCK_SEEDS.length * 0.5)) {
      return { tiles, live: true, label: "TWSE 即時報價", source: "mis" };
    }
    return null;
  } catch {
    return null;
  }
}

async function fetchTwseOpenApiQuotes(
  sharesMap: Record<string, number>
): Promise<{
  tiles: TwStockTile[];
  live: boolean;
  label: string;
  source: HeatmapDataSource;
} | null> {
  try {
    const [twseRes, tpexRes] = await Promise.allSettled([
      fetch(twseOpenUrl("/v1/exchangeReport/STOCK_DAY_ALL"), {
        signal: AbortSignal.timeout(8000),
      }),
      fetch(tpexOpenUrl("/v1/tpex_mainboard_quotes"), {
        signal: AbortSignal.timeout(8000),
      }),
    ]);

    const byCode = new Map<
      string,
      { close: number; change: number; turnoverB: number | null }
    >();

    if (twseRes.status === "fulfilled" && twseRes.value.ok) {
      const rows: Array<{
        Code: string;
        ClosingPrice: string;
        Change: string;
        TradeValue?: string;
      }> = await twseRes.value.json();
      if (Array.isArray(rows)) {
        for (const r of rows) {
          const close = parseFloat(r.ClosingPrice);
          const change = parseFloat(r.Change);
          const tv = parseFloat(String(r.TradeValue || "").replace(/,/g, ""));
          if (r.Code && Number.isFinite(close) && Number.isFinite(change)) {
            byCode.set(r.Code.trim(), {
              close,
              change,
              turnoverB: Number.isFinite(tv) ? tv / 1e8 : null,
            });
          }
        }
      }
    }

    if (tpexRes.status === "fulfilled" && tpexRes.value.ok) {
      const rows: Array<{
        SecuritiesCompanyCode: string;
        Close: string;
        Change: string;
        TransactionAmount?: string;
      }> = await tpexRes.value.json();
      if (Array.isArray(rows)) {
        for (const r of rows) {
          const close = parseFloat(r.Close);
          const change = parseFloat(r.Change);
          const tv = parseFloat(
            String(r.TransactionAmount || "").replace(/,/g, "")
          );
          if (
            r.SecuritiesCompanyCode &&
            Number.isFinite(close) &&
            Number.isFinite(change)
          ) {
            byCode.set(r.SecuritiesCompanyCode.trim(), {
              close,
              change,
              turnoverB: Number.isFinite(tv) ? tv / 1e8 : null,
            });
          }
        }
      }
    }

    if (byCode.size === 0) return null;

    let hits = 0;
    const tiles: TwStockTile[] = TW_STOCK_SEEDS.map((seed) => {
      const row = byCode.get(seed.code);
      if (row) {
        const prevClose = row.close - row.change;
        if (prevClose > 0) {
          hits += 1;
          return {
            code: seed.code,
            name: seed.name,
            sector: seed.sector,
            weight: seed.weight,
            marketCapB: estimateMarketCapB(
              seed.code,
              row.close,
              seed.weight,
              sharesMap
            ),
            turnoverB: row.turnoverB,
            price: row.close,
            prevClose,
            changePercent: (row.change / prevClose) * 100,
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
        marketCapB: estimateMarketCapB(
          seed.code,
          seed.fallbackPrice,
          seed.weight,
          sharesMap
        ),
        turnoverB: null,
        price: seed.fallbackPrice,
        prevClose: prev,
        changePercent: seed.fallbackChangePct,
        isLive: false,
      };
    });

    if (hits >= Math.floor(TW_STOCK_SEEDS.length * 0.5)) {
      return { tiles, live: true, label: "TWSE/TPEx 盤後行情", source: "openapi" };
    }
    return null;
  } catch {
    return null;
  }
}

export async function fetchTaiwanHeatmap(forceRefresh = false): Promise<{
  sectors: TwSectorGroup[];
  heatmapLive: boolean;
  heatmapSourceLabel: string;
  updatedAt: string;
}> {
  const ttl = getAdaptiveCacheTtlMs();
  const isIntradayWindow = isTaiwanIntradayOrPreSettlementNow();
  const todayKey = getTaiwanDateKey();

  if (
    !forceRefresh &&
    heatmapMemCache &&
    Date.now() - heatmapMemCache.ts < ttl &&
    (!isIntradayWindow ||
      (heatmapMemCache.dateKey === todayKey && heatmapMemCache.source === "mis"))
  ) {
    return {
      sectors: heatmapMemCache.sectors,
      heatmapLive: heatmapMemCache.heatmapLive,
      heatmapSourceLabel: heatmapMemCache.heatmapSourceLabel,
      updatedAt: heatmapMemCache.updatedAt,
    };
  }

  const sharesMap = await loadTaiwanIssuedShares();
  let heatmapRes = await fetchTwseMisQuotes(sharesMap);
  if (!heatmapRes && IS_PRODUCTION_LIVE_ENV) {
    // 正式環境瞬斷先靜默重試一次 MIS（給證交所限流緩衝時間）
    await sleepMs(1200);
    heatmapRes = await fetchTwseMisQuotes(sharesMap);
  }
  // 僅於非盤中／盤後結算完成後（14:40 後、開盤前或假日）才允許退回 STOCK_DAY_ALL，
  // 避免盤中把「上一個交易日收盤」誤當今日即時行情
  if (!heatmapRes && !isIntradayWindow) {
    heatmapRes = await fetchTwseOpenApiQuotes(sharesMap);
  }

  const updatedAt = nowTimeStr();

  if (heatmapRes) {
    const sectors = groupIntoSectors(heatmapRes.tiles);
    const heatmapLive = Boolean(heatmapRes.live);
    const heatmapSourceLabel = heatmapRes.label;
    if (heatmapLive) {
      saveStaleHeatmap(sectors, heatmapSourceLabel, updatedAt, heatmapRes.source);
    }
    heatmapMemCache = {
      ts: Date.now(),
      dateKey: todayKey,
      source: heatmapRes.source,
      sectors,
      heatmapLive,
      heatmapSourceLabel,
      updatedAt,
    };
    return { sectors, heatmapLive, heatmapSourceLabel, updatedAt };
  }

  // 正式環境抓取失敗：優先回傳 30 分鐘內的既有真實熱力圖（盤中僅接受當日 MIS 快取），
  // 否則回傳空陣列以「讀取中…」溫和降級，絕不回退成昨日盤後或模擬假資料！
  if (IS_PRODUCTION_LIVE_ENV) {
    if (
      heatmapMemCache &&
      heatmapMemCache.heatmapLive &&
      Date.now() - heatmapMemCache.ts <= STALE_GRACE_TTL_MS &&
      (!isIntradayWindow ||
        (heatmapMemCache.dateKey === todayKey && heatmapMemCache.source === "mis"))
    ) {
      return {
        sectors: heatmapMemCache.sectors,
        heatmapLive: true,
        heatmapSourceLabel: heatmapMemCache.heatmapSourceLabel,
        updatedAt: heatmapMemCache.updatedAt,
      };
    }
    const stale = loadStaleHeatmap(isIntradayWindow);
    if (stale) {
      return stale;
    }
    return {
      sectors: [],
      heatmapLive: false,
      heatmapSourceLabel: "讀取中…",
      updatedAt: "",
    };
  }

  // 僅離線 Demo 預覽模式允許顯示模擬數據
  const tiles = buildFallbackTiles(sharesMap);
  const sectors = groupIntoSectors(tiles);
  heatmapMemCache = {
    ts: Date.now(),
    dateKey: todayKey,
    source: "mock",
    sectors,
    heatmapLive: false,
    heatmapSourceLabel: "Demo 模擬行情",
    updatedAt,
  };
  return {
    sectors,
    heatmapLive: false,
    heatmapSourceLabel: "Demo 模擬行情",
    updatedAt,
  };
}

// =========================================================================
// 懸浮視窗個股細節快取（5 分鐘 TTL）
// =========================================================================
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

  const seedInfo = TW_STOCK_SEEDS.find((s) => s.code === tile.code);
  const symbol = `${tile.code}.${seedInfo?.market === "otc" ? "TWO" : "TW"}`;
  try {
    const [intradayRes, histRes] = await Promise.all([
      fetch(
        yahooUrl(`/v8/finance/chart/${encodeURIComponent(symbol)}?interval=5m&range=1d`),
        { signal: AbortSignal.timeout(6000) }
      ),
      fetch(
        yahooUrl(`/v8/finance/chart/${encodeURIComponent(symbol)}?interval=1d&range=6mo`),
        { signal: AbortSignal.timeout(6000) }
      ),
    ]);

    let intraday: SparkPoint[] = [];
    let prevClose = tile.prevClose;
    let high = tile.price;
    let low = tile.price;
    const nowSec = Math.floor(Date.now() / 1000);
    let sessionStart = nowSec - 16200;
    let sessionEnd = nowSec;

    if (intradayRes.ok) {
      const iJson = await intradayRes.json();
      const iResult = iJson?.chart?.result?.[0];
      const tsArr: number[] = iResult?.timestamp ?? [];
      const closes: Array<number | null> = iResult?.indicators?.quote?.[0]?.close ?? [];
      const pts: SparkPoint[] = [];
      for (let i = 0; i < Math.min(tsArr.length, closes.length); i++) {
        const v = closes[i];
        if (typeof v === "number" && Number.isFinite(v)) {
          pts.push({ time: tsArr[i], price: v });
        }
      }
      const hoverMeta = iResult?.meta;
      const isLiveNow =
        classifyYahooFreshness(
          hoverMeta?.marketState,
          hoverMeta?.regularMarketTime,
          false,
          hoverMeta?.currentTradingPeriod
        ).freshness === "live";
      const reg = hoverMeta?.currentTradingPeriod?.regular;
      if (pts.length >= 1) {
        intraday = downsamplePoints(pts, 32);
        high = Math.max(...pts.map((p) => p.price));
        low = Math.min(...pts.map((p) => p.price));
        if (isLiveNow && typeof reg?.start === "number" && typeof reg?.end === "number") {
          sessionStart = reg.start;
          sessionEnd = reg.end;
        } else if (intraday.length >= 2) {
          sessionStart = intraday[0].time;
          sessionEnd = intraday[intraday.length - 1].time;
        }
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
      const clean = closes.filter(
        (v): v is number => typeof v === "number" && Number.isFinite(v)
      );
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
      intraday: intraday.length >= 1 ? intraday : [{ time: sessionStart, price: tile.price }],
      sessionStart,
      sessionEnd,
      prevClose,
      high,
      low,
      returns,
      isLive: true,
    };
    hoverCache.set(tile.code, { ts: Date.now(), data: detail });
    return detail;
  } catch {
    const seed = Number(tile.code) % 17;
    const base = tile.prevClose;
    const nowSec = Math.floor(Date.now() / 1000);
    const sessionStart = nowSec - 16200;
    const sessionEnd = nowSec;
    const step = (tile.price - base) / 9;
    const intraday: SparkPoint[] = Array.from({ length: 10 }, (_, idx) => {
      const wave = Math.sin(idx * 0.9 + seed) * base * 0.004;
      const price = idx === 9 ? tile.price : Number((base + step * idx + wave).toFixed(2));
      return {
        time: Math.round(sessionStart + (idx / 9) * (sessionEnd - sessionStart)),
        price,
      };
    });
    const detail: StockHoverDetail = {
      code: tile.code,
      intraday,
      sessionStart,
      sessionEnd,
      prevClose: base,
      high: Math.max(...intraday.map((p) => p.price)),
      low: Math.min(...intraday.map((p) => p.price)),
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
