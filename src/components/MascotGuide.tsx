"use client";

import React from "react";
import { Sparkles } from "lucide-react";

interface MascotGuideProps {
  message: string;
  mood?: "cheer" | "strict" | "happy" | "setup";
  badgeLabel?: string;
  /**
   * Để thay ảnh mascot chibi riêng của Thamie Mavis sau này,
   * chỉ cần truyền đường dẫn ảnh vào prop customImageSrc (VD: "/images/thamie-chibi.png")
   * hoặc đổi giá trị mặc định tại DEFAULT_MASCOT_IMAGE bên dưới.
   */
  customImageSrc?: string | null;
}

// 👉 Thay bằng "/images/thamie-chibi.png" khi có ảnh mascot riêng trong thư mục public/images/
const DEFAULT_MASCOT_IMAGE: string | null = null;

export function MascotGuide({
  message,
  mood = "cheer",
  badgeLabel,
  customImageSrc = DEFAULT_MASCOT_IMAGE,
}: MascotGuideProps) {
  const badgeText =
    badgeLabel ||
    (mood === "strict"
      ? "Giám thị Thamie"
      : mood === "happy"
      ? "Két đã mở!"
      : mood === "setup"
      ? "Trợ lý Cài đặt"
      : "Thamie Chibi");

  return (
    <div className="thamie-card p-3.5 sm:p-4 flex items-center gap-3.5 sm:gap-4 bg-gradient-to-r from-[#FFF3E6] via-[#FFF9F2] to-[#FDEEF3] dark:from-[#2C1F1A] dark:via-[#281D18] dark:to-[#321F26]">
      {/* Khung Avatar Mascot Chibi (dễ thay ảnh riêng) */}
      <div className="relative shrink-0">
        <div className="w-16 h-16 sm:w-18 sm:h-18 rounded-2xl border-2 border-[#EAB038] bg-[#FFF5E4] dark:bg-[#3A2922] shadow-sm overflow-hidden flex items-center justify-center">
          {customImageSrc ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={customImageSrc}
              alt="Thamie Chibi Mascot"
              className="w-full h-full object-cover"
            />
          ) : (
            /* Chibi Mascot SVG mặc định của Thamie Mavis */
            <svg
              viewBox="0 0 80 80"
              className="w-15 h-15"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-label="Mascot Chibi Thamie"
            >
              {/* Soft halo */}
              <circle cx="40" cy="42" r="32" fill="#FDE8EE" />
              {/* Hair back */}
              <path
                d="M16 40C16 24 25 14 40 14C55 14 64 24 64 40C64 53 59 62 54 64H26C21 62 16 53 16 40Z"
                fill="#7C4D32"
              />
              {/* Butterfly Hairpin */}
              <g transform="translate(49, 15) rotate(15)">
                <ellipse cx="4" cy="5" rx="4.5" ry="3.2" fill="#F49BB4" />
                <ellipse cx="10.5" cy="5" rx="4.5" ry="3.2" fill="#F49BB4" />
                <circle cx="7.2" cy="5" r="1.5" fill="#EAB038" />
              </g>
              {/* Face */}
              <ellipse cx="40" cy="43" rx="19" ry="17.5" fill="#FFE8D6" />
              {/* Bangs */}
              <path
                d="M21 37C23 25 31 20 40 20C49 20 57 25 59 37C54 32 49 30 45 34C42 29 37 29 34 34C30 30 25 32 21 37Z"
                fill="#8C5638"
              />
              {/* Eyes */}
              <circle cx="32.5" cy="43.5" r="3" fill="#3A2418" />
              <circle cx="47.5" cy="43.5" r="3" fill="#3A2418" />
              <circle cx="33.5" cy="42.4" r="1" fill="#FFFFFF" />
              <circle cx="48.5" cy="42.4" r="1" fill="#FFFFFF" />
              {/* Rosy Cheeks */}
              <ellipse cx="27.5" cy="47.5" rx="3.3" ry="1.8" fill="#F49BB4" fillOpacity="0.65" />
              <ellipse cx="52.5" cy="47.5" rx="3.3" ry="1.8" fill="#F49BB4" fillOpacity="0.65" />
              {/* Smile */}
              <path
                d={
                  mood === "strict"
                    ? "M36.5 50.5Q40 49.5 43.5 50.5"
                    : "M35.5 49.5Q40 53.5 44.5 49.5"
                }
                stroke="#7C4D32"
                strokeWidth="2.1"
                strokeLinecap="round"
              />
              {/* Mini Collar & Golden Star Pin */}
              <path
                d="M26 60C30 57 50 57 54 60L57 74H23L26 60Z"
                fill="#F28BA8"
              />
              <circle cx="40" cy="65" r="3.4" fill="#F8CA59" stroke="#9C5A32" strokeWidth="1.2" />
            </svg>
          )}
        </div>
        <span
          title="Có thể thay ảnh mascot riêng trong MascotGuide.tsx"
          className="absolute -bottom-1.5 -right-1.5 w-6 h-6 rounded-full bg-[#F8CA59] border-2 border-white dark:border-[#281D18] flex items-center justify-center text-[#3A2418] shadow-sm"
        >
          <Sparkles className="w-3.5 h-3.5" />
        </span>
      </div>

      {/* Speech Bubble */}
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2 mb-0.5">
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-extrabold uppercase tracking-wide bg-[#FDE293] text-[#4A2B18] dark:bg-[#5A3F1A] dark:text-[#FCE29F]">
            {badgeText}
          </span>
          <span className="text-[11px] font-semibold text-[#8C644C] dark:text-[#C5A492] hidden sm:inline">
            • Làm thật, Mở thưởng thật
          </span>
        </div>
        <p className="text-sm sm:text-[15px] font-semibold leading-snug text-[#3A2418] dark:text-[#FDF5EC]">
          {message}
        </p>
      </div>
    </div>
  );
}
