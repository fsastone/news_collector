import json
import os
from dataclasses import asdict
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional

from config.settings import MODEL_NAME
from config.sources import NewsSource, REGION_ORDER, SOURCE_CONFIG
from modules.ai_processor import DEFAULT_SYSTEM_INSTRUCTION

TW_TZ = timezone(timedelta(hours=8))
DEFAULT_PROFILE_ID = "petrochem_default"
DEFAULT_RETENTION_DAYS = 14
MAX_FIRESTORE_DOC_BYTES = 880_000  # 保守留裕度於 Firestore 單文件 1 MiB 上限內


def _now_iso() -> str:
    return datetime.now(TW_TZ).isoformat()


def _compact_raw_articles(raw_news: List[Dict[str, Any]], max_bytes: int = MAX_FIRESTORE_DOC_BYTES) -> List[Dict[str, Any]]:
    """
    精簡原始新聞欄位並確保總序列化大小低於 Firestore 單文件 1 MiB 上限。
    若筆數過多或內容過長，會逐步縮減 content 截斷長度。
    """
    for content_limit in (450, 260, 140, 60, 0):
        compacted = []
        for idx, item in enumerate(raw_news):
            compacted.append({
                "id": idx,
                "title": (item.get("title") or "")[:240],
                "url": item.get("url") or "",
                "content": (item.get("content") or "")[:content_limit] if content_limit > 0 else "",
                "published_utc": item.get("published_utc") or "",
                "published_gmt8_str": item.get("published_gmt8_str") or "",
                "region": item.get("region") or "其他",
                "source_name": item.get("source_name") or "",
            })
        encoded_size = len(json.dumps(compacted, ensure_ascii=False).encode("utf-8"))
        if encoded_size <= max_bytes:
            return compacted
    return compacted


def _build_default_sources_payload() -> List[Dict[str, Any]]:
    items = []
    for idx, src in enumerate(SOURCE_CONFIG):
        data = asdict(src)
        data["id"] = f"src_{idx + 1:03d}"
        data["enabled"] = True
        items.append(data)
    return items


def _build_default_profile_payload() -> Dict[str, Any]:
    now = _now_iso()
    return {
        "id": DEFAULT_PROFILE_ID,
        "name": "全球財經與市場情報（預設）",
        "description": "針對全球總體經濟、能源與大宗商品、貿易政策與供應鏈事件的高信噪比每日情報篩選。",
        "system_instruction": DEFAULT_SYSTEM_INSTRUCTION.strip(),
        "region_order": list(REGION_ORDER),
        "min_score": 4,
        "model_name": MODEL_NAME,
        "updated_at": now,
        "versions": [
            {
                "version_id": "v1_initial",
                "saved_at": now,
                "note": "由程式碼預設 Prompt 初始化匯入",
                "system_instruction": DEFAULT_SYSTEM_INSTRUCTION.strip(),
            }
        ],
    }


def _build_default_config_payload() -> Dict[str, Any]:
    return {
        "active_profile_id": DEFAULT_PROFILE_ID,
        "model_name": MODEL_NAME,
        "retention_days": DEFAULT_RETENTION_DAYS,
        "web_app_url": os.getenv("WEB_APP_URL", ""),
        "updated_at": _now_iso(),
    }


class StorageClient:
    """
    資料持久化抽象層：
    - 若環境中設有 FIREBASE_SERVICE_ACCOUNT_JSON 或 GOOGLE_APPLICATION_CREDENTIALS，
      自動啟用 Firebase Firestore 雲端讀寫。
    - 否則自動退回本地 data/ JSON 儲存（Local Fallback），確保離線與單元測試皆可順利運作。
    """

    def __init__(self, data_dir: str = "data", db_client: Any = None):
        self.data_dir = data_dir
        self._db = db_client
        if self._db is None:
            self._init_firestore()

    @property
    def is_cloud_enabled(self) -> bool:
        return self._db is not None

    def _init_firestore(self) -> None:
        sa_json = os.getenv("FIREBASE_SERVICE_ACCOUNT_JSON", "").strip()
        cred_path = os.getenv("GOOGLE_APPLICATION_CREDENTIALS", "").strip()
        if not sa_json and not cred_path:
            print("ℹ️ 未設定 Firebase 憑證，StorageClient 將使用本地 JSON Fallback 模式。")
            return

        try:
            import firebase_admin
            from firebase_admin import credentials, firestore

            if not firebase_admin._apps:
                if sa_json:
                    if sa_json.startswith("{"):
                        cred = credentials.Certificate(json.loads(sa_json))
                    else:
                        cred = credentials.Certificate(sa_json)
                else:
                    cred = credentials.Certificate(cred_path)
                firebase_admin.initialize_app(cred)

            self._db = firestore.client()
            print("☁️ 已成功連線至 Firebase Firestore。")
        except Exception as e:
            print(f"⚠️ Firestore 初始化失敗，將退回本地模式: {e}")
            self._db = None

    def _ensure_local_dir(self, subdir: str = "") -> str:
        target = os.path.join(self.data_dir, subdir) if subdir else self.data_dir
        os.makedirs(target, exist_ok=True)
        return target

    # ------------------------------------------------------------------
    # 初始化同步預設 Prompt 與 RSS 來源
    # ------------------------------------------------------------------
    def sync_defaults(self, force: bool = False) -> Dict[str, bool]:
        """確保 Firestore (或本地) 具備預設設定、預設 Profile 與 RSS 來源清單。"""
        results = {"config": False, "profile": False, "sources": False}
        default_cfg = _build_default_config_payload()
        default_profile = _build_default_profile_payload()
        default_sources = {"items": _build_default_sources_payload(), "updated_at": _now_iso()}

        if self.is_cloud_enabled:
            cfg_ref = self._db.collection("settings").document("active_config")
            if force or not cfg_ref.get().exists:
                cfg_ref.set(default_cfg)
                results["config"] = True

            prof_ref = self._db.collection("profiles").document(DEFAULT_PROFILE_ID)
            if force or not prof_ref.get().exists:
                prof_ref.set(default_profile)
                results["profile"] = True

            src_ref = self._db.collection("sources").document("rss_catalog")
            if force or not src_ref.get().exists:
                src_ref.set(default_sources)
                results["sources"] = True
        else:
            base = self._ensure_local_dir("store")
            for key, filename, payload in (
                ("config", "active_config.json", default_cfg),
                ("profile", f"profile_{DEFAULT_PROFILE_ID}.json", default_profile),
                ("sources", "rss_catalog.json", default_sources),
            ):
                path = os.path.join(base, filename)
                if force or not os.path.exists(path):
                    with open(path, "w", encoding="utf-8") as f:
                        json.dump(payload, f, ensure_ascii=False, indent=2)
                    results[key] = True

        return results

    # ------------------------------------------------------------------
    # 讀取動態設定、Prompt Profile 與 RSS 來源
    # ------------------------------------------------------------------
    def load_active_config(self) -> Dict[str, Any]:
        default_cfg = _build_default_config_payload()
        if self.is_cloud_enabled:
            doc = self._db.collection("settings").document("active_config").get()
            if doc.exists:
                data = doc.to_dict() or {}
                return {**default_cfg, **data}
            self.sync_defaults(force=False)
            return default_cfg

        path = os.path.join(self.data_dir, "store", "active_config.json")
        if os.path.exists(path):
            with open(path, "r", encoding="utf-8") as f:
                return {**default_cfg, **json.load(f)}
        return default_cfg

    def load_active_profile(self) -> Dict[str, Any]:
        cfg = self.load_active_config()
        profile_id = cfg.get("active_profile_id") or DEFAULT_PROFILE_ID
        fallback = _build_default_profile_payload()

        if self.is_cloud_enabled:
            doc = self._db.collection("profiles").document(profile_id).get()
            if doc.exists:
                data = doc.to_dict() or {}
                if not data.get("model_name"):
                    data["model_name"] = cfg.get("model_name") or MODEL_NAME
                return {**fallback, **data}
            self.sync_defaults(force=False)
            return fallback

        path = os.path.join(self.data_dir, "store", f"profile_{profile_id}.json")
        if os.path.exists(path):
            with open(path, "r", encoding="utf-8") as f:
                data = json.load(f)
                return {**fallback, **data}
        return fallback

    def load_sources(self) -> List[NewsSource]:
        raw_items: Optional[List[Dict[str, Any]]] = None

        if self.is_cloud_enabled:
            doc = self._db.collection("sources").document("rss_catalog").get()
            if doc.exists:
                raw_items = (doc.to_dict() or {}).get("items", [])
            else:
                self.sync_defaults(force=False)
        else:
            path = os.path.join(self.data_dir, "store", "rss_catalog.json")
            if os.path.exists(path):
                with open(path, "r", encoding="utf-8") as f:
                    raw_items = json.load(f).get("items", [])

        if raw_items is None:
            return list(SOURCE_CONFIG)

        sources: List[NewsSource] = []
        for item in raw_items:
            if not item.get("enabled", True):
                continue
            sources.append(
                NewsSource(
                    name=item["name"],
                    region=item.get("region", "全球經濟"),
                    url=item.get("url") or None,
                    google_keywords=item.get("google_keywords") or None,
                    site_filter=item.get("site_filter") or None,
                    max_items=int(item.get("max_items", 10)),
                    source_type=item.get("source_type", "rss"),
                    locale=item.get("locale", "en-US"),
                )
            )
        return sources

    # ------------------------------------------------------------------
    # 讀寫每日全量原始新聞與精選日報 + 自動過期清理
    # ------------------------------------------------------------------
    def load_raw_articles(self, date_str: str) -> Optional[Dict[str, Any]]:
        if self.is_cloud_enabled:
            doc = self._db.collection("raw_articles").document(date_str).get()
            return doc.to_dict() if doc.exists else None

        path = os.path.join(self.data_dir, "raw_articles", f"{date_str}.json")
        if os.path.exists(path):
            with open(path, "r", encoding="utf-8") as f:
                return json.load(f)
        return None

    def load_daily_briefing(self, date_str: str) -> Optional[Dict[str, Any]]:
        if self.is_cloud_enabled:
            doc = self._db.collection("daily_briefings").document(date_str).get()
            return doc.to_dict() if doc.exists else None

        path = os.path.join(self.data_dir, "daily_briefings", f"{date_str}.json")
        if os.path.exists(path):
            with open(path, "r", encoding="utf-8") as f:
                return json.load(f)
        return None

    def save_raw_articles(self, date_str: str, raw_news: List[Dict[str, Any]]) -> Dict[str, Any]:
        compacted = _compact_raw_articles(raw_news)
        payload = {
            "date": date_str,
            "fetched_at": _now_iso(),
            "total_count": len(compacted),
            "articles": compacted,
        }

        if self.is_cloud_enabled:
            self._db.collection("raw_articles").document(date_str).set(payload)
            print(f"☁️ 已保存 {len(compacted)} 則原始新聞至 Firestore: raw_articles/{date_str}")
        else:
            target_dir = self._ensure_local_dir("raw_articles")
            path = os.path.join(target_dir, f"{date_str}.json")
            with open(path, "w", encoding="utf-8") as f:
                json.dump(payload, f, ensure_ascii=False, indent=2)
            print(f"💾 已保存 {len(compacted)} 則原始新聞至本地: {path}")

        return payload

    def save_daily_briefing(
        self,
        date_str: str,
        processed_data: List[Dict[str, Any]],
        stats_msg: str,
        profile_id: str = DEFAULT_PROFILE_ID,
        model_name: str = MODEL_NAME,
        raw_total_count: int = 0,
    ) -> Dict[str, Any]:
        payload = {
            "date": date_str,
            "generated_at": _now_iso(),
            "profile_id": profile_id,
            "model_name": model_name,
            "stats": stats_msg,
            "raw_total_count": raw_total_count,
            "selected_count": len(processed_data),
            "items": processed_data,
        }

        if self.is_cloud_enabled:
            self._db.collection("daily_briefings").document(date_str).set(payload)
            print(f"☁️ 已保存 {len(processed_data)} 則精選日報至 Firestore: daily_briefings/{date_str}")
        else:
            target_dir = self._ensure_local_dir("daily_briefings")
            path = os.path.join(target_dir, f"{date_str}.json")
            with open(path, "w", encoding="utf-8") as f:
                json.dump(payload, f, ensure_ascii=False, indent=2)
            print(f"💾 已保存 {len(processed_data)} 則精選日報至本地: {path}")

        return payload

    def cleanup_old_raw_articles(self, retention_days: int = DEFAULT_RETENTION_DAYS, reference_date: Optional[str] = None) -> List[str]:
        """刪除超過 retention_days 的舊 raw_articles，控制資料庫空間在免費額度內。"""
        if reference_date:
            ref_dt = datetime.strptime(reference_date, "%Y-%m-%d")
        else:
            ref_dt = datetime.now(TW_TZ).replace(tzinfo=None)

        cutoff_str = (ref_dt - timedelta(days=retention_days)).strftime("%Y-%m-%d")
        deleted: List[str] = []

        if self.is_cloud_enabled:
            docs = self._db.collection("raw_articles").stream()
            for doc in docs:
                if doc.id < cutoff_str:
                    doc.reference.delete()
                    deleted.append(doc.id)
        else:
            target_dir = os.path.join(self.data_dir, "raw_articles")
            if os.path.isdir(target_dir):
                for fname in os.listdir(target_dir):
                    if not fname.endswith(".json"):
                        continue
                    doc_date = fname[:-5]
                    if doc_date < cutoff_str:
                        os.remove(os.path.join(target_dir, fname))
                        deleted.append(doc_date)

        if deleted:
            print(f"🧹 已清理 {len(deleted)} 筆過期原始新聞 (早於 {cutoff_str}): {', '.join(sorted(deleted))}")
        return sorted(deleted)
