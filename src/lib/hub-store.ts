import { promises as fs } from "fs";
import path from "path";

export interface HubCommitment {
  id: string;
  email: string;
  source: string;
  taskId: string;
  title: string;
  dueDate: string; // YYYY-MM-DD (UTC+7)
  returnUrl: string;
  rewardMinutes: number;
  status: "pending" | "completed" | "locked_pending";
  calendarEventId?: string;
  scheduledStart?: string;
  scheduledEnd?: string;
  durationMinutes?: number;
  createdAt: string;
  completedAt: string | null;
}

/**
 * Kiểm tra 1 cam kết có đang kích hoạt khóa tại thời điểm `nowMs` hay không:
 * - Phải có trạng thái pending hoặc locked_pending.
 * - Nếu nhập từ Google Lịch có `scheduledStart`: tự động kích hoạt khóa khi nowMs >= scheduledStart.
 * - Ngược lại: kích hoạt khi dueDate <= hôm nay (UTC+7).
 */
export function isCommitmentActiveNow(
  c: HubCommitment,
  todayVN: string,
  nowMs: number
): boolean {
  const st = c.status as string;
  if (st !== "pending" && st !== "locked_pending") return false;

  if (c.scheduledStart) {
    const startMs = Date.parse(c.scheduledStart);
    if (!Number.isNaN(startMs)) {
      return nowMs >= startMs;
    }
  }

  return (c.dueDate || todayVN) <= todayVN;
}

export interface TamperLogEntry {
  timestamp: string;
  source: string;
  note: string;
}

export interface ActiveRewardData {
  target: string;
  title?: string;
  expiresAt: number;
}

export interface DisciplineState {
  email: string;
  timeBankMinutes: number;
  rewardUnlockUntil: number | null;
  activeReward?: ActiveRewardData | null;
  loanExpiresAt: number | null;
  disciplineDebt: number;
  lastHeartbeatAt: number | null;
  tamperLogs: TamperLogEntry[];
  updatedAt: string;
}

export interface HubDisciplineProfile {
  email: string;
  role: "self" | "parent" | "group";
  strictness: "strict" | "hardcore";
  rewardMode: "per_task" | "all_done";
  blockedTargets: string[];
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/**
 * Ngày hôm nay chuẩn theo múi giờ Việt Nam (UTC+7 / Asia/Ho_Chi_Minh) dạng YYYY-MM-DD.
 */
export function getTodayVietnamDate(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

export function buildCommitmentDocId(
  email: string,
  source: string,
  taskId: string
): string {
  const safe = (s: string) =>
    s
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9._-]+/g, "_")
      .slice(0, 60);
  return `${safe(email)}__${safe(source || "tu_tao")}__${safe(taskId || "task")}`;
}

export function createDefaultDisciplineState(email: string): DisciplineState {
  return {
    email: normalizeEmail(email),
    timeBankMinutes: 0,
    rewardUnlockUntil: null,
    loanExpiresAt: null,
    disciplineDebt: 0,
    lastHeartbeatAt: null,
    tamperLogs: [],
    updatedAt: new Date().toISOString(),
  };
}

// ---------- Firestore REST API Helpers (works seamlessly on Vercel & Local without Service Account) ----------

function getFirestoreBase() {
  const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID?.trim();
  const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY?.trim() || "";
  if (!projectId) return null;
  return {
    projectId,
    apiKey,
    docsRoot: `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      projectId
    )}/databases/(default)/documents`,
    keyQuery: apiKey ? `?key=${encodeURIComponent(apiKey)}` : "",
  };
}

type FsValue = Record<string, unknown>;

function toFsValue(val: unknown): FsValue {
  if (val === null || val === undefined) return { nullValue: null };
  if (typeof val === "boolean") return { booleanValue: val };
  if (typeof val === "number") {
    return Number.isInteger(val)
      ? { integerValue: String(val) }
      : { doubleValue: val };
  }
  if (typeof val === "string") return { stringValue: val };
  if (Array.isArray(val)) {
    return { arrayValue: { values: val.map((v) => toFsValue(v)) } };
  }
  if (typeof val === "object") {
    const fields: Record<string, FsValue> = {};
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      if (v !== undefined) fields[k] = toFsValue(v);
    }
    return { mapValue: { fields } };
  }
  return { stringValue: String(val) };
}

function fromFsValue(val: FsValue | undefined): unknown {
  if (!val) return undefined;
  if ("nullValue" in val) return null;
  if ("booleanValue" in val) return Boolean(val.booleanValue);
  if ("integerValue" in val) return Number(val.integerValue);
  if ("doubleValue" in val) return Number(val.doubleValue);
  if ("stringValue" in val) return String(val.stringValue);
  if ("arrayValue" in val) {
    const arr = (val.arrayValue as { values?: FsValue[] })?.values || [];
    return arr.map((v) => fromFsValue(v));
  }
  if ("mapValue" in val) {
    const fields =
      (val.mapValue as { fields?: Record<string, FsValue> })?.fields || {};
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(fields)) {
      out[k] = fromFsValue(v);
    }
    return out;
  }
  return undefined;
}

function toFsDocument(obj: Record<string, unknown>): { fields: Record<string, FsValue> } {
  const fields: Record<string, FsValue> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) fields[k] = toFsValue(v);
  }
  return { fields };
}

function fromFsDocument<T>(doc: { name?: string; fields?: Record<string, FsValue> }): T {
  const out: Record<string, unknown> = {};
  if (doc.name) {
    const parts = doc.name.split("/");
    out.id = parts[parts.length - 1];
  }
  if (doc.fields) {
    for (const [k, v] of Object.entries(doc.fields)) {
      out[k] = fromFsValue(v);
    }
  }
  return out as T;
}

// ---------- Local File + In-Memory Mirror Fallback ----------

interface LocalHubSnapshot {
  commitments: Record<string, HubCommitment>;
  states: Record<string, DisciplineState>;
}

const globalHub = globalThis as unknown as {
  __thamieHubCache?: LocalHubSnapshot;
};

const LOCAL_HUB_FILE = path.join(process.cwd(), ".thamie-data", "hub-store.json");

async function readLocalHub(): Promise<LocalHubSnapshot> {
  if (globalHub.__thamieHubCache) return globalHub.__thamieHubCache;
  try {
    const raw = await fs.readFile(LOCAL_HUB_FILE, "utf-8");
    const parsed = JSON.parse(raw) as LocalHubSnapshot;
    globalHub.__thamieHubCache = {
      commitments: parsed?.commitments || {},
      states: parsed?.states || {},
    };
  } catch {
    globalHub.__thamieHubCache = { commitments: {}, states: {} };
  }
  return globalHub.__thamieHubCache;
}

async function writeLocalHub(snapshot: LocalHubSnapshot): Promise<void> {
  globalHub.__thamieHubCache = snapshot;
  try {
    await fs.mkdir(path.dirname(LOCAL_HUB_FILE), { recursive: true });
    await fs.writeFile(LOCAL_HUB_FILE, JSON.stringify(snapshot, null, 2), "utf-8");
  } catch {
    // Ignore on read-only serverless filesystem (Vercel)
  }
}

// ---------- Public Hub-and-Spoke Repository Methods ----------

export async function upsertHubCommitment(input: {
  email: string;
  source: string;
  taskId: string;
  title: string;
  dueDate?: string;
  returnUrl?: string;
  rewardMinutes?: number;
  status?: "pending" | "completed";
}): Promise<HubCommitment> {
  const email = normalizeEmail(input.email);
  const source = input.source?.trim() || "Tự tạo";
  const taskId = input.taskId?.trim() || `task-${Date.now()}`;
  const docId = buildCommitmentDocId(email, source, taskId);
  const nowIso = new Date().toISOString();

  const commitment: HubCommitment = {
    id: docId,
    email,
    source,
    taskId,
    title: input.title?.trim() || "Nhiệm vụ kỷ luật",
    dueDate: input.dueDate?.trim() || getTodayVietnamDate(),
    returnUrl: input.returnUrl?.trim() || "",
    rewardMinutes:
      typeof input.rewardMinutes === "number" && input.rewardMinutes > 0
        ? Math.round(input.rewardMinutes)
        : 15,
    status: input.status || "pending",
    createdAt: nowIso,
    completedAt: input.status === "completed" ? nowIso : null,
  };

  // Write to local/memory mirror
  const local = await readLocalHub();
  local.commitments[docId] = commitment;
  await writeLocalHub(local);

  // Sync to Cloud Firestore REST API
  const fsBase = getFirestoreBase();
  if (fsBase) {
    try {
      await fetch(
        `${fsBase.docsRoot}/commitments/${encodeURIComponent(docId)}${fsBase.keyQuery}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(toFsDocument(commitment as unknown as Record<string, unknown>)),
        }
      );
    } catch {
      // Fall back gracefully
    }
  }

  return commitment;
}

export async function listCommitmentsByEmail(emailRaw: string): Promise<HubCommitment[]> {
  const email = normalizeEmail(emailRaw);
  const fsBase = getFirestoreBase();

  if (fsBase) {
    try {
      const res = await fetch(
        `${fsBase.docsRoot}:runQuery${fsBase.keyQuery}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          cache: "no-store",
          body: JSON.stringify({
            structuredQuery: {
              from: [{ collectionId: "commitments" }],
              where: {
                fieldFilter: {
                  field: { fieldPath: "email" },
                  op: "EQUAL",
                  value: { stringValue: email },
                },
              },
            },
          }),
        }
      );

      if (res.ok) {
        const rows = (await res.json()) as Array<{
          document?: { name?: string; fields?: Record<string, FsValue> };
        }>;
        const fromCloud = rows
          .filter((r) => r.document?.fields)
          .map((r) => fromFsDocument<HubCommitment>(r.document!));

        // Merge with local mirror so freshly written local items are also reflected
        const local = await readLocalHub();
        const merged = new Map<string, HubCommitment>();
        for (const c of Object.values(local.commitments)) {
          if (c.email === email) merged.set(c.id, c);
        }
        for (const c of fromCloud) {
          merged.set(c.id, c);
        }
        return Array.from(merged.values());
      }
    } catch {
      // Fall back to local
    }
  }

  const local = await readLocalHub();
  return Object.values(local.commitments).filter((c) => c.email === email);
}

export async function completeHubCommitment(input: {
  email: string;
  source: string;
  taskId: string;
  rewardMinutes?: number;
}): Promise<{ commitment: HubCommitment; state: DisciplineState; addedMinutes: number }> {
  const email = normalizeEmail(input.email);
  const source = input.source?.trim() || "Tự tạo";
  const taskId = input.taskId?.trim() || "";
  const docId = buildCommitmentDocId(email, source, taskId);
  const nowIso = new Date().toISOString();

  const existingList = await listCommitmentsByEmail(email);
  const existing = existingList.find(
    (c) =>
      c.id === docId ||
      (c.taskId === taskId && c.source.toLowerCase() === source.toLowerCase())
  );

  const rewardMinutes =
    typeof input.rewardMinutes === "number" && input.rewardMinutes > 0
      ? Math.round(input.rewardMinutes)
      : existing?.rewardMinutes || 15;

  const alreadyCompleted = existing?.status === "completed";

  const updatedCommitment: HubCommitment = {
    id: existing?.id || docId,
    email,
    source: existing?.source || source,
    taskId: existing?.taskId || taskId,
    title: existing?.title || `Hoàn thành nhiệm vụ (${source})`,
    dueDate: existing?.dueDate || getTodayVietnamDate(),
    returnUrl: existing?.returnUrl || "",
    rewardMinutes,
    status: "completed",
    createdAt: existing?.createdAt || nowIso,
    completedAt: existing?.completedAt || nowIso,
  };

  // Save commitment
  const local = await readLocalHub();
  local.commitments[updatedCommitment.id] = updatedCommitment;
  await writeLocalHub(local);

  const fsBase = getFirestoreBase();
  if (fsBase) {
    try {
      await fetch(
        `${fsBase.docsRoot}/commitments/${encodeURIComponent(updatedCommitment.id)}${fsBase.keyQuery}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(
            toFsDocument(updatedCommitment as unknown as Record<string, unknown>)
          ),
        }
      );
    } catch {
      // ignore
    }
  }

  // Add reward minutes to discipline_states (idempotent: only add if not previously completed)
  const currentState = await getDisciplineState(email);
  const addedMinutes = alreadyCompleted ? 0 : rewardMinutes;
  const nextState = await saveDisciplineState(email, {
    timeBankMinutes: currentState.timeBankMinutes + addedMinutes,
  });

  return { commitment: updatedCommitment, state: nextState, addedMinutes };
}

export async function getDisciplineState(emailRaw: string): Promise<DisciplineState> {
  const email = normalizeEmail(emailRaw);
  const fsBase = getFirestoreBase();

  if (fsBase) {
    try {
      const res = await fetch(
        `${fsBase.docsRoot}/discipline_states/${encodeURIComponent(email)}${fsBase.keyQuery}`,
        { cache: "no-store" }
      );
      if (res.ok) {
        const doc = await res.json();
        if (doc?.fields) {
          const parsed = fromFsDocument<Partial<DisciplineState>>(doc);
          const merged: DisciplineState = {
            ...createDefaultDisciplineState(email),
            ...parsed,
            email,
            tamperLogs: Array.isArray(parsed.tamperLogs) ? parsed.tamperLogs : [],
          };
          const local = await readLocalHub();
          local.states[email] = merged;
          await writeLocalHub(local);
          return merged;
        }
      }
    } catch {
      // Fall back to local
    }
  }

  const local = await readLocalHub();
  if (local.states[email]) return local.states[email];
  return createDefaultDisciplineState(email);
}

export async function saveDisciplineState(
  emailRaw: string,
  patch: Partial<Omit<DisciplineState, "email">>
): Promise<DisciplineState> {
  const email = normalizeEmail(emailRaw);
  const current = await getDisciplineState(email);
  const next: DisciplineState = {
    ...current,
    ...patch,
    email,
    updatedAt: new Date().toISOString(),
  };

  const local = await readLocalHub();
  local.states[email] = next;
  await writeLocalHub(local);

  const fsBase = getFirestoreBase();
  if (fsBase) {
    try {
      await fetch(
        `${fsBase.docsRoot}/discipline_states/${encodeURIComponent(email)}${fsBase.keyQuery}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(
            toFsDocument(next as unknown as Record<string, unknown>)
          ),
        }
      );
    } catch {
      // ignore
    }
  }

  return next;
}

export async function getHubDisciplineProfile(
  emailRaw: string
): Promise<HubDisciplineProfile> {
  const email = normalizeEmail(emailRaw);
  const fallback: HubDisciplineProfile = {
    email,
    role: "self",
    strictness: "strict",
    rewardMode: "per_task",
    blockedTargets: [
      "facebook.com",
      "tiktok.com",
      "youtube.com",
      "instagram.com",
    ],
  };

  const fsBase = getFirestoreBase();
  if (fsBase) {
    try {
      const res = await fetch(
        `${fsBase.docsRoot}/discipline_profiles/${encodeURIComponent(email)}${fsBase.keyQuery}`,
        { cache: "no-store" }
      );
      if (res.ok) {
        const doc = await res.json();
        if (doc?.fields) {
          const parsed = fromFsDocument<Partial<HubDisciplineProfile>>(doc);
          return {
            email,
            role:
              parsed.role === "parent" || parsed.role === "group"
                ? parsed.role
                : "self",
            strictness: parsed.strictness === "hardcore" ? "hardcore" : "strict",
            rewardMode:
              parsed.rewardMode === "all_done" ? "all_done" : "per_task",
            blockedTargets: Array.isArray(parsed.blockedTargets)
              ? parsed.blockedTargets
              : fallback.blockedTargets,
          };
        }
      }
    } catch {
      // fall back to default
    }
  }
  return fallback;
}

export const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, x-ecosystem-secret",
};
