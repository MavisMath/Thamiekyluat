import { NextRequest, NextResponse } from "next/server";
import { computeVaultStatus, getOrCreateVaultState } from "@/lib/vault-store";

/**
 * GET /api/v1/status?token=...
 * Endpoint siêu nhẹ (<50ms) cho Apple Shortcuts (iPhone) và Windows PowerShell
 * dễ dàng kiểm tra từ khóa "LOCKED" hoặc "UNLOCKED".
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const token = searchParams.get("token")?.trim() || "";

  if (!token) {
    return NextResponse.json(
      {
        status: "LOCKED",
        locked: true,
        remaining_minutes: 0,
        pending_tasks_count: 1,
        reminder:
          "Thiếu Personal Sync Token! Hãy sao chép URL đầy đủ trong mục Cài đặt Khóa App của Thamie Kỷ Luật.",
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
      pending_tasks_count: computed.pending_tasks_count,
      reminder: computed.reminder,
      redirect_url: `${origin}/?tab=verify`,
      storage_driver: computed.storage_driver,
      updated_at: computed.updated_at,
    },
    {
      headers: {
        "Cache-Control": "no-store, max-age=0",
      },
    }
  );
}
