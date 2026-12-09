import type { BriefingItem, RawArticle } from "../types";

const STORAGE_KEY = "news_collector_gemini_api_key";

export function getSavedGeminiKey(): string {
  return localStorage.getItem(STORAGE_KEY) || "";
}

export function setSavedGeminiKey(key: string): void {
  const trimmed = key.trim();
  if (!trimmed) {
    localStorage.removeItem(STORAGE_KEY);
  } else {
    localStorage.setItem(STORAGE_KEY, trimmed);
  }
}

interface RescanParams {
  apiKey: string;
  modelName: string;
  topicOrInstruction: string;
  isFullInstruction: boolean;
  rawArticles: RawArticle[];
}

export async function runOnDemandGeminiRescan({
  apiKey,
  modelName,
  topicOrInstruction,
  isFullInstruction,
  rawArticles,
}: RescanParams): Promise<BriefingItem[]> {
  if (!rawArticles.length) {
    return [];
  }

  const systemInstruction = isFullInstruction
    ? topicOrInstruction
    : `你是一位專業的財經與產業情報編輯。
使用者目前想臨時針對「${topicOrInstruction}」這個特定題材，從今天的原始 RSS 新聞中撈出所有相關且具價值的報導。
請嚴格遵守：
1. 僅挑選與「${topicOrInstruction}」高度相關的新聞，去重並保留資訊最完整的版本。
2. 翻譯為專業繁體中文標題（title_cn），摘要（summary）控制在 25-120 字，聚焦事實與數據，不加主觀評論。
3. 評分 importance_score 為 1-5，僅輸出 3 分以上的新聞。
4. region 可填入該新聞最合適的地區或產業分類名稱。
5. 嚴格輸出 JSON Array。`;

  const simplified = rawArticles.map((a, idx) => ({
    id: idx,
    region: a.region,
    source: a.source_name,
    date: a.published_gmt8_str,
    title: a.title,
    content: (a.content || "").slice(0, 350),
  }));

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    modelName || "gemini-3-flash-preview"
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const body = {
    system_instruction: {
      parts: [{ text: systemInstruction }],
    },
    contents: [
      {
        role: "user",
        parts: [
          {
            text: `請從以下今日原始 RSS 新聞中篩選並輸出結果：\n${JSON.stringify(
              simplified
            )}`,
          },
        ],
      },
    ],
    generationConfig: {
      responseMimeType: "application/json",
      responseSchema: {
        type: "ARRAY",
        items: {
          type: "OBJECT",
          properties: {
            original_id: { type: "INTEGER" },
            region: { type: "STRING" },
            title_cn: { type: "STRING" },
            summary: { type: "STRING" },
            importance_score: { type: "INTEGER" },
          },
          required: [
            "original_id",
            "region",
            "title_cn",
            "summary",
            "importance_score",
          ],
        },
      },
    },
  };

  const resp = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  if (!resp.ok) {
    const errText = await resp.text();
    throw new Error(`Gemini API 呼叫失敗 (${resp.status}): ${errText.slice(0, 220)}`);
  }

  const data = await resp.json();
  const rawText: string =
    data?.candidates?.[0]?.content?.parts?.[0]?.text ?? "[]";

  const parsed = JSON.parse(rawText) as Array<{
    original_id: number;
    region: string;
    title_cn: string;
    summary: string;
    importance_score: number;
  }>;

  const merged: BriefingItem[] = [];
  for (const item of parsed) {
    const orig = rawArticles[item.original_id];
    if (!orig) continue;
    merged.push({
      ...item,
      original_title: orig.title,
      url: orig.url,
      date: orig.published_gmt8_str,
      published_utc: orig.published_utc,
      source: orig.source_name,
    });
  }
  return merged;
}

/**
 * 僅供 Demo 預覽模式（尚未輸入 Gemini API Key）模擬體驗隨選題材重篩流程
 */
export function runDemoLocalRescan(
  topic: string,
  rawArticles: RawArticle[]
): BriefingItem[] {
  const tokens = topic
    .toLowerCase()
    .split(/[\s,、，/]+/)
    .filter((t) => t.length >= 2);

  const keywordAliases: Record<string, string[]> = {
    半導體: ["tsmc", "semiconductor", "nvidia", "ai", "2nm", "cowos"],
    台積電: ["tsmc", "taiwan", "2nm"],
    ai: ["ai", "nvidia", "tsmc", "server"],
    日圓: ["boj", "japan", "jpy", "rate"],
    匯率: ["boj", "jpy", "usd", "rate"],
    原油: ["opec", "crude", "brent", "oil", "petrobras"],
    航運: ["red sea", "tanker", "suez", "singapore", "port", "vlcc"],
  };

  const expandedTerms = new Set<string>(tokens);
  for (const t of tokens) {
    for (const [k, aliases] of Object.entries(keywordAliases)) {
      if (t.includes(k) || k.includes(t)) {
        aliases.forEach((a) => expandedTerms.add(a));
      }
    }
  }

  const matched = rawArticles.filter((a) => {
    const haystack = `${a.title} ${a.content} ${a.region} ${a.source_name}`.toLowerCase();
    if (expandedTerms.size === 0) return true;
    return Array.from(expandedTerms).some((term) => haystack.includes(term));
  });

  return matched.map((a) => ({
    original_id: a.id,
    region: a.region,
    title_cn: `[Demo 篩選] ${a.title}`,
    original_title: a.title,
    summary: a.content || "（Demo 模擬摘要：填入你的 Gemini API Key 後將由 Gemini 即時翻譯並產出繁體中文精煉摘要。）",
    importance_score: 4,
    url: a.url,
    date: a.published_gmt8_str,
    published_utc: a.published_utc,
    source: a.source_name,
  }));
}
