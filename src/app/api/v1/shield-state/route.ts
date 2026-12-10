import { NextRequest, NextResponse } from "next/server";
import {
  CORS_HEADERS,
  getDisciplineState,
  getHubDisciplineProfile,
  getTodayVietnamDate,
  isCommitmentActiveNow,
  listCommitmentsByEmail,
  normalizeEmail,
} from "@/lib/hub-store";

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

/**
 * GET /api/v1/shield-state?email=...
 * Backend API ngầm cho Chrome Extension Lá Chắn (CORS mở):
 * Trả về { status, blockedTargets, activeReward, pendingCount, nextTask, role, strictness }
 */
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const rawEmail = searchParams.get("email") || "";

  const headers: Record<string, string> = {
    ...CORS_HEADERS,
    "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
  };

  if (!rawEmail.trim()) {
    return NextResponse.json(
      {
        status: "UNLOCKED",
        blockedTargets: [
          "facebook.com",
          "tiktok.com",
          "youtube.com",
          "instagram.com",
        ],
        activeReward: null,
        pendingCount: 0,
        nextTask: null,
        role: "self",
        strictness: "strict",
      },
      { status: 400, headers }
    );
  }

  const email = normalizeEmail(rawEmail);
  const now = Date.now();
  const todayVN = getTodayVietnamDate(new Date(now));

  const [state, profile, commitments] = await Promise.all([
    getDisciplineState(email),
    getHubDisciplineProfile(email),
    listCommitmentsByEmail(email),
  ]);

  // Kiểm tra các nhiệm vụ pending/locked_pending đã đến hạn hôm nay (hoặc tới giờ scheduledStart)
  const duePending = commitments
    .filter((c) => isCommitmentActiveNow(c, todayVN, now))
    .sort((a, b) => (a.dueDate || "").localeCompare(b.dueDate || ""));

  const activeReward =
    state.activeReward && state.activeReward.expiresAt > now
      ? {
          target: state.activeReward.target,
          expiresAt: state.activeReward.expiresAt,
        }
      : state.rewardUnlockUntil && state.rewardUnlockUntil > now
      ? {
          target: "ALL",
          expiresAt: state.rewardUnlockUntil,
        }
      : null;

  const loanActive = Boolean(state.loanExpiresAt && state.loanExpiresAt > now);
  const isUnlockedByReward = Boolean(
    loanActive || (activeReward && activeReward.target === "ALL")
  );

  const status: "LOCKED" | "UNLOCKED" = isUnlockedByReward
    ? "UNLOCKED"
    : duePending.length > 0
    ? "LOCKED"
    : "UNLOCKED";

  const first = duePending[0] || null;

  return NextResponse.json(
    {
      status,
      blockedTargets: profile.blockedTargets,
      activeReward,
      pendingCount: duePending.length,
      nextTask: first
        ? {
            id: first.id,
            title: first.title,
            returnUrl: first.returnUrl || "",
          }
        : null,
      role: profile.role,
      strictness: profile.strictness,
    },
    { headers }
  );
}
