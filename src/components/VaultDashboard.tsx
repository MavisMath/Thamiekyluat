"use client";

import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  ExternalLink,
  FileText,
  Flame,
  Lock,
  Plus,
  Scale,
  Shield,
  Sparkles,
  Unlock,
  Users,
  UsersRound,
  X,
} from "lucide-react";
import { getModeSpec } from "@/lib/discipline-modes";
import {
  Commitment,
  DisciplineModeId,
  UnlockStrategy,
} from "@/types/discipline";

interface VaultDashboardProps {
  commitments: Commitment[];
  modeId: DisciplineModeId;
  unlockStrategy: UnlockStrategy;
  unlockRemainingSeconds: number;
  isEmergencyCountdown: boolean;
  onOpenModeDashboard: () => void;
  onOpenCreatePact: () => void;
  onOpenCreatePactWithCalendar?: () => void;
  onOpenScheduleScan?: () => void;
  onOpenTaskRoom: (commitmentId: string) => void;
  onLockVaultNow: () => void;
  onEmergencyLoan5Min?: () => Promise<void>;
}

const MODE_ICON: Record<
  DisciplineModeId,
  React.ComponentType<{ className?: string }>
> = {
  balanced: Scale,
  strict: Shield,
  hardcore: Flame,
  parent: Users,
  buddy: UsersRound,
};

function getShortEnvBadge(task: Commitment): string | null {
  const rawUrl = task.targetUrl || task.ecosystemAppUrl;
  if (rawUrl) {
    try {
      return new URL(rawUrl).hostname.replace(/^www\./, "");
    } catch {
      return rawUrl.replace(/^https?:\/\//, "").split("/")[0];
    }
  }
  if (task.targetAppName) return task.targetAppName;
  if (task.ecosystemAppName) return task.ecosystemAppName;
  return null;
}

function formatCountdown(totalSeconds: number): string {
  const safe = Math.max(0, totalSeconds);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function VaultDashboard({
  commitments,
  modeId,
  unlockStrategy,
  unlockRemainingSeconds,
  isEmergencyCountdown,
  onOpenModeDashboard,
  onOpenCreatePact,
  onOpenCreatePactWithCalendar,
  onOpenScheduleScan,
  onOpenTaskRoom,
  onLockVaultNow,
  onEmergencyLoan5Min,
}: VaultDashboardProps) {
  // Balanced-only 5-minute emergency loan quick challenge (15s timer)
  const [showLoanModal, setShowLoanModal] = useState(false);
  const [loanA, setLoanA] = useState(14);
  const [loanB, setLoanB] = useState(9);
  const [loanAnswer, setLoanAnswer] = useState("");
  const [loanTimer, setLoanTimer] = useState(15);
  const [loanError, setLoanError] = useState<string | null>(null);
  const [loanSubmitting, setLoanSubmitting] = useState(false);

  useEffect(() => {
    if (!showLoanModal || loanTimer <= 0) return;
    const t = setInterval(() => setLoanTimer((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(t);
  }, [showLoanModal, loanTimer]);

  const openLoanChallenge = () => {
    setLoanA(Math.floor(12 + Math.random() * 18));
    setLoanB(Math.floor(7 + Math.random() * 12));
    setLoanAnswer("");
    setLoanError(null);
    setLoanTimer(15);
    setShowLoanModal(true);
  };

  const handleSubmitLoan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loanTimer <= 0) {
      setLoanError("Hết 15 giây! Hãy mở lại thử thách mới.");
      return;
    }
    if (Number(loanAnswer.trim()) !== loanA + loanB) {
      setLoanError("Kết quả chưa đúng, tính lại nhanh nhé!");
      return;
    }
    setLoanSubmitting(true);
    try {
      await onEmergencyLoan5Min?.();
      setShowLoanModal(false);
    } finally {
      setLoanSubmitting(false);
    }
  };

  const completedCount = commitments.filter((c) => c.status === "COMPLETED").length;
  const pendingCount = commitments.filter((c) => c.status !== "COMPLETED").length;
  const totalCount = commitments.length;
  const progressPercent =
    totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  const isVaultUnlocked =
    unlockRemainingSeconds > 0 ||
    totalCount === 0 ||
    (unlockStrategy === "ALL_OR_NOTHING" && pendingCount === 0 && totalCount > 0);

  const modeSpec = getModeSpec(modeId);
  const ModeIcon = MODE_ICON[modeId];

  return (
    <div className="space-y-5">
      {/* 1 SINGLE HERO CARD AT TOP */}
      <section className="thamie-card p-6 sm:p-7 space-y-5">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <div
              className={`w-14 h-14 sm:w-16 sm:h-16 rounded-2xl flex items-center justify-center shrink-0 shadow-sm ${
                isVaultUnlocked
                  ? "bg-[#E5A93C] text-[#3E2723]"
                  : "bg-[#D9777F] text-white"
              }`}
            >
              {isVaultUnlocked ? (
                <Unlock className="w-7 h-7 sm:w-8 sm:h-8" />
              ) : (
                <Lock className="w-7 h-7 sm:w-8 sm:h-8" />
              )}
            </div>

            <div className="min-w-0 space-y-1">
              <h2
                className={`text-2xl sm:text-3xl font-black tracking-tight ${
                  isVaultUnlocked
                    ? "text-[#B57B14] dark:text-[#E5A93C]"
                    : "text-[#B9525B] dark:text-[#F29AA2]"
                }`}
              >
                {isVaultUnlocked ? "ĐÃ MỞ KHÓA" : "ĐANG KHÓA"}
              </h2>

              {/* Interactive Mode Pill Button + ActionTooltip */}
              <div className="relative group inline-block">
                <button
                  type="button"
                  onClick={onOpenModeDashboard}
                  title="Bấm để xem chi tiết hoặc đổi chế độ kỷ luật"
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-extrabold bg-white/75 dark:bg-white/10 border border-black/10 dark:border-white/15 hover:border-[#E5A93C] hover:bg-[#E5A93C]/15 text-[#3E2723] dark:text-[#F5EFE6] transition-all cursor-pointer max-w-full"
                >
                  <ModeIcon className="w-3.5 h-3.5 text-[#8D5434] dark:text-[#E5A93C] shrink-0" />
                  <span className="truncate">{modeSpec.shortBadge}</span>
                  <ChevronDown className="w-3.5 h-3.5 opacity-70 shrink-0" />
                </button>
                <span className="pointer-events-none hidden sm:block absolute left-0 top-full mt-1.5 z-30 whitespace-nowrap px-2.5 py-1 rounded-lg bg-[#3E2723] text-[#FFFBF5] text-[11px] font-bold shadow-lg opacity-0 group-hover:opacity-100 transition-opacity">
                  Bấm để xem chi tiết hoặc đổi chế độ kỷ luật
                </span>
              </div>
            </div>
          </div>

          {unlockRemainingSeconds > 0 && (
            <div className="flex items-center gap-2.5 px-3.5 py-2 rounded-2xl bg-white/75 dark:bg-white/10 border border-[#E5A93C]/60 shrink-0">
              <div className="text-right">
                <p className="text-[10px] font-extrabold uppercase text-[#6D4C41] dark:text-[#D2C5B8]">
                  {isEmergencyCountdown ? "Vay 5p" : "Giải trí"}
                </p>
                <p className="text-xl font-black font-mono">
                  {formatCountdown(unlockRemainingSeconds)}
                </p>
              </div>
              <button
                type="button"
                onClick={onLockVaultNow}
                className="btn-3d btn-3d-soft px-2.5 py-1.5 text-xs"
              >
                Khóa
              </button>
            </div>
          )}
        </div>

        {/* Clean Progress Bar */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs font-extrabold text-[#6D4C41] dark:text-[#D2C5B8]">
            <span>
              {completedCount}/{totalCount} việc
            </span>
            <span>{progressPercent}%</span>
          </div>
          <div className="h-2.5 w-full rounded-full bg-black/10 dark:bg-white/15 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                isVaultUnlocked
                  ? "bg-gradient-to-r from-[#E5A93C] to-[#329D72]"
                  : "bg-gradient-to-r from-[#D9777F] to-[#E5A93C]"
              }`}
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>

        {/* PRIMARY CTA + BALANCED-ONLY 5-MIN LOAN */}
        <div className="space-y-2">
          <button
            type="button"
            data-tour="create-pact"
            onClick={onOpenCreatePact}
            className="w-full py-3.5 rounded-2xl bg-[#E5A93C] text-[#3E2723] font-black text-sm sm:text-base border-b-4 border-[#B87D18] active:border-b-0 active:translate-y-1 transition-all flex items-center justify-center gap-2 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Tạo Giao Ước</span>
          </button>

          {modeId === "balanced" && !isVaultUnlocked && onEmergencyLoan5Min && (
            <button
              type="button"
              onClick={openLoanChallenge}
              className="w-full py-2 rounded-xl text-xs font-extrabold text-[#8D5434] dark:text-[#FCE29F] hover:bg-black/5 dark:hover:bg-white/8 transition-colors cursor-pointer"
            >
              ⏱️ Cần gấp? Vay 5 phút khẩn cấp (chỉ có ở chế độ Cân Bằng)
            </button>
          )}
        </div>
      </section>

      {/* ULTRA-MINIMALIST TASK LIST OR CLEAN EMPTY STATE */}
      <section data-tour="task-list" className="space-y-2.5">
        <div className="flex items-center justify-between px-1">
          <h3 className="text-sm font-black text-[#3E2723] dark:text-[#F5EFE6]">
            Giao ước hôm nay
          </h3>
          <span className="text-xs font-bold text-[#6D4C41] dark:text-[#D2C5B8]">
            {totalCount === 0
              ? "Chưa có giao ước"
              : pendingCount > 0
              ? `Còn ${pendingCount} việc`
              : "Đã xong hết"}
          </span>
        </div>

        {totalCount === 0 ? (
          <div className="thamie-card p-6 sm:p-8 text-center space-y-4">
            <div className="w-12 h-12 mx-auto rounded-2xl bg-[#E5A93C]/20 text-[#B57B14] dark:text-[#E5A93C] flex items-center justify-center">
              <Sparkles className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <p className="text-base font-black text-[#3E2723] dark:text-[#F5EFE6]">
                Hôm nay bạn chưa ký giao ước nào
              </p>
              <p className="text-xs font-bold text-[#6D4C41] dark:text-[#D2C5B8]">
                Bắt đầu ngay bằng 1 mục tiêu nhỏ hoặc kéo lịch sẵn từ Google Lịch.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row flex-wrap items-center justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={onOpenCreatePact}
                className="btn-3d btn-3d-gold w-full sm:w-auto px-4 py-2.5 text-xs sm:text-sm"
              >
                <Plus className="w-4 h-4" />
                <span>Tạo giao ước đầu tiên</span>
              </button>
              <button
                type="button"
                onClick={onOpenCreatePactWithCalendar || onOpenCreatePact}
                className="btn-3d btn-3d-soft w-full sm:w-auto px-4 py-2.5 text-xs sm:text-sm"
              >
                <Calendar className="w-4 h-4 text-[#D9777F]" />
                <span>Kéo Google Lịch</span>
              </button>
              {onOpenScheduleScan && (
                <button
                  type="button"
                  onClick={onOpenScheduleScan}
                  className="btn-3d btn-3d-soft w-full sm:w-auto px-4 py-2.5 text-xs sm:text-sm"
                >
                  <FileText className="w-4 h-4 text-[#8D5434] dark:text-[#E5A93C]" />
                  <span>Quét ảnh / File lịch</span>
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="space-y-2">
            {commitments.map((task) => {
              const isDone = task.status === "COMPLETED";
              const isWaiting = task.status === "WAITING_APPROVAL";
              const rewardBadge =
                task.rewardLabel ||
                (task.rewardType === "unlock_all"
                  ? "Mở toàn bộ"
                  : `+${task.rewardMinutes}p`);
              const envBadge = getShortEnvBadge(task);
              const launchUrl = task.targetUrl || task.ecosystemAppUrl || "";
              const hasLaunchAction =
                !isDone &&
                Boolean(
                  launchUrl || task.executionEnvironment === "thamie_ecosystem"
                );

              return (
                <div
                  key={task.id}
                  onClick={() => onOpenTaskRoom(task.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      onOpenTaskRoom(task.id);
                    }
                  }}
                  className={`w-full thamie-card px-4 py-3.5 flex items-center gap-3 text-left overflow-hidden transition-all hover:brightness-[1.02] active:scale-[0.99] cursor-pointer ${
                    isDone ? "opacity-65" : ""
                  }`}
                >
                  <span
                    className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                      isDone
                        ? "bg-emerald-500/18 text-emerald-700 dark:text-emerald-300"
                        : isWaiting
                        ? "bg-amber-400/20 text-[#B57B14] dark:text-[#E5A93C]"
                        : "bg-[#D9777F]/18 text-[#B9525B] dark:text-[#F29AA2]"
                    }`}
                  >
                    {isDone ? (
                      <CheckCircle2 className="w-5 h-5" />
                    ) : isWaiting ? (
                      <Clock className="w-4 h-4" />
                    ) : (
                      <Lock className="w-4 h-4" />
                    )}
                  </span>

                  <div className="min-w-0 flex-1 space-y-0.5">
                    <p
                      className={`text-sm sm:text-[15px] font-extrabold truncate ${
                        isDone
                          ? "line-through text-[#6D4C41] dark:text-[#A89C90]"
                          : "text-[#3E2723] dark:text-[#F5EFE6]"
                      }`}
                    >
                      {task.title}
                    </p>
                    {envBadge && (
                      <span className="inline-block text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-black/6 dark:bg-white/10 text-[#6D4C41] dark:text-[#D2C5B8] max-w-full truncate">
                        {envBadge}
                      </span>
                    )}
                  </div>

                  {hasLaunchAction && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (launchUrl) {
                          window.open(launchUrl, "_blank", "noopener,noreferrer");
                        }
                        onOpenTaskRoom(task.id);
                      }}
                      className="shrink-0 whitespace-nowrap inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-black bg-[#E5A93C] text-[#3E2723] border-b-2 border-[#B87D18] active:border-b-0 active:translate-y-0.5 cursor-pointer"
                    >
                      <span>Vào học ngay</span>
                      <ExternalLink className="w-3 h-3" />
                    </button>
                  )}

                  <span className="shrink-0 whitespace-nowrap px-2.5 py-1 rounded-full text-[11px] font-black bg-[#E5A93C]/22 text-[#8A5A0A] dark:text-[#FCE29F]">
                    {rewardBadge}
                  </span>

                  <ChevronRight className="w-4 h-4 shrink-0 opacity-55" />
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* BALANCED-ONLY 5-MINUTE EMERGENCY LOAN CHALLENGE MODAL */}
      {showLoanModal && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setShowLoanModal(false)}
        >
          <div
            className="bg-white/95 dark:bg-[#1E1A17]/95 backdrop-blur-2xl rounded-3xl border border-[#E5A93C]/40 shadow-2xl max-w-sm w-full p-5 space-y-4 text-[#3E2723] dark:text-[#F5EFE6]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 text-[#E5A93C]" />
                Vay 5 phút khẩn cấp (+1 Nợ kỷ luật)
              </h3>
              <button
                type="button"
                onClick={() => setShowLoanModal(false)}
                className="p-1 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3.5 rounded-2xl bg-[#FFFBF5] dark:bg-white/5 border border-black/10 dark:border-white/10 text-center space-y-1">
              <p className="text-xs font-bold opacity-75">
                Tính nhanh trong {loanTimer}s để mở 5 phút:
              </p>
              <p className="text-2xl font-black font-mono">
                {loanA} + {loanB} = ?
              </p>
            </div>

            <form onSubmit={handleSubmitLoan} className="space-y-3">
              <input
                type="number"
                autoFocus
                value={loanAnswer}
                onChange={(e) => {
                  setLoanAnswer(e.target.value);
                  setLoanError(null);
                }}
                placeholder="Nhập kết quả..."
                className="w-full rounded-xl border border-black/15 dark:border-white/15 bg-white dark:bg-black/30 px-3 py-2.5 text-center text-lg font-mono font-black"
              />
              {loanError && (
                <p className="text-xs font-bold text-rose-600 text-center">
                  {loanError}
                </p>
              )}
              <button
                type="submit"
                disabled={loanSubmitting || loanTimer <= 0}
                className="w-full py-3 rounded-2xl bg-[#E5A93C] text-[#3E2723] font-black text-sm border-b-4 border-[#B87D18] active:border-b-0 active:translate-y-1 transition-all cursor-pointer"
              >
                {loanSubmitting ? "Đang mở 5 phút..." : "Xác nhận vay 5 phút"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
