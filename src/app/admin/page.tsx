"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Loader2,
  LogIn,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import type { User } from "firebase/auth";
import { ThamieLogo } from "@/components/ThamieLogo";
import {
  detectTimeOfDayFromDate,
  MeadowBackdrop,
  type SkyTimeOfDay,
} from "@/components/MeadowBackdrop";
import { AdminPanel } from "@/components/AdminPanel";
import { isAdminEmail } from "@/lib/admin";
import {
  isFirebaseConfigured,
  signInWithGooglePopup,
  subscribeAuthState,
} from "@/lib/firebase";

export default function AdminPage() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [activeSky, setActiveSky] = useState<SkyTimeOfDay>("noon");

  useEffect(() => {
    const syncSky = () => {
      const sky = detectTimeOfDayFromDate(new Date());
      setActiveSky(sky);
      document.documentElement.classList.toggle(
        "dark",
        sky === "twilight" || sky === "night"
      );
    };
    syncSky();
    const interval = setInterval(syncSky, 60 * 1000);

    const unsub = subscribeAuthState((u) => {
      setUser(u);
      setAuthReady(true);
    });
    return () => {
      clearInterval(interval);
      unsub();
    };
  }, []);

  const isAdmin = isAdminEmail(user?.email);

  const handleAdminSignIn = async () => {
    setAuthError(null);
    setSigningIn(true);
    try {
      await signInWithGooglePopup();
    } catch (err) {
      setAuthError(
        err instanceof Error
          ? err.message
          : "Không thể đăng nhập Google lúc này."
      );
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <div className="min-h-dvh flex flex-col relative">
      <MeadowBackdrop timeOfDay={activeSky} />

      {/* Minimal Admin Header */}
      <header className="sticky top-0 z-40 glass-strong border-x-0 border-t-0">
        <div className="max-w-5xl mx-auto px-4 h-15 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <ThamieLogo size={34} />
            <div>
              <h1 className="text-sm sm:text-base font-black text-[#2D241E] dark:text-[#F6F4EF] flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-[#985A35] dark:text-[#FCE29F]" />
                <span>Bảng Quản Trị • Thamie Kỷ Luật</span>
              </h1>
            </div>
          </div>

          <Link href="/" className="btn-3d btn-3d-soft px-3.5 py-1.5 text-xs">
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Về Két Sắt</span>
          </Link>
        </div>
      </header>

      <main className="relative z-10 flex-1 max-w-5xl w-full mx-auto px-3 sm:px-4 py-6">
        {!authReady ? (
          <div className="thamie-card p-10 text-center flex items-center justify-center gap-2 text-sm font-bold">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Đang xác thực quyền Quản trị viên...</span>
          </div>
        ) : !user ? (
          <div className="thamie-card max-w-md mx-auto p-6 sm:p-8 text-center space-y-4">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-[#985A35] text-[#FCE29F] flex items-center justify-center">
              <ShieldCheck className="w-7 h-7" />
            </div>
            <div>
              <h2 className="text-lg font-black text-[#2D241E] dark:text-[#F6F4EF]">
                Đăng nhập Quản trị viên
              </h2>
              <p className="text-xs sm:text-sm font-medium text-[#665448] dark:text-[#C8CEDB] mt-1">
                Khu vực này chỉ dành riêng cho tài khoản Quản trị viên Thamie Mavis.
              </p>
            </div>
            {authError && (
              <p className="text-xs font-bold text-rose-600 dark:text-rose-400">
                {authError}
              </p>
            )}
            <button
              type="button"
              disabled={signingIn || !isFirebaseConfigured}
              onClick={handleAdminSignIn}
              className="btn-3d btn-3d-gold w-full py-2.5 text-sm"
            >
              {signingIn ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <LogIn className="w-4 h-4" />
              )}
              <span>Đăng nhập Google (Admin)</span>
            </button>
            {!isFirebaseConfigured && (
              <p className="text-[11px] font-semibold text-amber-800 dark:text-amber-200">
                Cần điền biến <code>NEXT_PUBLIC_FIREBASE_*</code> trong <code>.env.local</code> để đăng nhập Admin.
              </p>
            )}
          </div>
        ) : !isAdmin ? (
          <div className="thamie-card max-w-md mx-auto p-6 sm:p-8 text-center space-y-4">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-rose-500/20 text-rose-600 dark:text-rose-300 flex items-center justify-center">
              <ShieldAlert className="w-7 h-7" />
            </div>
            <div>
              <h2 className="text-lg font-black text-[#2D241E] dark:text-[#F6F4EF]">
                Không có quyền truy cập (403)
              </h2>
              <p className="text-xs sm:text-sm font-medium text-[#665448] dark:text-[#C8CEDB] mt-1">
                Tài khoản <strong>{user.email}</strong> không nằm trong danh sách Quản trị viên.
              </p>
            </div>
            <Link
              href="/"
              className="btn-3d btn-3d-caramel inline-flex px-5 py-2.5 text-sm"
            >
              Quay về Két Sắt
            </Link>
          </div>
        ) : (
          <AdminPanel adminEmail={user.email || "thamgiaovien2k4@gmail.com"} />
        )}
      </main>
    </div>
  );
}
