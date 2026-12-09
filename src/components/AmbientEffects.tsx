"use client";

import React from "react";

interface AmbientEffectsProps {
  enabled: boolean;
}

const PETALS = [
  { left: "6%", delay: "0s", duration: "15s", size: 12, kind: "petal" as const },
  { left: "22%", delay: "4s", duration: "18s", size: 15, kind: "butterfly" as const },
  { left: "41%", delay: "2s", duration: "16s", size: 10, kind: "petal" as const },
  { left: "63%", delay: "6s", duration: "19s", size: 14, kind: "star" as const },
  { left: "79%", delay: "1.5s", duration: "17s", size: 16, kind: "butterfly" as const },
  { left: "92%", delay: "5s", duration: "14s", size: 11, kind: "petal" as const },
];

/**
 * Hiệu ứng cánh hoa pastel & bướm vàng nhỏ bay nhẹ ở nền.
 * Hoàn toàn dùng CSS GPU transform/opacity (chỉ 6 phần tử) và unmount ngay khi tắt
 * để đảm bảo mượt mà 60fps không lag trên iPhone.
 */
export function AmbientEffects({ enabled }: AmbientEffectsProps) {
  if (!enabled) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 overflow-hidden z-0 select-none"
    >
      {PETALS.map((item, idx) => (
        <div
          key={idx}
          className="absolute -top-8 animate-thamie-petal"
          style={{
            left: item.left,
            animationDelay: item.delay,
            animationDuration: item.duration,
          }}
        >
          {item.kind === "petal" && (
            <svg width={item.size} height={item.size} viewBox="0 0 20 20" fill="none">
              <path
                d="M10 1C15 5 18 11 10 19C2 11 5 5 10 1Z"
                fill="#F4A7B9"
                fillOpacity="0.65"
              />
            </svg>
          )}
          {item.kind === "butterfly" && (
            <svg width={item.size + 4} height={item.size + 4} viewBox="0 0 24 24" fill="none">
              <ellipse cx="7.5" cy="9" rx="5.5" ry="4" fill="#F8CA59" fillOpacity="0.6" />
              <ellipse cx="16.5" cy="9" rx="5.5" ry="4" fill="#F8CA59" fillOpacity="0.6" />
              <ellipse cx="9" cy="15" rx="3.5" ry="2.8" fill="#F4A7B9" fillOpacity="0.6" />
              <ellipse cx="15" cy="15" rx="3.5" ry="2.8" fill="#F4A7B9" fillOpacity="0.6" />
            </svg>
          )}
          {item.kind === "star" && (
            <svg width={item.size} height={item.size} viewBox="0 0 20 20" fill="none">
              <path
                d="M10 1L12.2 7.8L19 10L12.2 12.2L10 19L7.8 12.2L1 10L7.8 7.8L10 1Z"
                fill="#EAB038"
                fillOpacity="0.55"
              />
            </svg>
          )}
        </div>
      ))}
    </div>
  );
}
