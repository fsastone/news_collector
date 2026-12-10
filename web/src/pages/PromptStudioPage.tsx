import { useState } from "react";
import {
  CheckCircle2,
  Download,
  History,
  KeyRound,
  Plus,
  RotateCcw,
  Rss,
  Save,
  Sliders,
  Trash2,
  Upload,
} from "lucide-react";
import {
  saveActiveConfig,
  saveProfile,
  saveSources,
} from "../lib/firebase";
import { getSavedGeminiKey, setSavedGeminiKey } from "../lib/geminiClient";
import {
  AVAILABLE_MODELS,
  DEFAULT_REGIONS,
  type ActiveConfig,
  type PromptProfile,
  type RssSourceItem,
} from "../types";

interface PromptStudioPageProps {
  activeConfig: ActiveConfig;
  profiles: PromptProfile[];
  sources: RssSourceItem[];
  onDataUpdated: () => Promise<void>;
}

export function PromptStudioPage({
  activeConfig,
  profiles,
  sources,
  onDataUpdated,
}: PromptStudioPageProps) {
  const [selectedId, setSelectedId] = useState(
    activeConfig.active_profile_id || profiles[0]?.id || ""
  );
  const selectedProfile =
    profiles.find((p) => p.id === selectedId) || profiles[0];

  const [name, setName] = useState(selectedProfile?.name || "");
  const [description, setDescription] = useState(selectedProfile?.description || "");
  const [modelName, setModelName] = useState(
    selectedProfile?.model_name || activeConfig.model_name
  );
  const [instruction, setInstruction] = useState(
    selectedProfile?.system_instruction || ""
  );
  const [versionNote, setVersionNote] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // Local Gemini Key for On-Demand Rescan
  const [geminiKey, setGeminiKey] = useState(getSavedGeminiKey());

  // RSS Sources State
  const [sourceList, setSourceList] = useState<RssSourceItem[]>(sources);
  const [newSrcName, setNewSrcName] = useState("");
  const [newSrcRegion, setNewSrcRegion] = useState(DEFAULT_REGIONS[0]);
  const [newSrcUrl, setNewSrcUrl] = useState("");
  const [newSrcMax, setNewSrcMax] = useState(15);
  const [savingSources, setSavingSources] = useState(false);
  const [showBulkImport, setShowBulkImport] = useState(false);
  const [bulkJsonText, setBulkJsonText] = useState("");
  const [bulkError, setBulkError] = useState<string | null>(null);

  function notify(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  }

  function handleSelectProfile(id: string) {
    setSelectedId(id);
    const p = profiles.find((item) => item.id === id);
    if (p) {
      setName(p.name);
      setDescription(p.description);
      setModelName(p.model_name || activeConfig.model_name);
      setInstruction(p.system_instruction);
      setVersionNote("");
    }
  }

  async function handleSaveProfile(setAsDefaultDaily: boolean) {
    if (!selectedProfile) return;
    setSavingProfile(true);
    try {
      const now = new Date().toISOString();
      const prevVersions = selectedProfile.versions || [];
      const newSnapshot = {
        version_id: `v_${Date.now()}`,
        saved_at: now,
        note: versionNote.trim() || "線上編輯器更新",
        system_instruction: instruction,
      };

      const updated: PromptProfile = {
        ...selectedProfile,
        name: name.trim() || selectedProfile.name,
        description: description.trim(),
        model_name: modelName,
        system_instruction: instruction,
        updated_at: now,
        versions: [newSnapshot, ...prevVersions].slice(0, 15),
      };

      await saveProfile(updated);

      if (setAsDefaultDaily) {
        await saveActiveConfig({
          ...activeConfig,
          active_profile_id: updated.id,
          model_name: modelName,
        });
      }

      await onDataUpdated();
      setVersionNote("");
      notify(
        setAsDefaultDaily
          ? "已儲存 Prompt 並設為每日排程預設 Profile（免重跑 CI/CD）！"
          : "已儲存 Prompt 並留存歷史版本！"
      );
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleCreateProfile() {
    const newId = `profile_${Date.now()}`;
    const now = new Date().toISOString();
    const created: PromptProfile = {
      id: newId,
      name: "新自訂題材 Profile",
      description: "可於每日排程或隨選題材探勘時套用",
      model_name: activeConfig.model_name || AVAILABLE_MODELS[0],
      min_score: 4,
      region_order: [...DEFAULT_REGIONS],
      system_instruction:
        "你是一位專業的產業情報編輯。請從原始新聞中篩選出高價值事件，翻譯為繁體中文標題並撰寫 25-120 字精煉摘要。",
      updated_at: now,
      versions: [],
    };
    await saveProfile(created);
    await onDataUpdated();
    setSelectedId(newId);
    setName(created.name);
    setDescription(created.description);
    setModelName(created.model_name);
    setInstruction(created.system_instruction);
    notify("已建立新 Profile！");
  }

  function handleSaveKey() {
    setSavedGeminiKey(geminiKey);
    notify("已更新本機瀏覽器 Gemini API Key（僅存於此裝置 localStorage）。");
  }

  function handleAddSource() {
    if (!newSrcName.trim() || !newSrcUrl.trim()) return;
    const item: RssSourceItem = {
      id: `src_${Date.now()}`,
      name: newSrcName.trim(),
      region: newSrcRegion,
      url: newSrcUrl.trim(),
      max_items: Math.max(1, Number(newSrcMax) || 10),
      enabled: true,
    };
    setSourceList((prev) => [item, ...prev]);
    setNewSrcName("");
    setNewSrcUrl("");
  }

  async function handleSaveSources() {
    setSavingSources(true);
    try {
      await saveSources(sourceList);
      await onDataUpdated();
      notify(`已儲存 ${sourceList.length} 個 RSS 來源設定，下次排程自動套用！`);
    } finally {
      setSavingSources(false);
    }
  }

  function handleBulkImportSources(mode: "replace" | "append") {
    setBulkError(null);
    const trimmed = bulkJsonText.trim();
    if (!trimmed) {
      setBulkError("請先貼上 JSON 陣列內容。");
      return;
    }
    try {
      const parsed = JSON.parse(trimmed);
      const rawItems = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed?.items)
          ? parsed.items
          : null;
      if (!rawItems || rawItems.length === 0) {
        setBulkError("JSON 必須為非空陣列（例如 [{ \"name\": \"...\", \"region\": \"...\", \"url\": \"...\", \"max_items\": 20 }]）。");
        return;
      }

      const normalized: RssSourceItem[] = [];
      rawItems.forEach((raw: Record<string, unknown>, idx: number) => {
        const nameStr = typeof raw?.name === "string" ? raw.name.trim() : "";
        if (!nameStr) return;
        const regionStr =
          typeof raw.region === "string" && raw.region.trim()
            ? raw.region.trim()
            : DEFAULT_REGIONS[0];
        const urlVal =
          typeof raw.url === "string" && raw.url.trim() ? raw.url.trim() : null;
        const keywordsVal = Array.isArray(raw.google_keywords)
          ? raw.google_keywords.filter((k): k is string => typeof k === "string" && k.trim().length > 0)
          : null;
        const siteFilterVal =
          typeof raw.site_filter === "string" && raw.site_filter.trim()
            ? raw.site_filter.trim()
            : null;
        if (!urlVal && (!keywordsVal || keywordsVal.length === 0) && !siteFilterVal) {
          return;
        }
        const item: RssSourceItem = {
          id:
            typeof raw.id === "string" && raw.id.trim()
              ? raw.id.trim()
              : `src_${Date.now()}_${idx + 1}`,
          name: nameStr,
          region: regionStr,
          url: urlVal,
          google_keywords: keywordsVal && keywordsVal.length > 0 ? keywordsVal : null,
          site_filter: siteFilterVal,
          max_items: Math.max(1, Math.min(60, Number(raw.max_items) || 15)),
          enabled: typeof raw.enabled === "boolean" ? raw.enabled : true,
          source_type: raw.source_type === "cnyes_api" ? "cnyes_api" : "rss",
          locale: typeof raw.locale === "string" && raw.locale.trim() ? raw.locale.trim() : "en-US",
        };
        normalized.push(item);
      });

      if (normalized.length === 0) {
        setBulkError("未解析出有效來源（每筆至少需包含 name 以及 url / google_keywords / site_filter 之一）。");
        return;
      }

      if (mode === "replace") {
        setSourceList(normalized);
        notify(`已匯入並取代為 ${normalized.length} 個來源，記得點擊「儲存來源設定」寫入雲端！`);
      } else {
        setSourceList((prev) => {
          const existingNames = new Set(prev.map((x) => x.name.toLowerCase()));
          const additions = normalized.filter(
            (x) => !existingNames.has(x.name.toLowerCase())
          );
          notify(`已附加 ${additions.length} 個新來源（略過 ${normalized.length - additions.length} 筆同名），記得點擊「儲存來源設定」！`);
          return [...prev, ...additions];
        });
      }
      setBulkJsonText("");
      setShowBulkImport(false);
    } catch (err) {
      setBulkError(
        `JSON 格式解析失敗：${err instanceof Error ? err.message : String(err)}`
      );
    }
  }

  async function handleExportSourcesJson() {
    const jsonStr = JSON.stringify(sourceList, null, 2);
    try {
      await navigator.clipboard.writeText(jsonStr);
      notify(`已複製 ${sourceList.length} 個來源 JSON 至剪貼簿！`);
    } catch {
      const blob = new Blob([jsonStr], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "rss_sources.json";
      a.click();
      URL.revokeObjectURL(url);
      notify(`已下載 ${sourceList.length} 個來源 JSON 檔案！`);
    }
  }

  return (
    <div className="space-y-4">
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-slate-900 px-4 py-3 text-sm font-medium text-emerald-300 shadow-2xl">
          <CheckCircle2 className="h-4 w-4" />
          {toast}
        </div>
      )}

      {/* Local Gemini API Key Card */}
      <section className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold text-amber-300">
              <KeyRound className="h-4 w-4" />
              隨選重篩專用 Gemini API Key
            </div>
            <p className="mt-1 text-xs text-slate-400">
              每日排程使用 GitHub Secrets 的 Key；網頁「隨選題材探勘」則直接由你的瀏覽器呼叫 Gemini，此 Key 僅存於本機瀏覽器、不會上傳至資料庫。
            </p>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="password"
              value={geminiKey}
              onChange={(e) => setGeminiKey(e.target.value)}
              placeholder="AIzaSy..."
              className="w-60 rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-slate-100 focus:border-amber-400 focus:outline-none"
            />
            <button
              type="button"
              onClick={handleSaveKey}
              className="rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-slate-700"
            >
              儲存於本機
            </button>
          </div>
        </div>
      </section>

      {/* Prompt Studio */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 sm:p-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-amber-400">
              <Sliders className="h-3.5 w-3.5" />
              Prompt & Profile Studio
            </div>
            <h2 className="mt-1 text-lg font-bold text-white">
              AI 篩選指令與多主題管理（修改即時生效，免重跑 CI/CD）
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={selectedId}
              onChange={(e) => handleSelectProfile(e.target.value)}
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100"
            >
              {profiles.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                  {p.id === activeConfig.active_profile_id ? " ★ (每日預設)" : ""}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => void handleCreateProfile()}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-medium text-slate-200 transition hover:bg-slate-700"
            >
              <Plus className="h-3.5 w-3.5" />
              新增 Profile
            </button>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-8">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-400">
                  Profile 名稱
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-amber-400 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-400">
                  Gemini 模型
                </label>
                <select
                  value={modelName}
                  onChange={(e) => setModelName(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-amber-400 focus:outline-none"
                >
                  {AVAILABLE_MODELS.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-400">
                用途說明
              </label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-amber-400 focus:outline-none"
              />
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between">
                <label className="text-xs font-medium text-slate-400">
                  System Instruction (AI 篩選與翻譯指令)
                </label>
                <span className="text-xs text-slate-500">
                  {instruction.length} 字元
                </span>
              </div>
              <textarea
                rows={14}
                value={instruction}
                onChange={(e) => setInstruction(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 p-3.5 font-mono text-xs leading-relaxed text-slate-200 focus:border-amber-400 focus:outline-none"
              />
            </div>

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <input
                type="text"
                value={versionNote}
                onChange={(e) => setVersionNote(e.target.value)}
                placeholder="本次修改備註（選填，將記錄於版本歷史）"
                className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-200 placeholder:text-slate-500"
              />
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={savingProfile}
                  onClick={() => void handleSaveProfile(false)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/15 px-4 py-2 text-xs font-semibold text-amber-300 transition hover:bg-amber-500/25 disabled:opacity-50"
                >
                  <Save className="h-3.5 w-3.5" />
                  僅儲存變更
                </button>
                <button
                  type="button"
                  disabled={savingProfile}
                  onClick={() => void handleSaveProfile(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-4 py-2 text-xs font-semibold text-slate-950 transition hover:bg-amber-400 disabled:opacity-50"
                >
                  <Save className="h-3.5 w-3.5" />
                  儲存並設為每日預設
                </button>
              </div>
            </div>
          </div>

          {/* Version History Sidebar */}
          <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 lg:col-span-4">
            <div className="mb-3 flex items-center gap-2 text-xs font-semibold text-slate-300">
              <History className="h-4 w-4 text-sky-400" />
              Prompt 歷史版本（支援一鍵還原）
            </div>
            <div className="max-h-[420px] space-y-2.5 overflow-y-auto pr-1">
              {(selectedProfile?.versions || []).length === 0 ? (
                <p className="text-xs text-slate-500">
                  儲存一次後即可開始累積歷史版本紀錄。
                </p>
              ) : (
                selectedProfile.versions.map((v) => (
                  <div
                    key={v.version_id}
                    className="rounded-lg border border-slate-800 bg-slate-900/70 p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-slate-200">
                        {v.note}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setInstruction(v.system_instruction);
                          notify("已載入歷史版本內容至編輯器，記得按儲存套用。");
                        }}
                        className="inline-flex items-center gap-1 rounded bg-slate-800 px-2 py-0.5 text-[11px] text-amber-300 hover:bg-slate-700"
                      >
                        <RotateCcw className="h-3 w-3" />
                        還原
                      </button>
                    </div>
                    <p className="mt-1 text-[11px] text-slate-500">
                      {new Date(v.saved_at).toLocaleString("zh-TW")}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </section>

      {/* RSS Sources Manager */}
      <section className="rounded-xl border border-slate-800 bg-slate-900/70 p-4 sm:p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-sky-400">
              <Rss className="h-3.5 w-3.5" />
              RSS Sources Catalog
            </div>
            <h2 className="mt-1 text-lg font-bold text-white">
              新聞來源清單管理（啟用中 {sourceList.filter((s) => s.enabled).length} / {sourceList.length}）
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setBulkError(null);
                setShowBulkImport((v) => !v);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-medium text-slate-200 transition hover:bg-slate-700"
            >
              <Upload className="h-3.5 w-3.5" />
              批次匯入 JSON
            </button>
            <button
              type="button"
              onClick={() => void handleExportSourcesJson()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-medium text-slate-200 transition hover:bg-slate-700"
            >
              <Download className="h-3.5 w-3.5" />
              匯出 JSON
            </button>
            <button
              type="button"
              disabled={savingSources}
              onClick={() => void handleSaveSources()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500 px-4 py-2 text-xs font-semibold text-slate-950 transition hover:bg-sky-400 disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              儲存來源設定
            </button>
          </div>
        </div>

        {/* Bulk JSON Import Panel */}
        {showBulkImport && (
          <div className="mb-4 rounded-xl border border-sky-500/40 bg-slate-950/80 p-3.5">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-sky-300">
                批次貼上新聞來源 JSON 陣列（支援 url / google_keywords / site_filter / source_type / locale / max_items）
              </span>
              <button
                type="button"
                onClick={() => setShowBulkImport(false)}
                className="text-xs text-slate-400 hover:text-slate-200"
              >
                收合
              </button>
            </div>
            <textarea
              rows={8}
              value={bulkJsonText}
              onChange={(e) => setBulkJsonText(e.target.value)}
              placeholder={`[\n  {\n    "name": "BBC World",\n    "region": "全球經濟",\n    "url": "https://feeds.bbci.co.uk/news/world/rss.xml",\n    "max_items": 20\n  }\n]`}
              className="w-full rounded-lg border border-slate-700 bg-slate-900 p-2.5 font-mono text-xs text-slate-100 placeholder:text-slate-600 focus:border-sky-400 focus:outline-none"
            />
            {bulkError && (
              <p className="mt-1.5 text-xs text-rose-400">{bulkError}</p>
            )}
            <div className="mt-2.5 flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => handleBulkImportSources("append")}
                className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-slate-700"
              >
                附加合併（略過同名）
              </button>
              <button
                type="button"
                onClick={() => handleBulkImportSources("replace")}
                className="rounded-lg bg-sky-500 px-3 py-1.5 text-xs font-semibold text-slate-950 transition hover:bg-sky-400"
              >
                覆蓋全部來源
              </button>
            </div>
          </div>
        )}

        {/* Add New Source Row */}
        <div className="mb-4 grid gap-2 rounded-xl border border-slate-800 bg-slate-950/60 p-3 sm:grid-cols-12">
          <input
            type="text"
            value={newSrcName}
            onChange={(e) => setNewSrcName(e.target.value)}
            placeholder="來源名稱（例：Reuters Energy）"
            className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-slate-100 sm:col-span-3"
          />
          <select
            value={newSrcRegion}
            onChange={(e) => setNewSrcRegion(e.target.value)}
            className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-100 sm:col-span-2"
          >
            {DEFAULT_REGIONS.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
          <input
            type="url"
            value={newSrcUrl}
            onChange={(e) => setNewSrcUrl(e.target.value)}
            placeholder="RSS URL（https://...）"
            className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-slate-100 sm:col-span-4"
          />
          <input
            type="number"
            min={1}
            max={50}
            value={newSrcMax}
            onChange={(e) => setNewSrcMax(Number(e.target.value))}
            className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-slate-100 sm:col-span-1"
            title="上限則數"
          />
          <button
            type="button"
            onClick={handleAddSource}
            className="inline-flex items-center justify-center gap-1 rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700 sm:col-span-2"
          >
            <Plus className="h-3.5 w-3.5" />
            新增來源
          </button>
        </div>

        <div className="max-h-[360px] divide-y divide-slate-800/70 overflow-y-auto">
          {sourceList.map((src) => (
            <div
              key={src.id}
              className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs"
            >
              <label className="flex min-w-0 flex-1 items-center gap-3">
                <input
                  type="checkbox"
                  checked={src.enabled}
                  onChange={(e) =>
                    setSourceList((prev) =>
                      prev.map((item) =>
                        item.id === src.id
                          ? { ...item, enabled: e.target.checked }
                          : item
                      )
                    )
                  }
                  className="h-4 w-4 rounded border-slate-600 accent-amber-500"
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span
                      className={`font-medium ${
                        src.enabled ? "text-slate-100" : "text-slate-500 line-through"
                      }`}
                    >
                      {src.name}
                    </span>
                    <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[11px] text-slate-400">
                      {src.region}
                    </span>
                  </div>
                  <p className="truncate text-[11px] text-slate-500 max-w-md">
                    {src.url || `Google Keywords (${src.google_keywords?.length ?? 0})`}
                  </p>
                </div>
              </label>

              <div className="flex items-center gap-2">
                <span className="text-slate-500">上限</span>
                <input
                  type="number"
                  min={1}
                  max={60}
                  value={src.max_items}
                  onChange={(e) =>
                    setSourceList((prev) =>
                      prev.map((item) =>
                        item.id === src.id
                          ? { ...item, max_items: Math.max(1, Number(e.target.value) || 1) }
                          : item
                      )
                    )
                  }
                  className="w-16 rounded border border-slate-700 bg-slate-950 px-2 py-1 text-center text-xs text-slate-200"
                />
                <button
                  type="button"
                  onClick={() =>
                    setSourceList((prev) => prev.filter((item) => item.id !== src.id))
                  }
                  className="rounded p-1 text-slate-500 transition hover:bg-rose-500/10 hover:text-rose-400"
                  title="移除來源"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
