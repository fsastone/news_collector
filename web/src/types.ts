export interface BriefingItem {
  original_id: number;
  region: string;
  title_cn: string;
  original_title?: string;
  summary: string;
  importance_score: number;
  url: string;
  date: string;
  published_utc?: string;
  source: string;
}

export interface DailyBriefing {
  date: string;
  generated_at: string;
  profile_id: string;
  model_name: string;
  stats: string;
  raw_total_count: number;
  selected_count: number;
  items: BriefingItem[];
}

export interface RawArticle {
  id: number;
  title: string;
  url: string;
  content: string;
  published_utc: string;
  published_gmt8_str: string;
  region: string;
  source_name: string;
}

export interface RawArticleBundle {
  date: string;
  fetched_at: string;
  total_count: number;
  articles: RawArticle[];
}

export interface PromptVersion {
  version_id: string;
  saved_at: string;
  note: string;
  system_instruction: string;
}

export interface PromptProfile {
  id: string;
  name: string;
  description: string;
  system_instruction: string;
  region_order: string[];
  min_score: number;
  model_name: string;
  updated_at: string;
  versions: PromptVersion[];
}

export interface ActiveConfig {
  active_profile_id: string;
  model_name: string;
  retention_days: number;
  web_app_url: string;
  updated_at: string;
}

export interface RssSourceItem {
  id: string;
  name: string;
  region: string;
  url?: string | null;
  google_keywords?: string[] | null;
  site_filter?: string | null;
  max_items: number;
  enabled: boolean;
  source_type?: "rss" | "cnyes_api";
  locale?: string;
}

export interface CustomBriefing {
  id: string;
  date: string;
  topic_query: string;
  created_at: string;
  items: BriefingItem[];
}

export const DEFAULT_REGIONS = [
  "全球經濟",
  "南美洲地區",
  "中東地區",
  "南亞地區",
  "東南亞地區",
  "亞洲港口災害預警",
];

export interface RssSourceDiagnostic {
  name: string;
  region: string;
  source_type: string;
  url: string;
  status: "ok" | "empty" | "error";
  raw_count: number;
  fresh_count: number;
  kept_count: number;
  max_items: number;
  duration_ms: number;
  error: string;
}

export interface RssDiagnosticsReport {
  date: string;
  generated_at: string;
  summary: {
    total: number;
    ok: number;
    empty: number;
    error: number;
    total_kept: number;
  };
  sources: RssSourceDiagnostic[];
}

export const AVAILABLE_MODELS = [
  "gemini-3-flash-preview",
  "gemini-3.8-flash",
  "gemini-3.6-flash",
  "gemini-3.5-flash-lite",
  "gemini-3.1-flash-lite",
];
