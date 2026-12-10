"use client";

import React, { Suspense, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  ExternalLink,
  Loader2,
  Lock,
  LogIn,
  ShieldCheck,
} from "lucide-react";
import type { User } from "firebase/auth";
import { ThamieLogo } from "@/components/ThamieLogo";
import {
  detectTimeOfDayFromDate,
  MeadowBackdrop,
  type SkyTimeOfDay,
} from "@/components/MeadowBackdrop";
import {
  isFirebaseConfigured,
  signInWithGooglePopup,
  subscribeAuthState,
  upsertHubCommitmentFromClient,
} from "@/lib/firebase";

function getTodayVietnamDateClient(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function ConnectReceiverInner() {
  const searchParams = useSearchParams();
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [synced, setSynced] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [activeSky, setActiveSky] = useState<SkyTimeOfDay>("noon");
  const didUpsertRef = useRef(false);

  const payload = useMemo(() => {
    const source = searchParams.get("source")?.trim() || "Thamie Study";
    const taskId =
      searchParams.get("taskId")?.trim() || `task-${Date.now().toString(36)}`;
    const title =
      searchParams.get("title")?.trim() ||
      `Hoàn thành nhiệm vụ trên ${source}`;
    const dueDate =
      searchParams.get("dueDate")?.trim() || getTodayVietnamDateClient();
    const returnUrl = searchParams.get("returnUrl")?.trim() || "";
    const rewardRaw = Number(searchParams.get("rewardMinutes") || "15");
    const rewardMinutes =
      Number.isFinite(rewardRaw) && rewardRaw > 0 ? Math.round(rewardRaw) : 15;

    return { source, taskId, title, dueDate, returnUrl, rewardMinutes };
  }, [searchParams]);

  useEffect(() => {
    const sky = detectTimeOfDayFromDate(new Date());
    setActiveSky(sky);
    document.documentElement.classList.toggle(
      "dark",
      sky === "twilight" || sky === "night"
    );

    const unsub = subscribeAuthState((u) => {
      setUser(u);
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  // Automatically upsert commitment once Google user is signed in
  useEffect(() => {
    if (!authReady || !user?.email || didUpsertRef.current) return;
    didUpsertRef.current = true;

    const runUpsert = async () => {
      setSyncing(true);
      setErrorMsg(null);
      try {
        await upsertHubCommitmentFromClient({
          email: user.email!,
          source: payload.source,
          taskId: payload.taskId,
          title: payload.title,
          dueDate: payload.dueDate,
          returnUrl: payload.returnUrl,
          rewardMinutes: payload.rewardMinutes,
        });
        setSynced(true);
      } catch (err) {
        didUpsertRef.current = false;
        setErrorMsg(
          err instanceof Error
            ? err.message
            : "Không thể lưu cam kết vào Firestore. Vui lòng thử lại."
        );
      } finally {
        setSyncing(false);
      }
    };

    runUpsert();
  }, [authReady, user, payload]);

  const handleGoogleLogin = async () => {
    setErrorMsg(null);
    setSigningIn(true);
    try {
      await signInWithGooglePopup();
      // Query params remain untouched in URL because popup sign-in does not navigate away
    } catch (err) {
      setErrorMsg(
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

      <header className="sticky top-0 z-40 glass-strong border-x-0 border-t-0">
        <div className="max-w-3xl mx-auto px-4 h-15 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ThamieLogo size={34} />
            <span className="text-sm sm:text-base font-black text-[#3E2723] dark:text-[#F5EFE6]">
              Thamie Kỷ Luật • Kết nối Hệ sinh thái
            </span>
          </div>
          <Link href="/" className="btn-3d btn-3d-soft px-3 py-1.5 text-xs">
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Về Két Sắt</span>
          </Link>
        </div>
      </header>

      <main className="relative z-10 flex-1 max-w-lg w-full mx-auto px-4 py-10 flex items-center justify-center">
        <div className="thamie-card w-full p-6 sm:p-7 space-y-5">
          {/* Task Preview Header */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-extrabold bg-amber-100/85 dark:bg-amber-400/20 text-[#3E2723] dark:text-[#FCE29F]">
                <ShieldCheck className="w-3.5 h-3.5" />
                {payload.source}
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-extrabold bg-rose-100/85 dark:bg-rose-500/20 text-rose-800 dark:text-rose-200">
                <Lock className="w-3 h-3" />
                Kích hoạt khóa Két Sắt
              </span>
            </div>

            <h1 className="text-lg sm:text-xl font-black text-[#3E2723] dark:text-[#F5EFE6] leading-snug">
              {payload.title}
            </h1>

            <div className="flex flex-wrap items-center gap-3 text-xs font-bold text-[#6D4C41] dark:text-[#D2C5B8]">
              <span className="inline-flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5" />
                Hạn: {payload.dueDate}
              </span>
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" />
                Thưởng: +{payload.rewardMinutes} phút
              </span>
            </div>
          </div>

          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-400/50 text-xs font-bold text-rose-800 dark:text-rose-200">
              ⚠️ {errorMsg}
            </div>
          )}

          {/* Auth / Sync States */}
          {!authReady ? (
            <div className="py-6 flex items-center justify-center gap-2 text-xs font-bold">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Đang kiểm tra tài khoản...</span>
            </div>
          ) : !user ? (
            <div className="space-y-3 pt-2 border-t border-black/10 dark:border-white/10">
              <p className="text-xs sm:text-sm font-semibold text-[#6D4C41] dark:text-[#D2C5B8]">
                Đăng nhập Google để tự động nhận cam kết này vào Két Sắt Kỷ Luật và kích hoạt khóa trên các thiết bị của bạn.
              </p>
              <button
                type="button"
                disabled={signingIn || !isFirebaseConfigured}
                onClick={handleGoogleLogin}
                className="btn-3d btn-3d-gold w-full py-3 text-sm"
              >
                {signingIn ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <LogIn className="w-4 h-4" />
                )}
                <span>Đăng nhập bằng Google để nhận cam kết</span>
              </button>
            </div>
          ) : syncing ? (
            <div className="py-6 flex items-center justify-center gap-2 text-sm font-bold">
              <Loader2 className="w-4 h-4 animate-spin text-[#E5A93C]" />
              <span>Đang khóa Két Sắt & lưu cam kết cho {user.email}...</span>
            </div>
          ) : synced ? (
            <div className="space-y-4 pt-2 border-t border-black/10 dark:border-white/10">
              <div className="p-3.5 rounded-2xl bg-emerald-500/15 border border-emerald-400/50 flex items-start gap-2.5">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-300 shrink-0 mt-0.5" />
                <div className="text-xs sm:text-sm">
                  <p className="font-black text-emerald-900 dark:text-emerald-100">
                    Đã nhận cam kết & kích hoạt trạng thái LOCKED!
                  </p>
                  <p className="font-semibold text-[#6D4C41] dark:text-[#D2C5B8] mt-0.5">
                    Tài khoản: <strong>{user.email?.toLowerCase()}</strong>. Hoàn thành nhiệm vụ tại {payload.source} để tự động mở khóa và nhận +{payload.rewardMinutes} phút thưởng!
                  </p>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5">
                {payload.returnUrl && (
                  <a
                    href={payload.returnUrl}
                    className="btn-3d btn-3d-gold flex-1 py-2.5 text-sm"
                  >
                    <span>Quay lại {payload.source} làm ngay</span>
                    <ExternalLink className="w-4 h-4" />
                  </a>
                )}
                <Link
                  href="/"
                  className="btn-3d btn-3d-soft flex-1 py-2.5 text-sm"
                >
                  Mở Két Sắt Thamie Kỷ Luật
                </Link>
              </div>
            </div>
          ) : null}
        </div>
      </main>
    </div>
  );
}

export default function ConnectPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-dvh flex items-center justify-center text-sm font-bold">
          Đang tải kết nối Thamie Kỷ Luật...
        </div>
      }
    >
      <ConnectReceiverInner />
    </Suspense>
  );
}
