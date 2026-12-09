import { NextRequest, NextResponse } from "next/server";
import {
  computeVaultStatus,
  getOrCreateVaultState,
  saveVaultState,
} from "@/lib/vault-store";

/**
 * POST /api/v1/emergency-unlock
 * Kích hoạt mở khóa tạm 3 phút từ xa (qua Apple Shortcuts / Windows / Web),
 * tự động trừ 10 phút thưởng (hoặc cộng nợ sang hôm sau) và ghi log vi phạm.
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const token = typeof body?.token === "string" ? body.token.trim() : "";
    const reason =
      typeof body?.reason === "string" && body.reason.trim()
        ? body.reason.trim()
        : "Mở khóa khẩn cấp từ xa qua API";

    if (!token) {
      return NextResponse.json(
        { ok: false, error: "Thiếu token đồng bộ (Personal Sync Token)." },
        { status: 400 }
      );
    }

    const state = await getOrCreateVaultState(token);
    const penalty = 10;
    const deductedFromBank = Math.min(state.timeBankMinutes, penalty);
    const addedDebt = penalty - deductedFromBank;

    const unlockUntilMs = Date.now() + 3 * 60 * 1000;
    const timeStr = new Date().toLocaleTimeString("vi-VN", {
      hour: "2-digit",
      minute: "2-digit",
    });

    const newLog = {
      id: `emg-api-${Date.now()}`,
      reason,
      timestamp: `Hôm nay, ${timeStr}`,
      deductedMinutes: deductedFromBank,
      addedDebtMinutes: addedDebt,
    };

    const saved = await saveVaultState(token, {
      timeBankMinutes: Math.max(0, state.timeBankMinutes - penalty),
      debtMinutes: state.debtMinutes + addedDebt,
      unlockUntilMs,
      isEmergencyUnlock: true,
      emergencyLogs: [newLog, ...state.emergencyLogs],
    });

    const computed = computeVaultStatus(saved);

    return NextResponse.json({
      ok: true,
      status: computed.status,
      remaining_minutes: computed.remaining_minutes,
      remaining_seconds: computed.remaining_seconds,
      deducted_minutes: deductedFromBank,
      added_debt_minutes: addedDebt,
      message: `Đã mở khóa khẩn cấp 3 phút (lý do: "${reason}"). Tự động khóa lại sau 3 phút!`,
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Không thể kích hoạt mở khẩn cấp." },
      { status: 400 }
    );
  }
}
