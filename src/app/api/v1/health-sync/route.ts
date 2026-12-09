import { NextRequest, NextResponse } from "next/server";
import {
  computeVaultStatus,
  getOrCreateVaultState,
  saveVaultState,
} from "@/lib/vault-store";

function extractTargetMinutes(title: string): number {
  const match = title.match(/(\d+)\s*(phút|p\b|min)/i);
  return match ? Math.max(5, Number(match[1])) : 30;
}

function extractTargetSteps(title: string): number {
  const match = title.match(/(\d+[.,]?\d*)\s*(bước|steps)/i);
  if (!match) return 4000;
  const raw = Number(match[1].replace(/[.,]/g, ""));
  return raw >= 500 ? raw : 4000;
}

/**
 * POST /api/v1/health-sync
 * Nhận dữ liệu từ Apple Shortcuts / HealthKit:
 * { token, steps, workout_minutes, date, wasUserEntered? }
 * Tự động đối chiếu với các nhiệm vụ vận động trong ngày và đánh dấu COMPLETED nếu đạt chuẩn.
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const token = typeof body?.token === "string" ? body.token.trim() : "";
    const steps = Number(body?.steps ?? 0) || 0;
    const workoutMinutes = Number(body?.workout_minutes ?? 0) || 0;
    const date =
      typeof body?.date === "string" && body.date.trim()
        ? body.date.trim()
        : new Date().toISOString().slice(0, 10);
    const wasUserEntered = Boolean(body?.wasUserEntered);

    if (!token) {
      return NextResponse.json(
        { ok: false, error: "Thiếu token đồng bộ (Personal Sync Token)." },
        { status: 400 }
      );
    }

    // Anti-cheat: reject manually entered HealthKit records
    if (wasUserEntered) {
      return NextResponse.json(
        {
          ok: false,
          anti_cheat_rejected: true,
          message:
            "Phát hiện dữ liệu sức khỏe tự nhập tay (wasUserEntered = true). Giám thị AI từ chối ghi nhận!",
        },
        { status: 403 }
      );
    }

    const state = await getOrCreateVaultState(token);
    const completedTitles: string[] = [];
    let addedRewardMinutes = 0;

    const updatedCommitments = state.commitments.map((task) => {
      const isHealthTask =
        task.verifierType === "HEALTH_SYNC" ||
        task.taskCategory === "HEALTH_WORKOUT";

      if (!isHealthTask || task.status === "COMPLETED") {
        return task;
      }

      const requiredMinutes = extractTargetMinutes(task.title);
      const requiredSteps = extractTargetSteps(task.title);
      const meetsTarget =
        workoutMinutes >= requiredMinutes || steps >= requiredSteps;

      if (meetsTarget) {
        completedTitles.push(task.title);
        addedRewardMinutes += task.rewardMinutes;
        return { ...task, status: "COMPLETED" as const };
      }
      return task;
    });

    const paidDebt = Math.min(state.debtMinutes, addedRewardMinutes);
    const netAddedMinutes = addedRewardMinutes - paidDebt;
    const nextTimeBank = state.timeBankMinutes + netAddedMinutes;
    const nextDebt = Math.max(0, state.debtMinutes - paidDebt);

    let nextUnlockUntil = state.unlockUntilMs;
    const remainingPending = updatedCommitments.filter(
      (c) => c.status !== "COMPLETED"
    ).length;

    if (completedTitles.length > 0) {
      if (state.unlockStrategy === "TIME_BANK" && netAddedMinutes > 0) {
        const base =
          nextUnlockUntil && nextUnlockUntil > Date.now()
            ? nextUnlockUntil
            : Date.now();
        nextUnlockUntil = base + netAddedMinutes * 60 * 1000;
      } else if (
        state.unlockStrategy === "ALL_OR_NOTHING" &&
        remainingPending === 0
      ) {
        nextUnlockUntil = Date.now() + Math.max(nextTimeBank, 30) * 60 * 1000;
      }
    }

    const saved = await saveVaultState(token, {
      commitments: updatedCommitments,
      timeBankMinutes: nextTimeBank,
      debtMinutes: nextDebt,
      unlockUntilMs: nextUnlockUntil,
      isEmergencyUnlock: false,
      lastHealthSyncAt: new Date().toISOString(),
    });

    const computed = computeVaultStatus(saved);

    return NextResponse.json({
      ok: true,
      synced_date: date,
      received: { steps, workout_minutes: workoutMinutes },
      completed_tasks: completedTitles,
      added_reward_minutes: netAddedMinutes,
      status: computed.status,
      remaining_minutes: computed.remaining_minutes,
      pending_tasks_count: computed.pending_tasks_count,
      message:
        completedTitles.length > 0
          ? `Tuyệt vời! Đã tự động hoàn thành ${completedTitles.length} nhiệm vụ vận động (${workoutMinutes} phút / ${steps} bước) và cộng +${netAddedMinutes} phút thưởng.`
          : `Đã nhận dữ liệu (${workoutMinutes} phút / ${steps} bước ngày ${date}), nhưng chưa đủ chỉ tiêu hoặc không có nhiệm vụ vận động đang chờ.`,
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Payload JSON không hợp lệ." },
      { status: 400 }
    );
  }
}
