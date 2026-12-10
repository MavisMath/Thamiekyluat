import { NextRequest, NextResponse } from "next/server";
import {
  CORS_HEADERS,
  getDisciplineState,
  normalizeEmail,
  saveDisciplineState,
} from "@/lib/hub-store";

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

/**
 * POST /api/v1/time-bank/spend
 * Nhận { email, minutes } -> trừ phút từ `timeBankMinutes` và đặt `rewardUnlockUntil = now + minutes`.
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const rawEmail = typeof body?.email === "string" ? body.email.trim() : "";
    const minutes = Math.round(Number(body?.minutes ?? 0));

    if (!rawEmail || !Number.isFinite(minutes) || minutes <= 0) {
      return NextResponse.json(
        { ok: false, error: "Thiếu email hoặc số phút minutes > 0." },
        { status: 400, headers: CORS_HEADERS }
      );
    }

    const email = normalizeEmail(rawEmail);
    const current = await getDisciplineState(email);

    if (current.timeBankMinutes < minutes) {
      return NextResponse.json(
        {
          ok: false,
          error: `Ngân hàng Thời gian chỉ còn ${current.timeBankMinutes} phút, không đủ để đổi ${minutes} phút.`,
          timeBankMinutes: current.timeBankMinutes,
        },
        { status: 400, headers: CORS_HEADERS }
      );
    }

    const now = Date.now();
    const baseTime =
      current.rewardUnlockUntil && current.rewardUnlockUntil > now
        ? current.rewardUnlockUntil
        : now;
    const nextUnlockUntil = baseTime + minutes * 60 * 1000;

    const updated = await saveDisciplineState(email, {
      timeBankMinutes: current.timeBankMinutes - minutes,
      rewardUnlockUntil: nextUnlockUntil,
    });

    return NextResponse.json(
      {
        ok: true,
        status: "UNLOCKED",
        timeBankMinutes: updated.timeBankMinutes,
        rewardUnlockUntil: updated.rewardUnlockUntil,
        message: `Đã đổi ${minutes} phút giải trí từ Ngân hàng Thời gian!`,
      },
      { headers: CORS_HEADERS }
    );
  } catch {
    return NextResponse.json(
      { ok: false, error: "Payload JSON không hợp lệ." },
      { status: 400, headers: CORS_HEADERS }
    );
  }
}
