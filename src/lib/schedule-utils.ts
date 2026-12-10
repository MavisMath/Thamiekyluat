import type { RubricCategory, RubricCheckpoint } from "@/types/discipline";

export interface ParsedScheduleTask {
  id: string;
  title: string;
  dayOfWeek: number; // 0=CN, 1=T2, 2=T3, 3=T4, 4=T5, 5=T6, 6=T7, -1=mỗi ngày
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  durationMinutes: number;
  isVague: boolean;
  resolvedCriterion?: string;
  suggestedQuantities: string[];
  suggestedCategory: RubricCategory;
  suggestedMethod: "live_photo" | "oral_quiz" | "focus_camera" | "external_app";
  suggestedCheckpoints: RubricCheckpoint[];
  calendarEventId?: string;
  scheduledStart?: string;
  scheduledEnd?: string;
}

const QUANTIFIED_PATTERN =
  /(\d+\s*(câu|đề|trang|từ|chữ|bài|chương|km|lần|hiệp|set|test|essay|video|unit|lesson|phút|p\b|min)|full\s*test|task\s*[12])/i;

const SKIP_LEISURE_PATTERN =
  /(ăn sáng|ăn trưa|ăn tối|nghỉ trưa|ngủ trưa|đi ngủ|tắm|ăn cơm|giải lao)/i;

export function getVietnamDayOfWeek(now = new Date()): number {
  const weekday = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Ho_Chi_Minh",
    weekday: "short",
  }).format(now);
  const map: Record<string, number> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
  };
  return map[weekday] ?? now.getDay();
}

export function formatDayOfWeekVN(dow: number): string {
  const labels: Record<number, string> = {
    [-1]: "Mỗi ngày",
    0: "Chủ nhật",
    1: "Thứ 2",
    2: "Thứ 3",
    3: "Thứ 4",
    4: "Thứ 5",
    5: "Thứ 6",
    6: "Thứ 7",
  };
  return labels[dow] ?? "Hôm nay";
}

export function detectCategoryFromTitle(title: string): RubricCategory {
  const t = title.toLowerCase();
  if (/(chạy|gym|võ|yoga|tập thể dục|bơi|đạp xe|thể thao|workout|cardio|plank)/.test(t)) {
    return "fitness";
  }
  if (/(đọc|sách|lý thuyết|tài liệu|nghiên cứu|từ vựng|reading)/.test(t)) {
    return "reading";
  }
  if (/(viết|essay|code|lập trình|blog|báo cáo|slide|thiết kế|writing)/.test(t)) {
    return "writing";
  }
  return "homework";
}

export function suggestQuantitiesForTitle(title: string): string[] {
  const t = title.toLowerCase();
  if (/ielts|tiếng anh|english|toeic/.test(t)) {
    return [
      "Làm 1 Full Test",
      "Viết 2 bài Essay",
      "Học 50 từ + Trả bài miệng",
    ];
  }
  if (/toán|lý|hóa|đề|bài tập/.test(t)) {
    return [
      "Giải xong 15 câu có bước giải",
      "Làm trọn 1 đề thi thử (≥ 8/10)",
      "Hoàn thành 3 trang bài tập viết tay",
    ];
  }
  if (/đọc|sách|lý thuyết/.test(t)) {
    return [
      "Đọc 20 trang + Tóm tắt 3 ý chính",
      "Hoàn thành 1 chương + Trả bài miệng AI",
      "Ghi chú 5 từ khóa cốt lõi",
    ];
  }
  if (/code|lập trình|dự án|công việc|viết/.test(t)) {
    return [
      "Hoàn thành 1 tính năng chạy không lỗi",
      "Viết đủ 500 chữ bản nháp hoàn chỉnh",
      "Đóng xong 3 đầu mục checklist",
    ];
  }
  if (/tập|chạy|võ|gym|yoga|thể thao/.test(t)) {
    return [
      "Tập đủ 30 phút liên tục trên Camera",
      "Chạy đủ 3 km (chụp ảnh Strava)",
      "Hoàn thành 4 hiệp bài tập chính",
    ];
  }
  return [
    "Hoàn thành 10 đầu mục cụ thể",
    "Tạo ra 1 sản phẩm chụp ảnh kiểm duyệt",
    "Trả bài miệng AI đạt ≥ 2/3 câu",
  ];
}

export function isTitleVague(title: string): boolean {
  const clean = title.trim();
  if (!clean) return true;
  // Hours alone (e.g. "Học IELTS 4 tiếng") are still vague because they lack measurable output!
  const withoutHoursOnly = clean.replace(/\d+\s*(tiếng|giờ|h\b|hr|hrs)/gi, "").trim();
  if (QUANTIFIED_PATTERN.test(withoutHoursOnly)) {
    return false;
  }
  return true;
}

export function isNonLockLeisureTask(title: string): boolean {
  return SKIP_LEISURE_PATTERN.test(title);
}

function addMinutesToHHMM(startHHMM: string, addMins: number): string {
  const [h, m] = startHHMM.split(":").map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return startHHMM;
  const total = (h * 60 + m + addMins) % (24 * 60);
  const nh = Math.floor(total / 60);
  const nm = total % 60;
  return `${String(nh).padStart(2, "0")}:${String(nm).padStart(2, "0")}`;
}

export function buildAutoCheckpoints(
  title: string,
  startTime: string,
  durationMinutes: number
): RubricCheckpoint[] {
  if (durationMinutes <= 60) return [];
  const count = durationMinutes >= 180 ? 4 : durationMinutes >= 120 ? 3 : 2;
  const stepMins = Math.round(durationMinutes / count);
  const checkpoints: RubricCheckpoint[] = [];

  for (let i = 1; i <= count; i++) {
    const pct = Math.round((i / count) * 100);
    checkpoints.push({
      id: `cp-${Date.now()}-${i}`,
      time: addMinutesToHHMM(startTime || "14:00", stepMins * i),
      deliverable:
        i === count
          ? `Hoàn thành 100% "${title}" & nộp kiểm duyệt`
          : `Chặng ${i}: Xong ${pct}% khối lượng "${title}"`,
    });
  }
  return checkpoints;
}
