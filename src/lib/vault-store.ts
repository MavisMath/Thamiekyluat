import { PERSONA_META } from "@/lib/mock-data";
import {
  createDefaultVaultState,
  getServerStorageAdapter,
  ServerVaultState,
} from "@/lib/storage";

export type { ServerVaultState };

export async function getOrCreateVaultState(
  token: string
): Promise<ServerVaultState> {
  const cleanToken = token.trim() || "default_demo_token";
  const adapter = getServerStorageAdapter();
  const existing = await adapter.get(cleanToken);
  if (existing) return existing;

  const created = createDefaultVaultState(cleanToken);
  await adapter.set(cleanToken, created);
  return created;
}

export async function saveVaultState(
  token: string,
  patch: Partial<Omit<ServerVaultState, "token">>
): Promise<ServerVaultState> {
  const current = await getOrCreateVaultState(token);
  const next: ServerVaultState = {
    ...current,
    ...patch,
    token: current.token,
    updatedAt: new Date().toISOString(),
  };
  await getServerStorageAdapter().set(current.token, next);
  return next;
}

export function getActiveStorageDriver() {
  return getServerStorageAdapter().driverName;
}

export function computeVaultStatus(state: ServerVaultState) {
  const now = Date.now();
  const pendingTasks = state.commitments.filter((c) => c.status !== "COMPLETED");
  const pendingCount = pendingTasks.length;

  let remainingSeconds = 0;
  if (state.unlockUntilMs && state.unlockUntilMs > now) {
    remainingSeconds = Math.ceil((state.unlockUntilMs - now) / 1000);
  }

  const allCompleted =
    state.unlockStrategy === "ALL_OR_NOTHING" &&
    pendingCount === 0 &&
    state.commitments.length > 0;

  const isUnlocked = remainingSeconds > 0 || allCompleted;
  const remainingMinutes =
    remainingSeconds > 0
      ? Math.ceil(remainingSeconds / 60)
      : allCompleted
      ? Math.max(state.timeBankMinutes, 30)
      : 0;

  const pMeta = PERSONA_META[state.persona] || PERSONA_META.GENTLE_THAMIE;
  const reminder = isUnlocked
    ? state.isEmergencyUnlock
      ? `Mở khẩn cấp còn ${remainingMinutes} phút! Xử lý nhanh việc gấp rồi quay lại hoàn thành nhiệm vụ nhé.`
      : pMeta.vaultUnlockedLine
    : pMeta.vaultLockedLine(pendingCount);

  return {
    status: isUnlocked ? ("UNLOCKED" as const) : ("LOCKED" as const),
    locked: !isUnlocked,
    remaining_minutes: remainingMinutes,
    remaining_seconds: remainingSeconds,
    pending_tasks_count: pendingCount,
    is_emergency: state.isEmergencyUnlock && remainingSeconds > 0,
    reminder,
    storage_driver: getActiveStorageDriver(),
    updated_at: state.updatedAt,
  };
}
