import { NextRequest, NextResponse } from "next/server";
import { computeVaultStatus, getOrCreateVaultState } from "@/lib/vault-store";

/**
 * GET /api/v1/lock-status?apiKey={KEY}&appName={APP}
 * Alias tương thích với đặc tả ban đầu, dùng chung dữ liệu real-time với /api/v1/status.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const token =
    searchParams.get("token")?.trim() ||
    searchParams.get("apiKey")?.trim() ||
    "";
  const appName = searchParams.get("appName") || "Ứng dụng giải trí";

  if (!token) {
    return NextResponse.json(
      {
        status: "LOCKED",
        locked: true,
        pending_count: 1,
        message:
          "Thiếu token / apiKey. Vui lòng sao chép Personal Sync Token trong mục Cài đặt Khóa App.",
        redirect_url: `${origin}/?tab=setup`,
      },
      { status: 400 }
    );
  }

  const state = await getOrCreateVaultState(token);
  const computed = computeVaultStatus(state);

  return NextResponse.json(
    {
      status: computed.status,
      locked: computed.locked,
      remaining_minutes: computed.remaining_minutes,
      pending_count: computed.pending_tasks_count,
      app_name: appName,
      message: computed.locked
        ? `${computed.reminder} (Đang chặn: ${appName})`
        : computed.reminder,
      redirect_url: `${origin}/?tab=verify&app=${encodeURIComponent(appName)}`,
    },
    {
      headers: {
        "Cache-Control": "no-store, max-age=0",
      },
    }
  );
}
