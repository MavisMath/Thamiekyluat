"use client";

import React from "react";

interface ThamieLogoProps {
  size?: number;
  className?: string;
}

/**
 * Logo SVG chữ T thanh lịch kết hợp chiếc Khiên Kỷ Luật & Cánh bướm Thamie Mavis
 * (tông Vàng Mật Ong #E5A93C – Nâu Espresso #3E2723 – Hồng Phấn Dịu #D9777F).
 */
export function ThamieLogo({ size = 38, className = "" }: ThamieLogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Logo Thamie Kỷ Luật"
    >
      <defs>
        <linearGradient id="tShieldGrad" x1="10" y1="6" x2="54" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#9C603B" />
          <stop offset="60%" stopColor="#6D4026" />
          <stop offset="100%" stopColor="#3E2723" />
        </linearGradient>
        <linearGradient id="tGoldGrad" x1="14" y1="10" x2="50" y2="54" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FCE29F" />
          <stop offset="55%" stopColor="#E5A93C" />
          <stop offset="100%" stopColor="#B87E1E" />
        </linearGradient>
        <linearGradient id="tWingGrad" x1="36" y1="6" x2="60" y2="26" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FAD2DC" />
          <stop offset="100%" stopColor="#D9777F" />
        </linearGradient>
      </defs>

      {/* Outer Shield */}
      <path
        d="M32 6L52 13.5V30.5C52 43.8 43.6 54 32 58.5C20.4 54 12 43.8 12 30.5V13.5L32 6Z"
        fill="url(#tShieldGrad)"
        stroke="url(#tGoldGrad)"
        strokeWidth="3"
        strokeLinejoin="round"
      />

      {/* Stylized Letter T in Honey Gold */}
      <path
        d="M21 23.5H43M32 23.5V45.5"
        stroke="url(#tGoldGrad)"
        strokeWidth="5.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="32" cy="46" r="2.2" fill="#FCE29F" />

      {/* Graceful Slender Butterfly Wing perched on top-right of shield */}
      <path
        d="M44 16 C48 9, 56 6, 59 10 C61 13, 57 18, 51 19 C54 21, 54 25, 50 26 C47 26, 44 22, 44 17 Z"
        fill="url(#tWingGrad)"
        stroke="#8C3B47"
        strokeWidth="1"
        strokeLinejoin="round"
      />
    </svg>
  );
}
