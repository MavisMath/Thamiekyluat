import { promises as fs } from "fs";
import path from "path";
import {
  Commitment,
  EmergencyLog,
  ModeratorPersona,
  UnlockStrategy,
} from "@/types/discipline";
import { INITIAL_COMMITMENTS } from "@/lib/mock-data";

export interface ServerVaultState {
  token: string;
  unlockStrategy: UnlockStrategy;
  persona: ModeratorPersona;
  timeBankMinutes: number;
  debtMinutes: number;
  unlockUntilMs: number | null;
  isEmergencyUnlock: boolean;
  commitments: Commitment[];
  emergencyLogs: EmergencyLog[];
  lastHealthSyncAt: string | null;
  updatedAt: string;
}

export interface VaultStorageAdapter {
  readonly driverName: "upstash-redis" | "firestore" | "local-json" | "memory";
  get(token: string): Promise<ServerVaultState | null>;
  set(token: string, state: ServerVaultState): Promise<void>;
}

export function createDefaultVaultState(token: string): ServerVaultState {
  return {
    token,
    unlockStrategy: "ALL_OR_NOTHING",
    persona: "GENTLE_THAMIE",
    timeBankMinutes: 30,
    debtMinutes: 0,
    unlockUntilMs: null,
    isEmergencyUnlock: false,
    commitments: INITIAL_COMMITMENTS.map((c) => ({ ...c })),
    emergencyLogs: [],
    lastHealthSyncAt: null,
    updatedAt: new Date().toISOString(),
  };
}

/**
 * 1) Upstash Redis REST Adapter (Khuyên dùng khi deploy lên Vercel)
 * Chỉ cần thêm 2 biến môi trường trên Vercel:
 * - UPSTASH_REDIS_REST_URL
 * - UPSTASH_REDIS_REST_TOKEN
 * -> Tự động đồng bộ đa thiết bị realtime giữa iPhone, Máy tính và Máy bố mẹ!
 */
class UpstashRedisAdapter implements VaultStorageAdapter {
  readonly driverName = "upstash-redis" as const;
  private baseUrl: string;
  private authToken: string;

  constructor(baseUrl: string, authToken: string) {
    this.baseUrl = baseUrl.replace(/\/$/, "");
    this.authToken = authToken;
  }

  private key(token: string) {
    return `thamie_vault:${token}`;
  }

  async get(token: string): Promise<ServerVaultState | null> {
    try {
      const res = await fetch(
        `${this.baseUrl}/get/${encodeURIComponent(this.key(token))}`,
        {
          headers: { Authorization: `Bearer ${this.authToken}` },
          cache: "no-store",
        }
      );
      if (!res.ok) return null;
      const data = await res.json();
      if (!data?.result) return null;
      return typeof data.result === "string"
        ? (JSON.parse(data.result) as ServerVaultState)
        : (data.result as ServerVaultState);
    } catch {
      return null;
    }
  }

  async set(token: string, state: ServerVaultState): Promise<void> {
    try {
      await fetch(
        `${this.baseUrl}/set/${encodeURIComponent(this.key(token))}`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${this.authToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(JSON.stringify(state)),
        }
      );
    } catch {
      // Ignore network errors gracefully
    }
  }
}

/**
 * 2) Hybrid Local JSON File + In-Memory Adapter (Chạy cực mượt ở local dev
 * và tự động fallback an toàn sang In-Memory khi Vercel filesystem chỉ đọc).
 */
const globalStore = globalThis as unknown as {
  __thamieMemoryVault?: Map<string, ServerVaultState>;
};

function getMemoryMap(): Map<string, ServerVaultState> {
  if (!globalStore.__thamieMemoryVault) {
    globalStore.__thamieMemoryVault = new Map<string, ServerVaultState>();
  }
  return globalStore.__thamieMemoryVault;
}

class LocalFileWithMemoryFallbackAdapter implements VaultStorageAdapter {
  readonly driverName = "local-json" as const;
  private filePath = path.join(process.cwd(), ".thamie-data", "vault-store.json");

  private async readAllFromFile(): Promise<Record<string, ServerVaultState> | null> {
    try {
      const raw = await fs.readFile(this.filePath, "utf-8");
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object" ? parsed : null;
    } catch {
      return null;
    }
  }

  private async writeAllToFile(data: Record<string, ServerVaultState>): Promise<void> {
    try {
      await fs.mkdir(path.dirname(this.filePath), { recursive: true });
      await fs.writeFile(this.filePath, JSON.stringify(data, null, 2), "utf-8");
    } catch {
      // On read-only serverless environments (e.g. Vercel without Redis), silently keep in-memory map
    }
  }

  async get(token: string): Promise<ServerVaultState | null> {
    const mem = getMemoryMap();
    const cached = mem.get(token);
    if (cached) return cached;

    const all = await this.readAllFromFile();
    if (all && all[token]) {
      mem.set(token, all[token]);
      return all[token];
    }
    return null;
  }

  async set(token: string, state: ServerVaultState): Promise<void> {
    const mem = getMemoryMap();
    mem.set(token, state);

    const all = (await this.readAllFromFile()) || {};
    all[token] = state;
    await this.writeAllToFile(all);
  }
}

/**
 * 1.5) Cloud Firestore REST Adapter (Tự động dùng khi có NEXT_PUBLIC_FIREBASE_PROJECT_ID)
 * Tra cứu nhanh collection `sync_tokens/{token}` cho /api/v1/status & /api/v1/health-sync
 * và tự động fallback về bộ nhớ cục bộ nếu chưa mở quyền đọc/ghi Firestore.
 */
class FirestoreRestWithFallbackAdapter implements VaultStorageAdapter {
  readonly driverName = "firestore" as const;
  private projectId: string;
  private apiKey: string;
  private fallback = new LocalFileWithMemoryFallbackAdapter();

  constructor(projectId: string, apiKey: string) {
    this.projectId = projectId;
    this.apiKey = apiKey;
  }

  private docUrl(token: string) {
    const keyParam = this.apiKey ? `?key=${encodeURIComponent(this.apiKey)}` : "";
    return `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      this.projectId
    )}/databases/(default)/documents/sync_tokens/${encodeURIComponent(token)}${keyParam}`;
  }

  private parseFirestoreValue(val: Record<string, unknown> | undefined): unknown {
    if (!val) return undefined;
    if ("stringValue" in val) return val.stringValue;
    if ("integerValue" in val) return Number(val.integerValue);
    if ("doubleValue" in val) return Number(val.doubleValue);
    if ("booleanValue" in val) return Boolean(val.booleanValue);
    if ("nullValue" in val) return null;
    if ("arrayValue" in val) {
      const arr = (val.arrayValue as { values?: Record<string, unknown>[] })?.values || [];
      return arr.map((v) => this.parseFirestoreValue(v));
    }
    if ("mapValue" in val) {
      const fields =
        (val.mapValue as { fields?: Record<string, Record<string, unknown>> })?.fields || {};
      const out: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(fields)) {
        out[k] = this.parseFirestoreValue(v);
      }
      return out;
    }
    return undefined;
  }

  async get(token: string): Promise<ServerVaultState | null> {
    try {
      const res = await fetch(this.docUrl(token), { cache: "no-store" });
      if (res.ok) {
        const doc = await res.json();
        const fields = doc?.fields as
          | Record<string, Record<string, unknown>>
          | undefined;
        if (fields) {
          const parsed: Record<string, unknown> = {};
          for (const [k, v] of Object.entries(fields)) {
            parsed[k] = this.parseFirestoreValue(v);
          }
          if (parsed.token && Array.isArray(parsed.commitments)) {
            const state = parsed as unknown as ServerVaultState;
            await this.fallback.set(token, state);
            return state;
          }
        }
      }
    } catch {
      // Fall back to local/memory cache cleanly
    }
    return this.fallback.get(token);
  }

  async set(token: string, state: ServerVaultState): Promise<void> {
    await this.fallback.set(token, state);
  }
}

let cachedAdapter: VaultStorageAdapter | null = null;

export function getServerStorageAdapter(): VaultStorageAdapter {
  if (cachedAdapter) return cachedAdapter;

  const redisUrl = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();
  const fbProjectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID?.trim();
  const fbApiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY?.trim() || "";

  if (redisUrl && redisToken) {
    cachedAdapter = new UpstashRedisAdapter(redisUrl, redisToken);
  } else if (fbProjectId) {
    cachedAdapter = new FirestoreRestWithFallbackAdapter(fbProjectId, fbApiKey);
  } else {
    cachedAdapter = new LocalFileWithMemoryFallbackAdapter();
  }
  return cachedAdapter;
}
