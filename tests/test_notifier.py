import json
from types import SimpleNamespace
from unittest.mock import patch

from modules.notifier import send_telegram_briefing_summary


def test_send_telegram_briefing_summary_with_inline_button(monkeypatch):
    monkeypatch.setenv("TELEGRAM_BOT_TOKEN", "fake-token")
    monkeypatch.setenv("TELEGRAM_CHAT_ID", "123456")

    processed = [
        {
            "region": "全球經濟",
            "title_cn": "油價走升 & <測試>",
            "importance_score": 5,
            "url": "https://example.com/oil",
            "date": "12/02 06:00",
        },
        {
            "region": "中東地區",
            "title_cn": "航運運價上漲",
            "importance_score": 4,
            "url": "https://example.com/ship",
            "date": "12/02 05:00",
        },
    ]

    with patch("modules.notifier.requests.post", return_value=SimpleNamespace(status_code=200, text="ok")) as mock_post:
        ok = send_telegram_briefing_summary(
            date_str="2026-12-02",
            processed_data=processed,
            stats_msg="總共 2 則新聞",
            web_app_url="https://my-news.web.app/",
        )

    assert ok is True
    _, kwargs = mock_post.call_args
    data = kwargs["data"]
    assert data["parse_mode"] == "HTML"
    assert "油價走升 &amp; &lt;測試&gt;" in data["text"]
    markup = json.loads(data["reply_markup"])
    assert markup["inline_keyboard"][0][0]["url"] == "https://my-news.web.app/?date=2026-12-02"
