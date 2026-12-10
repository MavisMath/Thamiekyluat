import { NextRequest, NextResponse } from "next/server";
import {
  completeHubCommitment,
  CORS_HEADERS,
  normalizeEmail,
} from "@/lib/hub-store";

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

/**
 * POST /api/v1/ecosystem/complete
 * Webhook nhận thông báo hoàn thành từ các app con trong Hệ sinh thái Thamie Mavis.
 * Bảo mật bằng header `x-ecosystem-secret` so khớp `process.env.ECOSYSTEM_SECRET`.
 */
export async function POST(request: NextRequest) {
  const expectedSecret = process.env.ECOSYSTEM_SECRET?.trim() || "";
  const providedSecret = request.headers.get("x-ecosystem-secret")?.trim() || "";

  if (!expectedSecret || providedSecret !== expectedSecret) {
    return NextResponse.json(
      { ok: false, error: "Unauthorized: Sai hoặc thiếu x-ecosystem-secret." },
      { status: 401, headers: CORS_HEADERS }
    );
  }

  try {
    const body = await request.json();
    const rawEmail = typeof body?.email === "string" ? body.email.trim() : "";
    const source =
      typeof body?.source === "string" && body.source.trim()
        ? body.source.trim()
        : "Thamie Study";
    const taskId = typeof body?.taskId === "string" ? body.taskId.trim() : "";
    const rewardMinutes =
      typeof body?.rewardMinutes === "number" && body.rewardMinutes > 0
        ? Math.round(body.rewardMinutes)
        : 15;

    if (!rawEmail || !taskId) {
      return NextResponse.json(
        { ok: false, error: "Thiếu email hoặc taskId trong body." },
        { status: 400, headers: CORS_HEADERS }
      );
    }

    const result = await completeHubCommitment({
      email: normalizeEmail(rawEmail),
      source,
      taskId,
      rewardMinutes,
    });

    return NextResponse.json(
      {
        ok: true,
        commitment: result.commitment,
        addedMinutes: result.addedMinutes,
        timeBankMinutes: result.state.timeBankMinutes,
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
