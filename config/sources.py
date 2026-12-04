from dataclasses import dataclass, field
from typing import List, Optional

@dataclass
class NewsSource:
    name: str           # 來源顯示名稱 (例如: "S&P Global")
    region: str         # 地區分類 (例如: "全球經濟")
    url: Optional[str] = None  # 直接的 RSS / API URL
    google_keywords: Optional[List[str]] = None  # Google 新聞關鍵字 (若無 URL 則使用此生成)
    site_filter: Optional[str] = None # Google 新聞的 site: 過濾
    max_items: int = 10 # 該來源最大抓取數量
    source_type: str = "rss" # 來源型別: "rss" 或 "cnyes_api"
    locale: str = "en-US"    # Google News 語系: "en-US" 或 "zh-TW"

    def get_url(self) -> str:
        """取得最終的 RSS / API URL，若為 Google 新聞則自動生成"""
        if self.url:
            return self.url

        # 封裝 Google News URL 生成邏輯
        base = "https://news.google.com/rss/search?q="
        query_terms = [f"%22{k}%22" for k in (self.google_keywords or [])]
        query_str = "+OR+".join(query_terms)

        if self.site_filter:
            if query_str:
                query_str = f"({query_str})+AND+site:{self.site_filter}"
            else:
                query_str = f"site:{self.site_filter}+when:1d"

        if self.locale == "zh-TW":
            return f"{base}{query_str}&hl=zh-TW&gl=TW&ceid=TW:zh-Hant"
        return f"{base}{query_str}&hl=en-US&gl=US&ceid=US:en"

# --- 核心關鍵字 (所有 Google News 來源都會用到，這裡只做參考，實際在下方組合) ---
BASE_KEYWORDS = [
    "Crude Oil", "Petrochemical", "Shipping Rate", "BDI", "BCI", "Tanker", 
    "VLCC", "LNG", "War", "Conflict", "Red Sea", "Houthi", "Oil Products", "Tariffs"
]

# --- 這裡是用戶設定的新聞來源清單 ---
# 這樣設計的好處是：清楚、易讀，要關閉某個來源只要註解掉即可
SOURCE_CONFIG = [
    # ==========================================
    # 1. 全球經濟 / 石化 / 航運 (Global)
    # ==========================================
    # Google News 石化組合關鍵字
    NewsSource(
        name="Google News: Global", 
        region="全球經濟", 
        url="https://news.google.com/rss/search?q=%22Exxon+Mobil%22+OR+Shell+OR+TotalEnergies+OR+Chevron+OR+BP+OR+%22Crude+Oil%22+OR+Chemicals+OR+%22Shipping+Rate%22+OR+%22Oil+Products%22+OR+Petrochemical+OR+Tariffs&hl=en-US&gl=US&ceid=US:en",
        max_items=45
    ),
    
    # S&P Global 系列
    NewsSource(name="S&P Global: Crude", region="全球經濟", url="https://www.spglobal.com/commodity-insights/en/rss/oil-crude", max_items=10),
    NewsSource(name="S&P Global: Products", region="全球經濟", url="https://www.spglobal.com/commodity-insights/en/rss/oil-refined-products", max_items=10),
    NewsSource(name="S&P Global: Chemicals", region="全球經濟", url="https://www.spglobal.com/commodity-insights/en/rss/chemicals", max_items=10),
    NewsSource(name="S&P Global: Metals", region="全球經濟", url="https://www.spglobal.com/commodity-insights/en/rss/metals", max_items=5),
    NewsSource(name="S&P Global: Shipping", region="全球經濟", url="https://www.spglobal.com/commodity-insights/en/rss/shipping", max_items=10),
    
    # 國際綜合媒體
    NewsSource(name="The Diplomat", region="全球經濟", url="https://thediplomat.com/feed", max_items=20),
    NewsSource(name="Asia Times", region="全球經濟", url="https://asiatimes.com/feed", max_items=20),
    NewsSource(name="Dow Jones World", region="全球經濟", url="https://feeds.content.dowjones.io/public/rss/RSSWorldNews", max_items=20),
    NewsSource(name="BBC World", region="全球經濟", url="https://feeds.bbci.co.uk/news/world/rss.xml", max_items=20),
    NewsSource(name="The Guardian World", region="全球經濟", url="https://theguardian.com/world/rss", max_items=20),
    NewsSource(name="Japan Today", region="全球經濟", url="https://japantoday.com/feed", max_items=25),
    NewsSource(name="Investing.com", region="全球經濟", url="https://www.investing.com/rss/news.rss", max_items=20),
    NewsSource(name="SCMP: China & Asia", region="全球經濟", url="https://www.scmp.com/rss/4/feed/", max_items=20),
    NewsSource(name="SCMP: Business", region="全球經濟", url="https://www.scmp.com/rss/318421/feed/", max_items=15),
    NewsSource(name="Oil Price", region="全球經濟", url="https://oilprice.com/rss/main", max_items=20),
    NewsSource(name="Yahoo Finance", region="全球經濟", url="https://finance.yahoo.com/news/rssindex", max_items=20),
    NewsSource(name="Yahoo News", region="全球經濟", url="https://news.yahoo.com/rss/", max_items=20),
    NewsSource(name="Japan Times", region="全球經濟", url="https://www.japantimes.co.jp/feed/", max_items=25),
    NewsSource(name="News on Japan", region="全球經濟", url="https://newsonjapan.com/rss/top.xml", max_items=20),
    NewsSource(name="NBC News", region="全球經濟", url="https://feeds.nbcnews.com/nbcnews/public/news", max_items=20),
    NewsSource(name="CNBC", region="全球經濟", url="https://www.cnbc.com/id/100727362/device/rss/rss.html", max_items=20),
    NewsSource(name="CBS News", region="全球經濟", url="https://www.cbsnews.com/latest/rss/world", max_items=20),
    NewsSource(name="France 24", region="全球經濟", url="https://www.france24.com/en/rss", max_items=10),
    NewsSource(name="The New York Times", region="全球經濟", url="https://www.nytimes.com/svc/collections/v1/publish/https://www.nytimes.com/section/world/rss.xml", max_items=15),
    NewsSource(name="National Public Radio (NPR)", region="全球經濟", url="https://feeds.npr.org/1004/rss.xml", max_items=20),
    NewsSource(name="Sydney Morning Herald World", region="全球經濟", url="https://www.smh.com.au/rss/world.xml", max_items=15),
    NewsSource(name="Russia Today", region="全球經濟", url="https://www.rt.com/rss/news/", max_items=20),
    NewsSource(name="E-International Relations", region="全球經濟", url="https://www.e-ir.info/feed/", max_items=20),
    NewsSource(name="Mirror World News", region="全球經濟", url="https://www.mirror.co.uk/news/world-news/?service=rss", max_items=20),

    # 台灣財經媒體 (鉅亨網官方 JSON API + 經濟日報/工商時報 Google News site RSS)
    NewsSource(
        name="鉅亨網: 頭條",
        region="全球經濟",
        url="https://api.cnyes.com/media/api/v1/newslist/category/headline?limit=25",
        max_items=20,
        source_type="cnyes_api",
        locale="zh-TW",
    ),
    NewsSource(
        name="鉅亨網: 國際總經",
        region="全球經濟",
        url="https://api.cnyes.com/media/api/v1/newslist/category/wd_macro?limit=25",
        max_items=15,
        source_type="cnyes_api",
        locale="zh-TW",
    ),
    NewsSource(
        name="鉅亨網: 台股",
        region="全球經濟",
        url="https://api.cnyes.com/media/api/v1/newslist/category/tw_stock?limit=25",
        max_items=15,
        source_type="cnyes_api",
        locale="zh-TW",
    ),
    NewsSource(
        name="經濟日報 (Google News)",
        region="全球經濟",
        site_filter="money.udn.com",
        max_items=15,
        locale="zh-TW",
    ),
    NewsSource(
        name="工商時報 (Google News)",
        region="全球經濟",
        site_filter="ctee.com.tw",
        max_items=15,
        locale="zh-TW",
    ),

    # ==========================================
    # 2. 南美洲地區 (Latin America)
    # ==========================================
    # Google News 組合關鍵字
    NewsSource(
        name="Google News: LatAm Core", 
        region="南美洲地區", 
        google_keywords=["Mexico", "Ecuador", "Venezuela", "Colombia", "Brazil", "Peru", "Latin America", "South America"] + BASE_KEYWORDS,
        max_items=25
    ),
    # 區域 RSS
    NewsSource(name="BBC Latin America", region="南美洲地區", url="https://feeds.bbci.co.uk/news/world/latin_america/rss.xml", max_items=15),
    NewsSource(name="News Americas Now", region="南美洲地區", url="https://www.newsamericasnow.com/feed/", max_items=15),
    NewsSource(name="Latin America Reports", region="南美洲地區", url="https://latinamericareports.com/feed/", max_items=15),
    NewsSource(name="SCMP: Latin America", region="南美洲地區", url="https://www.scmp.com/rss/322265/feed/", max_items=15),
    NewsSource(name="El Pais English", region="南美洲地區", url="https://feeds.elpais.com/mrss-s/pages/ep/site/english.elpais.com/portada", max_items=15),
    NewsSource(name="Rio Times", region="南美洲地區", url="https://riotimesonline.com/feed/", max_items=8),
    NewsSource(name="Mexico News Daily", region="南美洲地區", url="https://mexiconewsdaily.com/feed/", max_items=15),

    # ==========================================
    # 3. 中東地區 (Middle East)
    # ==========================================
    # Google News 組合關鍵字
    NewsSource(
        name="Google News: Middle East", 
        region="中東地區", 
        google_keywords=["Saudi Arabia", "Riyadh", "UAE", "Dubai", "Iran", "Middle East", "Israel"] + BASE_KEYWORDS,
        max_items=25
    ),
    # 區域 RSS
    NewsSource(name="Al Jazeera", region="中東地區", url="https://aljazeera.com/xml/rss/all.xml", max_items=25),
    # 巴基斯坦來源 (依原本邏輯歸類於中東/相關區域)
    NewsSource(name="The Express Tribune (PK)", region="中東地區", url="https://tribune.com.pk/feed/home", max_items=25),
    NewsSource(name="The News Int (PK)", region="中東地區", url="https://thenews.com.pk/rss/1/1", max_items=10),

    # ==========================================
    # 4. 南亞地區 (South Asia)
    # ==========================================
    # Google News 組合關鍵字
    NewsSource(
        name="Google News: India Core", 
        region="南亞地區", 
        google_keywords=["India", "New Delhi", "Bombay", "Bangladesh", "Sri Lanka"] + BASE_KEYWORDS,
        max_items=20
    ),
    # 區域 RSS
    NewsSource(name="Times of India", region="南亞地區", url="https://timesofindia.indiatimes.com/rssfeeds/-2128936835.cms", max_items=15),
    NewsSource(name="The Hindu", region="南亞地區", url="https://thehindu.com/feeder/default.rss", max_items=20),
    NewsSource(name="India Today", region="南亞地區", url="https://indiatoday.in/rss/home", max_items=20),
    NewsSource(name="Economic Times", region="南亞地區", url="https://economictimes.indiatimes.com/rssfeedsdefault.cms", max_items=15),
    NewsSource(name="SCMP: South Asia", region="南亞地區", url="https://www.scmp.com/rss/318216/feed", max_items=10),
    NewsSource(name="New Delhi Television (NDTV)", region="南亞地區", url="https://feeds.feedburner.com/ndtvnews-world-news", max_items=15),

    # ==========================================
    # 5. 東南亞地區 (Southeast Asia)
    # ==========================================
    # Google News 組合關鍵字
    NewsSource(
        name="Google News: ASEAN", 
        region="東南亞地區", 
        google_keywords=["ASEAN", "Singapore", "Malaysia", "Indonesia", "Thailand", "Vietnam"] + BASE_KEYWORDS,
        max_items=20
    ),
    # 區域 RSS
    NewsSource(name="Straits Times", region="東南亞地區", url="https://straitstimes.com/news/asia/rss.xml", max_items=20),
    NewsSource(name="SCMP: SE Asia", region="東南亞地區", url="https://www.scmp.com/rss/318215/feed/", max_items=10),
    NewsSource(name="Philstar", region="東南亞地區", url="https://philstar.com/rss/headlines", max_items=10),
    
    # ==========================================
    # 6. 亞洲港口災害預警 (Port Alerts)
    # ==========================================
    NewsSource(
        name="Google News: Asia Port Alerts",
        region="亞洲港口災害預警",
        # 直接使用你提供的長網址，不透過關鍵字組合
        url="https://news.google.com/rss/search?q=(Asia+OR+Korea+OR+Japan+OR+China+OR+Ningbo+OR+Singapore+OR+Malacca)+AND+(Heavy+Rain+OR+Strong+Wind+OR+Disaster+OR+Shutdown+OR+Strike+OR+Typhoon+OR+Flood)&hl=en-US&gl=US&ceid=US:en",
        max_items=20
    )
]


# 為了方便測試，定義地區排序
REGION_ORDER = ["全球經濟", "南美洲地區", "中東地區", "南亞地區", "東南亞地區", "亞洲港口災害預警"]