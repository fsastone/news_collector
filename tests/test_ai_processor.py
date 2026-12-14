import json
from types import SimpleNamespace
from unittest.mock import MagicMock, patch

from modules.ai_processor import generate_news_report_data


def test_generate_news_report_data_dynamic_prompt_and_original_title():
    raw_news = [
        {
            "title": "OPEC+ keeps output cuts steady",
            "url": "https://example.com/opec",
            "content": "Ministers agreed to maintain voluntary cuts.",
            "published_utc": "2026-12-02T01:00:00Z",
            "published_gmt8_str": "12/02 09:00",
            "region": "全球經濟",
            "source_name": "S&P Global: Crude",
        }
    ]

    mock_response = SimpleNamespace(
        text=json.dumps(
            [
                {
                    "original_id": 0,
                    "region": "全球經濟",
                    "title_cn": "OPEC+ 維持減產配額",
                    "summary": "產油國維持現行自願減產措施。",
                    "importance_score": 5,
                }
            ],
            ensure_ascii=False,
        )
    )

    mock_client = MagicMock()
    mock_client.models.generate_content.return_value = mock_response

    with patch("modules.ai_processor.genai.Client", return_value=mock_client) as mock_ctor:
        result = generate_news_report_data(
            raw_news,
            system_instruction="CUSTOM_PROMPT_TEXT",
            model_name="gemini-2.5-flash",
            region_order=["全球經濟"],
        )

    assert len(result) == 1
    assert result[0]["title_cn"] == "OPEC+ 維持減產配額"
    assert result[0]["original_title"] == "OPEC+ keeps output cuts steady"
    assert result[0]["url"] == "https://example.com/opec"
    assert result[0]["source"] == "S&P Global: Crude"

    mock_ctor.assert_called_once()
    _, kwargs = mock_client.models.generate_content.call_args
    assert kwargs["model"] == "gemini-2.5-flash"
    assert kwargs["config"].system_instruction == "CUSTOM_PROMPT_TEXT"
    assert kwargs["config"].response_mime_type == "application/json"


def test_generate_news_report_data_retries_503_for_scheduled_and_recovers():
    raw_news = [
        {
            "title": "Crude jumps on supply curb",
            "url": "https://example.com/crude",
            "content": "Crude oil surged.",
            "published_utc": "2026-12-14T01:00:00Z",
            "published_gmt8_str": "12/14 09:00",
            "region": "全球經濟",
            "source_name": "Oil Price",
        }
    ]
    ok_response = SimpleNamespace(
        text=json.dumps(
            [
                {
                    "original_id": 0,
                    "region": "全球經濟",
                    "title_cn": "供應受限推升原油大漲",
                    "summary": "市場擔憂供給縮減，油價走高。",
                    "importance_score": 5,
                }
            ],
            ensure_ascii=False,
        )
    )
    err_503 = RuntimeError("503 UNAVAILABLE. This model is currently experiencing high demand.")
    mock_client = MagicMock()
    mock_client.models.generate_content.side_effect = [err_503, err_503, ok_response]

    with (
        patch("modules.ai_processor.genai.Client", return_value=mock_client),
        patch("modules.ai_processor.time.sleep") as mock_sleep,
    ):
        result = generate_news_report_data(raw_news, trigger_source="scheduled")

    assert len(result) == 1
    assert result[0]["title_cn"] == "供應受限推升原油大漲"
    assert mock_client.models.generate_content.call_count == 3
    assert mock_sleep.call_count == 2


def test_generate_news_report_data_manual_fast_fails_after_one_retry():
    raw_news = [
        {
            "title": "Crude jumps on supply curb",
            "url": "https://example.com/crude",
            "content": "Crude oil surged.",
            "published_utc": "2026-12-14T01:00:00Z",
            "published_gmt8_str": "12/14 09:00",
            "region": "全球經濟",
            "source_name": "Oil Price",
        }
    ]
    err_503 = RuntimeError("503 UNAVAILABLE. High demand.")
    mock_client = MagicMock()
    mock_client.models.generate_content.side_effect = [err_503, err_503]

    with (
        patch("modules.ai_processor.genai.Client", return_value=mock_client),
        patch("modules.ai_processor.time.sleep") as mock_sleep,
    ):
        result = generate_news_report_data(raw_news, trigger_source="manual")

    assert result == []
    assert mock_client.models.generate_content.call_count == 2
    assert mock_sleep.call_count == 1

