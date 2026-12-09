import json
import os
from config.sources import SOURCE_CONFIG
from modules.ai_processor import DEFAULT_SYSTEM_INSTRUCTION
from modules.storage import StorageClient, _compact_raw_articles


def test_local_fallback_sync_and_load(tmp_path, monkeypatch):
    monkeypatch.delenv("FIREBASE_SERVICE_ACCOUNT_JSON", raising=False)
    monkeypatch.delenv("GOOGLE_APPLICATION_CREDENTIALS", raising=False)

    client = StorageClient(data_dir=str(tmp_path))
    assert client.is_cloud_enabled is False

    res = client.sync_defaults(force=False)
    assert res == {"config": True, "profile": True, "sources": True}

    # 第二次非強制同步不應覆寫
    res_again = client.sync_defaults(force=False)
    assert res_again == {"config": False, "profile": False, "sources": False}

    cfg = client.load_active_config()
    assert cfg["active_profile_id"] == "petrochem_default"

    profile = client.load_active_profile()
    assert profile["system_instruction"] == DEFAULT_SYSTEM_INSTRUCTION.strip()

    sources = client.load_sources()
    assert len(sources) == len(SOURCE_CONFIG) and len(sources) >= 5


def test_save_raw_articles_and_cleanup(tmp_path, monkeypatch):
    monkeypatch.delenv("FIREBASE_SERVICE_ACCOUNT_JSON", raising=False)
    monkeypatch.delenv("GOOGLE_APPLICATION_CREDENTIALS", raising=False)

    client = StorageClient(data_dir=str(tmp_path))
    sample_raw = [
        {
            "title": "Brent crude rises 2%",
            "url": "https://example.com/1",
            "content": "OPEC+ kept cuts steady.",
            "published_utc": "2026-12-01T10:00:00Z",
            "published_gmt8_str": "12/01 18:00",
            "region": "全球經濟",
            "source_name": "Oil Price",
        }
    ]

    client.save_raw_articles("2026-11-01", sample_raw)
    client.save_raw_articles("2026-12-01", sample_raw)

    deleted = client.cleanup_old_raw_articles(retention_days=14, reference_date="2026-12-02")
    assert deleted == ["2026-11-01"]
    assert not os.path.exists(tmp_path / "raw_articles" / "2026-11-01.json")
    assert os.path.exists(tmp_path / "raw_articles" / "2026-12-01.json")


def test_save_daily_briefing_local(tmp_path, monkeypatch):
    monkeypatch.delenv("FIREBASE_SERVICE_ACCOUNT_JSON", raising=False)
    monkeypatch.delenv("GOOGLE_APPLICATION_CREDENTIALS", raising=False)

    client = StorageClient(data_dir=str(tmp_path))
    items = [
        {
            "original_id": 0,
            "region": "全球經濟",
            "title_cn": "布蘭特原油上漲",
            "original_title": "Brent rises",
            "summary": "OPEC+ 維持減產。",
            "importance_score": 5,
            "url": "https://example.com/1",
            "date": "12/02 06:00",
            "source": "Oil Price",
        }
    ]
    payload = client.save_daily_briefing(
        date_str="2026-12-02",
        processed_data=items,
        stats_msg="總共 1 則新聞 | 全球 100%",
        raw_total_count=50,
    )
    assert payload["selected_count"] == 1
    assert payload["raw_total_count"] == 50

    saved_path = tmp_path / "daily_briefings" / "2026-12-02.json"
    with open(saved_path, "r", encoding="utf-8") as f:
        loaded = json.load(f)
    assert loaded["items"][0]["original_title"] == "Brent rises"


def test_compact_raw_articles_respects_size_budget():
    huge_raw = [
        {
            "title": f"Headline {i}",
            "url": f"https://example.com/{i}",
            "content": "X" * 2000,
            "published_utc": "2026-12-02T00:00:00Z",
            "published_gmt8_str": "12/02 08:00",
            "region": "全球經濟",
            "source_name": "Test",
        }
        for i in range(600)
    ]
    compacted = _compact_raw_articles(huge_raw, max_bytes=200_000)
    assert len(compacted) == 600
    assert len(json.dumps(compacted, ensure_ascii=False).encode("utf-8")) <= 200_000
