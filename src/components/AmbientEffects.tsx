"use client";

import React, { useEffect, useState } from "react";
import type { SkyTimeOfDay } from "@/components/MeadowBackdrop";

interface AmbientEffectsProps {
  enabled: boolean;
  timeOfDay: SkyTimeOfDay;
}

interface ClickBurst {
  id: number;
  x: number;
  y: number;
}

const FLOATING_ITEMS = [
  { left: "7%", delay: "0s", duration: "16s", size: 14 },
  { left: "21%", delay: "4s", duration: "19s", size: 12 },
  { left: "38%", delay: "2s", duration: "17s", size: 15 },
  { left: "56%", delay: "6.5s", duration: "21s", size: 13 },
  { left: "74%", delay: "1.5s", duration: "18s", size: 14 },
  { left: "89%", delay: "5s", duration: "15s", size: 12 },
];

const BURST_VECTORS = [
  { tx: "-26px", ty: "-30px", kind: "butterfly" as const },
  { tx: "28px", ty: "-24px", kind: "spark" as const },
  { tx: "-18px", ty: "22px", kind: "spark" as const },
  { tx: "22px", ty: "20px", kind: "petal" as const },
  { tx: "0px", ty: "-38px", kind: "spark" as const },
];

/**
 * Hiệu ứng cánh hoa pastel (ban ngày/bình minh/hoàng hôn) hoặc đom đóm vàng ấm (chạng vạng/đêm)
 * + hiệu ứng click toàn màn hình bung bướm & hạt sáng nhỏ.
 * pointer-events-none, z-30, thưa & trong suốt nhẹ để không che chữ.
 */
export function AmbientEffects({ enabled, timeOfDay }: AmbientEffectsProps) {
  const [bursts, setBursts] = useState<ClickBurst[]>([]);

  useEffect(() => {
    if (!enabled) {
      setBursts([]);
      return;
    }

    const handlePointerDown = (e: PointerEvent) => {
      const id = Date.now() + Math.random();
      const newBurst: ClickBurst = { id, x: e.clientX, y: e.clientY };
      setBursts((prev) => [...prev.slice(-4), newBurst]);
      setTimeout(() => {
        setBursts((prev) => prev.filter((b) => b.id !== id));
      }, 760);
    };

    window.addEventListener("pointerdown", handlePointerDown, { passive: true });
    return () => window.removeEventListener("pointerdown", handlePointerDown);
  }, [enabled]);

  if (!enabled) return null;

  const isEvening = timeOfDay === "twilight" || timeOfDay === "night";

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 overflow-hidden z-30 select-none"
    >
      {/* Sparse ambient petals (day) or warm golden fireflies (twilight/night) */}
      {FLOATING_ITEMS.map((item, idx) =>
        isEvening ? (
          <div
            key={`ff-${idx}`}
            className="absolute bottom-0 animate-thamie-firefly"
            style={{
              left: item.left,
              animationDelay: item.delay,
              animationDuration: item.duration,
            }}
          >
            <span
              className="block rounded-full"
              style={{
                width: Math.max(6, item.size - 5),
                height: Math.max(6, item.size - 5),
                backgroundColor: "#FFE694",
                opacity: 0.85,
                boxShadow: "0 0 12px 4px rgba(255, 224, 130, 0.55)",
              }}
            />
          </div>
        ) : (
          <div
            key={`pt-${idx}`}
            className="absolute -top-6 animate-thamie-petal"
            style={{
              left: item.left,
              animationDelay: item.delay,
              animationDuration: item.duration,
            }}
          >
            <svg
              width={item.size}
              height={item.size}
              viewBox="0 0 24 24"
              fill="none"
            >
              <path
                d="M12 2C16.5 5 20 11 16 18C14 21 12 22 12 22C12 22 10 21 8 18C4 11 7.5 5 12 2Z"
                fill={idx % 2 === 0 ? "#F6B4C4" : "#FDE0E6"}
                fillOpacity="0.68"
              />
            </svg>
          </div>
        )
      )}

      {/* Global Click Butterfly & Sparkle Bursts */}
      {bursts.map((burst) => (
        <div
          key={burst.id}
          className="fixed"
          style={{ left: burst.x, top: burst.y }}
        >
          {BURST_VECTORS.map((vec, i) => (
            <span
              key={i}
              className="absolute -translate-x-1/2 -translate-y-1/2 animate-thamie-burst"
              style={
                {
                  "--tx": vec.tx,
                  "--ty": vec.ty,
                } as React.CSSProperties
              }
            >
              {vec.kind === "butterfly" ? (
                <svg width="16" height="14" viewBox="0 0 32 28" fill="none">
                  <path
                    d="M16 14C12 7 5 3 2 7C0 10 3 15 10 16C5 18 4 23 8 24C12 25 15 20 16 16Z"
                    fill="#F4A3B4"
                    fillOpacity="0.9"
                  />
                  <path
                    d="M16 14C20 7 27 3 30 7C32 10 29 15 22 16C27 18 28 23 24 24C20 25 17 20 16 16Z"
                    fill="#F4A3B4"
                    fillOpacity="0.9"
                  />
                </svg>
              ) : vec.kind === "petal" ? (
                <span className="block w-2.5 h-2 rounded-full bg-[#F4A3B4]/85 rotate-45" />
              ) : (
                <span
                  className="block w-2 h-2 rounded-full"
                  style={{
                    backgroundColor: isEvening ? "#FFE694" : "#E5A93C",
                    boxShadow: "0 0 6px rgba(229, 169, 60, 0.7)",
                  }}
                />
              )}
            </span>
          ))}
        </div>
      ))}
    </div>
  );
}
