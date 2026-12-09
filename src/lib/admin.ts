/**
 * Danh sách email Quản trị viên (Admin) của Thamie Kỷ Luật.
 * Mặc định gồm `thamgiaovien2k4@gmail.com` và có thể mở rộng qua biến môi trường
 * `NEXT_PUBLIC_ADMIN_EMAILS` (ngăn cách bởi dấu phẩy).
 */
export const DEFAULT_ADMIN_EMAILS = ["thamgiaovien2k4@gmail.com"] as const;

export function getAdminEmails(): string[] {
  const envRaw = process.env.NEXT_PUBLIC_ADMIN_EMAILS || "";
  const extra = envRaw
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);

  return Array.from(
    new Set([
      ...DEFAULT_ADMIN_EMAILS.map((e) => e.toLowerCase()),
      ...extra,
    ])
  );
}

export function isAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  const normalized = email.trim().toLowerCase();
  return getAdminEmails().includes(normalized);
}
