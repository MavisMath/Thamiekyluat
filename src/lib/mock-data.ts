import {
  Commitment,
  EcosystemQuickTask,
  ModeratorPersona,
  ReportSubmission,
  TaskCategory,
  VaultAppItem,
} from "@/types/discipline";

export const INITIAL_VAULT_APPS: VaultAppItem[] = [
  { id: "facebook", name: "Facebook", category: "Mạng xã hội", emoji: "📘", isLocked: true },
  { id: "messenger", name: "Messenger", category: "Nhắn tin", emoji: "💬", isLocked: true },
  { id: "tiktok", name: "TikTok", category: "Video ngắn", emoji: "🎵", isLocked: true },
  { id: "youtube", name: "YouTube", category: "Video", emoji: "▶️", isLocked: true },
  { id: "game", name: "Game (Liên Quân / Roblox)", category: "Trò chơi", emoji: "🎮", isLocked: true },
];

export const ECOSYSTEM_QUICK_TASKS: EcosystemQuickTask[] = [
  {
    id: "quick-thamie-study",
    label: "Học bài trên Thamie Study",
    appName: "Thamie Study",
    appUrl: "https://mavisstudy.vercel.app",
    emoji: "📚",
    defaultTitle: "Hoàn thành 1 phiên học ngoại ngữ / nghiên cứu trên Thamie Study",
    taskCategory: "WEB_STUDY",
    verifierType: "STUDY_QUIZ",
    defaultRewardMinutes: 25,
    targetCriteria:
      "Hoàn thành bài học trên Thamie Study và vượt qua 2/3 câu hỏi trắc nghiệm hiểu bài",
    antiCheatTemplate:
      "Chụp màn hình kết quả hoàn thành trên Thamie Study có hiển thị đồng hồ hiện tại + trả lời nhanh 3 câu hỏi hiểu bài",
    accentClass:
      "from-[#FFF0F4] to-[#FFE4EC] dark:from-[#3A2029] dark:to-[#2F1B22] border-[#F28BA8]",
  },
  {
    id: "quick-mathboard",
    label: "Luyện Toán trên MathBoard / Toán 9",
    appName: "MathBoard / Toán 9",
    appUrl: "https://mavischamhoc.onrender.com",
    emoji: "📐",
    defaultTitle: "Luyện giải 5 bài Toán trên MathBoard / Toán 9",
    taskCategory: "HOMEWORK_PAPER",
    verifierType: "HOMEWORK_GRADE",
    defaultRewardMinutes: 30,
    targetCriteria:
      "Giải hoàn chỉnh tối thiểu 5 bài Toán có trình bày bước làm và đạt từ 7.0/10 điểm",
    antiCheatTemplate:
      "Viết tay mã xác thực ngẫu nhiên vào góc vở hoặc góc bảng trắng MathBoard trước khi chụp minh chứng",
    accentClass:
      "from-[#FFF7E6] to-[#FDECC8] dark:from-[#3A2C19] dark:to-[#2E2214] border-[#EAB038]",
  },
  {
    id: "quick-sleep",
    label: "Đi ngủ đúng giờ với Chúc Bạn Ngủ Ngon",
    appName: "Chúc Bạn Ngủ Ngon",
    appUrl: "https://chucbanngungon-2.onrender.com",
    emoji: "🌙",
    defaultTitle: "Cam kết lên giường đi ngủ đúng giờ cùng Chúc Bạn Ngủ Ngon trước 23:00",
    taskCategory: "SLEEP_HABIT",
    verifierType: "LIVE_PHOTO",
    defaultRewardMinutes: 20,
    targetCriteria:
      "Bật chế độ thư giãn trên Chúc Bạn Ngủ Ngon và đặt điện thoại xa giường trước giờ cam kết",
    antiCheatTemplate:
      "Chụp ảnh góc phòng ngủ đã tắt đèn chính kèm ký hiệu tay chữ V hoặc màn hình Chúc Bạn Ngủ Ngon",
    accentClass:
      "from-[#F4F0FF] to-[#EAE2FF] dark:from-[#2B223D] dark:to-[#231B31] border-violet-400",
  },
  {
    id: "quick-life-coach",
    label: "Đồng bộ mục tiêu từ Mavis Life Coach",
    appName: "Mavis Life Coach",
    appUrl: "https://mavisagentquanlycuocsong-252.streamlit.app",
    emoji: "🧭",
    defaultTitle: "Rà soát & hoàn thành mục tiêu trọng tâm hôm nay từ Mavis Life Coach",
    taskCategory: "CUSTOM_LIFE",
    verifierType: "LIVE_PHOTO",
    defaultRewardMinutes: 25,
    targetCriteria:
      "Xác nhận mục tiêu ưu tiên số 1 trong ngày từ Mavis Life Coach đã được thực hiện trọn vẹn",
    antiCheatTemplate:
      "Chụp ảnh kết quả thực tế kèm dấu hiệu tay ngẫu nhiên hoặc ảnh checklist đã tick xong trên Mavis Life Coach",
    accentClass:
      "from-[#FFF3E8] to-[#FDE4D0] dark:from-[#3A261B] dark:to-[#2E1E16] border-[#C97D4D]",
  },
];

export const PERSONA_META: Record<
  ModeratorPersona,
  {
    id: ModeratorPersona;
    name: string;
    shortName: string;
    emoji: string;
    tagline: string;
    badgeLabel: string;
    mood: "strict" | "cheer" | "happy";
    vaultLockedLine: (pending: number) => string;
    vaultUnlockedLine: string;
    verifyPromptLine: string;
    supervisorLine: string;
    setupLine: string;
    passFeedback: (rewardMinutes: number) => string;
    failFeedback: string;
  }
> = {
  STRICT_MAVIS: {
    id: "STRICT_MAVIS",
    name: "Mavis Nghiêm Khắc",
    shortName: "Nghiêm Khắc",
    emoji: "👩‍🏫",
    tagline: "Kiểu mẹ giám thị • Không nhân nhượng, xong việc mới nói chuyện thưởng!",
    badgeLabel: "Giám thị Mavis (Nghiêm khắc)",
    mood: "strict",
    vaultLockedLine: (pending) =>
      `Này nhé! Còn tận ${pending} nhiệm vụ chưa xong. Đừng mơ đụng vào TikTok hay Game khi chưa nộp đủ minh chứng thật cho Mavis!`,
    vaultUnlockedLine:
      "Được rồi, hôm nay làm ăn nghiêm túc đấy! Két Sắt đã mở — chơi có chừng mực thôi nhé.",
    verifyPromptLine:
      "Nộp ảnh chụp trực tiếp đúng mã chống gian lận! Đừng hòng lấy ảnh cũ qua mắt Giám thị Mavis.",
    supervisorLine:
      "Báo cáo rõ ràng, minh bạch từng điểm số. Phụ huynh cứ yên tâm duyệt hoặc bắt làm lại nếu chưa đạt chuẩn!",
    setupLine:
      "Cài ngay iOS Shortcuts và Gemini API Key đi, khóa chặt từ gốc thì mới rèn kỷ luật thành công!",
    passFeedback: (mins) =>
      `Tạm ổn, đúng quy định! Mavis duyệt cộng +${mins} phút giải trí. Lần sau giữ vững phong độ nhé.`,
    failFeedback:
      "Chưa đạt chuẩn! Làm lại nghiêm túc rồi nộp lại cho Mavis chấm.",
  },
  FUNNY_COACH: {
    id: "FUNNY_COACH",
    name: "Huấn Luyện Viên Hài Hước",
    shortName: "HLV Hài Hước",
    emoji: "🏋️",
    tagline: "Cà khịa nhẹ nhàng, bơm năng lượng cực cháy kiểu phòng gym!",
    badgeLabel: "HLV Thamie (Hài hước)",
    mood: "cheer",
    vaultLockedLine: (pending) =>
      `Ê chiến thần kỷ luật ơi! Còn ${pending} nhiệm vụ đang đứng chặn cửa Két Sắt kìa. Xử gọn lẹ đi rồi mình bung lụa giải trí nha!`,
    vaultUnlockedLine:
      "ĐỈNH NÓC KỊCH TRẦN! Hôm nay bạn thắng đẹp rồi, Két Sắt mở toang — quẩy thôi nào!",
    verifyPromptLine:
      "Giơ tay chữ V hoặc viết mã thật ngầu lên nào! Camera sẵn sàng, cho AI thấy thực lực hàng real!",
    supervisorLine:
      "Góc chỉ huy của Phụ huynh & Chiến hữu! Giao bài cực mượt, chấm điểm cực gắt, thưởng phút cực đã!",
    setupLine:
      "Lắp giáp iOS Shortcuts & nạp năng lượng Gemini API Key để khóa app siêu mượt nào!",
    passFeedback: (mins) =>
      `10 điểm không có nhưng! Cộng nóng +${mins} phút vào Ngân hàng Thời gian, chiến thần thực thụ!`,
    failFeedback:
      "Ối giời ơi, trượt nhẹ rồi chiến thần ơi! Hít sâu làm lại một cú chốt hạ đẹp hơn nào!",
  },
  GENTLE_THAMIE: {
    id: "GENTLE_THAMIE",
    name: "Thamie Nhẹ Nhàng Động Viên",
    shortName: "Nhẹ Nhàng",
    emoji: "🦋",
    tagline: "Ấm áp, dịu dàng, đồng hành từng bước nhỏ bền bỉ mỗi ngày.",
    badgeLabel: "Thamie Chibi (Động viên)",
    mood: "happy",
    vaultLockedLine: (pending) =>
      `Cố lên bạn nhé! Chỉ còn ${pending} việc nhỏ nữa thôi là Két Sắt sẽ mở ra. Làm từng bước một, Thamie luôn ở đây cổ vũ bạn!`,
    vaultUnlockedLine:
      "Tuyệt vời quá! Bạn đã giữ trọn lời hứa với chính mình hôm nay. Hãy nghỉ ngơi và tận hưởng phần thưởng xứng đáng nhé!",
    verifyPromptLine:
      "Mình cùng nộp minh chứng thật xinh nhé! Nhớ thực hiện thử thách chống gian lận nhỏ để AI xác nhận ngay cho bạn.",
    supervisorLine:
      "Không gian đồng hành ấm áp giữa Phụ huynh và bạn nhỏ: ghi nhận mọi nỗ lực và gửi Phiếu Report thật rõ ràng.",
    setupLine:
      "Bạn dán Gemini API Key cá nhân và thiết lập iOS Shortcuts tại đây để Thamie bảo vệ thời gian tập trung cho bạn nhé.",
    passFeedback: (mins) =>
      `Bạn làm tốt lắm! Thamie đã cộng +${mins} phút thưởng vào Ngân hàng Thời gian cho bạn rồi nè.`,
    failFeedback:
      "Không sao đâu, mình thử lại thêm một chút nữa là sẽ đạt chuẩn ngay thôi!",
  },
};

export const TASK_CATEGORY_META: Record<
  TaskCategory,
  { label: string; emoji: string; badgeClass: string }
> = {
  HEALTH_WORKOUT: {
    label: "Vận động & Sức khỏe",
    emoji: "🏃",
    badgeClass:
      "bg-emerald-100 text-emerald-900 border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-200 dark:border-emerald-700",
  },
  HOMEWORK_PAPER: {
    label: "Bài tập & Toán",
    emoji: "📝",
    badgeClass:
      "bg-amber-100 text-amber-950 border-amber-300 dark:bg-amber-950/60 dark:text-amber-200 dark:border-amber-700",
  },
  WEB_STUDY: {
    label: "Học online & Ngoại ngữ",
    emoji: "💻",
    badgeClass:
      "bg-pink-100 text-pink-900 border-pink-300 dark:bg-pink-950/60 dark:text-pink-200 dark:border-pink-700",
  },
  SLEEP_HABIT: {
    label: "Thói quen Giấc ngủ",
    emoji: "🌙",
    badgeClass:
      "bg-violet-100 text-violet-900 border-violet-300 dark:bg-violet-950/60 dark:text-violet-200 dark:border-violet-700",
  },
  NUTRITION_HABIT: {
    label: "Ăn uống Healthy",
    emoji: "🥗",
    badgeClass:
      "bg-lime-100 text-lime-900 border-lime-300 dark:bg-lime-950/60 dark:text-lime-200 dark:border-lime-700",
  },
  CUSTOM_LIFE: {
    label: "Kỷ luật Đời sống",
    emoji: "✨",
    badgeClass:
      "bg-orange-100 text-orange-950 border-orange-300 dark:bg-orange-950/60 dark:text-orange-200 dark:border-orange-700",
  },
};

export const INITIAL_COMMITMENTS: Commitment[] = [
  {
    id: "c-1",
    title: "Làm xong 10 câu Toán hình học chương 2 trên MathBoard / vở giấy",
    taskCategory: "HOMEWORK_PAPER",
    verifierType: "HOMEWORK_GRADE",
    verificationMethod: "Chụp ảnh trực tiếp trang vở làm bài để Gemini Vision chấm thang 10",
    targetCriteria:
      "Hoàn thành đủ 10/10 câu có trình bày lời giải rõ ràng, đạt tối thiểu 7.0 điểm",
    antiCheatChallenge:
      "Viết tay mã #4821 vào góc trên bên phải tờ giấy bài làm trước khi chụp",
    approvalMode: "HYBRID_CONDITIONAL",
    minPassScore: 7.0,
    rewardMinutes: 30,
    status: "PENDING",
    assignedBy: "Phụ huynh / Giám sát",
    dueDate: "Hôm nay • 20:30",
    ecosystemAppName: "MathBoard / Toán 9",
    ecosystemAppUrl: "https://mavischamhoc.onrender.com",
    ruleSource: "ecosystem",
  },
  {
    id: "c-2",
    title: "Ăn tối healthy không tinh bột, nhiều rau xanh",
    taskCategory: "NUTRITION_HABIT",
    verifierType: "LIVE_PHOTO",
    verificationMethod: "Chụp ảnh trực tiếp đĩa thức ăn qua Camera (chặn ảnh Thư viện)",
    targetCriteria:
      "Khẩu phần ăn có rau xanh và đạm, không có cơm trắng/mì gói/đồ chiên",
    antiCheatChallenge:
      "Giơ 2 ngón tay chữ V ngay cạnh đĩa thức ăn khi chụp trực tiếp",
    approvalMode: "AI_AUTO",
    minPassScore: 7.5,
    rewardMinutes: 20,
    status: "PENDING",
    assignedBy: "Tự cam kết (Solo)",
    dueDate: "Hôm nay • 19:30",
    ruleSource: "smart-fallback",
  },
  {
    id: "c-3",
    title: "Học 20 từ vựng IELTS trên Thamie Study",
    taskCategory: "WEB_STUDY",
    verifierType: "STUDY_QUIZ",
    verificationMethod:
      "Chụp màn hình hoàn thành trên Thamie Study + trả lời nhanh 3 câu trắc nghiệm hiểu bài",
    targetCriteria:
      "Trả lời đúng tối thiểu 2/3 câu trắc nghiệm hiểu bài trong 30 giây/câu",
    antiCheatChallenge:
      "Chụp ảnh màn hình kết quả trên Thamie Study hiển thị giờ hiện tại + vượt qua 2/3 câu Quiz",
    approvalMode: "AI_AUTO",
    minPassScore: 7.0,
    rewardMinutes: 25,
    status: "PENDING",
    assignedBy: "Tự cam kết (Solo)",
    dueDate: "Hôm nay • 21:00",
    ecosystemAppName: "Thamie Study",
    ecosystemAppUrl: "https://mavisstudy.vercel.app",
    ruleSource: "ecosystem",
  },
  {
    id: "c-4",
    title: "Chạy bộ hoặc đi bộ nhanh 30 phút buổi chiều",
    taskCategory: "HEALTH_WORKOUT",
    verifierType: "HEALTH_SYNC",
    verificationMethod:
      "Đồng bộ dữ liệu vận động từ Apple HealthKit / Android Health Connect",
    targetCriteria:
      "Đồng bộ tối thiểu 30 phút vận động hoặc 4.000 bước (wasUserEntered == false)",
    antiCheatChallenge:
      "Hệ thống tự lọc dữ liệu nhập tay (wasUserEntered == false) và đối chiếu đúng ngày hôm nay",
    approvalMode: "AI_AUTO",
    minPassScore: 8.0,
    rewardMinutes: 30,
    status: "COMPLETED",
    assignedBy: "Tự cam kết (Solo)",
    dueDate: "Hôm nay • 18:00",
    ruleSource: "smart-fallback",
  },
];

export const INITIAL_REPORTS: ReportSubmission[] = [
  {
    id: "r-1",
    commitmentId: "c-4",
    commitmentTitle: "Chạy bộ hoặc đi bộ nhanh 30 phút buổi chiều",
    studentName: "Minh Anh",
    submittedAt: "Hôm nay, 17:48",
    verifierType: "HEALTH_SYNC",
    proofImageUrl: null,
    antiCheatChallenge: "Xác thực Apple HealthKit (wasUserEntered == false)",
    antiCheatPassed: true,
    aiCompletionRate: 100,
    aiScore: 9.5,
    aiReportSummary:
      "Đã đồng bộ từ Apple HealthKit: 34 phút chạy bộ ngoài trời, 4.620 bước, xác thực wasUserEntered = false.",
    feedbackMessage:
      "Xuất sắc! Dữ liệu sức khỏe chuẩn chỉnh, đã tự động cộng +30 phút vào Ngân hàng Thời gian.",
    emergencyCountAtSubmit: 0,
    parentMessage: null,
    bonusMinutesAwarded: 0,
    status: "APPROVED",
  },
  {
    id: "r-2",
    commitmentId: "c-demo",
    commitmentTitle: "Làm đề ôn Toán 9 hình học & Dọn gọn bàn học",
    studentName: "Minh Anh",
    submittedAt: "Hôm nay, 16:15",
    verifierType: "HOMEWORK_GRADE",
    proofImageUrl: null,
    antiCheatChallenge: "Viết tay mã #4821 vào góc trên bên phải tờ giấy bài làm",
    antiCheatPassed: true,
    aiCompletionRate: 90,
    aiScore: 8.5,
    aiReportSummary:
      "Đã làm 9/10 câu (đúng 8 câu, câu 7 sai dấu ở bước rút gọn phân thức). Phát hiện rõ mã viết tay #4821 ở góc phải tờ giấy.",
    feedbackMessage:
      "Giám thị AI chấm 8.5/10 — Đạt chuẩn! Trạng thái PENDING_APPROVAL đang chờ Phụ huynh xem Phiếu Report và bấm Duyệt.",
    emergencyCountAtSubmit: 0,
    parentMessage: null,
    bonusMinutesAwarded: 0,
    status: "WAITING_APPROVAL",
  },
];

export interface WeeklyDayStat {
  day: string;
  completionRate: number;
  studyWorkoutMinutes: number;
  streakDone: boolean;
}

export const WEEKLY_HISTORY_BASE: WeeklyDayStat[] = [
  { day: "T2", completionRate: 100, studyWorkoutMinutes: 85, streakDone: true },
  { day: "T3", completionRate: 80, studyWorkoutMinutes: 65, streakDone: true },
  { day: "T4", completionRate: 100, studyWorkoutMinutes: 95, streakDone: true },
  { day: "T5", completionRate: 100, studyWorkoutMinutes: 75, streakDone: true },
  { day: "T6", completionRate: 75, studyWorkoutMinutes: 60, streakDone: true },
  { day: "T7", completionRate: 100, studyWorkoutMinutes: 110, streakDone: true },
];

export const VERIFIER_META: Record<
  Commitment["verifierType"],
  { label: string; shortLabel: string; badgeClass: string; description: string }
> = {
  HEALTH_SYNC: {
    label: "Đồng bộ Sức khỏe",
    shortLabel: "HEALTH_SYNC",
    badgeClass:
      "bg-emerald-100 text-emerald-900 border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-200 dark:border-emerald-700",
    description: "Apple HealthKit / Health Connect (chặn dữ liệu nhập tay)",
  },
  LIVE_PHOTO: {
    label: "Ảnh chụp trực tiếp",
    shortLabel: "LIVE_PHOTO",
    badgeClass:
      "bg-pink-100 text-pink-900 border-pink-300 dark:bg-pink-950/60 dark:text-pink-200 dark:border-pink-700",
    description: "Camera trực tiếp + Thử thách chống gian lận ngẫu nhiên",
  },
  HOMEWORK_GRADE: {
    label: "Chấm bài tập giấy",
    shortLabel: "HOMEWORK_GRADE",
    badgeClass:
      "bg-amber-100 text-amber-950 border-amber-300 dark:bg-amber-950/60 dark:text-amber-200 dark:border-amber-700",
    description: "Gemini Vision đếm câu, chấm thang 10 + mã 4 số viết tay",
  },
  STUDY_QUIZ: {
    label: "Trắc nghiệm hiểu bài",
    shortLabel: "STUDY_QUIZ",
    badgeClass:
      "bg-violet-100 text-violet-900 border-violet-300 dark:bg-violet-950/60 dark:text-violet-200 dark:border-violet-700",
    description: "AI sinh nhanh 3 câu hỏi (30s/câu), đúng tối thiểu 2/3",
  },
};

export const APPROVAL_MODE_LABELS: Record<Commitment["approvalMode"], string> = {
  AI_AUTO: "AI Tự động duyệt",
  HUMAN_APPROVAL: "Phụ huynh duyệt tay",
  HYBRID_CONDITIONAL: "AI ≥ 7.0 tự mở + Gửi Report",
};
