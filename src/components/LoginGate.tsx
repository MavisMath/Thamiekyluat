"use client";

import React, { useState } from "react";
import { Calendar, Loader2, ShieldCheck, Sparkles } from "lucide-react";
import { ThamieLogo } from "@/components/ThamieLogo";
import { signInWithGooglePopup } from "@/lib/firebase";

interface LoginGateProps {
  onSignedIn?: () => void;
}

export function LoginGate({ onSignedIn }: LoginGateProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGoogleSignIn = async () => {
    setLoading(true);
    setError(null);
    try {
      await signInWithGooglePopup();
      onSignedIn?.();
    } catch (err) {
      const code = (err as { code?: string })?.code || "";
      if (
        code === "auth/popup-closed-by-user" ||
        code === "auth/cancelled-popup-request"
      ) {
        setError("Bạn đã đóng cửa sổ đăng nhập Google.");
      } else if (code === "auth/popup-blocked") {
        setError("Trình duyệt đang chặn popup — hãy cho phép popup rồi thử lại.");
      } else {
        setError(
          err instanceof Error
            ? err.message
            : "Không thể đăng nhập bằng Google. Vui lòng thử lại."
        );
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-dvh w-full flex items-center justify-center p-4 relative z-20">
      <div className="thamie-card w-full max-w-md p-7 sm:p-9 text-center space-y-6">
        {/* Logo + Title + 1-line Slogan */}
        <div className="space-y-3">
          <div className="flex justify-center">
            <ThamieLogo size={64} />
          </div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-[#3E2723] dark:text-[#F5EFE6]">
            Thamie Kỷ Luật
          </h1>
          <p className="text-sm font-bold text-[#6D4C41] dark:text-[#D2C5B8] leading-relaxed">
            Kỷ luật thép — Hoàn thành mục tiêu, nhận thưởng xứng đáng.
          </p>
        </div>

        {/* 3 Concise Value Bullets (< 8 words each) */}
        <ul className="space-y-2.5 text-left">
          <li className="flex items-center gap-3 px-3.5 py-2.5 rounded-2xl bg-white/70 dark:bg-white/8 border border-white/80 dark:border-white/12">
            <span className="w-8 h-8 rounded-xl bg-[#E5A93C]/22 text-[#8D5434] dark:text-[#E5A93C] flex items-center justify-center shrink-0">
              <Calendar className="w-4 h-4" />
            </span>
            <span className="text-sm font-extrabold text-[#3E2723] dark:text-[#F5EFE6]">
              Đồng bộ Google Lịch tự động
            </span>
          </li>
          <li className="flex items-center gap-3 px-3.5 py-2.5 rounded-2xl bg-white/70 dark:bg-white/8 border border-white/80 dark:border-white/12">
            <span className="w-8 h-8 rounded-xl bg-[#329D72]/18 text-[#237A57] dark:text-emerald-300 flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4" />
            </span>
            <span className="text-sm font-extrabold text-[#3E2723] dark:text-[#F5EFE6]">
              AI kiểm duyệt công bằng
            </span>
          </li>
          <li className="flex items-center gap-3 px-3.5 py-2.5 rounded-2xl bg-white/70 dark:bg-white/8 border border-white/80 dark:border-white/12">
            <span className="w-8 h-8 rounded-xl bg-[#D9777F]/20 text-[#B9525B] dark:text-[#F29AA2] flex items-center justify-center shrink-0">
              <ShieldCheck className="w-4 h-4" />
            </span>
            <span className="text-sm font-extrabold text-[#3E2723] dark:text-[#F5EFE6]">
              Khóa cứng app gây xao nhãng
            </span>
          </li>
        </ul>

        {error && (
          <p className="text-xs font-bold text-[#B9525B] dark:text-[#F29AA2] bg-[#D9777F]/15 px-3.5 py-2 rounded-xl">
            {error}
          </p>
        )}

        {/* Duolingo-style 3D Primary Google Sign-In CTA */}
        <button
          type="button"
          disabled={loading}
          onClick={handleGoogleSignIn}
          className="btn-3d btn-3d-gold w-full py-3.5 text-base gap-2.5"
        >
          {loading ? (
            <Loader2 className="w-5 h-5 animate-spin" />
          ) : (
            <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              />
              <path
                fill="#34A853"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
              <path
                fill="#FBBC05"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
              />
              <path
                fill="#EA4335"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
              />
            </svg>
          )}
          <span>{loading ? "Đang kết nối Google..." : "Tiếp tục với Google"}</span>
        </button>
      </div>
    </div>
  );
}
