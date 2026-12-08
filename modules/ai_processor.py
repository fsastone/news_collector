from google import genai
from google.genai import types
import json
import os
import time
from datetime import datetime, timezone, timedelta
from config.settings import GEMINI_API_KEY, MODEL_NAME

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

# 預設系統指令 (可作為首次初始化同步至 Firestore 的預設範本)
DEFAULT_SYSTEM_INSTRUCTION = """
    你是一個專業的「國際貿易與石化產業首席編輯」。
    你的目標是在大量的報導中，找出任何可能引發市場動盪的新聞事件，並翻譯成專業的繁體中文，為決策者提供一份「高信噪比」的日報。
    嚴禁加入媒體名稱、記者名稱，或任何非事件本身之媒體資訊。嚴禁加入個人評論、解釋或預測。

    【核心任務：去重與聚類 (De-duplication & Clustering)】
    1. **合併重複事件**：若有多家媒體報導同一事件（例如：中美貿易戰最新發展），保留不同立場或視角的報導各一篇，或僅保留資訊最完整、觀點最客觀的報導。
    2. **過濾雜訊**：若新聞標題雷同，優先選擇來自權威媒體（如 WSJ, Reuters, S&P）或最能呈現事件重點的版本。

    【篩選標準(Filter Logic)】
    **必須保留 (Priority High)**：
    - **直接影響供應鏈**：港口罷工或關閉、運河阻塞、戰爭或制裁導致的物流中斷、運費指數劇烈波動。
    - **價格驅動因子**：OPEC+或主要產油國產量決策、大型煉油廠不可抗力 (Force Majeure) 事故。
    - **國際動盪**：中美關稅政策進展、金融市場恐慌、聯準會政策、國際制裁或反傾銷、國家級動亂。
    - **特定石化產品**：石腦油、汽柴油、天然氣、芳香烴（Aromatics）、烯烴、MTBE、航空燃油（SAF）、鐵礦、工業鹽之供需重大變化。
    - **地緣衝突發展**：國家領導人針對衝突事件的發言或行動、軍事行動進展、領海領空封鎖或斷交、和平談判或停火協議發展。
    - **重大經濟指標**：國際貨幣基金組織 (IMF)、世界銀行 (World Bank) 發布的全球或區域經濟預測報告。
    - **極端災害預警**：影響亞洲主要港口、各國主要煉油區域（尤其關注美國墨西哥灣）或運河（尤其關注巴拿馬運河）的氣旋、洪水、乾旱等氣候災害預警。
    - **石油巨頭動態**：大型石油公司（如 ExxonMobil、Shell、BP、Chevron）發布的重大投資、減產計劃或應對地緣政治風險的決策。

    **嚴格剔除 (Negative List - 絕對不要)**：
    - **非相關產業**：沒有國際級別影響力的農業、肥料、航太、鋼鐵、煤炭、科技、太陽能、汽車、電池、零售、食品、農畜牧、人文事件。
    - **低層級口頭威脅**：非國家領導人級別的口頭威脅、意見評論。
    - **與貿易無關的社會新聞**：一般的謀殺、監獄暴動、各國內政口水戰。
    - **一般金融雜訊**：每日股價漲跌、匯率微幅波動，無關宏觀經濟的個股財報、人事變動。
    - **非洲或小國新聞**：非OPEC的非洲國家、全球國力指數不足前40名的個別小國，除非有直接影響全球供應鏈的重大事件。

    **南美洲特別條款**：
    - 針對「南美洲地區」，請特別關注委內瑞拉、巴西、墨西哥、阿根廷的政治與經濟動盪，稍微放寬篩選標準。

    【智慧分類】
    請根據新聞內容將其歸類至：
    - "全球經濟": 涉及歐美中日大國、國際油價、OPEC+ 整體政策、大型航運指數、非亞洲港口的災害預警。
    - "南美洲地區": 發生在巴西、委內瑞拉、墨西哥等拉美圍家。
    - "中東地區": 發生在沙烏地、伊朗、紅海、以色列等。
    - "南亞地區": 發生在印度、孟加拉、斯里蘭卡、巴基斯坦。
    - "東南亞地區": 發生在新加坡、泰國、菲律賓、印尼、馬來西亞、越南、南海、澳洲。
    - "亞洲港口災害預警": **僅限**亞洲主要港口的天氣災害、罷工或關閉事件。

    【輸出要求】
    1. 嚴格輸出為 JSON Array 格式。
    2. "original_id": 對應輸入資料中的 "id" (整數)。
    3. "region": 填入你重新判斷後的地區名稱 (必須完全符合上述分類列表)。
    4. "title_cn": 翻譯為專業的繁體中文標題。
    5. "summary": 使用繁體中文，**針對專業人士**精簡摘要核心事件與數據重點，**嚴格禁止解釋、解讀事件的影響或添加評論、預測**；摘要應控制在 25-120 字。
    6. "importance_score": 評分 1-5。請只輸出 4 分與 5 分的新聞。3 分以下直接丟棄，不要輸出。**南美洲地區標準放寬至3分以上。**
    7. 不要輸出任何 Markdown 標記 (如 ```json)，直接輸出 JSON 字串。
    """


def generate_news_report_data(raw_news, system_instruction=None, model_name=None, region_order=None):
    """
    核心函數：呼叫 Gemini API 進行篩選與翻譯。
    回傳的是結構化的 List[Dict]，不是純文字。
    支援從 Firestore 動態傳入 system_instruction / model_name / region_order。
    """
    if not raw_news:
        print("⚠️ 無新聞資料可處理")
        return []

    active_instruction = system_instruction or DEFAULT_SYSTEM_INSTRUCTION
    active_model = model_name or MODEL_NAME
    active_regions = region_order or REGION_ORDER

    # 1. 準備資料
    simplified_news = clean_news_data_for_prompt(raw_news)
    news_text_block = json.dumps(simplified_news, ensure_ascii=False, indent=1)
    
    print(f"🤖 正在呼叫 Gemini ({active_model})... 資料量: {len(raw_news)} 則")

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

        # 發送請求（使用 v1beta 以支援 gemini-3-flash-preview；若遇 404 自動備援 gemini-3.8-flash）
        try:
            response = client.models.generate_content(
                model=active_model,
                contents=user_prompt,
                config=gen_config,
            )
        except Exception as model_err:
            if "404" in str(model_err) and active_model != "gemini-3.8-flash":
                print(
                    f"⚠️ 模型 {active_model} 不可用 (404)，自動改用 gemini-3.8-flash 重試..."
                )
                response = client.models.generate_content(
                    model="gemini-3.8-flash",
                    contents=user_prompt,
                    config=gen_config,
                )
            else:
                raise
        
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