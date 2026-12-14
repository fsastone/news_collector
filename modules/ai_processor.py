from google import genai
from google.genai import types
import json
import os
import random
import time
from datetime import datetime, timezone, timedelta
from config.settings import GEMINI_API_KEY, MODEL_NAME

# 針對暫時性尖峰錯誤（503 / 429 / 500）依觸發來源分流重試等待秒數
RETRY_DELAYS_BY_SOURCE = {
    "scheduled": [30, 120, 240, 360],  # 排程無人等待：最多重試 4 次，總計約 12.5 分鐘撐過尖峰
    "manual": [8],                     # 手動有人等待：僅快速重試 1 次，避免畫面卡住乾等
}


def _is_retryable_gemini_error(err: Exception) -> bool:
    """判斷是否為 Gemini 暫時性算力尖峰或限流錯誤（503 / 429 / 500 / timeout）。"""
    msg = f"{type(err).__name__}: {err}".lower()
    retry_keywords = (
        "503",
        "unavailable",
        "high demand",
        "overloaded",
        "429",
        "resource_exhausted",
        "rate limit",
        "500",
        "internal",
        "deadline_exceeded",
        "timed out",
    )
    return any(k in msg for k in retry_keywords)

# 定義你希望的地區排序 (Python 負責排序，比 AI 穩)
REGION_ORDER = [
    "全球經濟",
    "南美洲地區",
    "中東地區",
    "南亞地區",
    "東南亞地區",
    "亞洲港口災害預警"
]

def clean_news_data_for_prompt(raw_news):
    """簡化新聞資料，只保留 AI 需要的欄位以節省 Token"""
    simplified_list = []
    for idx, item in enumerate(raw_news):
        # 給每個新聞一個臨時 ID，方便追蹤
        simplified_list.append({
            "id": idx,
            "region": item['region'],
            "source": item['source_name'],
            "date": item['published_gmt8_str'],
            "title": item['title'],
            "content": item['content'][:500] # 截斷過長內容
        })
    return simplified_list

# 公開預設系統指令範本（不含個人客製化篩選條件）
# 本機開發可在 gitignored 的 config/private_prompt.py 定義 SYSTEM_INSTRUCTION 覆寫；
# 部署至 Firebase 後則直接由 Firestore 網頁後台管理專屬 Prompt。
_PUBLIC_SAMPLE_SYSTEM_INSTRUCTION = """
    你是一個專業的「全球財經與總體經濟情報編輯」。
    你的目標是從大量國際與財經報導中，篩選出具市場影響力的重要事件，並翻譯整理成高信噪比的繁體中文每日簡報。
    嚴禁加入媒體名稱、記者名稱或主觀評論與預測。

    【核心任務】
    1. 合併重複事件：多家媒體報導同一事件時，僅保留資訊最完整、客觀的一篇。
    2. 篩選高價值資訊：優先保留央行貨幣政策、重大關稅與貿易政策、能源與大宗商品供需變動、供應鏈中斷及主要地緣政治事件。
    3. 剔除雜訊：過濾一般社會新聞、娛樂體育、重複度高或無實質市場影響的評論文章。

    【輸出要求】
    1. 嚴格輸出為 JSON Array 格式。
    2. "original_id": 對應輸入資料中的 "id" (整數)。
    3. "region": 歸類至指定地區分類列表之一。
    4. "title_cn": 翻譯為專業的繁體中文標題。
    5. "summary": 使用繁體中文精簡摘要核心事實與數據重點（25-120 字），不加評論與預測。
    6. "importance_score": 評分 1-5，僅輸出 4 分與 5 分的新聞。
    7. 不要輸出任何 Markdown 標記 (如 ```json)，直接輸出 JSON 字串。
    """

try:
    from config.private_prompt import SYSTEM_INSTRUCTION as _PRIVATE_SYSTEM_INSTRUCTION  # type: ignore

    DEFAULT_SYSTEM_INSTRUCTION = _PRIVATE_SYSTEM_INSTRUCTION
except ImportError:
    DEFAULT_SYSTEM_INSTRUCTION = _PUBLIC_SAMPLE_SYSTEM_INSTRUCTION


def generate_news_report_data(
    raw_news,
    system_instruction=None,
    model_name=None,
    region_order=None,
    trigger_source="manual",
):
    """
    核心函數：呼叫 Gemini API 進行篩選與翻譯。
    回傳的是結構化的 List[Dict]，不是純文字。
    支援從 Firestore 動態傳入 system_instruction / model_name / region_order。
    trigger_source: "scheduled"（排程長退避重試）或 "manual"（手動快速重試 1 次）。
    """
    if not raw_news:
        print("⚠️ 無新聞資料可處理")
        return []

    active_instruction = system_instruction or DEFAULT_SYSTEM_INSTRUCTION
    active_model = model_name or MODEL_NAME
    active_regions = region_order or REGION_ORDER
    retry_delays = RETRY_DELAYS_BY_SOURCE.get(trigger_source, RETRY_DELAYS_BY_SOURCE["manual"])

    # 1. 準備資料
    simplified_news = clean_news_data_for_prompt(raw_news)
    news_text_block = json.dumps(simplified_news, ensure_ascii=False, indent=1)
    
    print(
        f"🤖 正在呼叫 Gemini ({active_model})... 資料量: {len(raw_news)} 則"
        f"（觸發來源: {trigger_source}，遇 503/429 最多重試 {len(retry_delays)} 次）"
    )

    # 2. 定義輸出 Schema (強制 Gemini 遵守格式)
    region_schema = {"type": "STRING"}
    if active_regions:
        region_schema["enum"] = active_regions

    response_schema = {
        "type": "ARRAY",
        "items": {
            "type": "OBJECT",
            "properties": {
                "original_id": {"type": "INTEGER"},
                "region": region_schema,
                "title_cn": {"type": "STRING"},
                "summary": {"type": "STRING"},
                "importance_score": {"type": "INTEGER"}
            },
            "required": ["original_id", "region", "title_cn", "summary", "importance_score"]
        }
    }

    # 3. 組合 Prompt
    user_prompt = f"請分析以下新聞資料，並輸出篩選後的結果：\n{news_text_block}"

    try:
        api_key = os.getenv("GEMINI_API_KEY") or GEMINI_API_KEY
        client = genai.Client(
            api_key=api_key,
            http_options=types.HttpOptions(api_version="v1beta"),
        )
        gen_config = types.GenerateContentConfig(
            system_instruction=active_instruction,
            response_mime_type="application/json",
            response_schema=response_schema,
        )

        # 發送請求（使用 v1beta 以支援 gemini-3-flash-preview；
        # 遇 404 自動備援 gemini-3.8-flash；遇 503/429 依觸發來源執行退避重試，不降級模型精度）
        current_model = active_model
        response = None
        max_attempts = len(retry_delays) + 1

        for attempt in range(1, max_attempts + 1):
            try:
                response = client.models.generate_content(
                    model=current_model,
                    contents=user_prompt,
                    config=gen_config,
                )
                break
            except Exception as model_err:
                if "404" in str(model_err) and current_model != "gemini-3.8-flash":
                    print(
                        f"⚠️ 模型 {current_model} 不可用 (404)，自動改用 gemini-3.8-flash 重試..."
                    )
                    current_model = "gemini-3.8-flash"
                    response = client.models.generate_content(
                        model=current_model,
                        contents=user_prompt,
                        config=gen_config,
                    )
                    break

                if _is_retryable_gemini_error(model_err) and attempt < max_attempts:
                    base_wait = retry_delays[attempt - 1]
                    jitter_wait = round(base_wait * random.uniform(0.9, 1.15), 1)
                    print(
                        f"⏳ Gemini 暫時尖峰擁塞（第 {attempt}/{max_attempts} 次嘗試失敗: "
                        f"{type(model_err).__name__}），等待 {jitter_wait} 秒後原地重試（不重抓 RSS）..."
                    )
                    time.sleep(jitter_wait)
                    continue
                raise

        if response is None:
            print("❌ AI 處理發生錯誤: 未取得任何回應")
            return []
        
        # 解析回傳的 JSON（防呆去除可能出現的 Markdown code fence）
        raw_text = (response.text or "").strip()
        if raw_text.startswith("```"):
            raw_text = raw_text.split("\n", 1)[-1]
            if raw_text.endswith("```"):
                raw_text = raw_text[:-3].strip()
        if not raw_text:
            print("❌ AI 處理發生錯誤: Gemini 回傳空白內容 (response.text is empty)")
            return []

        filtered_results = json.loads(raw_text)
        
        print(f"✅ AI 處理完成，共篩選出 {len(filtered_results)} 則重點新聞。")
        
        # 4. 資料合併 (將 AI 的翻譯結果與原始的 URL/時間/原文標題 合併)
        final_list = []
        for item in filtered_results:
            orig_id = item['original_id']
            if 0 <= orig_id < len(raw_news):
                original_item = raw_news[orig_id]
                
                merged_item = {
                    **item,
                    "original_title": original_item.get('title', ''),
                    "url": original_item['url'],
                    # 關鍵修改：這裡優先使用 AI 回傳的 region，如果 AI 沒填(防呆)才用原始的
                    "region": item.get('region', original_item['region']), 
                    "date": original_item['published_gmt8_str'],
                    "published_utc": original_item.get('published_utc', ''),
                    "source": original_item['source_name']
                }
                final_list.append(merged_item)
        return final_list

    except Exception as e:
        print(f"❌ AI 處理發生錯誤: {type(e).__name__}: {e}")
        return []

def format_markdown_report(processed_news):
    """
    Python 負責排版：將處理好的資料轉換為美觀的 Markdown
    """
    if not processed_news:
        return "本日無重大新聞。"

    md_output = f"# 每日經濟與石化產業報告\n"
    # 定義台灣時區 (UTC+8)
    tw_tz = timezone(timedelta(hours=8))
    current_time = datetime.now(tw_tz).strftime('%Y-%m-%d %H:%M:%S')
    
    md_output += f"生成時間: {current_time} (GMT+8)\n\n"

    # 1. 依照使用者定義的 REGION_ORDER 分組
    news_by_region = {r: [] for r in REGION_ORDER}
    
    # 2. 填充資料 & 內部時間排序
    for news in processed_news:
        region = news.get('region', '其他')
        if region not in news_by_region:
            news_by_region[region] = []
        news_by_region[region].append(news)
    
    # 3. 開始組合文字
    for region in REGION_ORDER:
        news_list = news_by_region.get(region, [])
        if not news_list:
            continue
            
        # 該區域內，依照時間降冪排序 (最新的在最上面)
        news_list.sort(key=lambda x: x['date'], reverse=True)
        
        md_output += f"### <u>{region}</u>\n"
        for news in news_list:
            # 格式: * [標題](URL) (時間)
            md_output += f"* **[{news['title_cn']}]({news['url']})** ({news['date']})  "
            md_output += f"\n摘要：{news['summary']}\n"
        
        md_output += "\n"

    return md_output