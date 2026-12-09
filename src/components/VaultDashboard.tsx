"use client";

import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Bot,
  Camera,
  CheckCircle2,
  Clock,
  ExternalLink,
  Loader2,
  Lock,
  Plus,
  Shield,
  SlidersHorizontal,
  Trash2,
  Unlock,
  Video,
  Wand2,
  X,
} from "lucide-react";
import {
  Commitment,
  EcosystemQuickTask,
  EmergencyLog,
  UnlockStrategy,
  VaultAppItem,
} from "@/types/discipline";
import { ECOSYSTEM_QUICK_TASKS, TASK_CATEGORY_META } from "@/lib/mock-data";

interface VaultDashboardProps {
  commitments: Commitment[];
  vaultApps: VaultAppItem[];
  timeBankMinutes: number;
  debtMinutes: number;
  unlockStrategy: UnlockStrategy;
  unlockRemainingSeconds: number;
  isEmergencyCountdown: boolean;
  emergencyLogs: EmergencyLog[];
  isGeneratingRule: boolean;
  lastRuleBanner: string | null;
  onChangeUnlockStrategy: (strategy: UnlockStrategy) => void;
  onAddNaturalCommitment: (title: string, rewardMinutes: number) => Promise<void>;
  onAddEcosystemQuickTask: (template: EcosystemQuickTask) => void;
  onDeleteCommitment: (id: string) => void;
  onToggleVaultApp: (id: string) => void;
  onAddVaultApp: (name: string, category: string) => void;
  onRemoveVaultApp: (id: string) => void;
  onSelectVerifyTask: (commitmentId: string, openLiveCoach?: boolean) => void;
  onEmergencyUnlock: (reason: string) => void;
  onStartTimeBankSession: () => void;
  onLockVaultNow: () => void;
}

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
  unlockRemainingSeconds,
  isEmergencyCountdown,
  emergencyLogs,
  isGeneratingRule,
  lastRuleBanner,
  onChangeUnlockStrategy,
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
  const [showAddModal, setShowAddModal] = useState(false);
  const [showVaultModal, setShowVaultModal] = useState(false);
  const [showEmergencyModal, setShowEmergencyModal] = useState(false);

  const [newTaskTitle, setNewTaskTitle] = useState("");
  const [newReward, setNewReward] = useState(25);
  const [newAppName, setNewAppName] = useState("");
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

  // Proactive 1-line AI Discipline Agent suggestion
  const agentNextStep = useMemo(() => {
    if (unlockRemainingSeconds > 0 && unlockRemainingSeconds <= 300) {
      const minsLeft = Math.max(1, Math.ceil(unlockRemainingSeconds / 60));
      return {
        tone: "warning" as const,
        text: `Sắp hết giờ giải trí (còn ~${minsLeft}p) — chuẩn bị tự khóa lại!`,
        cta: "Khóa sớm",
        onClick: onLockVaultNow,
      };
    }

    const redoTask = commitments.find(
      (c) => c.status !== "COMPLETED" && Boolean(c.parentNote)
    );
    if (redoTask) {
      return {
        tone: "warning" as const,
        text: `Phụ huynh nhắn làm lại "${redoTask.title}"`,
        cta: "Nộp lại ngay",
        onClick: () => onSelectVerifyTask(redoTask.id, false),
      };
    }

    const nextPending = commitments.find((c) => c.status === "PENDING");
    if (nextPending) {
      const isLiveBest =
        nextPending.taskCategory === "HEALTH_WORKOUT" ||
        /tập võ|yoga|thể dục|ngồi học|chạy bộ|\d+\s*phút/i.test(nextPending.title);

      if (isLiveBest) {
        return {
          tone: "normal" as const,
          text: `Bước tiếp theo: Vào Phòng Live cho "${nextPending.title}"`,
          cta: "Mở Phòng Live",
          onClick: () => onSelectVerifyTask(nextPending.id, true),
        };
      }
      if (nextPending.verifierType === "STUDY_QUIZ") {
        return {
          tone: "normal" as const,
          text: `Bước tiếp theo: Làm nhanh 3 câu Quiz cho "${nextPending.title}"`,
          cta: "Làm Quiz",
          onClick: () => onSelectVerifyTask(nextPending.id, false),
        };
      }
      return {
        tone: "normal" as const,
        text: `Bước tiếp theo: Chụp minh chứng cho "${nextPending.title}"`,
        cta: "Mở Camera",
        onClick: () => onSelectVerifyTask(nextPending.id, false),
      };
    }

    return {
      tone: "done" as const,
      text: "Tuyệt vời! Bạn đã hoàn thành toàn bộ cam kết hôm nay.",
      cta: "+ Thêm mục tiêu",
      onClick: () => setShowAddModal(true),
    };
  }, [
    unlockRemainingSeconds,
    commitments,
    onLockVaultNow,
    onSelectVerifyTask,
  ]);

  const handleSmartAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newTaskTitle.trim();
    if (!trimmed || isGeneratingRule) return;
    await onAddNaturalCommitment(trimmed, newReward);
    setNewTaskTitle("");
    setShowAddModal(false);
  };

  const handleQuickEcosystemPick = (tpl: EcosystemQuickTask) => {
    onAddEcosystemQuickTask(tpl);
    setShowAddModal(false);
  };

  const handleAddAppSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newAppName.trim();
    if (!trimmed) return;
    onAddVaultApp(trimmed, "App / Web");
    setNewAppName("");
  };

  const handleConfirmEmergency = (e: React.FormEvent) => {
    e.preventDefault();
    if (!emergencyReason.trim()) return;
    onEmergencyUnlock(emergencyReason.trim());
    setEmergencyReason("");
    setShowEmergencyModal(false);
  };

  return (
    <div className="space-y-4">
      {/* 1 CENTRAL GLASSMORPHISM HERO CARD */}
      <section className="thamie-card p-5 sm:p-7 space-y-5">
        {/* Proactive 1-line Discipline Agent Bar */}
        <div
          className={`flex items-center justify-between gap-2.5 px-3.5 py-2 rounded-2xl border text-xs ${
            agentNextStep.tone === "warning"
              ? "bg-rose-500/12 border-rose-400/50 text-rose-900 dark:text-rose-100"
              : agentNextStep.tone === "done"
              ? "bg-emerald-500/12 border-emerald-400/50 text-emerald-900 dark:text-emerald-100"
              : "bg-white/60 dark:bg-white/10 border-white/75 dark:border-white/15 text-[#2D241E] dark:text-[#F6F4EF]"
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <Bot className="w-4 h-4 shrink-0 text-[#985A35] dark:text-[#FCE29F]" />
            <span className="font-bold truncate">{agentNextStep.text}</span>
          </div>
          <button
            type="button"
            onClick={agentNextStep.onClick}
            className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-xl font-extrabold bg-[#985A35] text-white hover:brightness-110 transition-all cursor-pointer"
          >
            <span>{agentNextStep.cta}</span>
            <ArrowRight className="w-3 h-3" />
          </button>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          {/* Vault Lock Status */}
          <div className="flex items-center gap-4">
            <div
              className={`w-14 h-14 sm:w-16 sm:h-16 rounded-2xl flex items-center justify-center shrink-0 shadow-sm ${
                isVaultUnlocked
                  ? "bg-emerald-500 text-white"
                  : "bg-[#985A35] text-[#FCE29F]"
              }`}
            >
              {isVaultUnlocked ? (
                <Unlock className="w-7 h-7 sm:w-8 sm:h-8" />
              ) : (
                <Lock className="w-7 h-7 sm:w-8 sm:h-8" />
              )}
            </div>

            <div>
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#665448] dark:text-[#C8CEDB]">
                Két Sắt Hôm Nay • {lockedAppCount} app khóa
              </span>
              <h2
                className={`text-2xl sm:text-3xl font-black tracking-tight ${
                  isVaultUnlocked
                    ? "text-emerald-700 dark:text-emerald-300"
                    : "text-[#8F2D3E] dark:text-[#FFA6B8]"
                }`}
              >
                {isVaultUnlocked ? "ĐÃ MỞ KHÓA" : "ĐANG KHÓA"}
              </h2>
            </div>
          </div>

          {/* Time Bank Pill */}
          <div className="flex items-center gap-3 px-4 py-2.5 rounded-2xl bg-white/60 dark:bg-white/10 border border-white/70 dark:border-white/15 self-start sm:self-auto">
            <Clock className="w-5 h-5 text-[#D19A2E] dark:text-[#FCE29F]" />
            <div>
              <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#665448] dark:text-[#C8CEDB]">
                Ngân hàng Thời gian
              </p>
              <div className="flex items-baseline gap-1.5">
                <span className="text-xl sm:text-2xl font-black text-[#2D241E] dark:text-[#F6F4EF]">
                  {timeBankMinutes}p
                </span>
                {debtMinutes > 0 && (
                  <span className="text-[11px] font-extrabold text-rose-600 dark:text-rose-300">
                    (nợ -{debtMinutes}p)
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Live Countdown Bar (when unlocked) */}
        {unlockRemainingSeconds > 0 && (
          <div
            className={`px-4 py-3 rounded-2xl flex flex-wrap items-center justify-between gap-2 border ${
              isEmergencyActive
                ? "bg-rose-500/15 border-rose-400/60 text-rose-900 dark:text-rose-100"
                : "bg-emerald-500/15 border-emerald-400/60 text-emerald-950 dark:text-emerald-100"
            }`}
          >
            <div className="flex items-center gap-3">
              <span className="text-2xl font-black font-mono">
                {formatCountdown(unlockRemainingSeconds)}
              </span>
              <span className="text-xs font-bold">
                {isEmergencyActive ? "Mở khẩn cấp 3p" : "Đang mở giải trí"}
              </span>
            </div>
            <button
              type="button"
              onClick={onLockVaultNow}
              className="btn-3d btn-3d-soft px-3 py-1.5 text-xs"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>Khóa lại</span>
            </button>
          </div>
        )}

        {/* Clean Progress Bar */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs font-bold text-[#5C4A3F] dark:text-[#D5DCE8]">
            <span>
              Tiến độ hôm nay ({completedCount}/{commitments.length})
            </span>
            <span>{progressPercent}%</span>
          </div>
          <div className="h-2.5 w-full rounded-full bg-black/10 dark:bg-white/15 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                isVaultUnlocked
                  ? "bg-emerald-500"
                  : "bg-gradient-to-r from-[#F28BA8] via-[#EAB038] to-[#985A35]"
              }`}
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>

        {/* Minimal Primary Action Bar */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="btn-3d btn-3d-caramel px-4 py-2.5 text-xs sm:text-sm"
          >
            <Plus className="w-4 h-4" />
            <span>Thêm cam kết</span>
          </button>

          <button
            type="button"
            onClick={() => setShowVaultModal(true)}
            className="btn-3d btn-3d-soft px-3.5 py-2.5 text-xs sm:text-sm"
          >
            <SlidersHorizontal className="w-4 h-4" />
            <span>Quản lý Két ({lockedAppCount})</span>
          </button>

          {unlockRemainingSeconds === 0 &&
            unlockStrategy === "TIME_BANK" &&
            timeBankMinutes > 0 && (
              <button
                type="button"
                onClick={onStartTimeBankSession}
                className="btn-3d btn-3d-emerald px-3.5 py-2.5 text-xs sm:text-sm"
              >
                <Unlock className="w-4 h-4" />
                <span>Dùng {timeBankMinutes}p ngay</span>
              </button>
            )}

          {!isVaultUnlocked && (
            <button
              type="button"
              onClick={() => setShowEmergencyModal(true)}
              className="btn-3d btn-3d-soft px-3 py-2.5 text-xs text-rose-700 dark:text-rose-300 ml-auto"
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>Mở gấp 3p (-10p)</span>
            </button>
          )}
        </div>

        {lastRuleBanner && (
          <p className="text-xs font-bold text-[#753F1F] dark:text-[#FCE29F] bg-amber-100/70 dark:bg-amber-400/15 px-3 py-2 rounded-xl">
            {lastRuleBanner}
          </p>
        )}
      </section>

      {/* MINIMALIST TASK LIST (Max 1 concise sentence per row + direct action buttons) */}
      <section className="thamie-card p-4 sm:p-5 space-y-2.5">
        <div className="flex items-center justify-between px-1 pb-1">
          <h3 className="text-sm sm:text-base font-black text-[#2D241E] dark:text-[#F6F4EF]">
            Nhiệm vụ hôm nay
          </h3>
          <span className="text-xs font-bold text-[#665448] dark:text-[#C8CEDB]">
            {pendingCount > 0 ? `Còn ${pendingCount} việc` : "Đã xong hết"}
          </span>
        </div>

        <div className="divide-y divide-black/8 dark:divide-white/10">
          {commitments.map((task) => {
            const cat = TASK_CATEGORY_META[task.taskCategory];
            const isDone = task.status === "COMPLETED";
            const isWaiting = task.status === "WAITING_APPROVAL";
            const oneLineNote =
              task.parentNote || task.antiCheatChallenge || task.targetCriteria;

            return (
              <div
                key={task.id}
                className={`py-3 first:pt-1 last:pb-1 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
                  isDone ? "opacity-65" : ""
                }`}
              >
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="text-base shrink-0">{cat.emoji}</span>
                    <h4
                      className={`text-sm font-extrabold truncate ${
                        isDone
                          ? "line-through text-[#665448] dark:text-[#A8B0C2]"
                          : "text-[#2D241E] dark:text-[#F6F4EF]"
                      }`}
                    >
                      {task.title}
                    </h4>
                    <span className="shrink-0 px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-amber-100/80 dark:bg-amber-400/20 text-[#8F590A] dark:text-[#FCE29F]">
                      +{task.rewardMinutes}p
                    </span>
                  </div>

                  {!isDone && oneLineNote && (
                    <p
                      className={`text-xs font-medium truncate pl-6 ${
                        task.parentNote
                          ? "text-rose-700 dark:text-rose-300 font-bold"
                          : "text-[#665448] dark:text-[#C8CEDB]"
                      }`}
                    >
                      {task.parentNote ? `💬 ${task.parentNote}` : `🛡️ ${oneLineNote}`}
                    </p>
                  )}
                </div>

                {/* Direct Action Buttons */}
                <div className="flex items-center gap-1.5 pl-6 sm:pl-0 shrink-0">
                  {task.ecosystemAppUrl && !isDone && (
                    <a
                      href={task.ecosystemAppUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      title={`Mở ${task.ecosystemAppName}`}
                      className="w-8 h-8 rounded-xl btn-3d-soft inline-flex items-center justify-center"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}

                  {isDone ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-extrabold text-emerald-700 dark:text-emerald-300">
                      <CheckCircle2 className="w-4 h-4" />
                      Xong
                    </span>
                  ) : isWaiting ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-extrabold text-amber-700 dark:text-amber-300">
                      <Clock className="w-3.5 h-3.5" />
                      Chờ duyệt
                    </span>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => onSelectVerifyTask(task.id, false)}
                        className="btn-3d btn-3d-gold px-3 py-1.5 text-xs"
                      >
                        <Camera className="w-3.5 h-3.5" />
                        <span>Nộp minh chứng</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onSelectVerifyTask(task.id, true)}
                        className="btn-3d btn-3d-pink px-3 py-1.5 text-xs"
                      >
                        <Video className="w-3.5 h-3.5" />
                        <span>Phòng Live</span>
                      </button>
                    </>
                  )}

                  <button
                    type="button"
                    onClick={() => onDeleteCommitment(task.id)}
                    aria-label="Xóa nhiệm vụ"
                    className="p-1.5 rounded-lg text-[#8C7B70] hover:text-rose-600 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {emergencyLogs.length > 0 && (
          <p className="pt-2 border-t border-black/8 dark:border-white/10 text-[11px] font-bold text-rose-700 dark:text-rose-300">
            ⚠️ Hôm nay đã Mở khẩn cấp {emergencyLogs.length} lần (xem chi tiết tại tab Giám Sát).
          </p>
        )}
      </section>

      {/* MODAL 1: + THÊM CAM KẾT (Hệ sinh thái + Tự do AI ra luật) */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="glass-strong rounded-3xl max-w-lg w-full p-5 sm:p-6 space-y-4 max-h-[88vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-base sm:text-lg font-black text-[#2D241E] dark:text-[#F6F4EF]">
                + Thêm cam kết mới
              </h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="p-1.5 rounded-xl hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Natural Language -> Gemini AI */}
            <form onSubmit={handleSmartAdd} className="space-y-2.5">
              <label className="block text-xs font-extrabold text-[#665448] dark:text-[#C8CEDB]">
                Nhập mục tiêu tự do (Gemini AI tự sinh thử thách chống gian lận):
              </label>
              <input
                type="text"
                autoFocus
                value={newTaskTitle}
                onChange={(e) => setNewTaskTitle(e.target.value)}
                disabled={isGeneratingRule}
                placeholder='VD: Tập võ 30 phút, Ăn tối healthy, Làm 2 trang toán...'
                className="w-full rounded-xl border border-black/15 dark:border-white/15 bg-white/85 dark:bg-black/25 px-3.5 py-2.5 text-sm font-semibold"
              />
              <div className="flex items-center gap-2">
                <select
                  value={newReward}
                  onChange={(e) => setNewReward(Number(e.target.value))}
                  className="rounded-xl border border-black/15 dark:border-white/15 bg-white/85 dark:bg-black/25 px-3 py-2 text-xs font-extrabold"
                >
                  {[15, 20, 25, 30, 45, 60].map((m) => (
                    <option key={m} value={m}>
                      +{m} phút thưởng
                    </option>
                  ))}
                </select>
                <button
                  type="submit"
                  disabled={isGeneratingRule || !newTaskTitle.trim()}
                  className="btn-3d btn-3d-caramel flex-1 py-2 text-xs sm:text-sm"
                >
                  {isGeneratingRule ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>AI đang ra luật...</span>
                    </>
                  ) : (
                    <>
                      <Wand2 className="w-4 h-4" />
                      <span>AI tự ra luật</span>
                    </>
                  )}
                </button>
              </div>
            </form>

            {/* Quick Ecosystem Picks */}
            <div className="pt-3 border-t border-black/10 dark:border-white/10 space-y-2">
              <p className="text-xs font-extrabold text-[#665448] dark:text-[#C8CEDB]">
                Hoặc chọn nhanh từ Hệ sinh thái Thamie Mavis:
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {ECOSYSTEM_QUICK_TASKS.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => handleQuickEcosystemPick(tpl)}
                    className="text-left p-3 rounded-2xl bg-white/65 dark:bg-white/10 border border-white/75 dark:border-white/15 hover:brightness-105 transition-all cursor-pointer flex items-center gap-2.5"
                  >
                    <span className="text-xl shrink-0">{tpl.emoji}</span>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-extrabold text-[#2D241E] dark:text-[#F6F4EF] truncate">
                        {tpl.label}
                      </p>
                      <p className="text-[11px] font-bold text-[#8F590A] dark:text-[#FCE29F]">
                        +{tpl.defaultRewardMinutes}p
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 2: QUẢN LÝ KÉT (Chọn app khóa + Luật mở khóa) */}
      {showVaultModal && (
        <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="glass-strong rounded-3xl max-w-md w-full p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base sm:text-lg font-black flex items-center gap-2">
                <Shield className="w-5 h-5 text-[#985A35] dark:text-[#FCE29F]" />
                Quản lý Két Sắt
              </h3>
              <button
                type="button"
                onClick={() => setShowVaultModal(false)}
                className="p-1.5 rounded-xl hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Unlock Strategy */}
            <div className="space-y-1.5">
              <p className="text-xs font-extrabold text-[#665448] dark:text-[#C8CEDB]">
                Luật mở khóa:
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => onChangeUnlockStrategy("ALL_OR_NOTHING")}
                  className={`p-2.5 rounded-xl text-xs font-extrabold border text-left cursor-pointer ${
                    unlockStrategy === "ALL_OR_NOTHING"
                      ? "bg-amber-200/80 dark:bg-amber-400/25 border-amber-400"
                      : "bg-white/60 dark:bg-white/5 border-black/10 dark:border-white/10"
                  }`}
                >
                  🔒 Đủ 100% mới mở
                </button>
                <button
                  type="button"
                  onClick={() => onChangeUnlockStrategy("TIME_BANK")}
                  className={`p-2.5 rounded-xl text-xs font-extrabold border text-left cursor-pointer ${
                    unlockStrategy === "TIME_BANK"
                      ? "bg-amber-200/80 dark:bg-amber-400/25 border-amber-400"
                      : "bg-white/60 dark:bg-white/5 border-black/10 dark:border-white/10"
                  }`}
                >
                  ⏱️ Ngân hàng Thời gian
                </button>
              </div>
            </div>

            {/* Locked Apps */}
            <div className="space-y-2">
              <p className="text-xs font-extrabold text-[#665448] dark:text-[#C8CEDB]">
                App / Web bị khóa (bấm để bật/tắt):
              </p>
              <div className="flex flex-wrap gap-1.5">
                {vaultApps.map((app) => (
                  <div
                    key={app.id}
                    className={`inline-flex items-center rounded-xl border text-xs font-bold ${
                      app.isLocked
                        ? "bg-rose-100/80 dark:bg-rose-500/20 border-rose-300 dark:border-rose-400/40 text-rose-900 dark:text-rose-200"
                        : "bg-emerald-100/80 dark:bg-emerald-500/20 border-emerald-300 dark:border-emerald-400/40 text-emerald-900 dark:text-emerald-200"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onToggleVaultApp(app.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 cursor-pointer"
                    >
                      <span>{app.emoji}</span>
                      <span>{app.name}</span>
                      {app.isLocked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                    </button>
                    {app.isCustom && (
                      <button
                        type="button"
                        onClick={() => onRemoveVaultApp(app.id)}
                        className="pr-2 opacity-60 hover:opacity-100 cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                ))}
              </div>

              <form onSubmit={handleAddAppSubmit} className="flex gap-1.5 pt-1">
                <input
                  type="text"
                  value={newAppName}
                  onChange={(e) => setNewAppName(e.target.value)}
                  placeholder="Thêm app/web (Instagram, Shopee...)"
                  className="flex-1 rounded-xl border border-black/15 dark:border-white/15 bg-white/85 dark:bg-black/25 px-3 py-2 text-xs font-semibold"
                />
                <button type="submit" className="btn-3d btn-3d-caramel px-3.5 py-2 text-xs">
                  Thêm
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 3: MỞ KHẨN CẤP 3 PHÚT */}
      {showEmergencyModal && (
        <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="glass-strong rounded-3xl max-w-md w-full p-5 sm:p-6 space-y-3.5">
            <div className="flex items-center gap-2 text-rose-600 dark:text-rose-400">
              <AlertTriangle className="w-5 h-5" />
              <h3 className="text-base font-black">Mở khẩn cấp 3 phút (-10p)</h3>
            </div>
            <form onSubmit={handleConfirmEmergency} className="space-y-3">
              <textarea
                rows={3}
                required
                value={emergencyReason}
                onChange={(e) => setEmergencyReason(e.target.value)}
                placeholder="Nhập lý do cần mở gấp..."
                className="w-full rounded-xl border border-black/15 dark:border-white/15 bg-white/85 dark:bg-black/25 p-3 text-sm font-semibold"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowEmergencyModal(false)}
                  className="btn-3d btn-3d-soft px-4 py-2 text-xs"
                >
                  Hủy
                </button>
                <button type="submit" className="btn-3d btn-3d-danger px-4 py-2 text-xs">
                  Xác nhận mở 3p
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
