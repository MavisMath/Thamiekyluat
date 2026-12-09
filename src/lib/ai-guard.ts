import { isAdminEmail } from "@/lib/admin";

export interface ResolveAiKeyInput {
  clientApiKey?: string;
  userEmail?: string | null;
  userId?: string | null;
  userPlan?: "free" | "pro";
  dailyAiLimit?: number;
}

export interface ResolveAiKeyResult {
  allowed: boolean;
  apiKey: string | null;
  keyLayer: "byok" | "server-admin" | "server-quota" | "none";
  warningMessage?: string;
  errorStatus?: number;
  remainingToday?: number | "unlimited";
}

// In-memory daily usage counter keyed by `${YYYY-MM-DD}:${actorKey}`
const globalQuota = globalThis as unknown as {
  __thamieAiDailyUsage?: Map<string, number>;
};

function getUsageMap(): Map<string, number> {
  if (!globalQuota.__thamieAiDailyUsage) {
    globalQuota.__thamieAiDailyUsage = new Map<string, number>();
  }
  return globalQuota.__thamieAiDailyUsage;
}

export function looksLikeStandardAiStudioKey(key: string): boolean {
  return key.startsWith("AIza") && key.length >= 25;
}

/**
 * Cơ chế Hybrid 3 lớp cho toàn bộ AI routes của Thamie Kỷ Luật:
 * - Lớp 1 (BYOK): Ưu tiên key cá nhân của user -> không giới hạn lượt server.
 * - Lớp 2 (Server key + Admin/Quota): Dùng GEMINI_API_KEY của server;
 *   Admin (`thamgiaovien2k4@gmail.com`) luôn không giới hạn; user thường kiểm tra hạn mức ngày theo Free/Pro.
 * - Lớp 3 (Fallback thân thiện): Báo rõ tiếng Việt khi thiếu key hoặc sai định dạng AIza...
 */
export function resolveHybridGeminiKey(
  input: ResolveAiKeyInput
): ResolveAiKeyResult {
  const byok = (input.clientApiKey || "").trim();
  const serverKey = (process.env.GEMINI_API_KEY || "").trim();

  // Layer 1: BYOK key from user
  if (byok && byok !== "your_gemini_api_key_here") {
    const formatWarn = !looksLikeStandardAiStudioKey(byok)
      ? "Lưu ý: Key cá nhân không bắt đầu bằng AIza... (nếu lỗi, hãy lấy key AIza... miễn phí từ Google AI Studio)."
      : undefined;
    return {
      allowed: true,
      apiKey: byok,
      keyLayer: "byok",
      remainingToday: "unlimited",
      warningMessage: formatWarn,
    };
  }

  // No server key configured
  if (!serverKey || serverKey === "your_gemini_api_key_here") {
    return {
      allowed: false,
      apiKey: null,
      keyLayer: "none",
      warningMessage:
        "Chưa cấu hình GEMINI_API_KEY — đang dùng chế độ dự phòng thông minh. Bạn có thể dán key AIza... (Google AI Studio) trong menu Cài đặt góc phải.",
    };
  }

  // Layer 2A: Admin email -> always unlimited
  if (isAdminEmail(input.userEmail)) {
    return {
      allowed: true,
      apiKey: serverKey,
      keyLayer: "server-admin",
      remainingToday: "unlimited",
    };
  }

  // Layer 2B: Free / Pro daily quota check
  const today = new Date().toISOString().slice(0, 10);
  const actor = (input.userId || input.userEmail || "guest").toLowerCase();
  const bucketKey = `${today}:${actor}`;
  const map = getUsageMap();
  const used = map.get(bucketKey) || 0;

  const limit =
    typeof input.dailyAiLimit === "number" && input.dailyAiLimit >= 0
      ? input.dailyAiLimit
      : input.userPlan === "pro"
      ? 999
      : 20;

  if (used >= limit) {
    return {
      allowed: false,
      apiKey: null,
      keyLayer: "server-quota",
      errorStatus: 429,
      remainingToday: 0,
      warningMessage: `Bạn đã dùng hết ${limit} lượt AI miễn phí hôm nay. Hãy dán Gemini API Key cá nhân (AIza... từ Google AI Studio) trong Avatar → Cài đặt để dùng không giới hạn!`,
    };
  }

  map.set(bucketKey, used + 1);
  return {
    allowed: true,
    apiKey: serverKey,
    keyLayer: "server-quota",
    remainingToday: Math.max(0, limit - (used + 1)),
    warningMessage: !looksLikeStandardAiStudioKey(serverKey)
      ? "Lưu ý: GEMINI_API_KEY trên server không bắt đầu bằng AIza... — nếu gọi AI thất bại, hãy kiểm tra key từ Google AI Studio."
      : undefined,
  };
}

/**
 * Chuẩn hóa thông báo lỗi Gemini sang tiếng Việt dễ hiểu (429 / sai key AIza... / mạng chậm).
 */
export function formatGeminiErrorVi(err: unknown, usedKey?: string | null): string {
  const raw = err instanceof Error ? err.message : String(err || "");
  const lower = raw.toLowerCase();

  if (lower.includes("429") || lower.includes("quota") || lower.includes("resource_exhausted")) {
    return "Gemini API đang chạm giới hạn lượt gọi (Lỗi 429). Vui lòng đợi 1 phút hoặc dán Gemini API Key cá nhân (AIza...) trong menu Cài đặt.";
  }

  if (
    lower.includes("api_key_invalid") ||
    lower.includes("api key not valid") ||
    lower.includes("401") ||
    lower.includes("403") ||
    (usedKey && !looksLikeStandardAiStudioKey(usedKey))
  ) {
    return "Gemini API Key chưa đúng định dạng hoặc chưa hợp lệ. Hãy kiểm tra và dùng key bắt đầu bằng AIza... lấy miễn phí tại Google AI Studio (aistudio.google.com/apikey).";
  }

  return "Kết nối Gemini AI tạm thời bị gián đoạn — hệ thống đã tự chuyển sang chế độ dự phòng để không gián đoạn trải nghiệm của bạn.";
}
