import { getApp, getApps, initializeApp, type FirebaseApp } from "firebase/app";
import {
  createUserWithEmailAndPassword,
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  type Auth,
  type User,
} from "firebase/auth";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  setDoc,
  type Firestore,
} from "firebase/firestore";
import type {
  Commitment,
  DisciplineProfile,
  EmergencyLog,
  ModeratorPersona,
  OperationMode,
  ReportSubmission,
  UnlockStrategy,
  VaultAppItem,
} from "@/types/discipline";
import { isAdminEmail } from "@/lib/admin";

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY?.trim() || "",
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN?.trim() || "",
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID?.trim() || "",
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET?.trim() || "",
  messagingSenderId:
    process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID?.trim() || "",
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID?.trim() || "",
};

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey &&
    firebaseConfig.authDomain &&
    firebaseConfig.projectId &&
    firebaseConfig.appId
);

let cachedApp: FirebaseApp | null = null;
let cachedAuth: Auth | null = null;
let cachedDb: Firestore | null = null;

export function getFirebaseServices(): {
  app: FirebaseApp;
  auth: Auth;
  db: Firestore;
} | null {
  if (!isFirebaseConfigured) return null;
  try {
    if (!cachedApp) {
      cachedApp = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
    }
    if (!cachedAuth) {
      cachedAuth = getAuth(cachedApp);
    }
    if (!cachedDb) {
      cachedDb = getFirestore(cachedApp);
    }
    return { app: cachedApp, auth: cachedAuth, db: cachedDb };
  } catch {
    return null;
  }
}

export interface CloudUserVaultData {
  uid: string;
  email?: string | null;
  displayName?: string | null;
  syncToken: string;
  status: "LOCKED" | "UNLOCKED";
  unlockStrategy: UnlockStrategy;
  persona: ModeratorPersona;
  operationMode: OperationMode;
  parentPin: string;
  timeBankMinutes: number;
  debtMinutes: number;
  unlockUntilMs: number | null;
  isEmergencyUnlock: boolean;
  vaultApps: VaultAppItem[];
  commitments: Commitment[];
  reports: ReportSubmission[];
  emergencyLogs: EmergencyLog[];
  plan?: "free" | "pro";
  tier?: "free" | "pro";
  role?: "admin" | "user";
  dailyAiLimit?: number;
  aiUsageCount?: number;
  streakDays?: number;
  updatedAt: string;
}

export interface SystemBroadcastConfig {
  enabled: boolean;
  bannerEnabled?: boolean;
  message: string;
  bannerText?: string;
  tone: "info" | "celebrate" | "warning";
  freeDailyAiLimit?: number;
  proDailyAiLimit?: number;
  updatedAt?: string;
  updatedBy?: string;
}

export async function signInWithGooglePopup(): Promise<User> {
  const services = getFirebaseServices();
  if (!services) {
    throw new Error(
      "Chưa cấu hình Firebase trong .env.local. Vui lòng điền các biến NEXT_PUBLIC_FIREBASE_*."
    );
  }
  const provider = new GoogleAuthProvider();
  const cred = await signInWithPopup(services.auth, provider);
  return cred.user;
}

export interface GoogleCalendarEventItem {
  id: string;
  summary: string;
  startIso: string;
  endIso: string;
  startLabel: string;
  endLabel: string;
  dateLabel?: string;
  durationMinutes: number;
  isAllDay: boolean;
}

const GCAL_TOKEN_KEY = "thamie_gcal_access_token";
const GCAL_TOKEN_EXP_KEY = "thamie_gcal_token_exp";
const GOOGLE_CALENDAR_CLIENT_ID =
  process.env.NEXT_PUBLIC_GOOGLE_CALENDAR_CLIENT_ID?.trim() || "";

interface GisTokenResponse {
  access_token?: string;
  expires_in?: number;
  error?: string;
  error_description?: string;
}

interface GisWindow {
  google?: {
    accounts?: {
      oauth2?: {
        initTokenClient: (config: {
          client_id: string;
          scope: string;
          callback: (resp: GisTokenResponse) => void;
          error_callback?: (err: { type?: string }) => void;
        }) => { requestAccessToken: (override?: { prompt?: string }) => void };
      };
    };
  };
}

function loadGisScript(): Promise<void> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined") {
      reject(new Error("Chỉ hỗ trợ kết nối Google Lịch trên trình duyệt."));
      return;
    }
    const gWin = window as unknown as GisWindow;
    if (gWin.google?.accounts?.oauth2) {
      resolve();
      return;
    }
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://accounts.google.com/gsi/client"]'
    );
    if (existing) {
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener(
        "error",
        () => reject(new Error("Không tải được thư viện Google Identity Services.")),
        { once: true }
      );
      return;
    }
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () =>
      reject(new Error("Không tải được thư viện Google Identity Services."));
    document.head.appendChild(script);
  });
}

async function requestCalendarTokenViaGis(
  clientId: string,
  forceConsent: boolean
): Promise<string> {
  await loadGisScript();
  const gWin = window as unknown as GisWindow;
  const oauth2 = gWin.google?.accounts?.oauth2;
  if (!oauth2) {
    throw new Error("Google Identity Services chưa sẵn sàng, hãy thử lại.");
  }

  return new Promise<string>((resolve, reject) => {
    const client = oauth2.initTokenClient({
      client_id: clientId,
      scope: "https://www.googleapis.com/auth/calendar.readonly",
      callback: (resp) => {
        if (resp.error || !resp.access_token) {
          reject(
            new Error(
              resp.error === "access_denied"
                ? "Bạn chưa cấp quyền xem Google Lịch. Hãy bấm Thử lại và chọn Cho phép."
                : "Không lấy được quyền đọc Google Lịch. Vui lòng thử lại."
            )
          );
          return;
        }
        const ttlMs = Math.max(60, Number(resp.expires_in || 3000) - 120) * 1000;
        window.sessionStorage.setItem(GCAL_TOKEN_KEY, resp.access_token);
        window.sessionStorage.setItem(
          GCAL_TOKEN_EXP_KEY,
          String(Date.now() + ttlMs)
        );
        resolve(resp.access_token);
      },
      error_callback: (err) => {
        if (err?.type === "popup_closed") {
          reject(new Error("Bạn đã đóng cửa sổ cấp quyền Google Lịch."));
        } else if (err?.type === "popup_failed_to_open") {
          reject(
            new Error(
              "Trình duyệt đang chặn cửa sổ bật lên — hãy cho phép popup rồi thử lại."
            )
          );
        } else {
          reject(new Error("Không thể mở cửa sổ kết nối Google Lịch."));
        }
      },
    });
    client.requestAccessToken({ prompt: forceConsent ? "consent" : "" });
  });
}

export async function requestGoogleCalendarAccessToken(
  forceRefresh = false
): Promise<string> {
  if (typeof window !== "undefined" && !forceRefresh) {
    const cachedToken = window.sessionStorage.getItem(GCAL_TOKEN_KEY);
    const cachedExp = Number(
      window.sessionStorage.getItem(GCAL_TOKEN_EXP_KEY) || "0"
    );
    if (cachedToken && cachedExp > Date.now() + 60 * 1000) {
      return cachedToken;
    }
  }

  // Dedicated Google Calendar OAuth 2.0 Web Client ID (GIS) — completely isolated from Firebase Auth
  if (GOOGLE_CALENDAR_CLIENT_ID) {
    return requestCalendarTokenViaGis(GOOGLE_CALENDAR_CLIENT_ID, forceRefresh);
  }

  throw new Error(
    "Chưa cấu hình NEXT_PUBLIC_GOOGLE_CALENDAR_CLIENT_ID — hãy dùng tab 'Dán link lịch (.ics)' ngay bên cạnh nhé!"
  );
}

function formatTimeVN(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "00:00";
  return new Intl.DateTimeFormat("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(d);
}

export async function fetchTodayGoogleCalendarEvents(
  forceReauth = false
): Promise<GoogleCalendarEventItem[]> {
  let token = await requestGoogleCalendarAccessToken(forceReauth);

  const todayVN = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());

  const timeMin = `${todayVN}T00:00:00+07:00`;
  const timeMax = `${todayVN}T23:59:59+07:00`;
  const endpoint = `https://www.googleapis.com/calendar/v3/calendars/primary/events?timeMin=${encodeURIComponent(
    timeMin
  )}&timeMax=${encodeURIComponent(
    timeMax
  )}&singleEvents=true&orderBy=startTime`;

  let res = await fetch(endpoint, {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (res.status === 401 && !forceReauth) {
    if (typeof window !== "undefined") {
      window.sessionStorage.removeItem(GCAL_TOKEN_KEY);
      window.sessionStorage.removeItem(GCAL_TOKEN_EXP_KEY);
    }
    token = await requestGoogleCalendarAccessToken(true);
    res = await fetch(endpoint, {
      headers: { Authorization: `Bearer ${token}` },
    });
  }

  if (!res.ok) {
    if (res.status === 403) {
      throw new Error(
        "Chưa bật Google Calendar API hoặc bạn chưa cấp quyền xem lịch — hãy bấm Thử lại và chọn Cho phép."
      );
    }
    throw new Error(
      "Không tải được sự kiện Google Lịch hôm nay. Vui lòng thử lại sau."
    );
  }

  const data = (await res.json()) as {
    items?: Array<{
      id?: string;
      summary?: string;
      status?: string;
      start?: { dateTime?: string; date?: string };
      end?: { dateTime?: string; date?: string };
    }>;
  };

  const items = Array.isArray(data.items) ? data.items : [];
  return items
    .filter(
      (item) =>
        item.status !== "cancelled" && (item.start?.dateTime || item.start?.date)
    )
    .map((item, idx) => {
      const isAllDay = Boolean(!item.start?.dateTime && item.start?.date);
      const startIso =
        item.start?.dateTime || `${item.start?.date || todayVN}T08:00:00+07:00`;
      const endIso =
        item.end?.dateTime || `${item.start?.date || todayVN}T22:00:00+07:00`;
      const startMs = Date.parse(startIso);
      const endMs = Date.parse(endIso);
      const durationMinutes =
        !Number.isNaN(startMs) && !Number.isNaN(endMs) && endMs > startMs
          ? Math.max(5, Math.round((endMs - startMs) / 60000))
          : 60;

      return {
        id: item.id || `gcal-${idx}`,
        summary: (item.summary || "Sự kiện không tiêu đề").trim(),
        startIso,
        endIso,
        startLabel: isAllDay ? "Cả ngày" : formatTimeVN(startIso),
        endLabel: isAllDay ? "" : formatTimeVN(endIso),
        durationMinutes,
        isAllDay,
      };
    });
}

export async function signInWithEmail(
  email: string,
  password: string
): Promise<User> {
  const services = getFirebaseServices();
  if (!services) {
    throw new Error(
      "Chưa cấu hình Firebase trong .env.local. Vui lòng điền các biến NEXT_PUBLIC_FIREBASE_*."
    );
  }
  const cred = await signInWithEmailAndPassword(services.auth, email, password);
  return cred.user;
}

export async function signUpWithEmail(
  email: string,
  password: string
): Promise<User> {
  const services = getFirebaseServices();
  if (!services) {
    throw new Error(
      "Chưa cấu hình Firebase trong .env.local. Vui lòng điền các biến NEXT_PUBLIC_FIREBASE_*."
    );
  }
  const cred = await createUserWithEmailAndPassword(
    services.auth,
    email,
    password
  );
  return cred.user;
}

export async function signOutFirebase(): Promise<void> {
  const services = getFirebaseServices();
  if (!services) return;
  await signOut(services.auth);
}

/**
 * Auto-Bootstrap Firestore cho Admin (`thamgiaovien2k4@gmail.com`):
 * Ngay lần đầu Admin đăng nhập, tự kiểm tra và khởi tạo `system_config/global`
 * cùng `role: "admin"`, `tier: "pro"` cho chính tài khoản đó nếu chưa tồn tại.
 */
export async function autoBootstrapAdminFirestore(user: User): Promise<void> {
  if (!isAdminEmail(user.email)) return;
  const services = getFirebaseServices();
  if (!services) return;

  try {
    const now = new Date().toISOString();

    // 1. Khởi tạo `system_config/global` nếu chưa tồn tại
    const configRef = doc(services.db, "system_config", "global");
    const configSnap = await getDoc(configRef);
    if (!configSnap.exists()) {
      await setDoc(
        configRef,
        {
          bannerEnabled: false,
          bannerText: "",
          enabled: false,
          message: "",
          tone: "info",
          freeDailyAiLimit: 5,
          proDailyAiLimit: 100,
          updatedAt: now,
          updatedBy: user.email || "thamgiaovien2k4@gmail.com",
        },
        { merge: true }
      );
    }

    // 2. Đảm bảo tài khoản Admin có `role: "admin"` và `tier: "pro"` trong `users/{uid}`
    const userRef = doc(services.db, "users", user.uid);
    const userSnap = await getDoc(userRef);
    const existing = userSnap.exists()
      ? (userSnap.data() as Partial<CloudUserVaultData>)
      : null;

    if (!existing || existing.role !== "admin" || existing.tier !== "pro") {
      await setDoc(
        userRef,
        {
          uid: user.uid,
          email: user.email || null,
          displayName: user.displayName || "Admin Thamie",
          role: "admin",
          tier: "pro",
          plan: "pro",
          dailyAiLimit: 999,
          updatedAt: now,
        },
        { merge: true }
      );
    }
  } catch {
    // Gracefully ignore if Firestore rules or network are not ready yet
  }
}

export function subscribeAuthState(
  callback: (user: User | null) => void
): () => void {
  const services = getFirebaseServices();
  if (!services) {
    callback(null);
    return () => {};
  }
  return onAuthStateChanged(services.auth, (user) => {
    if (user && isAdminEmail(user.email)) {
      autoBootstrapAdminFirestore(user).catch(() => {});
    }
    callback(user);
  });
}

export async function loadUserVaultFromCloud(
  uid: string
): Promise<CloudUserVaultData | null> {
  const services = getFirebaseServices();
  if (!services) return null;
  try {
    const snap = await getDoc(doc(services.db, "users", uid));
    if (!snap.exists()) return null;
    return snap.data() as CloudUserVaultData;
  } catch {
    return null;
  }
}

/**
 * Lưu toàn bộ dữ liệu Két Sắt lên Firestore theo `uid`
 * VÀ ghi bản tra cứu nhanh theo `syncToken` tại collection `sync_tokens`
 * để API /api/v1/status & /api/v1/health-sync truy vấn tức thì.
 */
export async function saveUserVaultToCloud(
  uid: string,
  data: CloudUserVaultData
): Promise<void> {
  const services = getFirebaseServices();
  if (!services) return;
  try {
    // Keep at most 15 latest reports so Firestore document stays well under 1MB free limit
    const trimmedData: CloudUserVaultData = {
      ...data,
      reports: data.reports.slice(0, 15),
      emergencyLogs: data.emergencyLogs.slice(0, 20),
    };

    await setDoc(doc(services.db, "users", uid), trimmedData, { merge: true });

    if (trimmedData.syncToken) {
      await setDoc(
        doc(services.db, "sync_tokens", trimmedData.syncToken),
        {
          uid,
          token: trimmedData.syncToken,
          status: trimmedData.status,
          unlockStrategy: trimmedData.unlockStrategy,
          persona: trimmedData.persona,
          timeBankMinutes: trimmedData.timeBankMinutes,
          debtMinutes: trimmedData.debtMinutes,
          unlockUntilMs: trimmedData.unlockUntilMs,
          isEmergencyUnlock: trimmedData.isEmergencyUnlock,
          commitments: trimmedData.commitments,
          emergencyLogs: trimmedData.emergencyLogs,
          updatedAt: trimmedData.updatedAt,
        },
        { merge: true }
      );
    }
  } catch {
    // Gracefully ignore Firestore rules/network errors without crashing the app
  }
}

/**
 * Admin: Đọc danh sách toàn bộ người dùng từ collection `users` trên Firestore.
 */
export async function fetchAllUsersForAdmin(): Promise<CloudUserVaultData[]> {
  const services = getFirebaseServices();
  if (!services) return [];
  const snap = await getDocs(collection(services.db, "users"));
  return snap.docs.map((d) => ({
    ...(d.data() as CloudUserVaultData),
    uid: d.id,
  }));
}

/**
 * Admin: Cập nhật gói Free/Pro hoặc giới hạn lượt gọi AI mỗi ngày cho 1 user.
 */
export async function updateUserAdminSettings(
  uid: string,
  patch: { plan?: "free" | "pro"; dailyAiLimit?: number }
): Promise<void> {
  const services = getFirebaseServices();
  if (!services) return;
  await setDoc(
    doc(services.db, "users", uid),
    {
      ...patch,
      updatedAt: new Date().toISOString(),
    },
    { merge: true }
  );
}

/**
 * Đọc Thông báo Hệ thống (System Broadcast Banner) tại `system_config/global`.
 */
export async function loadSystemBroadcast(): Promise<SystemBroadcastConfig | null> {
  const services = getFirebaseServices();
  if (!services) return null;
  try {
    const snap = await getDoc(doc(services.db, "system_config", "global"));
    if (!snap.exists()) return null;
    const data = snap.data() as Partial<SystemBroadcastConfig>;
    return {
      enabled: Boolean(data.enabled ?? data.bannerEnabled),
      bannerEnabled: Boolean(data.bannerEnabled ?? data.enabled),
      message:
        typeof data.message === "string"
          ? data.message
          : typeof data.bannerText === "string"
          ? data.bannerText
          : "",
      bannerText:
        typeof data.bannerText === "string"
          ? data.bannerText
          : typeof data.message === "string"
          ? data.message
          : "",
      tone:
        data.tone === "celebrate" || data.tone === "warning"
          ? data.tone
          : "info",
      freeDailyAiLimit:
        typeof data.freeDailyAiLimit === "number" ? data.freeDailyAiLimit : 5,
      proDailyAiLimit:
        typeof data.proDailyAiLimit === "number" ? data.proDailyAiLimit : 100,
      updatedAt: data.updatedAt,
      updatedBy: data.updatedBy,
    };
  } catch {
    return null;
  }
}

/**
 * Admin: Lưu Thông báo Hệ thống vào `system_config/global`.
 */
export async function saveSystemBroadcast(
  config: SystemBroadcastConfig
): Promise<void> {
  const services = getFirebaseServices();
  if (!services) {
    throw new Error("Chưa cấu hình Firebase trong .env.local.");
  }
  await setDoc(
    doc(services.db, "system_config", "global"),
    {
      ...config,
      bannerEnabled: config.enabled,
      bannerText: config.message,
      updatedAt: new Date().toISOString(),
    },
    { merge: true }
  );
}

export const DEFAULT_BLOCKED_TARGETS = [
  "facebook.com",
  "tiktok.com",
  "youtube.com",
  "instagram.com",
];

/**
 * Băm mã PIN 6 số của Phụ huynh bằng SHA-256 (Web Crypto API) để lưu an toàn lên Firestore.
 */
export async function hashParentPin(pin: string): Promise<string> {
  const clean = pin.trim();
  if (typeof window !== "undefined" && window.crypto?.subtle) {
    const encoded = new TextEncoder().encode(`thamie_pin_v1:${clean}`);
    const digest = await window.crypto.subtle.digest("SHA-256", encoded);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }
  return `pin_${clean.length}_${btoa(clean)}`;
}

/**
 * Đọc Hồ sơ Kỷ luật từ Firestore collection `discipline_profiles/{email}`.
 */
export async function loadDisciplineProfile(
  emailRaw: string
): Promise<DisciplineProfile | null> {
  const email = emailRaw.trim().toLowerCase();
  if (!email) return null;
  const services = getFirebaseServices();
  if (!services) return null;
  try {
    const snap = await getDoc(doc(services.db, "discipline_profiles", email));
    if (!snap.exists()) return null;
    return snap.data() as DisciplineProfile;
  } catch {
    return null;
  }
}

/**
 * Lưu Hồ sơ Kỷ luật lên Firestore collection `discipline_profiles/{email}`.
 */
export async function saveDisciplineProfile(
  emailRaw: string,
  profile: DisciplineProfile
): Promise<void> {
  const email = emailRaw.trim().toLowerCase();
  if (!email) return;
  const services = getFirebaseServices();
  if (!services) return;
  try {
    await setDoc(
      doc(services.db, "discipline_profiles", email),
      {
        ...profile,
        email,
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    );
  } catch {
    // Gracefully ignore network/rule errors
  }
}

/**
 * Ghi `activeReward = { target, expiresAt }` lên Firestore `discipline_states/{email}`
 * để các thiết bị / Chrome Extension tự động tạm mở khóa đúng phần thưởng trong đúng số phút.
 */
export async function saveActiveRewardToCloud(
  emailRaw: string,
  activeReward: { target: string; title: string; expiresAt: number } | null
): Promise<void> {
  const email = emailRaw.trim().toLowerCase();
  if (!email) return;
  const services = getFirebaseServices();
  if (!services) return;
  try {
    await setDoc(
      doc(services.db, "discipline_states", email),
      {
        email,
        activeReward,
        rewardUnlockUntil: activeReward ? activeReward.expiresAt : null,
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    );
  } catch {
    // Gracefully ignore network/rule errors
  }
}

/**
 * Hub-and-Spoke Client Upsert: Ghi trực tiếp cam kết từ trang /connect vào Firestore
 * collection `commitments` và đảm bảo `discipline_states/{email}` đã khởi tạo.
 */
export async function upsertHubCommitmentFromClient(input: {
  email: string;
  source: string;
  taskId: string;
  title: string;
  dueDate: string;
  returnUrl: string;
  rewardMinutes: number;
  rewardLabel?: string;
  status?: "pending" | "locked_pending";
  lockedAt?: number;
  calendarEventId?: string;
  scheduledStart?: string;
  scheduledEnd?: string;
  durationMinutes?: number;
}): Promise<{ id: string }> {
  const email = input.email.trim().toLowerCase();
  const safe = (s: string) =>
    s
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9._-]+/g, "_")
      .slice(0, 60);
  const docId = `${safe(email)}__${safe(input.source || "tu_tao")}__${safe(
    input.taskId || "task"
  )}`;
  const nowIso = new Date().toISOString();

  const services = getFirebaseServices();
  if (services) {
    await setDoc(
      doc(services.db, "commitments", docId),
      {
        id: docId,
        email,
        source: input.source || "Tự tạo",
        taskId: input.taskId,
        title: input.title,
        dueDate: input.dueDate,
        returnUrl: input.returnUrl,
        rewardMinutes: input.rewardMinutes,
        rewardLabel: input.rewardLabel || `+${input.rewardMinutes}p`,
        status: input.status || "pending",
        lockedAt: input.lockedAt || Date.now(),
        ...(input.calendarEventId ? { calendarEventId: input.calendarEventId } : {}),
        ...(input.scheduledStart ? { scheduledStart: input.scheduledStart } : {}),
        ...(input.scheduledEnd ? { scheduledEnd: input.scheduledEnd } : {}),
        ...(typeof input.durationMinutes === "number"
          ? { durationMinutes: input.durationMinutes }
          : {}),
        createdAt: nowIso,
        completedAt: null,
      },
      { merge: true }
    );

    // Ensure discipline_states/{email} exists and clear any expired lock
    const stateRef = doc(services.db, "discipline_states", email);
    const stateSnap = await getDoc(stateRef);
    if (!stateSnap.exists()) {
      await setDoc(stateRef, {
        email,
        timeBankMinutes: 0,
        rewardUnlockUntil: null,
        loanExpiresAt: null,
        disciplineDebt: 0,
        lastHeartbeatAt: null,
        tamperLogs: [],
        updatedAt: nowIso,
      });
    } else {
      await setDoc(stateRef, { updatedAt: nowIso }, { merge: true });
    }
  }

  return { id: docId };
}

/**
 * Nén ảnh minh chứng thành thumbnail nhẹ (chiều rộng tối đa 480px, JPEG quality 0.6, < 100KB)
 * để lưu trực tiếp dạng base64 trong Firestore hoàn toàn miễn phí — KHÔNG cần Firebase Storage.
 */
export async function compressProofImageThumbnail(
  dataUrl: string,
  maxWidth = 480,
  quality = 0.6
): Promise<string> {
  if (typeof window === "undefined" || !dataUrl.startsWith("data:image")) {
    return dataUrl;
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const scale = Math.min(1, maxWidth / Math.max(1, img.width));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const compressed = canvas.toDataURL("image/jpeg", quality);
        resolve(compressed);
      } catch {
        resolve(dataUrl);
      }
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}
