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

# --- 公開預設新聞來源範例（不含個人客製化清單） ---
# 若需在本機覆寫為私人來源清單，請建立 gitignored 的 config/private_sources.py
# 並定義 SOURCE_CONFIG = [...]；部署至 Firebase 後則直接於 Firestore 網頁後台管理。
_PUBLIC_SAMPLE_SOURCES = [
    NewsSource(
        name="BBC World",
        region="全球經濟",
        url="https://feeds.bbci.co.uk/news/world/rss.xml",
        max_items=20,
    ),
    NewsSource(
        name="CNBC World",
        region="全球經濟",
        url="https://www.cnbc.com/id/100727362/device/rss/rss.html",
        max_items=20,
    ),
    NewsSource(
        name="Investing.com",
        region="全球經濟",
        url="https://www.investing.com/rss/news.rss",
        max_items=20,
    ),
    NewsSource(
        name="Yahoo Finance",
        region="全球經濟",
        url="https://finance.yahoo.com/news/rssindex",
        max_items=20,
    ),
    NewsSource(
        name="Oil Price",
        region="全球經濟",
        url="https://oilprice.com/rss/main",
        max_items=15,
    ),
    NewsSource(
        name="鉅亨網: 頭條",
        region="全球經濟",
        url="https://api.cnyes.com/media/api/v1/newslist/category/headline?limit=25",
        max_items=20,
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
        name="Al Jazeera",
        region="中東地區",
        url="https://aljazeera.com/xml/rss/all.xml",
        max_items=15,
    ),
]

try:
    from config.private_sources import SOURCE_CONFIG as _PRIVATE_SOURCES  # type: ignore

    SOURCE_CONFIG = _PRIVATE_SOURCES
except ImportError:
    SOURCE_CONFIG = _PUBLIC_SAMPLE_SOURCES

# 預設地區排序
REGION_ORDER = ["全球經濟", "南美洲地區", "中東地區", "南亞地區", "東南亞地區", "亞洲港口災害預警"]