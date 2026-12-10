import type {
  DisciplineModeId,
  DisciplineProfile,
  DisciplineProfileRole,
  StrictnessLevel,
} from "@/types/discipline";

export interface ModeRuleLine {
  label: string;
  status: "allow" | "deny" | "warn";
  text: string;
}

export interface DisciplineModeSpec {
  id: DisciplineModeId;
  group: "self" | "supervised";
  name: string;
  shortBadge: string;
  levelLabel: string;
  /** Higher rank = stricter; when LOCKED user can only move to rank >= currentRank */
  rank: number;
  mappedRole: DisciplineProfileRole;
  mappedStrictness: StrictnessLevel;
  accentBg: string;
  accentText: string;
  rules: ModeRuleLine[];
}

export const DISCIPLINE_MODES: DisciplineModeSpec[] = [
  {
    id: "balanced",
    group: "self",
    name: "Cân Bằng",
    shortBadge: "Chế độ Cân Bằng",
    levelLabel: "Cấp 1 • Linh hoạt",
    rank: 1,
    mappedRole: "self",
    mappedStrictness: "balanced",
    accentBg: "bg-emerald-500/18",
    accentText: "text-emerald-700 dark:text-emerald-300",
    rules: [
      { label: "Xóa / sửa giao ước", status: "deny", text: "Không thể tự xóa sau khi ký" },
      { label: "Vay 5 phút khẩn cấp", status: "allow", text: "Có (qua thử thách nhanh 15 giây)" },
      { label: "Đầu hàng sau 60s", status: "allow", text: "Có (tịch thu thưởng hôm nay)" },
      { label: "Độ gắt AI & Phạt", status: "warn", text: "Chấm tiêu chuẩn • Trừ Streak khi bỏ" },
      { label: "Đổi chế độ khi khóa", status: "warn", text: "Chỉ được tăng lên cấp cứng rắn hơn" },
    ],
  },
  {
    id: "strict",
    group: "self",
    name: "Nghiêm Khắc",
    shortBadge: "Chế độ Nghiêm Khắc",
    levelLabel: "Cấp 2 • Chuẩn thép",
    rank: 2,
    mappedRole: "self",
    mappedStrictness: "strict",
    accentBg: "bg-[#E5A93C]/22",
    accentText: "text-[#9A6311] dark:text-[#FCE29F]",
    rules: [
      { label: "Xóa / sửa giao ước", status: "deny", text: "Cấm xóa hoàn toàn sau khi niêm phong" },
      { label: "Vay 5 phút khẩn cấp", status: "deny", text: "Không cho phép vay mở gấp" },
      { label: "Đầu hàng sau 60s", status: "warn", text: "Có (chờ 60s & mất hết thưởng)" },
      { label: "Độ gắt AI & Phạt", status: "warn", text: "Soi kỹ Rubric • Auto-Fail nếu trễ" },
      { label: "Đổi chế độ khi khóa", status: "warn", text: "Chỉ được nâng lên Tử Chiến / Giám Sát" },
    ],
  },
  {
    id: "hardcore",
    group: "self",
    name: "Tử Chiến",
    shortBadge: "Chế độ Tử Chiến",
    levelLabel: "Cấp 3 • Không khoan nhượng",
    rank: 3,
    mappedRole: "self",
    mappedStrictness: "hardcore",
    accentBg: "bg-[#D9777F]/22",
    accentText: "text-[#B9525B] dark:text-[#F29AA2]",
    rules: [
      { label: "Xóa / sửa giao ước", status: "deny", text: "Khóa chết tuyệt đối, không lối thoát" },
      { label: "Vay 5 phút khẩn cấp", status: "deny", text: "Ẩn hoàn toàn, không thể vay giờ" },
      { label: "Đầu hàng sau 60s", status: "deny", text: "Ẩn hoàn toàn nút chấp nhận thất bại" },
      { label: "Độ gắt AI & Phạt", status: "deny", text: "AI gắt tối đa • Trừ Streak ngay" },
      { label: "Đổi chế độ khi khóa", status: "deny", text: "Khóa cứng đến khi hoàn thành xong việc" },
    ],
  },
  {
    id: "parent",
    group: "supervised",
    name: "Phụ Huynh – Con Cái",
    shortBadge: "Phụ Huynh – Con Cái",
    levelLabel: "Bảo vệ PIN 6 số",
    rank: 4,
    mappedRole: "parent",
    mappedStrictness: "strict",
    accentBg: "bg-sky-500/18",
    accentText: "text-sky-700 dark:text-sky-300",
    rules: [
      { label: "Xóa / sửa giao ước", status: "warn", text: "Chỉ bố mẹ có PIN 6 số được can thiệp" },
      { label: "Vay 5 phút khẩn cấp", status: "deny", text: "Không cho phép trẻ tự mở gấp" },
      { label: "Đầu hàng sau 60s", status: "deny", text: "Thay bằng quyền duyệt tay của bố mẹ" },
      { label: "Độ gắt AI & Phạt", status: "warn", text: "AI chấm sơ bộ + lưu Report cho bố mẹ" },
      { label: "Đổi chế độ khi khóa", status: "deny", text: "Mọi thay đổi đều bắt nhập PIN 6 số" },
    ],
  },
  {
    id: "buddy",
    group: "supervised",
    name: "Giám Sát Chéo",
    shortBadge: "Chế độ Giám Sát Chéo",
    levelLabel: "Nhóm / Cặp đôi",
    rank: 3,
    mappedRole: "group",
    mappedStrictness: "strict",
    accentBg: "bg-purple-500/18",
    accentText: "text-purple-700 dark:text-purple-300",
    rules: [
      { label: "Xóa / sửa giao ước", status: "deny", text: "Cấm tự ý xóa sau khi niêm phong" },
      { label: "Vay 5 phút khẩn cấp", status: "deny", text: "Không cho phép tự vay mở gấp" },
      { label: "Đầu hàng sau 60s", status: "warn", text: "Báo trực tiếp cho người giám sát" },
      { label: "Độ gắt AI & Phạt", status: "warn", text: "Ghi lịch sử vi phạm & trừ Streak" },
      { label: "Đổi chế độ khi khóa", status: "warn", text: "Không thể hạ cấp khi đang có việc khóa" },
    ],
  },
];

export function getModeSpec(modeId: DisciplineModeId): DisciplineModeSpec {
  return (
    DISCIPLINE_MODES.find((m) => m.id === modeId) || DISCIPLINE_MODES[1]
  );
}

export function resolveProfileModeId(
  profile?: DisciplineProfile | null
): DisciplineModeId {
  if (profile?.modeId) return profile.modeId;
  if (profile?.role === "parent") return "parent";
  if (profile?.role === "group") return "buddy";
  if (profile?.strictness === "hardcore") return "hardcore";
  if (profile?.strictness === "balanced") return "balanced";
  return "strict";
}
