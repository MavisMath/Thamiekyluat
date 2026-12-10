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
 * POST /api/v1/heartbeat
 * Nhận { email, source: "chrome-extension", event?: "ping" | "tamper", note? }
 * - ping: cập nhật `lastHeartbeatAt`
 * - tamper: ghi thêm 1 vết xước kỷ luật vào `tamperLogs`
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const rawEmail = typeof body?.email === "string" ? body.email.trim() : "";
    const source =
      typeof body?.source === "string" && body.source.trim()
        ? body.source.trim()
        : "chrome-extension";
    const event: "ping" | "tamper" =
      body?.event === "tamper" ? "tamper" : "ping";
    const note =
      typeof body?.note === "string" && body.note.trim()
        ? body.note.trim()
        : "Phát hiện tắt hoặc vô hiệu hóa extension giữa chừng";

    if (!rawEmail) {
      return NextResponse.json(
        { ok: false, error: "Thiếu email." },
        { status: 400, headers: CORS_HEADERS }
      );
    }

    const email = normalizeEmail(rawEmail);
    const now = Date.now();
    const current = await getDisciplineState(email);

    const nextTamperLogs =
      event === "tamper"
        ? [
            {
              timestamp: new Date(now).toISOString(),
              source,
              note,
            },
            ...(current.tamperLogs || []),
          ].slice(0, 50)
        : current.tamperLogs || [];

    const updated = await saveDisciplineState(email, {
      lastHeartbeatAt: now,
      tamperLogs: nextTamperLogs,
    });

    return NextResponse.json(
      {
        ok: true,
        event,
        lastHeartbeatAt: updated.lastHeartbeatAt,
        tamperCount: updated.tamperLogs.length,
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
