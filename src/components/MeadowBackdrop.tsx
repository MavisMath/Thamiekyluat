"use client";

import React from "react";

export type SkyTimeOfDay = "dawn" | "noon" | "sunset" | "twilight" | "night";

export function detectTimeOfDay(hour: number): SkyTimeOfDay {
  if (hour >= 5 && hour < 8) return "dawn";
  if (hour >= 8 && hour < 16) return "noon";
  if (hour >= 16 && hour < 19) return "sunset";
  if (hour >= 19 && hour < 21) return "twilight";
  return "night";
}

export const SKY_LABELS: Record<SkyTimeOfDay | "auto", string> = {
  auto: "Tự động theo giờ",
  dawn: "Bình minh",
  noon: "Ban ngày",
  sunset: "Hoàng hôn",
  twilight: "Chạng vạng",
  night: "Đêm yên tĩnh",
};

const SKY_PALETTES: Record<
  SkyTimeOfDay,
  {
    skyGradient: string;
    orbColor: string;
    orbGlow: string;
    orbTop: string;
    orbRight: string;
    hillFar: string;
    hillMid: string;
    hillNear: string;
    cloudOpacity: number;
    showStars: boolean;
    isMoon: boolean;
  }
> = {
  dawn: {
    skyGradient:
      "linear-gradient(180deg, #CBE2F6 0%, #F7D7DF 46%, #FCE3C2 78%, #E6EED8 100%)",
    orbColor: "#FFF1C1",
    orbGlow: "rgba(255, 214, 153, 0.55)",
    orbTop: "18%",
    orbRight: "16%",
    hillFar: "#B8D3BE",
    hillMid: "#99C2A5",
    hillNear: "#7FAD8E",
    cloudOpacity: 0.72,
    showStars: false,
    isMoon: false,
  },
  noon: {
    skyGradient:
      "linear-gradient(180deg, #B6DDF8 0%, #D9EFFD 48%, #F4F9F2 80%, #E3F0D9 100%)",
    orbColor: "#FFF9DC",
    orbGlow: "rgba(255, 241, 186, 0.55)",
    orbTop: "10%",
    orbRight: "14%",
    hillFar: "#B4D9B6",
    hillMid: "#92C79A",
    hillNear: "#75B483",
    cloudOpacity: 0.82,
    showStars: false,
    isMoon: false,
  },
  sunset: {
    skyGradient:
      "linear-gradient(180deg, #B9B8DF 0%, #E7B8C8 38%, #F9C69D 72%, #F6DFB7 100%)",
    orbColor: "#FFE2A8",
    orbGlow: "rgba(251, 179, 126, 0.58)",
    orbTop: "24%",
    orbRight: "18%",
    hillFar: "#A9B59E",
    hillMid: "#899E80",
    hillNear: "#6D8568",
    cloudOpacity: 0.6,
    showStars: false,
    isMoon: false,
  },
  twilight: {
    skyGradient:
      "linear-gradient(180deg, #4B567D 0%, #7C739C 44%, #C296A8 78%, #6D7A7E 100%)",
    orbColor: "#F6EED3",
    orbGlow: "rgba(246, 238, 211, 0.35)",
    orbTop: "15%",
    orbRight: "15%",
    hillFar: "#586875",
    hillMid: "#435661",
    hillNear: "#33474F",
    cloudOpacity: 0.32,
    showStars: true,
    isMoon: true,
  },
  night: {
    skyGradient:
      "linear-gradient(180deg, #25304A 0%, #344364 48%, #475875 80%, #2F404B 100%)",
    orbColor: "#FBF3D5",
    orbGlow: "rgba(251, 243, 213, 0.28)",
    orbTop: "12%",
    orbRight: "14%",
    hillFar: "#324450",
    hillMid: "#273942",
    hillNear: "#1E2F36",
    cloudOpacity: 0.16,
    showStars: true,
    isMoon: true,
  },
};

const STATIC_STARS = [
  { left: "10%", top: "12%", size: 2.5 },
  { left: "24%", top: "8%", size: 2 },
  { left: "38%", top: "17%", size: 3 },
  { left: "53%", top: "10%", size: 2 },
  { left: "68%", top: "19%", size: 2.5 },
  { left: "82%", top: "9%", size: 2 },
  { left: "91%", top: "22%", size: 2.5 },
  { left: "17%", top: "25%", size: 2 },
  { left: "60%", top: "26%", size: 2 },
];

interface MeadowBackdropProps {
  timeOfDay: SkyTimeOfDay;
}

/**
 * Nền đồng cỏ & bầu trời tĩnh camera 5 khung giờ (dawn, noon, sunset, twilight, night)
 * theo phong cách trong trẻo của Thamie Study — KHÔNG zoom/pan/parallax, KHÔNG dark neon.
 */
export function MeadowBackdrop({ timeOfDay }: MeadowBackdropProps) {
  const palette = SKY_PALETTES[timeOfDay];

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 -z-10 overflow-hidden pointer-events-none select-none transition-all duration-700"
      style={{ background: palette.skyGradient }}
    >
      {/* Static gentle stars for twilight & night */}
      {palette.showStars &&
        STATIC_STARS.map((star, idx) => (
          <span
            key={idx}
            className="absolute rounded-full bg-[#FFFBE6]/80"
            style={{
              left: star.left,
              top: star.top,
              width: star.size,
              height: star.size,
            }}
          />
        ))}

      {/* Static Sun or Crescent Moon */}
      <div
        className="absolute rounded-full"
        style={{
          top: palette.orbTop,
          right: palette.orbRight,
          width: palette.isMoon ? 52 : 68,
          height: palette.isMoon ? 52 : 68,
          backgroundColor: palette.orbColor,
          boxShadow: `0 0 42px 14px ${palette.orbGlow}`,
        }}
      />

      {/* Soft static clouds */}
      <svg
        viewBox="0 0 1440 320"
        preserveAspectRatio="none"
        className="absolute top-[8%] inset-x-0 w-full h-44"
        style={{ opacity: palette.cloudOpacity }}
      >
        <g fill="#FFFFFF">
          <ellipse cx="220" cy="110" rx="95" ry="26" opacity="0.65" />
          <ellipse cx="260" cy="98" rx="60" ry="22" opacity="0.72" />
          <ellipse cx="760" cy="76" rx="115" ry="28" opacity="0.58" />
          <ellipse cx="815" cy="64" rx="68" ry="22" opacity="0.68" />
          <ellipse cx="1210" cy="132" rx="92" ry="24" opacity="0.52" />
        </g>
      </svg>

      {/* Static serene rolling meadow hills at bottom */}
      <svg
        viewBox="0 0 1440 360"
        preserveAspectRatio="none"
        className="absolute bottom-0 inset-x-0 w-full h-[34vh] min-h-[190px] max-h-[320px]"
      >
        <path
          d="M0,190 C280,120 560,245 920,168 C1160,118 1330,155 1440,180 L1440,360 L0,360 Z"
          fill={palette.hillFar}
        />
        <path
          d="M0,235 C340,175 640,295 1040,215 C1240,175 1360,210 1440,230 L1440,360 L0,360 Z"
          fill={palette.hillMid}
        />
        <path
          d="M0,285 C380,238 780,328 1180,262 C1310,242 1390,262 1440,275 L1440,360 L0,360 Z"
          fill={palette.hillNear}
        />
      </svg>
    </div>
  );
}
