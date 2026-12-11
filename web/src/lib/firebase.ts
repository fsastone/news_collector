import { initializeApp, type FirebaseApp } from "firebase/app";
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
  type Auth,
  type User,
} from "firebase/auth";
import {
  getFirestore,
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  addDoc,
  query,
  orderBy,
  limit,
  type Firestore,
} from "firebase/firestore";
import {
  MOCK_ACTIVE_CONFIG,
  MOCK_BRIEFINGS,
  MOCK_CUSTOM_BRIEFINGS,
  MOCK_PROFILES,
  MOCK_RAW_BUNDLES,
  MOCK_SOURCES,
} from "../mockData";
import type {
  ActiveConfig,
  CustomBriefing,
  DailyBriefing,
  PromptProfile,
  RawArticleBundle,
  RssSourceItem,
} from "../types";

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey && firebaseConfig.projectId
);

let app: FirebaseApp | null = null;
let auth: Auth | null = null;
let db: Firestore | null = null;

if (isFirebaseConfigured) {
  app = initializeApp(firebaseConfig);
  auth = getAuth(app);
  db = getFirestore(app);
}

// --- Auth Helpers ---
export function subscribeAuth(callback: (user: User | null) => void): () => void {
  if (!auth) {
    callback(null);
    return () => {};
  }
  return onAuthStateChanged(auth, callback);
}

export async function loginWithGoogle(): Promise<User | null> {
  if (!auth) return null;
  const provider = new GoogleAuthProvider();
  const result = await signInWithPopup(auth, provider);
  return result.user;
}

export async function logoutUser(): Promise<void> {
  if (!auth) return;
  await signOut(auth);
}

export async function getCurrentUserIdToken(): Promise<string | null> {
  if (!auth?.currentUser) return null;
  return auth.currentUser.getIdToken();
}

// --- Demo In-Memory Store (for local preview without Firebase credentials) ---
let demoConfig: ActiveConfig = { ...MOCK_ACTIVE_CONFIG };
let demoProfiles: PromptProfile[] = MOCK_PROFILES.map((p) => ({
  ...p,
  versions: [...p.versions],
}));
let demoSources: RssSourceItem[] = MOCK_SOURCES.map((s) => ({ ...s }));
let demoCustomBriefings: CustomBriefing[] = [...MOCK_CUSTOM_BRIEFINGS];

// --- Firestore / Demo Data Access ---
export async function fetchRecentBriefings(maxCount = 14): Promise<DailyBriefing[]> {
  if (!db) return MOCK_BRIEFINGS;
  const q = query(
    collection(db, "daily_briefings"),
    orderBy("date", "desc"),
    limit(maxCount)
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => d.data() as DailyBriefing);
}

export async function fetchRawArticlesByDate(dateStr: string): Promise<RawArticleBundle | null> {
  if (!db) return MOCK_RAW_BUNDLES[dateStr] ?? Object.values(MOCK_RAW_BUNDLES)[0] ?? null;
  const snap = await getDoc(doc(db, "raw_articles", dateStr));
  return snap.exists() ? (snap.data() as RawArticleBundle) : null;
}

export async function fetchAvailableRawDates(): Promise<string[]> {
  if (!db) return Object.keys(MOCK_RAW_BUNDLES).sort().reverse();
  const q = query(collection(db, "raw_articles"), orderBy("date", "desc"), limit(14));
  const snap = await getDocs(q);
  return snap.docs.map((d) => d.id);
}

export async function fetchActiveConfig(): Promise<ActiveConfig> {
  if (!db) return { ...demoConfig };
  const snap = await getDoc(doc(db, "settings", "active_config"));
  if (!snap.exists()) return { ...MOCK_ACTIVE_CONFIG };
  return { ...MOCK_ACTIVE_CONFIG, ...(snap.data() as Partial<ActiveConfig>) };
}

export async function saveActiveConfig(config: ActiveConfig): Promise<void> {
  const updated = { ...config, updated_at: new Date().toISOString() };
  if (!db) {
    demoConfig = updated;
    return;
  }
  await setDoc(doc(db, "settings", "active_config"), updated, { merge: true });
}

export async function fetchProfiles(): Promise<PromptProfile[]> {
  if (!db) return demoProfiles.map((p) => ({ ...p }));
  const snap = await getDocs(collection(db, "profiles"));
  if (snap.empty) return [];
  return snap.docs.map((d) => d.data() as PromptProfile);
}

export async function saveProfile(profile: PromptProfile): Promise<void> {
  const updated = { ...profile, updated_at: new Date().toISOString() };
  if (!db) {
    const idx = demoProfiles.findIndex((p) => p.id === updated.id);
    if (idx >= 0) demoProfiles[idx] = updated;
    else demoProfiles.push(updated);
    return;
  }
  await setDoc(doc(db, "profiles", updated.id), updated);
}

export async function fetchSources(): Promise<RssSourceItem[]> {
  if (!db) return demoSources.map((s) => ({ ...s }));
  const snap = await getDoc(doc(db, "sources", "rss_catalog"));
  if (!snap.exists()) return [];
  const data = snap.data() as { items?: RssSourceItem[] };
  return data.items ?? [];
}

export async function saveSources(items: RssSourceItem[]): Promise<void> {
  if (!db) {
    demoSources = items.map((s) => ({ ...s }));
    return;
  }
  await setDoc(doc(db, "sources", "rss_catalog"), {
    items,
    updated_at: new Date().toISOString(),
  });
}

export async function fetchCustomBriefings(): Promise<CustomBriefing[]> {
  if (!db) return [...demoCustomBriefings];
  const q = query(
    collection(db, "custom_briefings"),
    orderBy("created_at", "desc"),
    limit(20)
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CustomBriefing, "id">) }));
}

export async function saveCustomBriefing(
  briefing: Omit<CustomBriefing, "id">
): Promise<CustomBriefing> {
  if (!db) {
    const created: CustomBriefing = {
      id: `custom_${Date.now()}`,
      ...briefing,
    };
    demoCustomBriefings = [created, ...demoCustomBriefings];
    return created;
  }
  const ref = await addDoc(collection(db, "custom_briefings"), briefing);
  return { id: ref.id, ...briefing };
}
