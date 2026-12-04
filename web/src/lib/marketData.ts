export interface MarketIndicator {
  id: string;
  symbol: string;
  name: string;
  category: "股市" | "能源" | "匯率";
  unit: string;
  price: number;
  prevClose: number;
  change: number;
  changePercent: number;
  sparkline: number[];
  isLive: boolean;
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

export interface LiveMarketSnapshot {
  indicators: MarketIndicator[];
  sectors: TwSectorGroup[];
  indicatorsLive: boolean;
  heatmapLive: boolean;
  heatmapSourceLabel: string;
  updatedAt: string;
}

const INDICATOR_DEFS: Array<{
  id: string;
  symbol: string;
  name: string;
  category: "股市" | "能源" | "匯率";
  unit: string;
  fallbackPrice: number;
  fallbackChangePct: number;
  fallbackSparkline: number[];
}> = [
  {
    id: "taiex",
    symbol: "^TWII",
    name: "台股加權",
    category: "股市",
    unit: "點",
    fallbackPrice: 23145.6,
    fallbackChangePct: 0.84,
    fallbackSparkline: [22950, 22980, 23010, 22990, 23045, 23090, 23110, 23085, 23130, 23145.6],
  },
  {
    id: "spx",
    symbol: "^GSPC",
    name: "S&P 500",
    category: "股市",
    unit: "點",
    fallbackPrice: 6048.2,
    fallbackChangePct: 0.42,
    fallbackSparkline: [6022, 6028, 6019, 6031, 6035, 6040, 6037, 6044, 6046, 6048.2],
  },
  {
    id: "brent",
    symbol: "BZ=F",
    name: "布蘭特原油",
    category: "能源",
    unit: "USD",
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
    fallbackPrice: 3.18,
    fallbackChangePct: -1.85,
    fallbackSparkline: [3.24, 3.25, 3.22, 3.23, 3.21, 3.2, 3.19, 3.2, 3.19, 3.18],
  },
  {
    id: "dxy",
    symbol: "DX-Y.NYB",
    name: "美元指數 DXY",
    category: "匯率",
    unit: "指數",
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
    fallbackPrice: 32.42,
    fallbackChangePct: -0.15,
    fallbackSparkline: [32.47, 32.46, 32.48, 32.45, 32.44, 32.45, 32.43, 32.44, 32.43, 32.42],
  },
];

interface StockSeed {
  code: string;
  name: string;
  sector: string;
  weight: number;
  fallbackPrice: number;
  fallbackChangePct: number;
}

const TW_STOCK_SEEDS: StockSeed[] = [
  // 半導體
  { code: "2330", name: "台積電", sector: "半導體", weight: 24, fallbackPrice: 1055, fallbackChangePct: 1.93 },
  { code: "2454", name: "聯發科", sector: "半導體", weight: 10, fallbackPrice: 1310, fallbackChangePct: 1.16 },
  { code: "3711", name: "日月光", sector: "半導體", weight: 6, fallbackPrice: 162.5, fallbackChangePct: 0.62 },
  { code: "2303", name: "聯電", sector: "半導體", weight: 5, fallbackPrice: 44.2, fallbackChangePct: -0.45 },
  { code: "3034", name: "聯詠", sector: "半導體", weight: 4, fallbackPrice: 512, fallbackChangePct: 0.39 },

  // 塑膠與油電石化 (本專案核心關注產業)
  { code: "6505", name: "台塑化", sector: "塑膠與油電石化", weight: 8, fallbackPrice: 42.6, fallbackChangePct: 2.15 },
  { code: "1301", name: "台塑", sector: "塑膠與油電石化", weight: 7, fallbackPrice: 41.8, fallbackChangePct: 1.46 },
  { code: "1303", name: "南亞", sector: "塑膠與油電石化", weight: 7, fallbackPrice: 37.9, fallbackChangePct: 1.07 },
  { code: "1326", name: "台化", sector: "塑膠與油電石化", weight: 6, fallbackPrice: 34.5, fallbackChangePct: 0.88 },
  { code: "1314", name: "中石化", sector: "塑膠與油電石化", weight: 4, fallbackPrice: 8.62, fallbackChangePct: -0.35 },

  // 電腦與 AI 伺服器
  { code: "2317", name: "鴻海", sector: "電腦與AI伺服器", weight: 12, fallbackPrice: 199.5, fallbackChangePct: 1.27 },
  { code: "2382", name: "廣達", sector: "電腦與AI伺服器", weight: 8, fallbackPrice: 294, fallbackChangePct: 0.68 },
  { code: "3231", name: "緯創", sector: "電腦與AI伺服器", weight: 5, fallbackPrice: 114.5, fallbackChangePct: -0.87 },
  { code: "2357", name: "華碩", sector: "電腦與AI伺服器", weight: 5, fallbackPrice: 598, fallbackChangePct: 0.5 },

  // 航運
  { code: "2603", name: "長榮", sector: "航運", weight: 8, fallbackPrice: 229, fallbackChangePct: 2.69 },
  { code: "2609", name: "陽明", sector: "航運", weight: 5, fallbackPrice: 74.8, fallbackChangePct: 1.91 },
  { code: "2615", name: "萬海", sector: "航運", weight: 5, fallbackPrice: 86.2, fallbackChangePct: 1.41 },
  { code: "2618", name: "長榮航", sector: "航運", weight: 5, fallbackPrice: 42.1, fallbackChangePct: -0.71 },

  // 金融保險
  { code: "2881", name: "富邦金", sector: "金融保險", weight: 8, fallbackPrice: 91.5, fallbackChangePct: 0.55 },
  { code: "2882", name: "國泰金", sector: "金融保險", weight: 7, fallbackPrice: 68.4, fallbackChangePct: 0.29 },
  { code: "2891", name: "中信金", sector: "金融保險", weight: 6, fallbackPrice: 38.2, fallbackChangePct: -0.26 },
  { code: "2886", name: "兆豐金", sector: "金融保險", weight: 5, fallbackPrice: 39.8, fallbackChangePct: 0.0 },

  // 電子零組件與通信鋼鐵
  { code: "2308", name: "台達電", sector: "電子零組件", weight: 9, fallbackPrice: 405, fallbackChangePct: 1.0 },
  { code: "2327", name: "國巨", sector: "電子零組件", weight: 5, fallbackPrice: 560, fallbackChangePct: -0.53 },
  { code: "3037", name: "欣興", sector: "電子零組件", weight: 5, fallbackPrice: 151, fallbackChangePct: -1.31 },
  { code: "2412", name: "中華電", sector: "通信與鋼鐵", weight: 7, fallbackPrice: 123.5, fallbackChangePct: 0.0 },
  { code: "3045", name: "台灣大", sector: "通信與鋼鐵", weight: 4, fallbackPrice: 112.5, fallbackChangePct: 0.45 },
  { code: "2002", name: "中鋼", sector: "通信與鋼鐵", weight: 6, fallbackPrice: 21.4, fallbackChangePct: -1.16 },
];

const PROXY_BASE = (import.meta.env.VITE_MARKET_PROXY_URL as string | undefined)?.replace(/\/$/, "") || "";

function yahooUrl(path: string): string {
  return `${PROXY_BASE}/api/yahoo${path}`;
}

function twseMisUrl(path: string): string {
  return `${PROXY_BASE}/api/twse-mis${path}`;
}

function twseOpenUrl(path: string): string {
  return `${PROXY_BASE}/api/twse-open${path}`;
}

async function fetchYahooIndicator(
  def: (typeof INDICATOR_DEFS)[number]
): Promise<MarketIndicator> {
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
    // Downsample to at most 28 points for crisp SVG rendering
    const sparkline =
      cleanCloses.length > 2
        ? downsample(cleanCloses, 28)
        : [prevClose, price];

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
    };
  } catch {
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
    };
  }
}

function downsample(values: number[], maxPoints: number): number[] {
  if (values.length <= maxPoints) return values;
  const step = (values.length - 1) / (maxPoints - 1);
  const out: number[] = [];
  for (let i = 0; i < maxPoints; i++) {
    out.push(values[Math.round(i * step)]);
  }
  return out;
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
      twseMisUrl(`/stock/api/getStockInfo.jsp?ex_ch=${encodeURIComponent(exCh)}&json=1&delay=0`),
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
        // z = latest trade price; when between ticks or pre-open, try best bid/ask or yesterday close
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

export async function fetchLiveMarketSnapshot(): Promise<LiveMarketSnapshot> {
  const [indicators, misResult] = await Promise.all([
    Promise.all(INDICATOR_DEFS.map(fetchYahooIndicator)),
    fetchTwseMisQuotes(),
  ]);

  let heatmapRes = misResult;
  if (!heatmapRes) {
    heatmapRes = await fetchTwseOpenApiQuotes();
  }

  const tiles = heatmapRes ? heatmapRes.tiles : buildFallbackTiles();
  const indicatorsLive = indicators.some((i) => i.isLive);
  const heatmapLive = Boolean(heatmapRes?.live);
  const heatmapSourceLabel = heatmapRes?.label ?? "Demo 模擬行情";

  const now = new Date();
  const updatedAt = now.toLocaleTimeString("zh-TW", {
    hour12: false,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });

  return {
    indicators,
    sectors: groupIntoSectors(tiles),
    indicatorsLive,
    heatmapLive,
    heatmapSourceLabel,
    updatedAt,
  };
}
