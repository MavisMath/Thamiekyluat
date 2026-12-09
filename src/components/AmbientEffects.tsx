"use client";

import React from "react";
import type { SkyTimeOfDay } from "@/components/MeadowBackdrop";

interface AmbientEffectsProps {
  enabled: boolean;
  timeOfDay: SkyTimeOfDay;
}

const MOTES = [
  { left: "8%", delay: "0s", duration: "19s", size: 7 },
  { left: "23%", delay: "5s", duration: "22s", size: 9 },
  { left: "42%", delay: "2.5s", duration: "20s", size: 6 },
  { left: "61%", delay: "7s", duration: "24s", size: 8 },
  { left: "78%", delay: "1.5s", duration: "21s", size: 7 },
  { left: "91%", delay: "4s", duration: "18s", size: 8 },
];

/**
 * Hạt sáng / đom đóm (twilight/night) hoặc cánh hoa nắng nhẹ (dawn/noon/sunset)
 * bay rất chậm và tinh tế. Unmount hoàn toàn khi tắt để tối ưu pin & 60fps trên iPhone.
 */
export function AmbientEffects({ enabled, timeOfDay }: AmbientEffectsProps) {
  if (!enabled) return null;

  const isEvening = timeOfDay === "twilight" || timeOfDay === "night";

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 overflow-hidden z-0 select-none"
    >
      {MOTES.map((m, idx) => (
        <div
          key={idx}
          className="absolute bottom-0 animate-thamie-mote"
          style={{
            left: m.left,
            animationDelay: m.delay,
            animationDuration: m.duration,
          }}
        >
          {isEvening ? (
            /* Soft warm firefly / light mote */
            <span
              className="block rounded-full"
              style={{
                width: m.size,
                height: m.size,
                backgroundColor: "#FFF3B0",
                boxShadow: "0 0 10px 3px rgba(255, 240, 168, 0.55)",
              }}
            />
          ) : idx % 2 === 0 ? (
            /* Soft sunlit mote */
            <span
              className="block rounded-full"
              style={{
                width: m.size,
                height: m.size,
                backgroundColor: "rgba(255, 250, 232, 0.85)",
                boxShadow: "0 0 8px 2px rgba(255, 244, 200, 0.5)",
              }}
            />
          ) : (
            /* Gentle pastel petal */
            <svg width={m.size + 4} height={m.size + 4} viewBox="0 0 20 20" fill="none">
              <path
                d="M10 2C14.5 5.5 17 11 10 18C3 11 5.5 5.5 10 2Z"
                fill="#F7B3C5"
                fillOpacity="0.65"
              />
            </svg>
          )}
        </div>
      ))}
    </div>
  );
}
