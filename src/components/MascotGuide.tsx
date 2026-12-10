"use client";

import React, { useEffect, useState } from "react";
import { EyeOff, X } from "lucide-react";

interface MascotGuideProps {
  message: string;
  isLocked: boolean;
  justUnlocked: boolean;
  visible: boolean;
  onToggleVisible: () => void;
  actionLabel?: string;
  onAction?: () => void;
}

const CELEBRATE_SPARKS = [
  { tx: "-28px", ty: "-34px" },
  { tx: "26px", ty: "-30px" },
  { tx: "-34px", ty: "-8px" },
  { tx: "32px", ty: "-10px" },
  { tx: "0px", ty: "-42px" },
];

/**
 * Bé Bướm Trợ Lý có cảm xúc (`fixed bottom-6 right-6 z-40` trên desktop,
 * `bottom-20` trên mobile để tránh đè bottom bar):
 * - Đang LOCKED & sau 21h tối: nhắc nhở gắt nhẹ
 * - Vừa chuyển sang UNLOCKED: đổi màu rực rỡ + bung hạt sáng chúc mừng
 * - Bình thường: cánh hồng thanh thoát + câu động viên ngắn gọn
 */
export function MascotGuide({
  message,
  isLocked,
  justUnlocked,
  visible,
  onToggleVisible,
  actionLabel,
  onAction,
}: MascotGuideProps) {
  const [bubbleOpen, setBubbleOpen] = useState(true);
  const [isLateNight, setIsLateNight] = useState(false);

  // Hydration-safe hour check (updates every 60s)
  useEffect(() => {
    const check = () => setIsLateNight(new Date().getHours() >= 21);
    check();
    const id = setInterval(check, 60 * 1000);
    return () => clearInterval(id);
  }, []);

  // Re-open speech bubble whenever unlocking to celebrate!
  useEffect(() => {
    if (justUnlocked) {
      setBubbleOpen(true);
    }
  }, [justUnlocked]);

  if (!visible) return null;

  const mood: "celebrate" | "late-strict" | "normal" = justUnlocked
    ? "celebrate"
    : isLocked && isLateNight
    ? "late-strict"
    : "normal";

  const displayMessage =
    mood === "celebrate"
      ? "Tuyệt vời quá! Két đã mở — tận hưởng phần thưởng thật xứng đáng nhé! ✨"
      : mood === "late-strict"
      ? "Còn bài chưa xong kìa, định để mai học bù tiếp hả?"
      : message;

  const wingTopStart =
    mood === "celebrate"
      ? "#FFF0A6"
      : mood === "late-strict"
      ? "#F2A0A8"
      : "#FAD2DC";
  const wingTopEnd =
    mood === "celebrate"
      ? "#E5A93C"
      : mood === "late-strict"
      ? "#C95A66"
      : "#D9777F";
  const wingBottomEnd =
    mood === "celebrate"
      ? "#329D72"
      : mood === "late-strict"
      ? "#A84A55"
      : "#E5A93C";

  return (
    <div className="fixed bottom-20 md:bottom-6 right-4 md:right-6 z-40 flex flex-col items-end gap-2 max-w-[280px] sm:max-w-[310px]">
      {/* Speech Bubble */}
      {bubbleOpen && (
        <div
          className={`rounded-2xl bg-white/95 dark:bg-[#24201C]/95 backdrop-blur-2xl border shadow-2xl px-3.5 py-2.5 space-y-2 text-[#3E2723] dark:text-[#F5EFE6] transition-all ${
            mood === "celebrate"
              ? "border-[#E5A93C]"
              : mood === "late-strict"
              ? "border-[#D9777F]"
              : "border-white/80 dark:border-[#F5EFE6]/15"
          }`}
        >
          <div className="flex items-start justify-between gap-2">
            <p className="text-xs font-semibold leading-snug">{displayMessage}</p>
            <button
              type="button"
              onClick={() => setBubbleOpen(false)}
              aria-label="Thu gọn lời nhắc"
              className="p-0.5 rounded-lg opacity-60 hover:opacity-100 cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="flex items-center justify-between gap-2">
            {actionLabel && onAction && mood !== "celebrate" ? (
              <button
                type="button"
                onClick={onAction}
                className="btn-3d btn-3d-gold px-3 py-1 text-[11px]"
              >
                {actionLabel}
              </button>
            ) : (
              <span className="text-[10px] font-bold opacity-65">
                {mood === "celebrate"
                  ? "🦋 Chúc mừng mở khóa!"
                  : mood === "late-strict"
                  ? "🦋 Nhắc nhẹ sau 21h"
                  : "🦋 Bé Bướm Thamie"}
              </span>
            )}
            <button
              type="button"
              onClick={onToggleVisible}
              className="inline-flex items-center gap-1 text-[10px] font-bold opacity-65 hover:opacity-100 cursor-pointer"
            >
              <EyeOff className="w-3 h-3" />
              <span>Ẩn bướm</span>
            </button>
          </div>
        </div>
      )}

      {/* Emotional Butterfly Button with Celebratory Sparkle Burst */}
      <div className="relative">
        {mood === "celebrate" &&
          CELEBRATE_SPARKS.map((sp, i) => (
            <span
              key={i}
              aria-hidden="true"
              className="pointer-events-none absolute left-1/2 top-1/2 w-2.5 h-2.5 rounded-full bg-[#E5A93C] animate-thamie-burst"
              style={
                {
                  "--tx": sp.tx,
                  "--ty": sp.ty,
                  boxShadow: "0 0 8px rgba(229, 169, 60, 0.85)",
                } as React.CSSProperties
              }
            />
          ))}

        <button
          type="button"
          onClick={() => setBubbleOpen((v) => !v)}
          title="Bé Bướm Trợ Lý Thamie (bấm để ẩn/hiện lời nhắc)"
          aria-label="Bé Bướm Trợ Lý Thamie"
          className={`w-14 h-14 rounded-full bg-white/92 dark:bg-[#24201C]/92 backdrop-blur-xl border shadow-xl flex items-center justify-center animate-thamie-butterfly hover:scale-105 transition-all cursor-pointer ${
            mood === "celebrate"
              ? "border-[#E5A93C] ring-4 ring-[#E5A93C]/30"
              : mood === "late-strict"
              ? "border-[#D9777F] ring-2 ring-[#D9777F]/30"
              : "border-white/80 dark:border-[#F5EFE6]/20"
          }`}
        >
          <svg
            width="42"
            height="38"
            viewBox="0 0 64 56"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <defs>
              <linearGradient
                id={`moodTop-${mood}`}
                x1="8"
                y1="6"
                x2="32"
                y2="34"
                gradientUnits="userSpaceOnUse"
              >
                <stop offset="0%" stopColor={wingTopStart} />
                <stop offset="100%" stopColor={wingTopEnd} />
              </linearGradient>
              <linearGradient
                id={`moodBot-${mood}`}
                x1="14"
                y1="28"
                x2="30"
                y2="48"
                gradientUnits="userSpaceOnUse"
              >
                <stop offset="0%" stopColor="#FCE4BE" />
                <stop offset="100%" stopColor={wingBottomEnd} />
              </linearGradient>
            </defs>

            {/* Slender Pointed Upper Wings */}
            <path
              d="M31 27 C24 14, 12 4, 4 9 C1 11, 3 19, 10 24 C16 28, 23 29, 31 28 Z"
              fill={`url(#moodTop-${mood})`}
              stroke="#8C4852"
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
            <path
              d="M33 27 C40 14, 52 4, 60 9 C63 11, 61 19, 54 24 C48 28, 41 29, 33 28 Z"
              fill={`url(#moodTop-${mood})`}
              stroke="#8C4852"
              strokeWidth="1.2"
              strokeLinejoin="round"
            />

            {/* Delicate Swallowtail Lower Wings */}
            <path
              d="M31 29 C23 30, 14 33, 12 40 C11 45, 16 49, 20 46 C24 43, 28 37, 31 32 Z"
              fill={`url(#moodBot-${mood})`}
              stroke="#9C6E20"
              strokeWidth="1.1"
              strokeLinejoin="round"
            />
            <path
              d="M33 29 C41 30, 50 33, 52 40 C53 45, 48 49, 44 46 C40 43, 36 37, 33 32 Z"
              fill={`url(#moodBot-${mood})`}
              stroke="#9C6E20"
              strokeWidth="1.1"
              strokeLinejoin="round"
            />

            {/* Wing Veins */}
            <path
              d="M27 25 C20 19, 14 14, 9 12 M37 25 C44 19, 50 14, 55 12"
              stroke="#FFFDF9"
              strokeWidth="1.1"
              strokeLinecap="round"
              opacity="0.82"
            />

            {/* Slender Body & Antennae */}
            <rect x="30.6" y="19" width="2.8" height="20" rx="1.4" fill="#3E2723" />
            <path
              d="M31.3 19 C29.5 13.5, 26.5 11, 24 10.5 M32.7 19 C34.5 13.5, 37.5 11, 40 10.5"
              stroke="#3E2723"
              strokeWidth="1.2"
              strokeLinecap="round"
            />
            <circle cx="24" cy="10.5" r="1.2" fill="#E5A93C" />
            <circle cx="40" cy="10.5" r="1.2" fill="#E5A93C" />
          </svg>
        </button>
      </div>
    </div>
  );
}
