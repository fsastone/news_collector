from config.sources import NewsSource
from main import (
    deduplicate_news_against_existing,
    merge_briefing_items,
    normalize_article_url,
    scale_sources_for_incremental,
)
from modules.storage import StorageClient


def test_scale_sources_for_incremental_one_third():
    sources = [
        NewsSource(name="A", region="全球經濟", url="https://a.example/rss", max_items=20),
        NewsSource(name="B", region="全球經濟", url="https://b.example/rss", max_items=9),
        NewsSource(name="C", region="全球經濟", url="https://c.example/rss", max_items=2),
    ]
    scaled = scale_sources_for_incremental(sources, ratio=1 / 3)
    assert [s.max_items for s in scaled] == [7, 3, 1]
    # 確認不修改原始物件
    assert [s.max_items for s in sources] == [20, 9, 2]


def test_deduplicate_news_against_existing_urls_and_titles():
    assert (
        normalize_article_url("https://Example.com/news/123/?utm_source=rss&id=9&utm_medium=web")
        == "https://example.com/news/123?id=9"
    )

    existing_raw = [
        {"title": "Fed Holds Rates Steady", "url": "https://example.com/fed-rates"},
    ]
    existing_briefing = [
        {
            "original_title": "OPEC+ Extends Cuts",
            "title_cn": "OPEC+ 延長減產",
            "url": "https://example.com/opec-cuts/",
        }
    ]
    new_batch = [
        {"title": "Fed Holds Rates Steady", "url": "https://example.com/fed-rates?utm_source=twitter"},
        {"title": "OPEC+ Extends Cuts", "url": "https://mirror.example/opec"},
        {"title": "Taiwan Exports Rise 12%", "url": "https://example.com/tw-exports"},
        {"title": "Taiwan Exports Rise 12%", "url": "https://example.com/tw-exports?utm_campaign=rss"},
    ]

    fresh, skipped = deduplicate_news_against_existing(
        new_batch,
        existing_raw_articles=existing_raw,
        existing_briefing_items=existing_briefing,
    )
    assert skipped == 3
    assert len(fresh) == 1
    assert fresh[0]["title"] == "Taiwan Exports Rise 12%"


def test_merge_briefing_items_and_storage_roundtrip(tmp_path, monkeypatch):
    monkeypatch.delenv("FIREBASE_SERVICE_ACCOUNT_JSON", raising=False)
    monkeypatch.delenv("GOOGLE_APPLICATION_CREDENTIALS", raising=False)

    client = StorageClient(data_dir=str(tmp_path))
    morning_items = [
        {
            "original_id": 0,
            "region": "全球經濟",
            "title_cn": "早盤事件 A",
            "original_title": "Morning Event A",
            "summary": "摘要 A",
            "importance_score": 5,
            "url": "https://example.com/a",
            "date": "12/10 06:30",
            "source": "CNBC",
        }
    ]
    client.save_daily_briefing("2026-12-10", morning_items, "總共 1 則新聞", raw_total_count=300)
    loaded = client.load_daily_briefing("2026-12-10")
    assert loaded is not None
    assert len(loaded["items"]) == 1

    afternoon_items = [
        {
            "original_id": 0,
            "region": "全球經濟",
            "title_cn": "早盤事件 A 重複",
            "original_title": "Morning Event A",
            "summary": "重複",
            "importance_score": 5,
            "url": "https://example.com/a?utm_source=rss",
            "date": "12/10 06:30",
            "source": "CNBC",
        },
        {
            "original_id": 1,
            "region": "中東地區",
            "title_cn": "午後新事件 B",
            "original_title": "Afternoon Event B",
            "summary": "摘要 B",
            "importance_score": 4,
            "url": "https://example.com/b",
            "date": "12/10 15:10",
            "source": "Al Jazeera",
        },
    ]

    merged = merge_briefing_items(loaded["items"], afternoon_items)
    assert len(merged) == 2
    assert [m["title_cn"] for m in merged] == ["早盤事件 A", "午後新事件 B"]
    assert [m["original_id"] for m in merged] == [0, 1]
