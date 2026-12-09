"use client";

import React from "react";
import { Eye, EyeOff } from "lucide-react";

interface MascotGuideProps {
  message: string;
  visible: boolean;
  onToggleVisible: () => void;
  actionLabel?: string;
  onAction?: () => void;
}

/**
 * Bé Bướm Trợ Lý SVG bay nhẹ kèm gợi ý hành động ngắn gọn (tối đa 1 câu)
 * và nút Ẩn/Hiện gọn gàng.
 */
export function MascotGuide({
  message,
  visible,
  onToggleVisible,
  actionLabel,
  onAction,
}: MascotGuideProps) {
  if (!visible) {
    return (
      <div className="flex justify-end">
        <button
          type="button"
          onClick={onToggleVisible}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold glass-strong text-[#3A2D25] dark:text-[#F5F2EB] hover:brightness-105 cursor-pointer"
        >
          <Eye className="w-3.5 h-3.5" />
          <span>Hiện Bé Bướm</span>
        </button>
      </div>
    );
  }

  return (
    <div className="thamie-card px-4 py-3 flex items-center gap-3">
      {/* Bé Bướm Trợ Lý SVG bay nhẹ */}
      <div className="shrink-0 w-11 h-11 rounded-2xl bg-white/75 dark:bg-white/10 border border-white/70 dark:border-white/15 flex items-center justify-center animate-thamie-butterfly">
        <svg
          width="34"
          height="34"
          viewBox="0 0 48 48"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-label="Bé Bướm Trợ Lý Thamie"
        >
          {/* Upper wings */}
          <ellipse
            cx="15"
            cy="20"
            rx="10"
            ry="7.5"
            transform="rotate(-18 15 20)"
            fill="#F9B8CA"
            stroke="#D67C98"
            strokeWidth="1.4"
          />
          <ellipse
            cx="33"
            cy="20"
            rx="10"
            ry="7.5"
            transform="rotate(18 33 20)"
            fill="#F9B8CA"
            stroke="#D67C98"
            strokeWidth="1.4"
          />
          {/* Lower wings */}
          <ellipse
            cx="17.5"
            cy="30.5"
            rx="6.8"
            ry="5.2"
            transform="rotate(14 17.5 30.5)"
            fill="#FCE29F"
            stroke="#D19A2E"
            strokeWidth="1.2"
          />
          <ellipse
            cx="30.5"
            cy="30.5"
            rx="6.8"
            ry="5.2"
            transform="rotate(-14 30.5 30.5)"
            fill="#FCE29F"
            stroke="#D19A2E"
            strokeWidth="1.2"
          />
          {/* Wing sparkle dots */}
          <circle cx="14" cy="18.5" r="2" fill="#FFFDF7" fillOpacity="0.85" />
          <circle cx="34" cy="18.5" r="2" fill="#FFFDF7" fillOpacity="0.85" />
          {/* Body & antennae */}
          <rect x="22.3" y="16" width="3.4" height="17" rx="1.7" fill="#6D442B" />
          <path
            d="M23 16C21.5 12.5 19.5 11.5 18 11.5M25 16C26.5 12.5 28.5 11.5 30 11.5"
            stroke="#6D442B"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
        </svg>
      </div>

      {/* 1-sentence concise suggestion */}
      <p className="min-w-0 flex-1 text-xs sm:text-sm font-semibold leading-snug text-[#2D241E] dark:text-[#F6F4EF]">
        {message}
      </p>

      {/* Quick Action + Hide Toggle */}
      <div className="flex items-center gap-1.5 shrink-0">
        {actionLabel && onAction && (
          <button
            type="button"
            onClick={onAction}
            className="btn-3d btn-3d-gold px-3 py-1.5 text-xs"
          >
            {actionLabel}
          </button>
        )}
        <button
          type="button"
          onClick={onToggleVisible}
          title="Ẩn Bé Bướm"
          aria-label="Ẩn Bé Bướm Trợ Lý"
          className="p-1.5 rounded-xl text-[#665448] dark:text-[#C8CEDB] hover:bg-white/60 dark:hover:bg-white/10 cursor-pointer"
        >
          <EyeOff className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
