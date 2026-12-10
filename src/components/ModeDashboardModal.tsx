"use client";

import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  Check,
  Flame,
  KeyRound,
  Loader2,
  Lock,
  Scale,
  Shield,
  Users,
  UsersRound,
  X,
} from "lucide-react";
import { hashParentPin } from "@/lib/firebase";
import {
  DISCIPLINE_MODES,
  getModeSpec,
} from "@/lib/discipline-modes";
import type {
  DisciplineModeId,
  DisciplineProfile,
} from "@/types/discipline";

interface ModeDashboardModalProps {
  open: boolean;
  currentModeId: DisciplineModeId;
  isVaultLocked: boolean;
  profile: DisciplineProfile | null;
  fallbackParentPin: string;
  onClose: () => void;
  onApplyMode: (payload: {
    modeId: DisciplineModeId;
    rawParentPin?: string;
    buddyContact?: string;
  }) => Promise<void>;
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

export function ModeDashboardModal({
  open,
  currentModeId,
  isVaultLocked,
  profile,
  fallbackParentPin,
  onClose,
  onApplyMode,
}: ModeDashboardModalProps) {
  const [selectedId, setSelectedId] = useState<DisciplineModeId>(currentModeId);
  const [newParentPin, setNewParentPin] = useState("");
  const [currentParentPinCheck, setCurrentParentPinCheck] = useState("");
  const [buddyContact, setBuddyContact] = useState(profile?.buddyContact || "");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setSelectedId(currentModeId);
      setNewParentPin("");
      setCurrentParentPinCheck("");
      setBuddyContact(profile?.buddyContact || "");
      setErrorMsg(null);
    }
  }, [open, currentModeId, profile?.buddyContact]);

  if (!open) return null;

  const currentSpec = getModeSpec(currentModeId);
  const previewSpec = getModeSpec(selectedId);
  const isCurrentlyParent = currentModeId === "parent";

  const isModeBlockedByLock = (targetId: DisciplineModeId): boolean => {
    if (!isVaultLocked) return false;
    if (isCurrentlyParent) return false; // Parent mode requires PIN on apply instead
    const target = getModeSpec(targetId);
    return target.rank < currentSpec.rank;
  };

  const selectedBlocked = isModeBlockedByLock(selectedId);
  const isSameMode = selectedId === currentModeId;

  const handleConfirmApply = async () => {
    setErrorMsg(null);
    if (selectedBlocked) {
      setErrorMsg("Hoàn thành giao ước hiện tại để hạ độ khó.");
      return;
    }

    // If currently in Parent mode and switching mode while locked (or any change), require current 6-digit PIN
    if (isCurrentlyParent && !isSameMode) {
      const entered = currentParentPinCheck.trim();
      if (!/^\d{6}$/.test(entered)) {
        setErrorMsg("Nhập đủ 6 chữ số mã PIN Phụ huynh hiện tại để đổi chế độ.");
        return;
      }
      if (profile?.parentPinHash) {
        const hashed = await hashParentPin(entered);
        if (hashed !== profile.parentPinHash) {
          setErrorMsg("Mã PIN 6 số của Phụ huynh chưa đúng!");
          return;
        }
      } else if (!entered.startsWith(fallbackParentPin)) {
        setErrorMsg("Mã PIN 6 số của Phụ huynh chưa đúng!");
        return;
      }
    }

    // If switching INTO Parent mode and no PIN exists yet (or user enters a new one), require 6 digits
    if (selectedId === "parent" && !profile?.parentPinHash) {
      if (!/^\d{6}$/.test(newParentPin.trim())) {
        setErrorMsg("Vui lòng đặt mã PIN 6 chữ số cho Phụ huynh.");
        return;
      }
    }

    if (selectedId === "buddy" && !buddyContact.trim()) {
      setErrorMsg("Vui lòng nhập email hoặc tên người giám sát chéo.");
      return;
    }

    setSaving(true);
    try {
      await onApplyMode({
        modeId: selectedId,
        rawParentPin:
          selectedId === "parent" && /^\d{6}$/.test(newParentPin.trim())
            ? newParentPin.trim()
            : undefined,
        buddyContact: selectedId === "buddy" ? buddyContact.trim() : undefined,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const selfModes = DISCIPLINE_MODES.filter((m) => m.group === "self");
  const supervisedModes = DISCIPLINE_MODES.filter((m) => m.group === "supervised");

  const renderModeButton = (m: (typeof DISCIPLINE_MODES)[number]) => {
    const Icon = MODE_ICON[m.id];
    const active = selectedId === m.id;
    const isCurrent = currentModeId === m.id;
    const lockedDown = isModeBlockedByLock(m.id);

    return (
      <button
        key={m.id}
        type="button"
        onClick={() => {
          setSelectedId(m.id);
          setErrorMsg(null);
        }}
        className={`w-full p-3 rounded-2xl border-2 text-left flex items-center gap-3 transition-all cursor-pointer ${
          lockedDown
            ? "opacity-55 bg-black/5 dark:bg-white/5 border-black/8 dark:border-white/10"
            : active
            ? "bg-[#E5A93C]/20 border-[#E5A93C] shadow-xs"
            : "bg-white/75 dark:bg-white/6 border-black/8 dark:border-white/12 hover:border-[#E5A93C]/50"
        }`}
      >
        <span
          className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${m.accentBg} ${m.accentText}`}
        >
          <Icon className="w-4 h-4" />
        </span>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <span className="text-sm font-black truncate">{m.name}</span>
            {isCurrent && (
              <span className="px-1.5 py-0.5 rounded-full text-[9px] font-black bg-[#329D72]/20 text-[#1F704E] dark:text-emerald-300 shrink-0">
                Đang dùng
              </span>
            )}
          </div>
          <p className="text-[11px] font-bold opacity-75 truncate">
            {lockedDown ? "Hoàn thành giao ước để hạ độ khó" : m.levelLabel}
          </p>
        </div>

        {lockedDown && <Lock className="w-4 h-4 text-[#D9777F] shrink-0" />}
      </button>
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/55 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-3xl max-h-[90dvh] rounded-t-3xl sm:rounded-3xl bg-white/95 dark:bg-[#1E1A17]/95 backdrop-blur-2xl border border-white/85 dark:border-[#E5A93C]/25 shadow-2xl flex flex-col overflow-hidden text-[#3E2723] dark:text-[#F5EFE6]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-black/8 dark:border-white/10 flex items-center justify-between gap-2 shrink-0">
          <div>
            <h2 className="text-base sm:text-lg font-black">
              Bảng Chọn Chế Độ Kỷ Luật
            </h2>
            <p className="text-xs font-bold text-[#6D4C41] dark:text-[#D2C5B8]">
              {isVaultLocked
                ? "Két đang khóa — chỉ cho phép nâng cấp cứng rắn hơn"
                : "Két đang mở — tự do chuyển đổi giữa cả 5 chế độ"}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="p-1.5 rounded-xl hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body: 2 columns on PC, stacked cleanly on Mobile */}
        <div className="p-4 sm:p-5 overflow-y-auto grid grid-cols-1 md:grid-cols-12 gap-4">
          {/* Left Column: 2 Groups (5 Modes) */}
          <div className="md:col-span-5 space-y-4">
            <div className="space-y-2">
              <p className="text-[11px] font-black uppercase tracking-wider text-[#6D4C41] dark:text-[#D2C5B8] px-1">
                Tự Kỷ Luật
              </p>
              <div className="space-y-2">{selfModes.map(renderModeButton)}</div>
            </div>

            <div className="space-y-2">
              <p className="text-[11px] font-black uppercase tracking-wider text-[#6D4C41] dark:text-[#D2C5B8] px-1">
                Giám Sát
              </p>
              <div className="space-y-2">
                {supervisedModes.map(renderModeButton)}
              </div>
            </div>
          </div>

          {/* Right Column: Detailed Effects Card */}
          <div className="md:col-span-7 flex flex-col justify-between gap-4 p-4 sm:p-5 rounded-2xl bg-[#FFFBF5] dark:bg-white/5 border border-black/8 dark:border-white/12">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  {(() => {
                    const Icon = MODE_ICON[previewSpec.id];
                    return (
                      <span
                        className={`w-10 h-10 rounded-full flex items-center justify-center ${previewSpec.accentBg} ${previewSpec.accentText}`}
                      >
                        <Icon className="w-5 h-5" />
                      </span>
                    );
                  })()}
                  <div>
                    <h3 className="text-base font-black">{previewSpec.name}</h3>
                    <p className="text-xs font-bold opacity-75">
                      {previewSpec.levelLabel}
                    </p>
                  </div>
                </div>
                {selectedBlocked && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-black bg-[#D9777F]/20 text-[#B9525B] dark:text-[#F29AA2]">
                    <Lock className="w-3 h-3" />
                    Bị khóa
                  </span>
                )}
              </div>

              {/* 5 Concise Effect Rows */}
              <ul className="space-y-2.5">
                {previewSpec.rules.map((r) => (
                  <li
                    key={r.label}
                    className="flex items-start gap-2.5 text-xs sm:text-[13px]"
                  >
                    <span
                      className={`mt-0.5 w-5 h-5 rounded-full flex items-center justify-center shrink-0 font-black text-[11px] ${
                        r.status === "allow"
                          ? "bg-emerald-500/20 text-emerald-700 dark:text-emerald-300"
                          : r.status === "deny"
                          ? "bg-rose-500/20 text-rose-700 dark:text-rose-300"
                          : "bg-amber-400/25 text-amber-800 dark:text-amber-300"
                      }`}
                    >
                      {r.status === "allow" ? (
                        <Check className="w-3 h-3" />
                      ) : r.status === "deny" ? (
                        <X className="w-3 h-3" />
                      ) : (
                        <AlertTriangle className="w-3 h-3" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <p className="font-black leading-tight">{r.label}</p>
                      <p className="font-semibold opacity-80 leading-snug">
                        {r.text}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>

              {/* Extra Inputs for Parent PIN / Buddy Contact */}
              {selectedId === "parent" && !selectedBlocked && (
                <div className="p-3 rounded-xl bg-white/85 dark:bg-black/25 border border-[#E5A93C]/60 space-y-1.5">
                  <label className="text-xs font-extrabold flex items-center gap-1.5">
                    <KeyRound className="w-3.5 h-3.5 text-[#E5A93C]" />
                    {profile?.parentPinHash
                      ? "Đổi mã PIN 6 số mới (để trống nếu giữ PIN cũ)"
                      : "Đặt mã PIN 6 số của Phụ huynh (bắt buộc)"}
                  </label>
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={6}
                    value={newParentPin}
                    onChange={(e) =>
                      setNewParentPin(e.target.value.replace(/\D/g, "").slice(0, 6))
                    }
                    placeholder="Nhập 6 chữ số..."
                    className="w-full rounded-xl border border-black/15 dark:border-white/15 bg-white dark:bg-black/30 px-3 py-2 text-center text-sm font-mono font-black tracking-[0.3em]"
                  />
                </div>
              )}

              {selectedId === "buddy" && !selectedBlocked && (
                <div className="p-3 rounded-xl bg-white/85 dark:bg-black/25 border border-purple-400/50 space-y-1.5">
                  <label className="text-xs font-extrabold">
                    Email hoặc tên người giám sát chéo
                  </label>
                  <input
                    type="text"
                    value={buddyContact}
                    onChange={(e) => setBuddyContact(e.target.value)}
                    placeholder="VD: banthan@gmail.com hoặc Minh Anh"
                    className="w-full rounded-xl border border-black/15 dark:border-white/15 bg-white dark:bg-black/30 px-3 py-2 text-xs sm:text-sm font-bold"
                  />
                </div>
              )}

              {/* Current Parent PIN check when leaving Parent mode */}
              {isCurrentlyParent && !isSameMode && (
                <div className="p-3 rounded-xl bg-rose-500/10 border border-[#D9777F] space-y-1.5">
                  <label className="text-xs font-extrabold flex items-center gap-1.5 text-[#8E2F38] dark:text-[#FFC2C8]">
                    <KeyRound className="w-3.5 h-3.5" />
                    Xác thực PIN 6 số Phụ huynh hiện tại để đổi chế độ
                  </label>
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={6}
                    value={currentParentPinCheck}
                    onChange={(e) =>
                      setCurrentParentPinCheck(
                        e.target.value.replace(/\D/g, "").slice(0, 6)
                      )
                    }
                    placeholder="Nhập PIN 6 số hiện tại..."
                    className="w-full rounded-xl border border-[#D9777F]/60 bg-white dark:bg-black/30 px-3 py-2 text-center text-sm font-mono font-black tracking-[0.3em]"
                  />
                </div>
              )}

              {selectedBlocked && (
                <p className="text-xs font-bold text-[#B9525B] dark:text-[#F29AA2]">
                  🔒 Hoàn thành giao ước hiện tại để hạ độ khó.
                </p>
              )}

              {errorMsg && (
                <p className="text-xs font-bold text-[#B9525B] dark:text-[#F29AA2]">
                  {errorMsg}
                </p>
              )}
            </div>

            {/* Duolingo 3D Primary CTA */}
            <button
              type="button"
              disabled={saving || selectedBlocked || (isSameMode && selectedId !== "parent" && selectedId !== "buddy")}
              onClick={handleConfirmApply}
              className={`w-full py-3.5 rounded-2xl font-black text-sm sm:text-base transition-all flex items-center justify-center gap-2 ${
                selectedBlocked || (isSameMode && selectedId !== "parent" && selectedId !== "buddy")
                  ? "bg-black/15 dark:bg-white/10 opacity-55 cursor-not-allowed"
                  : "bg-[#E5A93C] text-[#3E2723] border-b-4 border-[#B87D18] active:border-b-0 active:translate-y-1 cursor-pointer"
              }`}
            >
              {saving ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <span>
                  {isSameMode && selectedId !== "parent" && selectedId !== "buddy"
                    ? "Đang áp dụng chế độ này"
                    : "Áp dụng chế độ này"}
                </span>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
