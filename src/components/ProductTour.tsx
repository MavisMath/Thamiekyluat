"use client";

import React, { useEffect, useState } from "react";
import { ArrowRight, Check, Sparkles } from "lucide-react";

interface ProductTourProps {
  open: boolean;
  onComplete: () => void;
}

interface TourStep {
  selector: string;
  text: string;
}

const TOUR_STEPS: TourStep[] = [
  {
    selector: '[data-tour="create-pact"]',
    text: "Bước 1: Ký giao ước mới hoặc kéo thẳng lịch từ Google Lịch. Đã ký là không thể xóa.",
  },
  {
    selector: '[data-tour="task-list"]',
    text: "Bước 2: Chạm vào việc cần làm để vào Phòng Kiểm Duyệt AI trả bài.",
  },
  {
    selector: '[data-tour="tab-shield"]',
    text: "Bước 3: Bật khóa các app gây xao nhãng để hệ thống tự chặn khi chưa xong việc.",
  },
  {
    selector: '[data-tour="tab-rewards"]',
    text: "Bước 4: AI duyệt ĐẠT là vào đây mở khóa phút giải trí của bạn.",
  },
];

interface HighlightRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

function findVisibleElement(selector: string): HTMLElement | null {
  if (typeof document === "undefined") return null;
  const nodes = Array.from(document.querySelectorAll<HTMLElement>(selector));
  for (const el of nodes) {
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) {
      return el;
    }
  }
  return null;
}

export function ProductTour({ open, onComplete }: ProductTourProps) {
  const [stepIdx, setStepIdx] = useState(0);
  const [rect, setRect] = useState<HighlightRect | null>(null);

  useEffect(() => {
    if (!open) {
      setStepIdx(0);
      return;
    }

    const updateRect = () => {
      const target = findVisibleElement(TOUR_STEPS[stepIdx].selector);
      if (!target) {
        setRect(null);
        return;
      }
      target.scrollIntoView({ behavior: "smooth", block: "center" });
      const r = target.getBoundingClientRect();
      const pad = 6;
      setRect({
        top: Math.max(4, r.top - pad),
        left: Math.max(4, r.left - pad),
        width: r.width + pad * 2,
        height: r.height + pad * 2,
      });
    };

    const t = setTimeout(updateRect, 120);
    window.addEventListener("resize", updateRect);
    window.addEventListener("scroll", updateRect, true);

    return () => {
      clearTimeout(t);
      window.removeEventListener("resize", updateRect);
      window.removeEventListener("scroll", updateRect, true);
    };
  }, [open, stepIdx]);

  if (!open) return null;

  const isLast = stepIdx === TOUR_STEPS.length - 1;
  const current = TOUR_STEPS[stepIdx];

  // Position tooltip neatly above or below the spotlight box
  const tooltipStyle: React.CSSProperties = (() => {
    if (!rect || typeof window === "undefined") {
      return {
        top: "50%",
        left: "50%",
        transform: "translate(-50%, -50%)",
      };
    }
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const boxWidth = Math.min(340, vw - 24);
    const centerX = rect.left + rect.width / 2;
    const clampedLeft = Math.max(
      12,
      Math.min(vw - boxWidth - 12, centerX - boxWidth / 2)
    );

    const spaceBelow = vh - (rect.top + rect.height);
    if (spaceBelow > 190) {
      return {
        top: rect.top + rect.height + 14,
        left: clampedLeft,
        width: boxWidth,
      };
    }
    return {
      bottom: Math.max(16, vh - rect.top + 14),
      left: clampedLeft,
      width: boxWidth,
    };
  })();

  return (
    <div className="fixed inset-0 z-[70]" role="dialog" aria-modal="true">
      {/* Clickable dim backdrop (when no spotlight rect) */}
      {!rect && <div className="fixed inset-0 bg-black/55 backdrop-blur-[1px]" />}

      {/* Spotlight Cutout Frame using giant box-shadow */}
      {rect && (
        <div
          className="fixed rounded-2xl border-2 border-[#E5A93C] pointer-events-none transition-all duration-300"
          style={{
            top: rect.top,
            left: rect.left,
            width: rect.width,
            height: rect.height,
            boxShadow: "0 0 0 9999px rgba(24, 18, 14, 0.62)",
          }}
        />
      )}

      {/* Compact Warm Glass Tooltip Card */}
      <div
        className="fixed rounded-3xl bg-[#FFFBF5] dark:bg-[#24201C] border-2 border-[#E5A93C]/80 shadow-2xl p-4 sm:p-5 space-y-3.5 text-[#3E2723] dark:text-[#F5EFE6] transition-all duration-300"
        style={tooltipStyle}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-[#8D5434] dark:text-[#E5A93C]">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Hướng dẫn nhanh</span>
          </span>
          <span className="text-xs font-black px-2 py-0.5 rounded-full bg-[#E5A93C]/22 text-[#8A5A0A] dark:text-[#FCE29F]">
            {stepIdx + 1}/{TOUR_STEPS.length}
          </span>
        </div>

        <p className="text-sm font-bold leading-relaxed">{current.text}</p>

        <div className="flex items-center justify-between gap-2 pt-1">
          <button
            type="button"
            onClick={onComplete}
            className="text-xs font-bold opacity-70 hover:opacity-100 underline cursor-pointer"
          >
            Bỏ qua
          </button>

          <button
            type="button"
            onClick={() => {
              if (isLast) {
                onComplete();
              } else {
                setStepIdx((i) => i + 1);
              }
            }}
            className="btn-3d btn-3d-gold px-4 py-2 text-xs sm:text-sm"
          >
            {isLast ? (
              <>
                <Check className="w-4 h-4" />
                <span>Bắt đầu ngay!</span>
              </>
            ) : (
              <>
                <span>Tiếp theo</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
