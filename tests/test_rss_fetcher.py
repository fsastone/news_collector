from datetime import datetime, timedelta, timezone
from unittest.mock import MagicMock, patch

from config.sources import NewsSource
from modules.rss_fetcher import fetch_all_news


def test_zh_tw_site_filter_google_news_url():
    src = NewsSource(
        name="經濟日報 (Google News)",
        region="全球經濟",
        site_filter="money.udn.com",
        locale="zh-TW",
    )
    url = src.get_url()
    assert "site:money.udn.com+when:1d" in url
    assert "hl=zh-TW&gl=TW&ceid=TW:zh-Hant" in url


def test_fetch_cnyes_api_source_filters_24h_and_strips_html():
    now_ts = int(datetime.now(timezone.utc).timestamp())
    old_ts = int((datetime.now(timezone.utc) - timedelta(hours=30)).timestamp())

    mock_payload = {
        "items": {
            "data": [
                {
                    "newsId": 5800001,
                    "title": "台塑化看好下季煉油利差回升",
                    "summary": "<p>國際原油價格持穩，煉油利差改善。</p>",
                    "publishAt": now_ts,
                },
                {
                    "newsId": 5800002,
                    "title": "超過 24 小時的舊聞",
                    "summary": "應被過濾",
                    "publishAt": old_ts,
                },
            ]
        }
    }

    mock_resp = MagicMock()
    mock_resp.raise_for_status.return_value = None
    mock_resp.json.return_value = mock_payload

    src = NewsSource(
        name="鉅亨網: 頭條",
        region="全球經濟",
        url="https://api.cnyes.com/media/api/v1/newslist/category/headline?limit=25",
        max_items=5,
        source_type="cnyes_api",
        locale="zh-TW",
    )

    with patch("modules.rss_fetcher.requests.Session.get", return_value=mock_resp):
        items = fetch_all_news([src])

    assert len(items) == 1
    assert items[0]["title"] == "台塑化看好下季煉油利差回升"
    assert items[0]["url"] == "https://news.cnyes.com/news/id/5800001"
    assert items[0]["content"] == "國際原油價格持穩，煉油利差改善。"
    assert items[0]["source_name"] == "鉅亨網: 頭條"


def test_fetch_all_news_return_diagnostics_tracks_ok_and_error():
    now_ts = int(datetime.now(timezone.utc).timestamp())
    ok_resp = MagicMock()
    ok_resp.raise_for_status.return_value = None
    ok_resp.json.return_value = {
        "items": {
            "data": [
                {
                    "newsId": 999,
                    "title": "測試頭條",
                    "summary": "摘要",
                    "publishAt": now_ts,
                }
            ]
        }
    }

    def fake_get(self, url, **kwargs):
        if "broken.example" in url:
            raise RuntimeError("Connection timeout")
        return ok_resp

    sources = [
        NewsSource(
            name="鉅亨網: 測試",
            region="全球經濟",
            url="https://api.cnyes.com/media/api/v1/newslist/category/headline",
            source_type="cnyes_api",
        ),
        NewsSource(
            name="損壞來源",
            region="全球經濟",
            url="https://broken.example/rss",
        ),
    ]

    with patch("modules.rss_fetcher.requests.Session.get", side_effect=fake_get, autospec=True):
        items, diagnostics = fetch_all_news(sources, return_diagnostics=True)

    assert len(items) == 1
    assert len(diagnostics) == 2
    assert diagnostics[0]["status"] == "ok"
    assert diagnostics[0]["kept_count"] == 1
    assert diagnostics[1]["status"] == "error"
    assert "Connection timeout" in diagnostics[1]["error"]
