"use client";

import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  Award,
  BarChart3,
  CheckCircle2,
  ClipboardCheck,
  Flame,
  Gift,
  KeyRound,
  Lock,
  MessageSquareWarning,
  Send,
  ShieldCheck,
  Sparkles,
  Unlock,
  UserCheck,
  Users,
  X,
  XCircle,
} from "lucide-react";
import {
  ApprovalMode,
  Commitment,
  EmergencyLog,
  OperationMode,
  ReportSubmission,
  VerifierType,
} from "@/types/discipline";
import { VERIFIER_META, WEEKLY_HISTORY_BASE } from "@/lib/mock-data";

interface SupervisorPanelProps {
  operationMode: OperationMode;
  parentPin: string;
  parentUnlocked: boolean;
  commitments: Commitment[];
  reports: ReportSubmission[];
  emergencyLogs: EmergencyLog[];
  onChangeOperationMode: (mode: OperationMode) => void;
  onUnlockParent: (pinAttempt: string) => boolean;
  onLockParent: () => void;
  onChangeParentPin: (newPin: string) => void;
  onAssignRemoteTask: (payload: {
    title: string;
    verifierType: VerifierType;
    approvalMode: ApprovalMode;
    minPassScore: number;
    minCompletionPercent: number;
    rewardMinutes: number;
  }) => void;
  onReviewReport: (
    reportId: string,
    decision: "APPROVED" | "REJECTED",
    parentMessage?: string
  ) => void;
  onBonusMinutes: (reportId: string, bonusMinutes: number) => void;
}

export function SupervisorPanel({
  operationMode,
  parentPin,
  parentUnlocked,
  commitments,
  reports,
  emergencyLogs,
  onChangeOperationMode,
  onUnlockParent,
  onLockParent,
  onChangeParentPin,
  onAssignRemoteTask,
  onReviewReport,
  onBonusMinutes,
}: SupervisorPanelProps) {
  // PIN Gate states
  const [pinInput, setPinInput] = useState("");
  const [pinError, setPinError] = useState(false);
  const [showChangePin, setShowChangePin] = useState(false);
  const [newPinDraft, setNewPinDraft] = useState("");
  const [pinSavedToast, setPinSavedToast] = useState(false);

  // Assign task form states
  const [title, setTitle] = useState("");
  const [verifierType, setVerifierType] = useState<VerifierType>("HOMEWORK_GRADE");
  const [approvalMode, setApprovalMode] =
    useState<ApprovalMode>("HYBRID_CONDITIONAL");
  const [minPassScore, setMinPassScore] = useState(7.0);
  const [minCompletionPercent, setMinCompletionPercent] = useState(100);
  const [rewardMinutes, setRewardMinutes] = useState(45);
  const [assignedToast, setAssignedToast] = useState(false);

  // Reject with message modal/inline state
  const [rejectingReportId, setRejectingReportId] = useState<string | null>(null);
  const [rejectMessage, setRejectMessage] = useState("");
  const [zoomedImageUrl, setZoomedImageUrl] = useState<string | null>(null);

  // Weekly Analytics computed live with today's data
  const weeklyStats = useMemo(() => {
    const total = commitments.length || 1;
    const completed = commitments.filter((c) => c.status === "COMPLETED").length;
    const todayRate = Math.round((completed / total) * 100);
    const todayMinutes = commitments
      .filter((c) => c.status === "COMPLETED")
      .reduce((acc, c) => acc + c.rewardMinutes, 0);

    const days = [
      ...WEEKLY_HISTORY_BASE,
      {
        day: "CN",
        completionRate: todayRate,
        studyWorkoutMinutes: Math.max(todayMinutes, 30),
        streakDone: completed > 0,
      },
    ];

    const avgRate = Math.round(
      days.reduce((sum, d) => sum + d.completionRate, 0) / days.length
    );
    const totalMinutes = days.reduce((sum, d) => sum + d.studyWorkoutMinutes, 0);
    const streakDays = days.filter((d) => d.streakDone).length;

    return { days, avgRate, totalMinutes, streakDays };
  }, [commitments]);

  const handlePinSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    const ok = onUnlockParent(pinInput);
    if (ok) {
      setPinInput("");
      setPinError(false);
    } else {
      setPinError(true);
      setPinInput("");
    }
  };

  const handlePinDigit = (digit: string) => {
    setPinError(false);
    const next = (pinInput + digit).slice(0, 4);
    setPinInput(next);
    if (next.length === 4) {
      setTimeout(() => {
        const ok = onUnlockParent(next);
        if (ok) {
          setPinInput("");
          setPinError(false);
        } else {
          setPinError(true);
          setPinInput("");
        }
      }, 120);
    }
  };

  const handleSaveNewPin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{4}$/.test(newPinDraft)) return;
    onChangeParentPin(newPinDraft);
    setNewPinDraft("");
    setShowChangePin(false);
    setPinSavedToast(true);
    setTimeout(() => setPinSavedToast(false), 2500);
  };

  const handleAssign = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onAssignRemoteTask({
      title: title.trim(),
      verifierType,
      approvalMode,
      minPassScore,
      minCompletionPercent,
      rewardMinutes,
    });
    setTitle("");
    setAssignedToast(true);
    setTimeout(() => setAssignedToast(false), 3000);
  };

  const handleConfirmReject = (reportId: string) => {
    onReviewReport(
      reportId,
      "REJECTED",
      rejectMessage.trim() ||
        "Con kiểm tra lại câu sai và chụp lại minh chứng rõ nét gửi mẹ/người giám sát nhé!"
    );
    setRejectingReportId(null);
    setRejectMessage("");
  };

  const waitingCount = reports.filter((r) => r.status === "WAITING_APPROVAL").length;

  return (
    <div className="space-y-5">
      {/* Row 1: Operation Mode Switcher (Solo vs Supervisor) */}
      <div className="thamie-card p-4 sm:p-5 bg-gradient-to-r from-[#FFF6EA] via-[#FFFFFF] to-[#FFF0F5] dark:from-[#2C1F1A] dark:via-[#281D18] dark:to-[#321F27] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-[#FDE8EE] dark:bg-[#3A222B] text-[#C65377] dark:text-[#F49BB4] flex items-center justify-center shrink-0">
            <Users className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-black text-[#3A2418] dark:text-[#FDF5EC]">
              Chế độ Vận hành & Phân quyền Giám Sát
            </h2>
            <p className="text-xs sm:text-sm font-medium text-[#765442] dark:text-[#D4B8A6]">
              Chuyển đổi linh hoạt giữa Tự Kỷ Luật (Solo) và Giám Sát (Phụ huynh – Con cái / Accountability Buddy).
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onChangeOperationMode("SOLO")}
            className={`btn-3d px-3.5 py-2 text-xs sm:text-sm ${
              operationMode === "SOLO" ? "btn-3d-caramel" : "btn-3d-soft"
            }`}
          >
            <span>🧘 Tự Kỷ Luật (Solo)</span>
          </button>
          <button
            type="button"
            onClick={() => onChangeOperationMode("SUPERVISOR")}
            className={`btn-3d px-3.5 py-2 text-xs sm:text-sm ${
              operationMode === "SUPERVISOR" ? "btn-3d-pink" : "btn-3d-soft"
            }`}
          >
            <span>👨‍👩‍👧 Giám Sát (Phụ huynh)</span>
          </button>
        </div>
      </div>

      {/* Row 2: Weekly Analytics (Thống kê Hiệu suất Tuần — luôn xem được để tạo động lực) */}
      <div className="thamie-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-[#9C5A32] dark:text-[#F5C358]" />
            <h3 className="text-base font-black text-[#3A2418] dark:text-[#FDF5EC]">
              Thống kê Hiệu suất Tuần (Weekly Analytics)
            </h3>
          </div>
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-extrabold bg-[#FDE293] text-[#4A2B18]">
            <Flame className="w-3.5 h-3.5 text-orange-600" />
            Chuỗi kỷ luật: {weeklyStats.streakDays} ngày liên tiếp
          </span>
        </div>

        {/* 3 KPI Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="p-3.5 rounded-2xl bg-[#FFF7E8] dark:bg-[#32241A] border border-[#F0CFAF] dark:border-[#523A2B]">
            <p className="text-[11px] font-extrabold uppercase text-[#8C5B3E] dark:text-[#D8B49E]">
              Tổng thời gian học & tập tuần này
            </p>
            <p className="text-2xl font-black text-[#3A2418] dark:text-[#FDF5EC] mt-1">
              {Math.floor(weeklyStats.totalMinutes / 60)}g{" "}
              {weeklyStats.totalMinutes % 60}p
            </p>
            <p className="text-[11px] font-semibold text-[#765442] dark:text-[#D4B8A6]">
              ({weeklyStats.totalMinutes} phút tập trung thực tế)
            </p>
          </div>

          <div className="p-3.5 rounded-2xl bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-300 dark:border-emerald-800">
            <p className="text-[11px] font-extrabold uppercase text-emerald-800 dark:text-emerald-300">
              Tỷ lệ hoàn thành trung bình
            </p>
            <p className="text-2xl font-black text-emerald-900 dark:text-emerald-200 mt-1">
              {weeklyStats.avgRate}%
            </p>
            <p className="text-[11px] font-semibold text-emerald-800/80 dark:text-emerald-300/80">
              Giữ vững phong độ trên 80% mỗi tuần!
            </p>
          </div>

          <div className="p-3.5 rounded-2xl bg-rose-50/80 dark:bg-rose-950/30 border border-rose-300 dark:border-rose-800">
            <p className="text-[11px] font-extrabold uppercase text-rose-800 dark:text-rose-300">
              Số lần Mở khẩn cấp hôm nay
            </p>
            <p className="text-2xl font-black text-rose-900 dark:text-rose-200 mt-1">
              {emergencyLogs.length} lần
            </p>
            <p className="text-[11px] font-semibold text-rose-800/80 dark:text-rose-300/80">
              {emergencyLogs.length === 0
                ? "Tuyệt vời! Không vi phạm lần nào"
                : "Đã lưu vào Phiếu Report giám sát"}
            </p>
          </div>
        </div>

        {/* 7-Day Streak & Completion Bar Chart */}
        <div className="p-4 rounded-2xl bg-[#FFFBF7] dark:bg-[#1F1612] border border-[#EBD5C3] dark:border-[#4A352B]">
          <div className="grid grid-cols-7 gap-2 items-end h-32">
            {weeklyStats.days.map((d) => (
              <div
                key={d.day}
                className="flex flex-col items-center justify-end h-full gap-1.5"
              >
                <span className="text-[10px] font-extrabold text-[#765442] dark:text-[#D4B8A6]">
                  {d.completionRate}%
                </span>
                <div className="w-full max-w-[38px] h-20 rounded-xl bg-[#F3E2D4] dark:bg-[#33251E] flex items-end overflow-hidden p-0.5">
                  <div
                    className={`w-full rounded-lg transition-all duration-500 ${
                      d.completionRate >= 80
                        ? "bg-gradient-to-t from-[#C97D4D] via-[#EAB038] to-[#F8CA59]"
                        : "bg-gradient-to-t from-[#D16484] to-[#F4A7B9]"
                    }`}
                    style={{ height: `${Math.max(12, d.completionRate)}%` }}
                  />
                </div>
                <div className="flex flex-col items-center">
                  <span className="text-xs font-black text-[#3A2418] dark:text-[#FDF5EC]">
                    {d.day}
                  </span>
                  <span className="text-[10px]">
                    {d.streakDone ? "🔥" : "⚪"}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Row 3: PIN-Protected Parent Area */}
      {!parentUnlocked ? (
        <div className="thamie-card p-6 sm:p-8 max-w-md mx-auto text-center space-y-4 bg-gradient-to-b from-[#FFF9F2] to-[#FDEEF3] dark:from-[#2B1F1A] dark:to-[#321E26]">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-[#9C5A32] text-[#FDE293] flex items-center justify-center shadow-sm">
            <Lock className="w-7 h-7" />
          </div>
          <div>
            <h3 className="text-lg font-black text-[#3A2418] dark:text-[#FDF5EC]">
              Khu vực Phụ Huynh / Giám Sát (Bảo vệ bằng mã PIN 4 số)
            </h3>
            <p className="text-xs sm:text-sm font-medium text-[#765442] dark:text-[#D4B8A6] mt-1">
              Ngăn trẻ tự bấm duyệt bài hoặc tắt khóa. Mã PIN mặc định lần đầu:{" "}
              <code className="px-1.5 py-0.5 rounded bg-[#FDE293] text-[#3A2418] font-black">
                {parentPin === "1234" ? "1234" : "••••"}
              </code>
            </p>
          </div>

          {/* 4-dot PIN indicator */}
          <form onSubmit={handlePinSubmit} className="space-y-3">
            <div className="flex items-center justify-center gap-3">
              {[0, 1, 2, 3].map((i) => (
                <div
                  key={i}
                  className={`w-11 h-12 rounded-2xl border-2 flex items-center justify-center text-xl font-black transition-all ${
                    pinInput.length > i
                      ? "bg-[#FDE293] border-[#C48814] text-[#3A2418]"
                      : "bg-white dark:bg-[#1F1612] border-[#EBD5C3] dark:border-[#4A352B]"
                  }`}
                >
                  {pinInput.length > i ? "•" : ""}
                </div>
              ))}
            </div>

            {pinError && (
              <p className="text-xs font-extrabold text-rose-600 dark:text-rose-400">
                Mã PIN chưa đúng! Vui lòng thử lại.
              </p>
            )}

            {/* Tactile Numeric Keypad */}
            <div className="grid grid-cols-3 gap-2 max-w-[240px] mx-auto pt-1">
              {["1", "2", "3", "4", "5", "6", "7", "8", "9", "Xóa", "0", "OK"].map(
                (key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => {
                      if (key === "Xóa") {
                        setPinInput((v) => v.slice(0, -1));
                      } else if (key === "OK") {
                        handlePinSubmit();
                      } else {
                        handlePinDigit(key);
                      }
                    }}
                    className={`btn-3d py-2.5 text-sm ${
                      key === "OK"
                        ? "btn-3d-gold"
                        : key === "Xóa"
                        ? "btn-3d-pink"
                        : "btn-3d-soft"
                    }`}
                  >
                    {key}
                  </button>
                )
              )}
            </div>
          </form>
        </div>
      ) : (
        /* UNLOCKED PARENT DASHBOARD */
        <div className="space-y-5">
          {/* Parent Security Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border-2 border-emerald-300 dark:border-emerald-700">
            <span className="inline-flex items-center gap-2 text-xs sm:text-sm font-black text-emerald-900 dark:text-emerald-200">
              <Unlock className="w-4 h-4" />
              Đã mở khóa quyền Phụ Huynh / Người Giám Sát
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowChangePin((v) => !v)}
                className="btn-3d btn-3d-soft px-3 py-1.5 text-xs"
              >
                <KeyRound className="w-3.5 h-3.5" />
                <span>Đổi PIN 4 số</span>
              </button>
              <button
                type="button"
                onClick={onLockParent}
                className="btn-3d btn-3d-caramel px-3 py-1.5 text-xs"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>Khóa lại ngay</span>
              </button>
            </div>
          </div>

          {showChangePin && (
            <form
              onSubmit={handleSaveNewPin}
              className="thamie-card p-4 flex flex-wrap items-center gap-2.5"
            >
              <input
                type="password"
                maxLength={4}
                pattern="\d{4}"
                required
                value={newPinDraft}
                onChange={(e) =>
                  setNewPinDraft(e.target.value.replace(/\D/g, "").slice(0, 4))
                }
                placeholder="Nhập mã PIN mới (4 chữ số)..."
                className="flex-1 min-w-[200px] rounded-xl border-2 border-[#EBD5C3] dark:border-[#4A352B] bg-[#FFFBF7] dark:bg-[#1F1612] px-3 py-2 text-sm font-bold"
              />
              <button type="submit" className="btn-3d btn-3d-gold px-4 py-2 text-xs">
                Lưu mã PIN mới
              </button>
            </form>
          )}

          {pinSavedToast && (
            <p className="text-xs font-extrabold text-emerald-700 dark:text-emerald-300">
              ✓ Đã cập nhật mã PIN Phụ huynh mới an toàn!
            </p>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Left: Assign Task Form with Conditional / Manual Rules */}
            <div className="lg:col-span-5 thamie-card p-5 space-y-4">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-[#FDE8EE] dark:bg-[#3A222B] text-[#C65377] dark:text-[#F49BB4] flex items-center justify-center">
                  <UserCheck className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-[#3A2418] dark:text-[#FDF5EC]">
                    Giao nhiệm vụ cho con / bạn thân
                  </h3>
                  <p className="text-xs font-medium text-[#765442] dark:text-[#D4B8A6]">
                    Đặt rõ điều kiện mở khóa tự động hoặc duyệt tay
                  </p>
                </div>
              </div>

              <form onSubmit={handleAssign} className="space-y-3">
                <div>
                  <label className="block text-xs font-extrabold text-[#5C3D2E] dark:text-[#E5CFC1] mb-1">
                    Nội dung nhiệm vụ
                  </label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="VD: Hoàn thành 100% bài tập Toán trang 42..."
                    className="w-full rounded-xl border-2 border-[#EBD5C3] dark:border-[#4A352B] bg-[#FFFBF7] dark:bg-[#1F1612] px-3.5 py-2.5 text-sm font-semibold text-[#3A2418] dark:text-[#FDF5EC]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs font-extrabold text-[#5C3D2E] dark:text-[#E5CFC1] mb-1">
                      Loại kiểm duyệt
                    </label>
                    <select
                      value={verifierType}
                      onChange={(e) =>
                        setVerifierType(e.target.value as VerifierType)
                      }
                      className="w-full rounded-xl border-2 border-[#EBD5C3] dark:border-[#4A352B] bg-[#FFFBF7] dark:bg-[#1F1612] px-2.5 py-2 text-xs font-bold text-[#3A2418] dark:text-[#FDF5EC]"
                    >
                      <option value="HOMEWORK_GRADE">📝 Chấm bài tập giấy</option>
                      <option value="LIVE_PHOTO">📸 Ảnh trực tiếp</option>
                      <option value="STUDY_QUIZ">🧠 Quiz hiểu bài</option>
                      <option value="HEALTH_SYNC">🏃 Vận động / Health</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-extrabold text-[#5C3D2E] dark:text-[#E5CFC1] mb-1">
                      Thưởng mở khóa (phút)
                    </label>
                    <input
                      type="number"
                      min={5}
                      max={120}
                      step={5}
                      value={rewardMinutes}
                      onChange={(e) => setRewardMinutes(Number(e.target.value))}
                      className="w-full rounded-xl border-2 border-[#EBD5C3] dark:border-[#4A352B] bg-[#FFFBF7] dark:bg-[#1F1612] px-3 py-2 text-sm font-bold text-[#3A2418] dark:text-[#FDF5EC]"
                    />
                  </div>
                </div>

                {/* Unlock Approval Mode Selector */}
                <div className="space-y-2">
                  <label className="block text-xs font-extrabold text-[#5C3D2E] dark:text-[#E5CFC1]">
                    Điều kiện mở khóa Két Sắt:
                  </label>
                  <button
                    type="button"
                    onClick={() => setApprovalMode("HYBRID_CONDITIONAL")}
                    className={`w-full text-left p-3 rounded-xl border-2 transition-all cursor-pointer ${
                      approvalMode === "HYBRID_CONDITIONAL"
                        ? "bg-[#FFF1DA] dark:bg-[#3A281E] border-[#C97D4D]"
                        : "bg-[#FFFBF7] dark:bg-[#1F1612] border-[#EBD5C3] dark:border-[#4A352B]"
                    }`}
                  >
                    <p className="text-xs font-black text-[#3A2418] dark:text-[#FDF5EC]">
                      ⚡ Tự động mở có điều kiện (AI chấm đạt → mở ngay + lưu Report)
                    </p>
                    <p className="text-[11px] font-medium text-[#765442] dark:text-[#D4B8A6]">
                      VD: Đủ {minCompletionPercent}% bài và ≥ {minPassScore.toFixed(1)}/10 điểm → mở {rewardMinutes} phút.
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setApprovalMode("HUMAN_APPROVAL")}
                    className={`w-full text-left p-3 rounded-xl border-2 transition-all cursor-pointer ${
                      approvalMode === "HUMAN_APPROVAL"
                        ? "bg-[#FFF1DA] dark:bg-[#3A281E] border-[#C97D4D]"
                        : "bg-[#FFFBF7] dark:bg-[#1F1612] border-[#EBD5C3] dark:border-[#4A352B]"
                    }`}
                  >
                    <p className="text-xs font-black text-[#3A2418] dark:text-[#FDF5EC]">
                      👩‍👦 Phụ huynh duyệt tay (PENDING_APPROVAL)
                    </p>
                    <p className="text-[11px] font-medium text-[#765442] dark:text-[#D4B8A6]">
                      Con nộp xong AI chấm sơ bộ, Két vẫn khóa chờ Phụ huynh bấm Duyệt.
                    </p>
                  </button>
                </div>

                {approvalMode === "HYBRID_CONDITIONAL" && (
                  <div className="grid grid-cols-2 gap-3 p-3 rounded-xl bg-[#FFF6EB] dark:bg-[#231915] border border-[#EBD5C3] dark:border-[#4A352B]">
                    <div>
                      <label className="block text-[11px] font-extrabold text-[#5C3D2E] dark:text-[#E5CFC1] mb-1">
                        Hoàn thành ≥ {minCompletionPercent}%
                      </label>
                      <input
                        type="range"
                        min={70}
                        max={100}
                        step={5}
                        value={minCompletionPercent}
                        onChange={(e) =>
                          setMinCompletionPercent(Number(e.target.value))
                        }
                        className="w-full accent-[#9C5A32]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-extrabold text-[#5C3D2E] dark:text-[#E5CFC1] mb-1">
                        Điểm AI ≥ {minPassScore.toFixed(1)}/10
                      </label>
                      <input
                        type="range"
                        min={5}
                        max={9.5}
                        step={0.5}
                        value={minPassScore}
                        onChange={(e) => setMinPassScore(Number(e.target.value))}
                        className="w-full accent-[#9C5A32]"
                      />
                    </div>
                  </div>
                )}

                <button
                  type="submit"
                  className="btn-3d btn-3d-caramel w-full py-2.5 text-sm"
                >
                  <Send className="w-4 h-4" />
                  <span>Giao bài & Khóa Két Sắt</span>
                </button>

                {assignedToast && (
                  <p className="text-xs font-extrabold text-emerald-700 dark:text-emerald-300 text-center">
                    ✓ Đã giao nhiệm vụ mới vào Két Sắt Hôm Nay!
                  </p>
                )}
              </form>
            </div>

            {/* Right: Visual Report Cards with 3 Quick Actions */}
            <div className="lg:col-span-7 space-y-3">
              <div className="flex items-center justify-between px-1">
                <div className="flex items-center gap-2">
                  <ClipboardCheck className="w-5 h-5 text-[#9C5A32] dark:text-[#F5C358]" />
                  <h3 className="text-base font-black text-[#3A2418] dark:text-[#FDF5EC]">
                    Phiếu Report Chấm Bài (Report Cards)
                  </h3>
                </div>
                {waitingCount > 0 && (
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-extrabold bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-200">
                    {waitingCount} PENDING_APPROVAL
                  </span>
                )}
              </div>

              <div className="space-y-3.5">
                {reports.map((rep) => {
                  const meta = VERIFIER_META[rep.verifierType];
                  const isRejecting = rejectingReportId === rep.id;

                  return (
                    <div
                      key={rep.id}
                      className="thamie-card p-4 sm:p-5 space-y-3 bg-white dark:bg-[#281D18]"
                    >
                      {/* Header */}
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold border ${meta.badgeClass}`}
                            >
                              {meta.label}
                            </span>
                            {rep.status === "WAITING_APPROVAL" && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-100 text-amber-900 border border-amber-300">
                                PENDING_APPROVAL
                              </span>
                            )}
                            <span className="text-xs font-bold text-[#765442] dark:text-[#D4B8A6]">
                              {rep.studentName} • {rep.submittedAt}
                            </span>
                          </div>
                          <h4 className="text-sm sm:text-base font-black text-[#3A2418] dark:text-[#FDF5EC] mt-1">
                            {rep.commitmentTitle}
                          </h4>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <span className="px-2.5 py-1 rounded-xl text-xs font-black bg-[#FFF1D6] dark:bg-[#46331B] text-[#8F590A] dark:text-[#F8CA59]">
                            <Award className="w-3.5 h-3.5 inline mr-0.5" />
                            {rep.aiScore}/10
                          </span>
                          <span className="px-2.5 py-1 rounded-xl text-xs font-black bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-200">
                            {rep.aiCompletionRate}%
                          </span>
                        </div>
                      </div>

                      {/* Proof Image + Structured AI Report Box */}
                      <div className="flex flex-col sm:flex-row gap-3 p-3.5 rounded-2xl bg-[#FFF9F2] dark:bg-[#221814] border border-[#EBD5C3] dark:border-[#4A352B]">
                        {rep.proofImageUrl && (
                          <button
                            type="button"
                            onClick={() => setZoomedImageUrl(rep.proofImageUrl || null)}
                            className="shrink-0 w-full sm:w-28 h-28 rounded-xl overflow-hidden border-2 border-[#EAB038] cursor-pointer hover:opacity-90"
                            title="Bấm để phóng to ảnh minh chứng"
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={rep.proofImageUrl}
                              alt="Ảnh minh chứng"
                              className="w-full h-full object-cover"
                            />
                          </button>
                        )}

                        <div className="flex-1 space-y-1.5 text-xs">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`inline-flex items-center gap-1 font-extrabold ${
                                rep.antiCheatPassed
                                  ? "text-emerald-700 dark:text-emerald-300"
                                  : "text-rose-700 dark:text-rose-300"
                              }`}
                            >
                              <ShieldCheck className="w-3.5 h-3.5" />
                              Anti-Cheat:{" "}
                              {rep.antiCheatPassed ? "Hợp lệ" : "Không hợp lệ"}
                            </span>
                            <span className="inline-flex items-center gap-1 font-bold text-rose-700 dark:text-rose-300">
                              <AlertTriangle className="w-3.5 h-3.5" />
                              Mở khẩn cấp:{" "}
                              {rep.emergencyCountAtSubmit ?? emergencyLogs.length} lần
                            </span>
                          </div>

                          {rep.antiCheatChallenge && (
                            <p className="text-[11px] font-bold text-[#8C5B3E] dark:text-[#D8B49E]">
                              Yêu cầu mã/dấu hiệu: {rep.antiCheatChallenge}
                            </p>
                          )}

                          <p className="text-xs sm:text-sm font-semibold text-[#3A2418] dark:text-[#FDF5EC]">
                            {rep.aiReportSummary}
                          </p>
                          <p className="text-xs italic text-[#765442] dark:text-[#D4B8A6]">
                            “{rep.feedbackMessage}”
                          </p>

                          {rep.parentMessage && (
                            <p className="p-2 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-900 dark:text-rose-200 font-bold">
                              💬 Lời nhắn Phụ huynh gửi con: “{rep.parentMessage}”
                            </p>
                          )}

                          {Boolean(rep.bonusMinutesAwarded) && (
                            <p className="text-emerald-700 dark:text-emerald-300 font-extrabold inline-flex items-center gap-1">
                              <Sparkles className="w-3.5 h-3.5" />
                              Đã thưởng thêm +{rep.bonusMinutesAwarded} phút!
                            </p>
                          )}
                        </div>
                      </div>

                      {/* Inline Reject Message Box */}
                      {isRejecting && (
                        <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-300 dark:border-rose-800 space-y-2">
                          <label className="block text-xs font-extrabold text-rose-900 dark:text-rose-200">
                            Nhập lời nhắn gửi ngược về màn hình của con:
                          </label>
                          <input
                            type="text"
                            value={rejectMessage}
                            onChange={(e) => setRejectMessage(e.target.value)}
                            placeholder="VD: Câu 7 bị sai dấu rồi, con sửa lại rồi chụp gửi mẹ nhé!"
                            className="w-full rounded-xl border-2 border-rose-200 dark:border-rose-800 bg-white dark:bg-[#1F1612] px-3 py-2 text-xs sm:text-sm font-semibold"
                          />
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setRejectingReportId(null)}
                              className="btn-3d btn-3d-soft px-3 py-1.5 text-xs"
                            >
                              Hủy
                            </button>
                            <button
                              type="button"
                              onClick={() => handleConfirmReject(rep.id)}
                              className="btn-3d btn-3d-danger px-3.5 py-1.5 text-xs"
                            >
                              Gửi yêu cầu làm lại
                            </button>
                          </div>
                        </div>
                      )}

                      {/* 3 Quick Action Buttons */}
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <div className="text-xs font-extrabold">
                          {rep.status === "APPROVED" && (
                            <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-300">
                              <CheckCircle2 className="w-4 h-4" />
                              Đã duyệt & Mở khóa
                            </span>
                          )}
                          {rep.status === "REJECTED" && (
                            <span className="inline-flex items-center gap-1 text-rose-700 dark:text-rose-300">
                              <XCircle className="w-4 h-4" />
                              Đã yêu cầu làm lại
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2 ml-auto">
                          {rep.status !== "APPROVED" && (
                            <button
                              type="button"
                              onClick={() => onReviewReport(rep.id, "APPROVED")}
                              className="btn-3d btn-3d-emerald px-3.5 py-1.5 text-xs"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Duyệt & Mở khóa</span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => onBonusMinutes(rep.id, 15)}
                            className="btn-3d btn-3d-gold px-3 py-1.5 text-xs"
                          >
                            <Gift className="w-3.5 h-3.5" />
                            <span>Thưởng thêm +15p</span>
                          </button>

                          {rep.status !== "REJECTED" && (
                            <button
                              type="button"
                              onClick={() => setRejectingReportId(rep.id)}
                              className="btn-3d btn-3d-soft px-3 py-1.5 text-xs"
                            >
                              <MessageSquareWarning className="w-3.5 h-3.5 text-rose-600" />
                              <span>Yêu cầu làm lại</span>
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Lightbox for Proof Image */}
      {zoomedImageUrl && (
        <div
          onClick={() => setZoomedImageUrl(null)}
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
        >
          <div className="relative max-w-2xl w-full">
            <button
              type="button"
              onClick={() => setZoomedImageUrl(null)}
              className="absolute -top-10 right-0 text-white inline-flex items-center gap-1 text-sm font-bold cursor-pointer"
            >
              <X className="w-5 h-5" />
              Đóng
            </button>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={zoomedImageUrl}
              alt="Ảnh minh chứng phóng to"
              className="w-full max-h-[82vh] object-contain rounded-2xl border-2 border-[#EAB038]"
            />
          </div>
        </div>
      )}
    </div>
  );
}
