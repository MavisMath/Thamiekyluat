"use client";

import React from "react";

interface ThamieLogoProps {
  size?: number;
  className?: string;
}

/**
 * Logo SVG sắc nét kết hợp:
 * - Chiếc Khiên / Két sắt bảo vệ kỷ luật (Caramel ấm & Vàng gold)
 * - Ổ khóa vàng ở tâm
 * - Cánh bướm hồng pastel & ngôi sao vàng đặc trưng của Thamie Mavis
 */
export function ThamieLogo({ size = 44, className = "" }: ThamieLogoProps) {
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
        <linearGradient id="shieldGrad" x1="10" y1="6" x2="54" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#C97D4D" />
          <stop offset="55%" stopColor="#9C5A32" />
          <stop offset="100%" stopColor="#6E3B1D" />
        </linearGradient>
        <linearGradient id="goldRim" x1="8" y1="6" x2="56" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FDE293" />
          <stop offset="50%" stopColor="#EAB038" />
          <stop offset="100%" stopColor="#C48214" />
        </linearGradient>
        <linearGradient id="wingPink" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FFD1DF" />
          <stop offset="100%" stopColor="#F28BA8" />
        </linearGradient>
      </defs>

      {/* Outer Shield Vault */}
      <path
        d="M32 5L53 13V30.5C53 44.2 44.1 54.6 32 59C19.9 54.6 11 44.2 11 30.5V13L32 5Z"
        fill="url(#shieldGrad)"
        stroke="url(#goldRim)"
        strokeWidth="3.2"
        strokeLinejoin="round"
      />

      {/* Inner Vault Dial Ring */}
      <circle
        cx="32"
        cy="33"
        r="14.5"
        fill="#FFF8EE"
        fillOpacity="0.13"
        stroke="#F8D277"
        strokeWidth="1.6"
        strokeDasharray="3 2.5"
      />

      {/* Vault Padlock Shackle */}
      <path
        d="M26.5 29.5V25.5C26.5 22.46 28.96 20 32 20C35.04 20 37.5 22.46 37.5 25.5V29.5"
        stroke="#FDE293"
        strokeWidth="3.2"
        strokeLinecap="round"
      />

      {/* Vault Padlock Body */}
      <rect
        x="23.5"
        y="29"
        width="17"
        height="14"
        rx="4"
        fill="url(#goldRim)"
        stroke="#5C3218"
        strokeWidth="1.6"
      />

      {/* Keyhole */}
      <circle cx="32" cy="34.8" r="2.1" fill="#5C3218" />
      <path d="M31.1 35.8L30.6 39.2H33.4L32.9 35.8H31.1Z" fill="#5C3218" />

      {/* Thamie Mavis Pastel Butterfly perched on top-right */}
      <g transform="translate(41, 7) rotate(14)">
        <ellipse cx="5" cy="6" rx="5.2" ry="3.8" fill="url(#wingPink)" stroke="#9C3F5E" strokeWidth="1" />
        <ellipse cx="12.5" cy="6" rx="5.2" ry="3.8" fill="url(#wingPink)" stroke="#9C3F5E" strokeWidth="1" />
        <ellipse cx="6.2" cy="11.2" rx="3.4" ry="2.6" fill="#FDE293" stroke="#9C5A32" strokeWidth="0.9" />
        <ellipse cx="11.3" cy="11.2" rx="3.4" ry="2.6" fill="#FDE293" stroke="#9C5A32" strokeWidth="0.9" />
        <rect x="8" y="4.2" width="1.6" height="8.5" rx="0.8" fill="#5C3218" />
      </g>

      {/* Golden Sparkle Star top-left */}
      <path
        d="M14.5 8.5L15.9 11.9L19.3 13.3L15.9 14.7L14.5 18.1L13.1 14.7L9.7 13.3L13.1 11.9L14.5 8.5Z"
        fill="#FDE293"
        stroke="#B87C0E"
        strokeWidth="0.8"
      />
    </svg>
  );
}
