import { NextRequest, NextResponse } from "next/server";
import {
  computeVaultStatus,
  getOrCreateVaultState,
  saveVaultState,
} from "@/lib/vault-store";

/**
 * GET /api/v1/sync-state?token=...
 * Trả về trạng thái mới nhất từ server (hữu ích sau khi Apple Shortcuts gọi health-sync hoặc emergency-unlock).
 */
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const token = searchParams.get("token")?.trim() || "";
  if (!token) {
    return NextResponse.json({ error: "Missing token" }, { status: 400 });
  }
  const state = await getOrCreateVaultState(token);
  return NextResponse.json({
    state,
    computed: computeVaultStatus(state),
  });
}

/**
 * POST /api/v1/sync-state
 * Web App đồng bộ trạng thái nhiệm vụ, chiến lược mở khóa, thời gian đếm ngược lên server store
 * để GET /api/v1/status?token=... luôn phản ánh chính xác theo thời gian thực.
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const token = typeof body?.token === "string" ? body.token.trim() : "";
    if (!token) {
      return NextResponse.json({ error: "Missing token" }, { status: 400 });
    }

    const unlockRemainingSeconds = Number(body?.unlockRemainingSeconds ?? 0);
    const unlockUntilMs =
      unlockRemainingSeconds > 0
        ? Date.now() + unlockRemainingSeconds * 1000
        : null;

    const saved = await saveVaultState(token, {
      ...(Array.isArray(body?.commitments)
        ? { commitments: body.commitments }
        : {}),
      ...(body?.unlockStrategy ? { unlockStrategy: body.unlockStrategy } : {}),
      ...(body?.persona ? { persona: body.persona } : {}),
      ...(typeof body?.timeBankMinutes === "number"
        ? { timeBankMinutes: body.timeBankMinutes }
        : {}),
      ...(typeof body?.debtMinutes === "number"
        ? { debtMinutes: body.debtMinutes }
        : {}),
      ...(Array.isArray(body?.emergencyLogs)
        ? { emergencyLogs: body.emergencyLogs }
        : {}),
      unlockUntilMs,
      isEmergencyUnlock: Boolean(body?.isEmergencyCountdown),
    });

    return NextResponse.json({
      ok: true,
      computed: computeVaultStatus(saved),
    });
  } catch {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }
}
