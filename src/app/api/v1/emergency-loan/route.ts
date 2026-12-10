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
 * POST /api/v1/emergency-loan
 * Nhận { email } -> cộng 5 phút vào `loanExpiresAt` và tăng `disciplineDebt` thêm 1.
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const rawEmail = typeof body?.email === "string" ? body.email.trim() : "";

    if (!rawEmail) {
      return NextResponse.json(
        { ok: false, error: "Thiếu email." },
        { status: 400, headers: CORS_HEADERS }
      );
    }

    const email = normalizeEmail(rawEmail);
    const current = await getDisciplineState(email);
    const now = Date.now();
    const baseTime =
      current.loanExpiresAt && current.loanExpiresAt > now
        ? current.loanExpiresAt
        : now;
    const nextLoanExpiresAt = baseTime + 5 * 60 * 1000;

    const updated = await saveDisciplineState(email, {
      loanExpiresAt: nextLoanExpiresAt,
      disciplineDebt: (current.disciplineDebt || 0) + 1,
    });

    return NextResponse.json(
      {
        ok: true,
        status: "UNLOCKED",
        loanExpiresAt: updated.loanExpiresAt,
        disciplineDebt: updated.disciplineDebt,
        message: "Đã vay khẩn cấp 5 phút mở khóa (+1 nợ kỷ luật).",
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
