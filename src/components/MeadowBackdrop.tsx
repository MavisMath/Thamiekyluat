"use client";

import React from "react";

export type SkyTimeOfDay = "dawn" | "noon" | "sunset" | "twilight" | "night";

/**
 * Đồng bộ thời gian thực chính xác theo từng phút:
 * - 05:00 – 07:59: Bình minh (dawn)
 * - 08:00 – 16:59: Ban ngày (noon)
 * - 17:00 – 18:29: Hoàng hôn (sunset)
 * - 18:30 – 19:29: Chạng vạng (twilight)
 * - 19:30 – 04:59: Đêm yên tĩnh (night)
 */
export function detectTimeOfDayFromDate(date: Date): SkyTimeOfDay {
  const totalMinutes = date.getHours() * 60 + date.getMinutes();
  if (totalMinutes >= 5 * 60 && totalMinutes < 8 * 60) return "dawn";
  if (totalMinutes >= 8 * 60 && totalMinutes < 17 * 60) return "noon";
  if (totalMinutes >= 17 * 60 && totalMinutes < 18 * 60 + 30) return "sunset";
  if (totalMinutes >= 18 * 60 + 30 && totalMinutes < 19 * 60 + 30) return "twilight";
  return "night";
}

// Backward-compatible helper if only hour is passed
export function detectTimeOfDay(hour: number): SkyTimeOfDay {
  const d = new Date();
  d.setHours(hour, 0, 0, 0);
  return detectTimeOfDayFromDate(d);
}

export const SKY_LABELS: Record<SkyTimeOfDay | "auto", string> = {
  auto: "Tự động theo giờ",
  dawn: "Bình minh",
  noon: "Ban ngày",
  sunset: "Hoàng hôn",
  twilight: "Chạng vạng",
  night: "Đêm yên tĩnh",
};

interface SkyPalette {
  skyGradient: string;
  horizonGlow: string;
  orbColor: string;
  orbGlow: string;
  orbTop: string;
  orbRight: string;
  isMoon: boolean;
  showStars: boolean;
  cloudColor: string;
  cloudOpacity: number;
  mountainTop: string;
  mountainBottom: string;
  hillFarTop: string;
  hillFarBottom: string;
  hillMidTop: string;
  hillMidBottom: string;
  hillNearTop: string;
  hillNearBottom: string;
  grassStroke: string;
  flowerColor: string;
}

const SKY_PALETTES: Record<SkyTimeOfDay, SkyPalette> = {
  dawn: {
    skyGradient:
      "linear-gradient(180deg, #9EC5E8 0%, #D9CCE4 34%, #F8CED6 64%, #FDE5C6 88%, #EEF1DE 100%)",
    horizonGlow: "radial-gradient(ellipse at 72% 72%, rgba(255, 224, 178, 0.65), transparent 60%)",
    orbColor: "#FFF3CC",
    orbGlow: "rgba(255, 214, 150, 0.62)",
    orbTop: "14%",
    orbRight: "7%",
    isMoon: false,
    showStars: false,
    cloudColor: "#FFF5F2",
    cloudOpacity: 0.72,
    mountainTop: "#B7C5D6",
    mountainBottom: "#DCE0E3",
    hillFarTop: "#A7C8AE",
    hillFarBottom: "#8CB498",
    hillMidTop: "#89B793",
    hillMidBottom: "#6EA07D",
    hillNearTop: "#71A37D",
    hillNearBottom: "#558764",
    grassStroke: "#4B7A59",
    flowerColor: "#F9D6DF",
  },
  noon: {
    skyGradient:
      "linear-gradient(180deg, #7EC2F2 0%, #B4DDFB 38%, #DFF2FE 70%, #F4FAF4 92%, #E8F3E1 100%)",
    horizonGlow: "radial-gradient(ellipse at 65% 70%, rgba(255, 253, 236, 0.65), transparent 62%)",
    orbColor: "#FFFBE0",
    orbGlow: "rgba(255, 244, 185, 0.68)",
    orbTop: "10%",
    orbRight: "6%",
    isMoon: false,
    showStars: false,
    cloudColor: "#FFFFFF",
    cloudOpacity: 0.85,
    mountainTop: "#A9CBE0",
    mountainBottom: "#D5E8ED",
    hillFarTop: "#9FD1A2",
    hillFarBottom: "#80BA8A",
    hillMidTop: "#7FBE89",
    hillMidBottom: "#60A370",
    hillNearTop: "#67AA75",
    hillNearBottom: "#4A8C5C",
    grassStroke: "#3F7C50",
    flowerColor: "#FFF4CC",
  },
  sunset: {
    skyGradient:
      "linear-gradient(180deg, #6F74A8 0%, #B388AD 30%, #E7A19E 58%, #F8C495 82%, #FBE2BA 100%)",
    horizonGlow: "radial-gradient(ellipse at 76% 68%, rgba(255, 186, 122, 0.72), transparent 58%)",
    orbColor: "#FFE4A6",
    orbGlow: "rgba(255, 173, 108, 0.68)",
    orbTop: "18%",
    orbRight: "7%",
    isMoon: false,
    showStars: false,
    cloudColor: "#FFE6D4",
    cloudOpacity: 0.65,
    mountainTop: "#8B819E",
    mountainBottom: "#BFA5AE",
    hillFarTop: "#989F88",
    hillFarBottom: "#7B8770",
    hillMidTop: "#7B8E70",
    hillMidBottom: "#5E7458",
    hillNearTop: "#617759",
    hillNearBottom: "#465C43",
    grassStroke: "#3C5239",
    flowerColor: "#F9CFA0",
  },
  twilight: {
    skyGradient:
      "linear-gradient(180deg, #2D3558 0%, #4D4D7B 36%, #886B8E 68%, #C48E96 90%, #6C6974 100%)",
    horizonGlow: "radial-gradient(ellipse at 70% 72%, rgba(212, 148, 156, 0.42), transparent 60%)",
    orbColor: "#FBF1D4",
    orbGlow: "rgba(251, 241, 212, 0.36)",
    orbTop: "12%",
    orbRight: "7%",
    isMoon: true,
    showStars: true,
    cloudColor: "#D9C3D0",
    cloudOpacity: 0.28,
    mountainTop: "#494D6E",
    mountainBottom: "#66627D",
    hillFarTop: "#4D5C66",
    hillFarBottom: "#3B4A54",
    hillMidTop: "#3B4C52",
    hillMidBottom: "#2C3B40",
    hillNearTop: "#2B3C3E",
    hillNearBottom: "#1E2C2E",
    grassStroke: "#192627",
    flowerColor: "#E8D5B7",
  },
  night: {
    skyGradient:
      "linear-gradient(180deg, #161C2E 0%, #1F2940 38%, #2B3954 72%, #334358 92%, #222F3A 100%)",
    horizonGlow: "radial-gradient(ellipse at 75% 22%, rgba(251, 242, 206, 0.14), transparent 55%)",
    orbColor: "#FDF4D4",
    orbGlow: "rgba(253, 244, 212, 0.34)",
    orbTop: "11%",
    orbRight: "7%",
    isMoon: true,
    showStars: true,
    cloudColor: "#8FA0BD",
    cloudOpacity: 0.16,
    mountainTop: "#243045",
    mountainBottom: "#313F52",
    hillFarTop: "#283842",
    hillFarBottom: "#1F2D36",
    hillMidTop: "#203036",
    hillMidBottom: "#172429",
    hillNearTop: "#172529",
    hillNearBottom: "#101B1E",
    grassStroke: "#0E181B",
    flowerColor: "#E8D9A8",
  },
};

const STATIC_STARS = [
  { left: "7%", top: "10%", size: 2.4, opacity: 0.85 },
  { left: "16%", top: "18%", size: 1.8, opacity: 0.65 },
  { left: "26%", top: "9%", size: 2.8, opacity: 0.9 },
  { left: "37%", top: "15%", size: 2, opacity: 0.7 },
  { left: "49%", top: "8%", size: 2.5, opacity: 0.85 },
  { left: "61%", top: "14%", size: 1.8, opacity: 0.6 },
  { left: "73%", top: "9%", size: 2.6, opacity: 0.85 },
  { left: "84%", top: "19%", size: 2, opacity: 0.72 },
  { left: "92%", top: "12%", size: 2.4, opacity: 0.8 },
  { left: "12%", top: "28%", size: 1.6, opacity: 0.55 },
  { left: "55%", top: "24%", size: 1.8, opacity: 0.6 },
];

const SWAYING_TUFTS = [
  { left: "4%", height: 28, delay: "0s", hasFlower: true },
  { left: "11%", height: 22, delay: "0.7s", hasFlower: false },
  { left: "19%", height: 32, delay: "1.4s", hasFlower: true },
  { left: "29%", height: 24, delay: "0.3s", hasFlower: false },
  { left: "41%", height: 26, delay: "1.8s", hasFlower: true },
  { left: "58%", height: 24, delay: "0.9s", hasFlower: false },
  { left: "71%", height: 30, delay: "1.2s", hasFlower: true },
  { left: "83%", height: 25, delay: "0.4s", hasFlower: false },
  { left: "93%", height: 30, delay: "1.6s", hasFlower: true },
];

interface MeadowBackdropProps {
  timeOfDay: SkyTimeOfDay;
}

/**
 * Nền Anime Layered Atmospheric chuẩn ThamieStudy:
 * - Bầu trời chuyển sắc mượt 5 khung giờ, transition-colors/all 1000ms
 * - Mây trôi mềm có độ mờ tự nhiên (blur), mặt trời/trăng ở góc thoáng không bị card che
 * - Đồng cỏ đa lớp (layered hills) có chiều sâu + ngọn cỏ/hoa đung đưa nhẹ (camera tĩnh, không zoom/pan)
 */
export function MeadowBackdrop({ timeOfDay }: MeadowBackdropProps) {
  const p = SKY_PALETTES[timeOfDay];

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 -z-10 overflow-hidden pointer-events-none select-none transition-all duration-1000"
      style={{ background: p.skyGradient }}
    >
      {/* Atmospheric Horizon Mist Glow */}
      <div
        className="absolute inset-0 transition-opacity duration-1000"
        style={{ background: p.horizonGlow }}
      />

      {/* Twinkling Static Stars (Twilight & Night) */}
      {p.showStars &&
        STATIC_STARS.map((star, idx) => (
          <span
            key={idx}
            className="absolute rounded-full bg-[#FFFBE8]"
            style={{
              left: star.left,
              top: star.top,
              width: star.size,
              height: star.size,
              opacity: star.opacity,
              boxShadow: "0 0 6px rgba(255, 250, 224, 0.7)",
            }}
          />
        ))}

      {/* Luminous Sun or Serene Crescent Moon in open top-right corner */}
      <div
        className="absolute transition-all duration-1000"
        style={{
          top: p.orbTop,
          right: p.orbRight,
        }}
      >
        {p.isMoon ? (
          <div
            className="relative w-12 h-12 sm:w-14 sm:h-14 rounded-full"
            style={{
              backgroundColor: p.orbColor,
              boxShadow: `0 0 38px 14px ${p.orbGlow}`,
            }}
          >
            {/* Soft crescent cutout */}
            <div
              className="absolute -top-1 -right-1 w-10 h-10 sm:w-11 sm:h-11 rounded-full"
              style={{
                backgroundColor: timeOfDay === "night" ? "#1C253B" : "#3F436E",
              }}
            />
          </div>
        ) : (
          <div
            className="w-14 h-14 sm:w-16 sm:h-16 rounded-full"
            style={{
              backgroundColor: p.orbColor,
              boxShadow: `0 0 54px 22px ${p.orbGlow}`,
            }}
          />
        )}
      </div>

      {/* Soft Blurred Drifting Clouds */}
      <div
        className="absolute top-[7%] -inset-x-[6%] h-52 animate-thamie-cloud transition-opacity duration-1000"
        style={{ opacity: p.cloudOpacity, filter: "blur(6px)" }}
      >
        <svg
          viewBox="0 0 1440 260"
          preserveAspectRatio="none"
          className="w-full h-full"
        >
          <g fill={p.cloudColor}>
            <ellipse cx="190" cy="112" rx="120" ry="30" opacity="0.72" />
            <ellipse cx="255" cy="95" rx="78" ry="26" opacity="0.82" />
            <ellipse cx="690" cy="72" rx="145" ry="32" opacity="0.64" />
            <ellipse cx="775" cy="58" rx="88" ry="25" opacity="0.75" />
            <ellipse cx="1140" cy="138" rx="130" ry="28" opacity="0.58" />
            <ellipse cx="1210" cy="124" rx="74" ry="22" opacity="0.68" />
          </g>
        </svg>
      </div>

      {/* Multi-Layered Atmospheric Hills (4 Depth Layers) */}
      <svg
        viewBox="0 0 1440 420"
        preserveAspectRatio="none"
        className="absolute bottom-0 inset-x-0 w-full h-[38vh] min-h-[210px] max-h-[360px]"
      >
        <defs>
          <linearGradient id="mountainGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={p.mountainTop} />
            <stop offset="100%" stopColor={p.mountainBottom} />
          </linearGradient>
          <linearGradient id="hillFarGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={p.hillFarTop} />
            <stop offset="100%" stopColor={p.hillFarBottom} />
          </linearGradient>
          <linearGradient id="hillMidGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={p.hillMidTop} />
            <stop offset="100%" stopColor={p.hillMidBottom} />
          </linearGradient>
          <linearGradient id="hillNearGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={p.hillNearTop} />
            <stop offset="100%" stopColor={p.hillNearBottom} />
          </linearGradient>
        </defs>

        {/* Layer 1: Distant hazy mountain ridge */}
        <path
          d="M0,210 C220,120 430,175 680,118 C920,68 1190,148 1440,125 L1440,420 L0,420 Z"
          fill="url(#mountainGrad)"
          opacity="0.72"
        />

        {/* Layer 2: Far rolling meadow */}
        <path
          d="M0,235 C300,160 610,280 960,192 C1180,140 1330,185 1440,210 L1440,420 L0,420 Z"
          fill="url(#hillFarGrad)"
        />

        {/* Layer 3: Mid meadow */}
        <path
          d="M0,285 C350,215 690,335 1070,248 C1260,206 1370,242 1440,262 L1440,420 L0,420 Z"
          fill="url(#hillMidGrad)"
        />

        {/* Layer 4: Near lush foreground meadow */}
        <path
          d="M0,335 C390,282 770,378 1170,312 C1310,290 1390,312 1440,324 L1440,420 L0,420 Z"
          fill="url(#hillNearGrad)"
        />
      </svg>

      {/* Gentle Swaying Foreground Grass Blades & Wildflowers (CSS keyframes, static camera) */}
      <div className="absolute bottom-0 inset-x-0 h-14 overflow-hidden">
        {SWAYING_TUFTS.map((tuft, idx) => (
          <svg
            key={idx}
            width="28"
            height={tuft.height + 12}
            viewBox="0 0 28 44"
            fill="none"
            className="absolute bottom-0 animate-thamie-sway"
            style={{ left: tuft.left, animationDelay: tuft.delay }}
          >
            <path
              d="M14 44 Q11 26 6 12 M14 44 Q15 24 16 8 M14 44 Q18 28 23 15"
              stroke={p.grassStroke}
              strokeWidth="2.1"
              strokeLinecap="round"
            />
            {tuft.hasFlower && (
              <circle cx="16" cy="8" r="2.8" fill={p.flowerColor} opacity="0.9" />
            )}
          </svg>
        ))}
      </div>
    </div>
  );
}
