"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Clock,
  ExternalLink,
  Flame,
  Loader2,
  Lock,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  Unlock,
  Wand2,
  X,
} from "lucide-react";
import {
  Commitment,
  EcosystemQuickTask,
  EmergencyLog,
  ModeratorPersona,
  UnlockStrategy,
  VaultAppItem,
} from "@/types/discipline";
import {
  APPROVAL_MODE_LABELS,
  ECOSYSTEM_QUICK_TASKS,
  PERSONA_META,
  TASK_CATEGORY_META,
  VERIFIER_META,
} from "@/lib/mock-data";

interface VaultDashboardProps {
  commitments: Commitment[];
  vaultApps: VaultAppItem[];
  timeBankMinutes: number;
  debtMinutes: number;
  unlockStrategy: UnlockStrategy;
  persona: ModeratorPersona;
  unlockRemainingSeconds: number;
  isEmergencyCountdown: boolean;
  emergencyLogs: EmergencyLog[];
  isGeneratingRule: boolean;
  lastRuleBanner: string | null;
  onChangeUnlockStrategy: (strategy: UnlockStrategy) => void;
  onChangePersona: (persona: ModeratorPersona) => void;
  onAddNaturalCommitment: (title: string, rewardMinutes: number) => Promise<void>;
  onAddEcosystemQuickTask: (template: EcosystemQuickTask) => void;
  onDeleteCommitment: (id: string) => void;
  onToggleVaultApp: (id: string) => void;
  onAddVaultApp: (name: string, category: string) => void;
  onRemoveVaultApp: (id: string) => void;
  onSelectVerifyTask: (commitmentId: string) => void;
  onEmergencyUnlock: (reason: string) => void;
  onStartTimeBankSession: () => void;
  onLockVaultNow: () => void;
}

const PERSONA_LIST: ModeratorPersona[] = [
  "STRICT_MAVIS",
  "FUNNY_COACH",
  "GENTLE_THAMIE",
];

function formatCountdown(totalSeconds: number): string {
  const safe = Math.max(0, totalSeconds);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function VaultDashboard({
  commitments,
  vaultApps,
  timeBankMinutes,
  debtMinutes,
  unlockStrategy,
  persona,
  unlockRemainingSeconds,
  isEmergencyCountdown,
  emergencyLogs,
  isGeneratingRule,
  lastRuleBanner,
  onChangeUnlockStrategy,
  onChangePersona,
  onAddNaturalCommitment,
  onAddEcosystemQuickTask,
  onDeleteCommitment,
  onToggleVaultApp,
  onAddVaultApp,
  onRemoveVaultApp,
  onSelectVerifyTask,
  onEmergencyUnlock,
  onStartTimeBankSession,
  onLockVaultNow,
}: VaultDashboardProps) {
  const [newTaskTitle, setNewTaskTitle] = useState("");
  const [newReward, setNewReward] = useState(25);
  const [newAppName, setNewAppName] = useState("");
  const [showAddAppForm, setShowAddAppForm] = useState(false);
  const [showEmergencyModal, setShowEmergencyModal] = useState(false);
  const [emergencyReason, setEmergencyReason] = useState("");

  const completedCount = commitments.filter((c) => c.status === "COMPLETED").length;
  const pendingCount = commitments.filter((c) => c.status !== "COMPLETED").length;
  const progressPercent =
    commitments.length > 0
      ? Math.round((completedCount / commitments.length) * 100)
      : 100;

  const isEmergencyActive = isEmergencyCountdown && unlockRemainingSeconds > 0;
  const isVaultUnlocked =
    unlockRemainingSeconds > 0 ||
    (unlockStrategy === "ALL_OR_NOTHING" && pendingCount === 0 && commitments.length > 0);

  const lockedAppCount = vaultApps.filter((a) => a.isLocked).length;

  const handleSmartAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newTaskTitle.trim();
    if (!trimmed || isGeneratingRule) return;
    await onAddNaturalCommitment(trimmed, newReward);
    setNewTaskTitle("");
  };

  const handleAddAppSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newAppName.trim();
    if (!trimmed) return;
    onAddVaultApp(trimmed, "App / Web tùy chỉnh");
    setNewAppName("");
    setShowAddAppForm(false);
  };

  const handleConfirmEmergency = (e: React.FormEvent) => {
    e.preventDefault();
    if (!emergencyReason.trim()) return;
    onEmergencyUnlock(emergencyReason.trim());
    setEmergencyReason("");
    setShowEmergencyModal(false);
  };

  return (
    <div className="space-y-5">
      {/* Row 1: Big Vault Status + Time Bank & Locked Apps Manager */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Big Vault Status Card */}
        <div
          className={`lg:col-span-7 thamie-card p-5 sm:p-6 relative overflow-hidden ${
            isVaultUnlocked
              ? "bg-gradient-to-br from-[#ECFDF5] via-[#FFF9F2] to-[#FEF3C7] dark:from-[#172B24] dark:via-[#261D18] dark:to-[#332717] border-emerald-400 dark:border-emerald-600"
              : "bg-gradient-to-br from-[#FFF1E6] via-[#FFF9F2] to-[#FDE8EE] dark:from-[#2F1E1A] dark:via-[#281D18] dark:to-[#361E27] border-[#D98C5F]"
          }`}
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-center gap-3.5">
              <div
                className={`w-14 h-14 sm:w-16 sm:h-16 rounded-2xl flex items-center justify-center border-2 shadow-sm shrink-0 ${
                  isVaultUnlocked
                    ? "bg-emerald-500 text-white border-emerald-700"
                    : "bg-[#9C5A32] text-[#FDE293] border-[#6E3B1D]"
                }`}
              >
                {isVaultUnlocked ? (
                  <Unlock className="w-8 h-8" />
                ) : (
                  <Lock className="w-8 h-8" />
                )}
              </div>
              <div>
                <span className="text-xs font-extrabold uppercase tracking-wider text-[#765442] dark:text-[#D4B8A6]">
                  Trạng thái Két Sắt Hôm Nay • {lockedAppCount} app/web đang gửi két
                </span>
                <h2
                  className={`text-xl sm:text-2xl font-black tracking-tight mt-0.5 ${
                    isVaultUnlocked
                      ? "text-emerald-800 dark:text-emerald-300"
                      : "text-[#8F2D3E] dark:text-[#FFA3B5]"
                  }`}
                >
                  {isVaultUnlocked
                    ? "ĐÃ MỞ KHÓA (UNLOCKED)"
                    : "ĐANG KHÓA (LOCKED)"}
                </h2>
                <p className="text-xs sm:text-sm font-semibold text-[#5C3D2E] dark:text-[#E5CFC1] mt-1">
                  {isEmergencyActive
                    ? "Đang mở khẩn cấp 3 phút (đã trừ 10 phút quỹ thưởng và ghi log)."
                    : isVaultUnlocked
                    ? PERSONA_META[persona].vaultUnlockedLine
                    : PERSONA_META[persona].vaultLockedLine(pendingCount)}
                </p>
              </div>
            </div>
          </div>

          {/* Direct Unlock Strategy Switcher */}
          <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onChangeUnlockStrategy("ALL_OR_NOTHING")}
              className={`text-left px-3 py-2 rounded-xl border-2 transition-all cursor-pointer ${
                unlockStrategy === "ALL_OR_NOTHING"
                  ? "bg-white dark:bg-[#3A281E] border-[#9C5A32] dark:border-[#F5C358] shadow-xs"
                  : "bg-white/55 dark:bg-[#241A15]/60 border-[#EBD5C3] dark:border-[#4A352B]"
              }`}
            >
              <p className="text-xs font-black text-[#3A2418] dark:text-[#FDF5EC]">
                🔒 Hoàn thành 100% mới mở toàn bộ
              </p>
              <p className="text-[11px] font-medium text-[#765442] dark:text-[#D4B8A6]">
                Xong hết cam kết hôm nay mới mở khóa két
              </p>
            </button>
            <button
              type="button"
              onClick={() => onChangeUnlockStrategy("TIME_BANK")}
              className={`text-left px-3 py-2 rounded-xl border-2 transition-all cursor-pointer ${
                unlockStrategy === "TIME_BANK"
                  ? "bg-white dark:bg-[#3A281E] border-[#9C5A32] dark:border-[#F5C358] shadow-xs"
                  : "bg-white/55 dark:bg-[#241A15]/60 border-[#EBD5C3] dark:border-[#4A352B]"
              }`}
            >
              <p className="text-xs font-black text-[#3A2418] dark:text-[#FDF5EC]">
                ⏱️ Ngân hàng Thời gian (Time Bank)
              </p>
              <p className="text-[11px] font-medium text-[#765442] dark:text-[#D4B8A6]">
                Xong mỗi việc cộng phút giải trí tương ứng
              </p>
            </button>
          </div>

          {/* Progress Bar */}
          <div className="mt-4">
            <div className="flex items-center justify-between text-xs font-extrabold mb-1.5">
              <span className="text-[#5C3D2E] dark:text-[#E5CFC1]">
                Tiến độ cam kết hôm nay ({completedCount}/{commitments.length})
              </span>
              <span className="text-[#9C5A32] dark:text-[#F5C358]">
                {progressPercent}%
              </span>
            </div>
            <div className="h-3.5 w-full rounded-full bg-[#F3DFCE] dark:bg-[#3E2C24] overflow-hidden border border-[#E3C6AE] dark:border-[#553D32]">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  isVaultUnlocked
                    ? "bg-gradient-to-r from-emerald-400 to-teal-500"
                    : "bg-gradient-to-r from-[#F28BA8] via-[#EAB038] to-[#C97D4D]"
                }`}
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>

          {/* Live Unlock Countdown Banner */}
          {unlockRemainingSeconds > 0 && (
            <div
              className={`mt-4 p-3.5 rounded-2xl border-2 flex flex-wrap items-center justify-between gap-3 ${
                isEmergencyActive
                  ? "bg-rose-50 dark:bg-rose-950/50 border-rose-400 text-rose-950 dark:text-rose-100"
                  : "bg-emerald-100/80 dark:bg-emerald-950/60 border-emerald-400 text-emerald-950 dark:text-emerald-100"
              }`}
            >
              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-wider opacity-85">
                  {isEmergencyActive
                    ? "⚠️ Mở khẩn cấp — Tự động khóa lại sau"
                    : "🎉 Đang mở khóa giải trí — Hết giờ tự khóa lại"}
                </p>
                <p className="text-2xl sm:text-3xl font-black font-mono tracking-wider">
                  {formatCountdown(unlockRemainingSeconds)}
                </p>
              </div>
              <button
                type="button"
                onClick={onLockVaultNow}
                className="btn-3d btn-3d-soft px-3.5 py-2 text-xs"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>Khóa lại ngay</span>
              </button>
            </div>
          )}

          {/* Action Row */}
          <div className="mt-4 flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                const firstPending = commitments.find((c) => c.status !== "COMPLETED");
                if (firstPending) onSelectVerifyTask(firstPending.id);
              }}
              disabled={pendingCount === 0}
              className="btn-3d btn-3d-gold px-4 py-2.5 text-sm"
            >
              <Camera className="w-4 h-4" />
              <span>Nộp minh chứng mở két</span>
            </button>

            {unlockRemainingSeconds === 0 &&
              unlockStrategy === "TIME_BANK" &&
              timeBankMinutes > 0 && (
                <button
                  type="button"
                  onClick={onStartTimeBankSession}
                  className="btn-3d btn-3d-emerald px-4 py-2.5 text-xs sm:text-sm"
                >
                  <Unlock className="w-4 h-4" />
                  <span>Dùng {timeBankMinutes}p giải trí ngay</span>
                </button>
              )}

            {!isVaultUnlocked && (
              <button
                type="button"
                onClick={() => setShowEmergencyModal(true)}
                className="btn-3d btn-3d-soft px-3.5 py-2.5 text-xs sm:text-sm"
              >
                <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400" />
                <span>Mở khẩn cấp 3p (-10p)</span>
              </button>
            )}
          </div>
        </div>

        {/* Time Bank & The Vault (Locked Apps/Webs Manager) */}
        <div className="lg:col-span-5 thamie-card p-5 sm:p-6 flex flex-col justify-between bg-gradient-to-br from-[#FFF8E7] to-[#FFF2F6] dark:from-[#2B2018] dark:to-[#311F26]">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#9C5A32] dark:text-[#F5C358]">
                <Clock className="w-4 h-4" />
                Ngân hàng Thời gian
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-extrabold bg-[#FDE293] text-[#4A2B18]">
                <Flame className="w-3.5 h-3.5 text-orange-600" />
                Chuỗi 5 ngày
              </span>
            </div>

            <div className="mt-2.5 flex items-baseline gap-2">
              <span className="text-4xl sm:text-5xl font-black text-[#3A2418] dark:text-[#FDF5EC]">
                {timeBankMinutes}
              </span>
              <span className="text-sm sm:text-base font-extrabold text-[#765442] dark:text-[#D4B8A6]">
                phút giải trí khả dụng
              </span>
            </div>

            {debtMinutes > 0 && (
              <div className="mt-2 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-rose-100 dark:bg-rose-950/60 border border-rose-300 dark:border-rose-700 text-xs font-extrabold text-rose-900 dark:text-rose-200">
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>Nợ phút sang hôm sau: -{debtMinutes} phút (từ Mở khẩn cấp)</span>
              </div>
            )}
          </div>

          {/* Apps & Webs in The Vault */}
          <div className="mt-4 pt-3.5 border-t border-[#EBD5C3] dark:border-[#4A352B]">
            <div className="flex items-center justify-between gap-2 mb-2">
              <p className="text-xs font-extrabold text-[#5C3D2E] dark:text-[#E5CFC1]">
                Phần thưởng bị tịch thu (The Vault):
              </p>
              <button
                type="button"
                onClick={() => setShowAddAppForm((v) => !v)}
                className="inline-flex items-center gap-1 text-xs font-extrabold text-[#9C5A32] dark:text-[#F5C358] hover:underline cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Thêm app / web</span>
              </button>
            </div>

            {showAddAppForm && (
              <form onSubmit={handleAddAppSubmit} className="flex gap-1.5 mb-2.5">
                <input
                  type="text"
                  value={newAppName}
                  onChange={(e) => setNewAppName(e.target.value)}
                  placeholder="VD: Instagram, Shopee, Netflix..."
                  className="flex-1 rounded-xl border-2 border-[#EBD5C3] dark:border-[#4A352B] bg-white dark:bg-[#1F1612] px-2.5 py-1.5 text-xs font-semibold text-[#3A2418] dark:text-[#FDF5EC]"
                />
                <button type="submit" className="btn-3d btn-3d-caramel px-3 py-1.5 text-xs">
                  Lưu
                </button>
              </form>
            )}

            <div className="flex flex-wrap gap-2">
              {vaultApps.map((app) => {
                const effectivelyLocked = app.isLocked && !isVaultUnlocked;
                return (
                  <div
                    key={app.id}
                    className={`inline-flex items-center rounded-xl border-2 transition-all ${
                      effectivelyLocked
                        ? "bg-rose-50 dark:bg-rose-950/50 border-rose-300 dark:border-rose-700 text-rose-900 dark:text-rose-200"
                        : "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-700 text-emerald-900 dark:text-emerald-200"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onToggleVaultApp(app.id)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-bold cursor-pointer"
                    >
                      <span>{app.emoji}</span>
                      <span>{app.name}</span>
                      {effectivelyLocked ? (
                        <Lock className="w-3 h-3" />
                      ) : (
                        <Unlock className="w-3 h-3" />
                      )}
                    </button>
                    {app.isCustom && (
                      <button
                        type="button"
                        onClick={() => onRemoveVaultApp(app.id)}
                        aria-label={`Xóa ${app.name}`}
                        className="pr-2 pl-0.5 opacity-60 hover:opacity-100 cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Row 2: Chọn giọng điệu Giám thị AI Thamie Mavis */}
      <div className="thamie-card p-4 sm:p-5 bg-gradient-to-r from-[#FFF7EC] via-[#FFFFFF] to-[#FFF1F5] dark:from-[#291E18] dark:via-[#281D18] dark:to-[#301E25]">
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#EAB038]" />
            <h3 className="text-sm sm:text-base font-black text-[#3A2418] dark:text-[#FDF5EC]">
              Chọn giọng điệu Giám thị AI Thamie Mavis
            </h3>
          </div>
          <span className="text-[11px] font-bold text-[#765442] dark:text-[#D4B8A6] hidden sm:inline">
            Áp dụng xuyên suốt khi ra luật, nhắc mở khóa & chấm minh chứng
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {PERSONA_LIST.map((pId) => {
            const meta = PERSONA_META[pId];
            const active = persona === pId;
            return (
              <button
                key={pId}
                type="button"
                onClick={() => onChangePersona(pId)}
                className={`text-left p-3 rounded-2xl border-2 transition-all cursor-pointer ${
                  active
                    ? "bg-[#FFF1DA] dark:bg-[#3B291E] border-[#C97D4D] shadow-xs"
                    : "bg-[#FFFBF7] dark:bg-[#1F1612] border-[#EBD5C3] dark:border-[#4A352B] hover:border-[#D99B72]"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-black text-[#3A2418] dark:text-[#FDF5EC]">
                    {meta.emoji} {meta.name}
                  </span>
                  {active && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-[#9C5A32] text-white dark:bg-[#F5C358] dark:text-[#2B180E]">
                      Đang chọn
                    </span>
                  )}
                </div>
                <p className="text-[11px] font-semibold text-[#765442] dark:text-[#D4B8A6] mt-1 leading-snug">
                  {meta.tagline}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Row 3: Thêm nhiệm vụ theo 2 cách (Hệ sinh thái + Tự do AI ra luật) */}
      <div className="thamie-card p-4 sm:p-5 bg-white dark:bg-[#281D18] space-y-4">
        {/* Way 1: Quick Ecosystem Buttons */}
        <div>
          <div className="flex items-center justify-between gap-2 mb-2.5">
            <h3 className="text-sm sm:text-base font-black text-[#3A2418] dark:text-[#FDF5EC]">
              🦋 Cách 1: Chọn nhanh từ Hệ sinh thái Thamie Mavis
            </h3>
            <span className="text-[11px] font-bold text-[#765442] dark:text-[#D4B8A6] hidden sm:inline">
              Tự gắn nút &quot;Mở app làm ngay&quot;
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {ECOSYSTEM_QUICK_TASKS.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                onClick={() => onAddEcosystemQuickTask(tpl)}
                className={`group text-left p-3 rounded-2xl border-2 bg-gradient-to-br ${tpl.accentClass} hover:brightness-98 active:translate-y-0.5 transition-all cursor-pointer`}
              >
                <div className="flex items-center justify-between gap-1.5">
                  <span className="text-xl">{tpl.emoji}</span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-white/80 dark:bg-black/30 text-[#3A2418] dark:text-[#FDF5EC]">
                    +{tpl.defaultRewardMinutes}p
                  </span>
                </div>
                <p className="text-xs sm:text-[13px] font-extrabold text-[#3A2418] dark:text-[#FDF5EC] mt-1.5 leading-snug">
                  {tpl.label}
                </p>
                <p className="text-[11px] font-bold text-[#765442] dark:text-[#D4B8A6] mt-1 inline-flex items-center gap-1">
                  <Plus className="w-3 h-3" />
                  <span>Tạo nhiệm vụ ngay</span>
                </p>
              </button>
            ))}
          </div>
        </div>

        {/* Way 2: Natural Language Input -> Gemini AI /api/v1/generate-rule */}
        <form
          onSubmit={handleSmartAdd}
          className="pt-4 border-t-2 border-dashed border-[#F0DCCB] dark:border-[#423026] space-y-3"
        >
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <h3 className="text-sm sm:text-base font-black text-[#3A2418] dark:text-[#FDF5EC] flex items-center gap-1.5">
              <Wand2 className="w-4 h-4 text-[#9C5A32] dark:text-[#F5C358]" />
              Cách 2: Nhập mục tiêu tự do — Gemini AI tự ra luật kiểm duyệt
            </h3>
            <span className="text-[11px] font-bold text-[#9C5A32] dark:text-[#F5C358]">
              POST /api/v1/generate-rule
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
            <input
              type="text"
              value={newTaskTitle}
              onChange={(e) => setNewTaskTitle(e.target.value)}
              disabled={isGeneratingRule}
              placeholder='Gõ tự do: "Chạy bộ 30 phút", "Ăn tối không tinh bột", "Làm 2 trang bài tập toán"...'
              className="md:col-span-8 w-full rounded-xl border-2 border-[#EBD5C3] dark:border-[#4A352B] bg-[#FFFBF7] dark:bg-[#1F1612] px-3.5 py-2.5 text-sm font-semibold text-[#3A2418] dark:text-[#FDF5EC] placeholder:text-[#9C7D6B] focus:outline-none focus:border-[#C97D4D]"
            />
            <div className="md:col-span-4 flex gap-2">
              <select
                value={newReward}
                onChange={(e) => setNewReward(Number(e.target.value))}
                disabled={isGeneratingRule}
                aria-label="Chọn phút thưởng"
                className="w-28 rounded-xl border-2 border-[#EBD5C3] dark:border-[#4A352B] bg-[#FFFBF7] dark:bg-[#1F1612] px-2.5 py-2.5 text-xs sm:text-sm font-extrabold text-[#3A2418] dark:text-[#FDF5EC]"
              >
                <option value={10}>+10 phút</option>
                <option value={15}>+15 phút</option>
                <option value={20}>+20 phút</option>
                <option value={25}>+25 phút</option>
                <option value={30}>+30 phút</option>
                <option value={45}>+45 phút</option>
                <option value={60}>+60 phút</option>
              </select>
              <button
                type="submit"
                disabled={isGeneratingRule || !newTaskTitle.trim()}
                className="btn-3d btn-3d-caramel flex-1 px-4 py-2.5 text-xs sm:text-sm"
              >
                {isGeneratingRule ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>AI đang ra luật...</span>
                  </>
                ) : (
                  <>
                    <Wand2 className="w-4 h-4" />
                    <span>AI Ra Luật</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {lastRuleBanner && (
            <div className="p-3 rounded-xl bg-[#FFF4E5] dark:bg-[#35261D] border border-[#EAB038] text-xs sm:text-sm font-bold text-[#5C3418] dark:text-[#FDE293]">
              {lastRuleBanner}
            </div>
          )}
        </form>
      </div>

      {/* Row 4: Commitments List */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-base sm:text-lg font-black text-[#3A2418] dark:text-[#FDF5EC]">
            Danh sách nhiệm vụ hôm nay
          </h3>
          <span className="text-xs font-bold text-[#765442] dark:text-[#D4B8A6]">
            {completedCount}/{commitments.length} đã hoàn thành
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {commitments.map((task) => {
            const catMeta = TASK_CATEGORY_META[task.taskCategory];
            const verifierMeta = VERIFIER_META[task.verifierType];
            const isDone = task.status === "COMPLETED";
            const isWaiting = task.status === "WAITING_APPROVAL";

            return (
              <div
                key={task.id}
                className={`thamie-card p-4 flex flex-col justify-between gap-3 transition-all ${
                  isDone ? "opacity-85 bg-[#F8FDF9] dark:bg-[#1E2923]" : ""
                }`}
              >
                <div>
                  {/* Top Badges */}
                  <div className="flex items-center justify-between gap-2 flex-wrap mb-2">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold border ${catMeta.badgeClass}`}
                      >
                        <span>{catMeta.emoji}</span>
                        <span>{catMeta.label}</span>
                      </span>
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-extrabold border ${verifierMeta.badgeClass}`}
                      >
                        {verifierMeta.label}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-extrabold bg-[#FFF1D6] dark:bg-[#46331B] text-[#8F590A] dark:text-[#F8CA59]">
                        +{task.rewardMinutes}p
                      </span>
                      <button
                        type="button"
                        onClick={() => onDeleteCommitment(task.id)}
                        aria-label="Xóa nhiệm vụ"
                        className="p-1 rounded-lg text-[#9C7D6B] hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Title & Verification Criteria */}
                  <h4
                    className={`text-sm sm:text-base font-extrabold leading-snug ${
                      isDone
                        ? "line-through text-[#6E6058] dark:text-[#A39288]"
                        : "text-[#3A2418] dark:text-[#FDF5EC]"
                    }`}
                  >
                    {task.title}
                  </h4>

                  <p className="text-xs font-semibold text-[#765442] dark:text-[#D4B8A6] mt-1">
                    <strong>Cách kiểm chứng:</strong> {task.verificationMethod}
                  </p>

                  {/* Anti-Cheat Card */}
                  {task.antiCheatChallenge && !isDone && (
                    <div className="mt-2.5 p-2.5 rounded-xl bg-gradient-to-r from-[#FFF4E8] to-[#FDEEF3] dark:from-[#35251E] dark:to-[#361F28] border border-[#EAB038]/80 flex items-start gap-2">
                      <ShieldAlert className="w-4 h-4 text-[#9C5A32] dark:text-[#F5C358] shrink-0 mt-0.5" />
                      <div className="text-xs">
                        <span className="font-black uppercase tracking-wide text-[#9C5A32] dark:text-[#F5C358] block text-[10px]">
                          Thử thách chống gian lận
                        </span>
                        <p className="font-bold text-[#4A2B18] dark:text-[#FDE8D3]">
                          {task.antiCheatChallenge}
                        </p>
                      </div>
                    </div>
                  )}

                  {/* AI Persona Note */}
                  {task.aiNote && !isDone && (
                    <p className="mt-2 text-[11px] italic font-semibold text-[#8C5B3E] dark:text-[#D8B49E]">
                      {PERSONA_META[persona].emoji} “{task.aiNote}”
                    </p>
                  )}

                  {/* Parent Message (when Supervisor asks to redo) */}
                  {task.parentNote && !isDone && (
                    <div className="mt-2 p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-300 dark:border-rose-700 text-xs font-bold text-rose-900 dark:text-rose-200">
                      👩‍👦 Lời nhắn từ Phụ huynh / Giám sát: “{task.parentNote}”
                    </div>
                  )}
                </div>

                {/* Card Footer Actions */}
                <div className="pt-2.5 border-t border-[#F2E2D5] dark:border-[#3E2C24] flex flex-wrap items-center justify-between gap-2">
                  <div className="text-[11px] font-bold text-[#765442] dark:text-[#C5A492]">
                    <span>{task.assignedBy}</span> •{" "}
                    <span>{APPROVAL_MODE_LABELS[task.approvalMode]}</span>
                  </div>

                  <div className="flex items-center gap-2 ml-auto">
                    {task.ecosystemAppUrl && (
                      <a
                        href={task.ecosystemAppUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn-3d btn-3d-soft px-3 py-1.5 text-xs"
                      >
                        <span>Mở app làm ngay</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}

                    {isDone ? (
                      <span className="inline-flex items-center gap-1 text-xs font-extrabold text-emerald-700 dark:text-emerald-300">
                        <CheckCircle2 className="w-4 h-4" />
                        Đã đạt chuẩn
                      </span>
                    ) : isWaiting ? (
                      <span className="inline-flex items-center gap-1 text-xs font-extrabold text-amber-700 dark:text-amber-300">
                        <Clock className="w-4 h-4" />
                        Chờ duyệt
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onSelectVerifyTask(task.id)}
                        className="btn-3d btn-3d-pink px-3 py-1.5 text-xs"
                      >
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>Kiểm duyệt</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Emergency Violation History (shown if any) */}
      {emergencyLogs.length > 0 && (
        <div className="thamie-card p-4 bg-rose-50/70 dark:bg-rose-950/25 border-rose-300 dark:border-rose-800 space-y-2">
          <p className="text-xs font-black uppercase tracking-wider text-rose-800 dark:text-rose-300 flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4" />
            Lịch sử Mở khẩn cấp / Vi phạm ({emergencyLogs.length})
          </p>
          <div className="space-y-1.5">
            {emergencyLogs.slice(0, 4).map((log) => (
              <div
                key={log.id}
                className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold bg-white/80 dark:bg-[#281D18] px-3 py-2 rounded-xl border border-rose-200 dark:border-rose-900"
              >
                <span className="text-[#3A2418] dark:text-[#FDF5EC]">
                  <strong>{log.timestamp}:</strong> “{log.reason}”
                </span>
                <span className="text-rose-700 dark:text-rose-300 font-extrabold">
                  -{log.deductedMinutes}p quỹ
                  {log.addedDebtMinutes > 0
                    ? ` • +${log.addedDebtMinutes}p nợ hôm sau`
                    : ""}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Emergency Unlock Modal */}
      {showEmergencyModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="thamie-card max-w-md w-full p-5 sm:p-6 bg-white dark:bg-[#281D18]">
            <div className="flex items-center gap-2.5 text-rose-600 dark:text-rose-400 mb-2">
              <AlertTriangle className="w-6 h-6" />
              <h3 className="text-lg font-black">Mở khẩn cấp có trả giá</h3>
            </div>
            <p className="text-sm font-medium text-[#5C3D2E] dark:text-[#D4B8A6]">
              Bạn sẽ được mở khóa <strong>3 phút</strong> để xử lý việc gấp, nhưng hệ thống sẽ{" "}
              <strong>trừ 10 phút</strong> trong Ngân hàng Thời gian và gửi log lý do về cho Người giám sát.
            </p>
            <form onSubmit={handleConfirmEmergency} className="mt-4 space-y-3">
              <textarea
                rows={3}
                required
                value={emergencyReason}
                onChange={(e) => setEmergencyReason(e.target.value)}
                placeholder="Nhập lý do thật sự cần mở gấp (VD: Nhắn tin báo mẹ về muộn)..."
                className="w-full rounded-xl border-2 border-[#EBD5C3] dark:border-[#4A352B] bg-[#FFFBF7] dark:bg-[#1F1612] p-3 text-sm font-semibold text-[#3A2418] dark:text-[#FDF5EC] focus:outline-none focus:border-rose-400"
              />
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowEmergencyModal(false)}
                  className="btn-3d btn-3d-soft px-4 py-2 text-sm"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="btn-3d btn-3d-danger px-4 py-2 text-sm"
                >
                  Xác nhận mở 3p (-10p)
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
