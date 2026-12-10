"use client";

import React, { useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  Gift,
  Lock,
  Sparkles,
  Unlock,
} from "lucide-react";
import type {
  ActiveRewardSession,
  RewardMode,
  UnlockedRewardItem,
} from "@/types/discipline";

interface RewardWalletScreenProps {
  rewardMode: RewardMode;
  pendingCount: number;
  rewards: UnlockedRewardItem[];
  activeReward: ActiveRewardSession | null;
  remainingSeconds: number;
  onUseReward: (reward: UnlockedRewardItem) => Promise<void>;
  onLockNow: () => void;
  supervisorSlot?: React.ReactNode;
}

function formatMMSS(totalSeconds: number): string {
  const safe = Math.max(0, totalSeconds);
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function RewardWalletScreen({
  rewardMode,
  pendingCount,
  rewards,
  activeReward,
  remainingSeconds,
  onUseReward,
  onLockNow,
  supervisorSlot,
}: RewardWalletScreenProps) {
  const [showHistory, setShowHistory] = useState(false);

  const availableRewards = rewards.filter((r) => !r.used);
  const usedRewards = rewards.filter((r) => r.used);

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      {/* ACTIVE REWARD LIVE COUNTDOWN HERO */}
      {activeReward && remainingSeconds > 0 && (
        <section className="thamie-card p-6 text-center space-y-3 border-[#E5A93C]">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-[#E5A93C]/22 text-[#8A5A0A] dark:text-[#FCE29F]">
            <Unlock className="w-3.5 h-3.5" />
            Đang mở khóa: {activeReward.title}
          </span>
          <p className="text-5xl sm:text-6xl font-black font-mono tracking-wider text-[#3E2723] dark:text-[#F5EFE6]">
            {formatMMSS(remainingSeconds)}
          </p>
          <p className="text-xs font-bold text-[#6D4C41] dark:text-[#D2C5B8]">
            Hết giờ sẽ tự động khóa cứng lại ngay lập tức.
          </p>
          <button
            type="button"
            onClick={onLockNow}
            className="btn-3d btn-3d-soft px-4 py-2 text-xs"
          >
            <Lock className="w-3.5 h-3.5" />
            <span>Khóa lại sớm</span>
          </button>
        </section>
      )}

      {/* ALL_DONE LOCK BANNER (when still pending tasks) */}
      {rewardMode === "all_done" && pendingCount > 0 && (
        <section className="thamie-card p-6 text-center space-y-2.5 border-[#D9777F]/60">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-[#D9777F]/18 text-[#B9525B] dark:text-[#F29AA2] flex items-center justify-center">
            <Lock className="w-6 h-6" />
          </div>
          <h2 className="text-lg font-black text-[#3E2723] dark:text-[#F5EFE6]">
            Còn {pendingCount} việc nữa để mở toàn bộ giới hạn
          </h2>
          <p className="text-xs font-bold text-[#6D4C41] dark:text-[#D2C5B8]">
            Hoàn thành 100% danh sách hôm nay để mở khóa thẻ Mở Toàn Bộ Hôm Nay.
          </p>
        </section>
      )}

      {/* UNLOCKED REWARDS LIST */}
      <section className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-base font-black text-[#3E2723] dark:text-[#F5EFE6] flex items-center gap-2">
            <Gift className="w-4 h-4 text-[#E5A93C]" />
            Ví Phần Thưởng ({availableRewards.length})
          </h2>
        </div>

        {availableRewards.length === 0 ? (
          <div className="thamie-card p-6 text-center text-xs sm:text-sm font-bold text-[#6D4C41] dark:text-[#D2C5B8]">
            Hoàn thành giao ước trên Két Sắt để nhận thẻ phần thưởng vào đây nhé!
          </div>
        ) : (
          <div className="space-y-2.5">
            {availableRewards.map((item) => (
              <div
                key={item.id}
                className="thamie-card px-4 py-4 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-2xl bg-[#E5A93C]/22 text-[#8A5A0A] dark:text-[#FCE29F] flex items-center justify-center shrink-0">
                    <Sparkles className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm sm:text-base font-black text-[#3E2723] dark:text-[#F5EFE6] truncate">
                      {item.title}
                    </p>
                    <p className="text-[11px] font-bold text-[#6D4C41] dark:text-[#D2C5B8] truncate">
                      Từ: {item.sourceTaskTitle}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={remainingSeconds > 0}
                  onClick={() => onUseReward(item)}
                  className="btn-3d btn-3d-gold px-4 py-2 text-xs sm:text-sm shrink-0"
                >
                  Dùng ngay
                </button>
              </div>
            ))}
          </div>
        )}

        {usedRewards.length > 0 && (
          <p className="text-[11px] font-bold text-[#6D4C41] dark:text-[#D2C5B8] px-1">
            Đã dùng hôm nay: {usedRewards.length} phần thưởng
          </p>
        )}
      </section>

      {/* Optional collapsible History & Parent Report slot */}
      {supervisorSlot && (
        <div className="pt-2">
          <button
            type="button"
            onClick={() => setShowHistory((v) => !v)}
            className="w-full btn-3d btn-3d-soft py-2.5 text-xs"
          >
            <span>Lịch sử Streak & Phiếu Report Phụ huynh</span>
            {showHistory ? (
              <ChevronUp className="w-4 h-4" />
            ) : (
              <ChevronDown className="w-4 h-4" />
            )}
          </button>
          {showHistory && <div className="mt-4">{supervisorSlot}</div>}
        </div>
      )}
    </div>
  );
}
