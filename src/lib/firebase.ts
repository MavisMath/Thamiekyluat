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
