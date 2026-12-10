import { NextRequest, NextResponse } from "next/server";
import {
  CORS_HEADERS,
  getDisciplineState,
  getTodayVietnamDate,
  isCommitmentActiveNow,
  listCommitmentsByEmail,
  normalizeEmail,
} from "@/lib/hub-store";

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

/**
 * GET /api/v1/device-status?email=...&format=text|json
 * - format=text (mặc định, cho iOS Shortcuts & Android MacroDroid): trả plain text "LOCKED" hoặc "UNLOCKED"
 * - format=json (cho Chrome Extension): trả JSON kèm CORS header
 */
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const rawEmail = searchParams.get("email") || "";
  const format = (searchParams.get("format") || "text").toLowerCase();

  const noCacheHeaders: Record<string, string> = {
    ...CORS_HEADERS,
    "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
    Pragma: "no-cache",
  };

  if (!rawEmail.trim()) {
    if (format === "json") {
      return NextResponse.json(
        { error: "Thiếu tham số email (?email=...)." },
        { status: 400, headers: noCacheHeaders }
      );
    }
    return new NextResponse("UNLOCKED", {
      status: 400,
      headers: {
        ...noCacheHeaders,
        "Content-Type": "text/plain; charset=utf-8",
      },
    });
  }

  const email = normalizeEmail(rawEmail);
  const now = Date.now();
  const todayVN = getTodayVietnamDate(new Date(now));

  const [state, commitments] = await Promise.all([
    getDisciplineState(email),
    listCommitmentsByEmail(email),
  ]);

  const loanActive = Boolean(state.loanExpiresAt && state.loanExpiresAt > now);
  const rewardActive = Boolean(
    state.rewardUnlockUntil && state.rewardUnlockUntil > now
  );

  // Các nhiệm vụ đang pending/locked_pending đã đến hạn hôm nay (hoặc đã tới giờ scheduledStart)
  const duePending = commitments
    .filter((c) => isCommitmentActiveNow(c, todayVN, now))
    .sort((a, b) => (a.dueDate || "").localeCompare(b.dueDate || ""));

  const status: "LOCKED" | "UNLOCKED" =
    loanActive || rewardActive
      ? "UNLOCKED"
      : duePending.length > 0
      ? "LOCKED"
      : "UNLOCKED";

  const unlockUntil =
    loanActive || rewardActive
      ? Math.max(state.loanExpiresAt || 0, state.rewardUnlockUntil || 0)
      : null;

  if (format === "json") {
    const first = duePending[0] || null;
    return NextResponse.json(
      {
        status,
        pendingCount: duePending.length,
        nextTask: first
          ? {
              title: first.title,
              source: first.source,
              returnUrl: first.returnUrl || "",
            }
          : null,
        unlockUntil,
        timeBankMinutes: state.timeBankMinutes,
        disciplineDebt: state.disciplineDebt,
        lastHeartbeatAt: state.lastHeartbeatAt,
        tamperCount: Array.isArray(state.tamperLogs) ? state.tamperLogs.length : 0,
        tamperLogs: Array.isArray(state.tamperLogs) ? state.tamperLogs.slice(0, 5) : [],
        todayVN,
      },
      { headers: noCacheHeaders }
    );
  }

  return new NextResponse(status, {
    status: 200,
    headers: {
      ...noCacheHeaders,
      "Content-Type": "text/plain; charset=utf-8",
    },
  });
}
