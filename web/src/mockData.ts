import {
  ActiveConfig,
  CustomBriefing,
  DEFAULT_REGIONS,
  DailyBriefing,
  PromptProfile,
  RawArticleBundle,
  RssSourceItem,
} from "./types";

export const MOCK_BRIEFINGS: DailyBriefing[] = [
  {
    date: "2026-12-02",
    generated_at: "2026-12-02T07:03:12+08:00",
    profile_id: "petrochem_default",
    model_name: "gemini-3-flash-preview",
    stats: "總共 6 則新聞 | 全球 50% 南美 16%",
    raw_total_count: 486,
    selected_count: 6,
    items: [
      {
        original_id: 0,
        region: "全球經濟",
        title_cn: "OPEC+ 維持第一季自願減產配額，布蘭特原油應聲走升逾 2%",
        original_title: "OPEC+ holds Q1 voluntary output cuts steady, pushing Brent crude up over 2%",
        summary: "OPEC+ 部長級會議決議維持現行每日 220 萬桶自願減產措施至第一季底，並要求超產成員國提交補償減產時程，帶動布蘭特原油期貨突破每桶 81 美元。",
        importance_score: 5,
        url: "https://www.spglobal.com/commodity-insights/en",
        date: "12/02 05:40",
        source: "S&P Global: Crude",
      },
      {
        original_id: 1,
        region: "中東地區",
        title_cn: "紅海航道再度遭遇無人機襲擊，兩家大型油輪船東暫停蘇伊士航線",
        original_title: "Red Sea tanker route hit by renewed drone attacks; two major tanker owners pause Suez transits",
        summary: "曼德海峽附近海域出現新一波無人機襲擊事件，兩家歐洲大型油輪營運商宣布暫時改道好望角，VLCC 中東至亞洲航線現貨運價單日跳漲 14%。",
        importance_score: 5,
        url: "https://oilprice.com/",
        date: "12/02 04:15",
        source: "Oil Price",
      },
      {
        original_id: 2,
        region: "亞洲港口災害預警",
        title_cn: "強烈季風低壓逼近麻六甲海峽與新加坡外海，錨地作業延誤 18 小時",
        original_title: "Severe monsoon squalls disrupt Singapore anchorage operations with 18-hour delays",
        summary: "新加坡海事局發布強風與巨浪警報，外海加油與駁船轉運作業暫停，貨櫃與成品油輪平均候泊時間拉長至 18 至 24 小時。",
        importance_score: 5,
        url: "https://www.straitstimes.com/",
        date: "12/02 06:10",
        source: "Google News: Asia Port Alerts",
      },
      {
        original_id: 3,
        region: "全球經濟",
        title_cn: "美國墨西哥灣大型輕油裂解廠因電力故障啟動不可抗力條款",
        original_title: "US Gulf Coast steam cracker declares force majeure following power outage",
        summary: "德州沿岸年產 150 萬噸乙烯裝置因區域電網跳電緊急停車，營運商針對乙烯與下游聚乙烯出貨宣布不可抗力，預計檢修需時兩週。",
        importance_score: 4,
        url: "https://www.spglobal.com/commodity-insights/en",
        date: "12/02 03:20",
        source: "S&P Global: Chemicals",
      },
      {
        original_id: 4,
        region: "南美洲地區",
        title_cn: "巴西國家石油公司上修深水油田資本支出，同步擴大煉油廠柴油產能",
        original_title: "Petrobras raises deepwater capex and expands domestic diesel refining capacity",
        summary: "巴西國家石油（Petrobras）公布最新五年計畫，資本支出上調 8% 至 1,110 億美元，重點投入鹽下層油田開發與兩座煉油廠加氫裂解升級。",
        importance_score: 4,
        url: "https://riotimesonline.com/",
        date: "12/02 02:50",
        source: "Rio Times",
      },
      {
        original_id: 5,
        region: "全球經濟",
        title_cn: "美國公布新一輪對特定工業化學品反傾銷初裁稅率",
        original_title: "US Commerce Department issues preliminary anti-dumping duties on industrial chemicals",
        summary: "美國商務部對來自亞洲多國之特定芳香烴衍生物祭出 18% 至 42% 不等的初步反傾銷稅率，終裁預計於明年第二季出爐。",
        importance_score: 4,
        url: "https://www.cnbc.com/",
        date: "12/02 01:30",
        source: "CNBC",
      },
    ],
  },
];

export const MOCK_RAW_BUNDLES: Record<string, RawArticleBundle> = {
  "2026-12-02": {
    date: "2026-12-02",
    fetched_at: "2026-12-02T07:01:05+08:00",
    total_count: 10,
    articles: [
      {
        id: 0,
        title: "OPEC+ holds Q1 voluntary output cuts steady, pushing Brent crude up over 2%",
        url: "https://www.spglobal.com/commodity-insights/en",
        content: "OPEC+ ministers agreed to maintain 2.2 million b/d voluntary cuts through Q1 while requiring overproducers to submit compensation schedules.",
        published_utc: "2026-12-01T21:40:00Z",
        published_gmt8_str: "12/02 05:40",
        region: "全球經濟",
        source_name: "S&P Global: Crude",
      },
      {
        id: 1,
        title: "Red Sea tanker route hit by renewed drone attacks; two major tanker owners pause Suez transits",
        url: "https://oilprice.com/",
        content: "VLCC spot rates on Middle East to Asia routes jumped 14% after two European tanker operators diverted around the Cape of Good Hope.",
        published_utc: "2026-12-01T20:15:00Z",
        published_gmt8_str: "12/02 04:15",
        region: "中東地區",
        source_name: "Oil Price",
      },
      {
        id: 2,
        title: "Severe monsoon squalls disrupt Singapore anchorage operations with 18-hour delays",
        url: "https://www.straitstimes.com/",
        content: "Maritime authorities issued high wind alerts suspending bunkering and barge transfers in Singapore outer anchorage.",
        published_utc: "2026-12-01T22:10:00Z",
        published_gmt8_str: "12/02 06:10",
        region: "亞洲港口災害預警",
        source_name: "Google News: Asia Port Alerts",
      },
      {
        id: 3,
        title: "TSMC accelerates 2nm packaging capacity expansion in southern Taiwan amid surging AI server orders",
        url: "https://www.cnbc.com/",
        content: "Taiwan Semiconductor Manufacturing Co. plans to double CoWoS advanced packaging output next year to meet hyperscaler AI accelerator demand.",
        published_utc: "2026-12-01T19:30:00Z",
        published_gmt8_str: "12/02 03:30",
        region: "全球經濟",
        source_name: "CNBC",
      },
      {
        id: 4,
        title: "Bank of Japan signals readiness for another rate hike as core inflation stays above 2.5%",
        url: "https://www.japantimes.co.jp/",
        content: "BOJ Governor hinted at a potential December rate hike, pushing USD/JPY sharply lower by 1.2% in early Tokyo trading.",
        published_utc: "2026-12-01T22:25:00Z",
        published_gmt8_str: "12/02 06:25",
        region: "全球經濟",
        source_name: "Japan Times",
      },
      {
        id: 5,
        title: "US Gulf Coast steam cracker declares force majeure following power outage",
        url: "https://www.spglobal.com/commodity-insights/en",
        content: "A 1.5 million mt/year ethylene cracker in Texas shut down unexpectedly due to grid instability, impacting polyethylene supply.",
        published_utc: "2026-12-01T19:20:00Z",
        published_gmt8_str: "12/02 03:20",
        region: "全球經濟",
        source_name: "S&P Global: Chemicals",
      },
      {
        id: 6,
        title: "Nvidia unveils next-gen rack-scale AI inference architecture with liquid cooling partners",
        url: "https://finance.yahoo.com/",
        content: "New data center cooling standards are driving fresh orders for Taiwanese thermal and server ODM suppliers.",
        published_utc: "2026-12-01T18:50:00Z",
        published_gmt8_str: "12/02 02:50",
        region: "全球經濟",
        source_name: "Yahoo Finance",
      },
      {
        id: 7,
        title: "Petrobras raises deepwater capex and expands domestic diesel refining capacity",
        url: "https://riotimesonline.com/",
        content: "Petrobras raised its five-year investment plan by 8% to $111 billion focusing on pre-salt fields and refinery hydrocracking upgrades.",
        published_utc: "2026-12-01T18:50:00Z",
        published_gmt8_str: "12/02 02:50",
        region: "南美洲地區",
        source_name: "Rio Times",
      },
      {
        id: 8,
        title: "India expands domestic solar wafer manufacturing subsidies to reduce import dependence",
        url: "https://economictimes.indiatimes.com/",
        content: "New Delhi unveiled an additional $1.8 billion incentive tranche targeting polysilicon and ingot production lines.",
        published_utc: "2026-12-01T17:10:00Z",
        published_gmt8_str: "12/02 01:10",
        region: "南亞地區",
        source_name: "Economic Times",
      },
      {
        id: 9,
        title: "US Commerce Department issues preliminary anti-dumping duties on industrial chemicals",
        url: "https://www.cnbc.com/",
        content: "Preliminary duties ranging from 18% to 42% were levied on aromatic derivatives imported from multiple Asian economies.",
        published_utc: "2026-12-01T17:30:00Z",
        published_gmt8_str: "12/02 01:30",
        region: "全球經濟",
        source_name: "CNBC",
      },
    ],
  },
};

export const MOCK_PROFILES: PromptProfile[] = [
  {
    id: "petrochem_default",
    name: "國際貿易與石化產業（預設）",
    description: "針對原油、石化產品、航運指數、地緣政治與亞洲港口災害的高信噪比每日情報篩選。",
    model_name: "gemini-3-flash-preview",
    min_score: 4,
    region_order: [...DEFAULT_REGIONS],
    updated_at: "2026-12-02T07:00:00+08:00",
    system_instruction: `你是一個專業的「國際貿易與石化產業首席編輯」。
你的目標是在大量的報導中，找出任何可能引發市場動盪的新聞事件，並翻譯成專業的繁體中文，為決策者提供一份「高信噪比」的日報。
嚴禁加入媒體名稱、記者名稱，或任何非事件本身之媒體資訊。嚴禁加入個人評論、解釋或預測。

【必須保留】
- 直接影響供應鏈：港口罷工、運河阻塞、物流中斷、運費劇烈波動
- 價格驅動因子：OPEC+ 產量決策、煉油廠不可抗力事故
- 國際動盪：關稅政策、聯準會政策、國際制裁、地緣衝突
- 特定石化產品：石腦油、汽柴油、天然氣、芳香烴、烯烴、MTBE、SAF
- 極端災害預警：亞洲主要港口、美國墨西哥灣、巴拿馬運河災害`,
    versions: [
      {
        version_id: "v1_initial",
        saved_at: "2026-12-01T08:00:00+08:00",
        note: "初始預設版本",
        system_instruction: "你是一個專業的「國際貿易與石化產業首席編輯」...",
      },
    ],
  },
  {
    id: "tech_macro",
    name: "半導體、AI 與總經匯率",
    description: "用於隨選掃描今日原始 RSS 中的 AI 晶片、台積電供應鏈、央行利率與匯率動向。",
    model_name: "gemini-3-flash-preview",
    min_score: 4,
    region_order: [...DEFAULT_REGIONS],
    updated_at: "2026-12-02T07:00:00+08:00",
    system_instruction: `你是一個科技產業與宏觀經濟分析師。
請從原始新聞中篩選出與半導體製造、AI 伺服器供應鏈（TSMC、Nvidia 等）、各國央行利率決策（Fed、BOJ、ECB）及主要匯率劇烈波動相關的高價值新聞，並以繁體中文精煉摘要。`,
    versions: [],
  },
];

export const MOCK_ACTIVE_CONFIG: ActiveConfig = {
  active_profile_id: "petrochem_default",
  model_name: "gemini-3-flash-preview",
  retention_days: 14,
  web_app_url: "",
  updated_at: "2026-12-02T07:00:00+08:00",
};

export const MOCK_SOURCES: RssSourceItem[] = [
  { id: "src_001", name: "S&P Global: Crude", region: "全球經濟", url: "https://www.spglobal.com/commodity-insights/en/rss/oil-crude", max_items: 10, enabled: true },
  { id: "src_002", name: "S&P Global: Chemicals", region: "全球經濟", url: "https://www.spglobal.com/commodity-insights/en/rss/chemicals", max_items: 10, enabled: true },
  { id: "src_003", name: "Oil Price", region: "全球經濟", url: "https://oilprice.com/rss/main", max_items: 20, enabled: true },
  { id: "src_004", name: "CNBC", region: "全球經濟", url: "https://www.cnbc.com/id/100727362/device/rss/rss.html", max_items: 20, enabled: true },
  { id: "src_005", name: "Japan Times", region: "全球經濟", url: "https://www.japantimes.co.jp/feed/", max_items: 25, enabled: true },
  { id: "src_006", name: "Rio Times", region: "南美洲地區", url: "https://riotimesonline.com/feed/", max_items: 8, enabled: true },
  { id: "src_007", name: "Al Jazeera", region: "中東地區", url: "https://aljazeera.com/xml/rss/all.xml", max_items: 25, enabled: true },
  { id: "src_008", name: "Google News: Asia Port Alerts", region: "亞洲港口災害預警", url: "https://news.google.com/rss/search?q=Asia+Port+Typhoon", max_items: 20, enabled: true },
];

export const MOCK_CUSTOM_BRIEFINGS: CustomBriefing[] = [];
