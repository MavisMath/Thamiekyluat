"use client";

import React, { useEffect, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Bell,
  BookOpen,
  Briefcase,
  Calendar,
  Camera,
  Check,
  Dumbbell,
  Flame,
  Gift,
  Globe,
  KeyRound,
  Loader2,
  Lock,
  Play,
  Shield,
  ShieldCheck,
  Sparkles,
  User,
  Users,
  UsersRound,
  Video,
} from "lucide-react";
import {
  DEFAULT_BLOCKED_TARGETS,
  hashParentPin,
  requestGoogleCalendarAccessToken,
} from "@/lib/firebase";
import type {
  DisciplineProfile,
  DisciplineProfileRole,
  RewardMode,
  StrictnessLevel,
} from "@/types/discipline";

interface OnboardingFlowProps {
  initialProfile?: DisciplineProfile | null;
  userEmail?: string | null;
  userDisplayName?: string | null;
  onComplete: (profile: DisciplineProfile, rawParentPin?: string) => Promise<void>;
}

const GOAL_CHIPS: Array<{
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  tint: string;
}> = [
  {
    id: "study",
    label: "Ôn thi / Học tập",
    icon: BookOpen,
    tint: "bg-amber-500/18 text-[#9A6311] dark:text-[#FCE29F]",
  },
  {
    id: "work",
    label: "Tập trung công việc",
    icon: Briefcase,
    tint: "bg-sky-500/18 text-sky-700 dark:text-sky-300",
  },
  {
    id: "health",
    label: "Thể thao & Sức khỏe",
    icon: Dumbbell,
    tint: "bg-emerald-500/18 text-emerald-700 dark:text-emerald-300",
  },
  {
    id: "parenting",
    label: "Quản lý con cái",
    icon: Users,
    tint: "bg-rose-500/18 text-[#B9525B] dark:text-[#F29AA2]",
  },
];

const QUICK_BLOCK_APPS: Array<{
  domain: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  tint: string;
}> = [
  {
    domain: "facebook.com",
    label: "Facebook",
    icon: Globe,
    tint: "bg-blue-500/15 text-blue-700 dark:text-blue-300",
  },
  {
    domain: "tiktok.com",
    label: "TikTok",
    icon: Video,
    tint: "bg-rose-500/15 text-rose-700 dark:text-rose-300",
  },
  {
    domain: "youtube.com",
    label: "YouTube",
    icon: Play,
    tint: "bg-red-500/15 text-red-700 dark:text-red-300",
  },
  {
    domain: "instagram.com",
    label: "Instagram",
    icon: Camera,
    tint: "bg-pink-500/15 text-pink-700 dark:text-pink-300",
  },
];

function GlowingButterflyBadge() {
  return (
    <div className="relative mx-auto w-16 h-16 flex items-center justify-center">
      <div
        className="absolute inset-0 rounded-full bg-[#E5A93C]/35 blur-xl animate-pulse"
        aria-hidden="true"
      />
      <div className="relative w-14 h-14 rounded-full bg-white/85 dark:bg-[#2A241E]/90 border border-[#E5A93C]/45 shadow-md flex items-center justify-center">
        <svg width="36" height="32" viewBox="0 0 64 56" fill="none" aria-hidden="true">
          <path
            d="M31 27 C24 14, 12 4, 4 9 C1 11, 3 19, 10 24 C16 28, 23 29, 31 28 Z"
            fill="#EC97AB"
            stroke="#B85B68"
            strokeWidth="1.2"
          />
          <path
            d="M33 27 C40 14, 52 4, 60 9 C63 11, 61 19, 54 24 C48 28, 41 29, 33 28 Z"
            fill="#EC97AB"
            stroke="#B85B68"
            strokeWidth="1.2"
          />
          <path
            d="M31 29 C23 30, 14 33, 12 40 C11 45, 16 49, 20 46 C24 43, 28 37, 31 32 Z"
            fill="#E5A93C"
            stroke="#B57E24"
            strokeWidth="1.1"
          />
          <path
            d="M33 29 C41 30, 50 33, 52 40 C53 45, 48 49, 44 46 C40 43, 36 37, 33 32 Z"
            fill="#E5A93C"
            stroke="#B57E24"
            strokeWidth="1.1"
          />
          <rect x="30.6" y="19" width="2.8" height="20" rx="1.4" fill="#3E2723" />
        </svg>
      </div>
    </div>
  );
}

export function OnboardingFlow({
  initialProfile,
  userEmail,
  userDisplayName,
  onComplete,
}: OnboardingFlowProps) {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);

  // Step 1: Name & Goals
  const [displayName, setDisplayName] = useState(
    initialProfile?.displayName ||
      userDisplayName ||
      (userEmail ? userEmail.split("@")[0] : "")
  );
  const [primaryGoals, setPrimaryGoals] = useState<string[]>(
    initialProfile?.primaryGoals?.length ? initialProfile.primaryGoals : ["study"]
  );

  // Step 2: Role & Strictness
  const [role, setRole] = useState<DisciplineProfileRole>(
    initialProfile?.role || "self"
  );
  const [parentPin6, setParentPin6] = useState("");
  const [pinError, setPinError] = useState<string | null>(null);
  const [strictness, setStrictness] = useState<StrictnessLevel>(
    initialProfile?.strictness || "strict"
  );

  // Step 3: Reward & Quick Blocked Apps
  const [rewardMode, setRewardMode] = useState<RewardMode>(
    initialProfile?.rewardMode || "per_task"
  );
  const [blockedTargets, setBlockedTargets] = useState<string[]>(
    initialProfile?.blockedTargets?.length
      ? initialProfile.blockedTargets
      : [...DEFAULT_BLOCKED_TARGETS]
  );
  const [aiTip, setAiTip] = useState<string | null>(null);

  // Step 4: Permissions & Shield
  const [calendarConnected, setCalendarConnected] = useState(false);
  const [calendarBusy, setCalendarBusy] = useState(false);
  const [notifEnabled, setNotifEnabled] = useState(false);
  const [shieldInstalled, setShieldInstalled] = useState(false);
  const [step4Note, setStep4Note] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.sessionStorage.getItem("thamie_gcal_access_token")) {
      setCalendarConnected(true);
    }
    if ("Notification" in window && Notification.permission === "granted") {
      setNotifEnabled(true);
    }
    if (document.documentElement.dataset.thamieShieldInstalled === "true") {
      setShieldInstalled(true);
    }
  }, []);

  const toggleGoal = (goalId: string) => {
    setPrimaryGoals((prev) =>
      prev.includes(goalId)
        ? prev.length > 1
          ? prev.filter((g) => g !== goalId)
          : prev
        : [...prev, goalId]
    );
  };

  const toggleBlockedApp = (domain: string) => {
    setBlockedTargets((prev) =>
      prev.includes(domain)
        ? prev.filter((d) => d !== domain)
        : [...prev, domain]
    );
  };

  const handleNextFromStep2 = () => {
    setPinError(null);
    if (role === "parent" && !/^\d{6}$/.test(parentPin6)) {
      setPinError("Vui lòng nhập đủ 6 chữ số cho mã PIN của bố mẹ.");
      return;
    }
    setStep(3);
  };

  const handleAiRecommend = () => {
    if (role === "parent") {
      setRewardMode("all_done");
      setAiTip("AI gợi ý: Xong hết mới mở tất cả giúp con hoàn thành trọn vẹn bài vở.");
    } else if (role === "group") {
      setRewardMode("per_task");
      setAiTip("AI gợi ý: Xong từng việc → Thưởng ngay tạo đà thi đua vui cho cả nhóm.");
    } else {
      setRewardMode(strictness === "hardcore" ? "all_done" : "per_task");
      setAiTip(
        strictness === "hardcore"
          ? "AI gợi ý: Chế độ Tử chiến hợp nhất với Xong hết mới mở tất cả."
          : "AI gợi ý: Xong từng việc → Thưởng ngay giúp tự kỷ luật bền bỉ mỗi ngày."
      );
    }
  };

  const handleConnectCalendar = async () => {
    setCalendarBusy(true);
    setStep4Note(null);
    try {
      await requestGoogleCalendarAccessToken(false);
      setCalendarConnected(true);
    } catch (err) {
      setStep4Note(
        err instanceof Error
          ? err.message
          : "Bạn có thể bật Google Lịch sau ở màn hình Tạo Luật."
      );
    } finally {
      setCalendarBusy(false);
    }
  };

  const handleEnableNotifications = async () => {
    setStep4Note(null);
    if (typeof window === "undefined" || !("Notification" in window)) {
      setStep4Note("Trình duyệt hiện tại không hỗ trợ thông báo đẩy.");
      return;
    }
    try {
      const perm = await Notification.requestPermission();
      if (perm === "granted") {
        setNotifEnabled(true);
      } else {
        setStep4Note("Bạn có thể bật thông báo lại trong cài đặt trình duyệt.");
      }
    } catch {
      // ignore
    }
  };

  const handleFinish = async () => {
    setSaving(true);
    try {
      const parentPinHash =
        role === "parent" && /^\d{6}$/.test(parentPin6)
          ? await hashParentPin(parentPin6)
          : initialProfile?.parentPinHash;

      const profile: DisciplineProfile = {
        email: userEmail?.toLowerCase() || undefined,
        displayName: displayName.trim() || userDisplayName || undefined,
        primaryGoals,
        onboardingCompleted: true,
        tourCompleted: initialProfile?.tourCompleted ?? false,
        role,
        strictness,
        rewardMode,
        ...(parentPinHash ? { parentPinHash } : {}),
        blockedTargets: blockedTargets.length
          ? blockedTargets
          : [...DEFAULT_BLOCKED_TARGETS],
        updatedAt: new Date().toISOString(),
      };

      await onComplete(profile, role === "parent" ? parentPin6 : undefined);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-dvh w-full flex items-center justify-center p-4 relative z-20">
      <div className="w-full max-w-xl rounded-3xl bg-white/85 dark:bg-[#1E1A17]/80 backdrop-blur-2xl border border-white/85 dark:border-[#E5A93C]/20 shadow-2xl p-6 sm:p-8 space-y-6 text-[#3E2723] dark:text-[#F5EFE6]">
        {/* 4 Illuminated Progress Pill Bars */}
        <div className="flex items-center gap-2" aria-label={`Tiến độ ${step}/4`}>
          {[1, 2, 3, 4].map((s) => (
            <div
              key={s}
              className={`h-1.5 flex-1 rounded-full transition-all duration-500 ${
                s <= step
                  ? "bg-gradient-to-r from-[#E5A93C] to-[#F2C76E] shadow-[0_0_8px_rgba(229,169,60,0.45)]"
                  : "bg-black/10 dark:bg-white/12"
              }`}
            />
          ))}
        </div>

        {/* STEP 1: Chào hỏi & Mục tiêu */}
        {step === 1 && (
          <div className="space-y-5">
            <div className="space-y-2.5 text-center">
              <GlowingButterflyBadge />
              <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
                Chào mừng đến Thamie Kỷ Luật
              </h1>
              <p className="text-xs sm:text-sm font-bold text-[#6D4C41] dark:text-[#D2C5B8]">
                Thiết lập Két Sắt cá nhân chỉ trong 30 giây
              </p>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-extrabold text-[#6D4C41] dark:text-[#D2C5B8]">
                Tên muốn Giám thị gọi bạn
              </label>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Nhập tên của bạn..."
                className="w-full rounded-2xl border-2 border-black/10 dark:border-white/15 bg-white/85 dark:bg-black/25 px-4 py-3 text-sm font-extrabold"
              />
            </div>

            <div className="space-y-2">
              <p className="text-xs font-extrabold text-[#6D4C41] dark:text-[#D2C5B8]">
                Mục tiêu chính của bạn
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {GOAL_CHIPS.map((g) => {
                  const Icon = g.icon;
                  const active = primaryGoals.includes(g.id);
                  return (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => toggleGoal(g.id)}
                      className={`p-3 rounded-2xl border-2 text-left text-sm font-extrabold flex items-center gap-3 transition-all cursor-pointer ${
                        active
                          ? "bg-[#E5A93C]/20 border-[#E5A93C]"
                          : "bg-white/65 dark:bg-white/6 border-black/8 dark:border-white/12 hover:border-[#E5A93C]/50"
                      }`}
                    >
                      <span
                        className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${g.tint}`}
                      >
                        <Icon className="w-4 h-4" />
                      </span>
                      <span className="flex-1 min-w-0 truncate">{g.label}</span>
                      {active && (
                        <Check className="w-4 h-4 shrink-0 text-[#8A5A0A] dark:text-[#E5A93C]" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              onClick={() => setStep(2)}
              className="w-full py-3.5 rounded-2xl bg-[#E5A93C] text-[#3E2723] font-black text-sm sm:text-base border-b-4 border-[#B87D18] active:border-b-0 active:translate-y-1 transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>Tiếp tục</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* STEP 2: Chọn chế độ Kỷ luật */}
        {step === 2 && (
          <div className="space-y-5">
            <h1 className="text-xl sm:text-2xl font-black text-center">
              Chọn chế độ Kỷ luật
            </h1>

            <div className="grid grid-cols-3 gap-2.5">
              {[
                { id: "self" as const, title: "Tự kỷ luật", icon: User, tint: "bg-amber-500/18 text-[#9A6311] dark:text-[#FCE29F]" },
                { id: "parent" as const, title: "Bố mẹ quản con", icon: Users, tint: "bg-rose-500/18 text-[#B9525B] dark:text-[#F29AA2]" },
                { id: "group" as const, title: "Giám sát chéo", icon: UsersRound, tint: "bg-emerald-500/18 text-emerald-700 dark:text-emerald-300" },
              ].map((item) => {
                const Icon = item.icon;
                const active = role === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setRole(item.id);
                      setPinError(null);
                    }}
                    className={`p-3 rounded-2xl border-2 text-center flex flex-col items-center gap-2 transition-all cursor-pointer ${
                      active
                        ? "bg-[#E5A93C]/20 border-[#E5A93C]"
                        : "bg-white/65 dark:bg-white/6 border-black/8 dark:border-white/12"
                    }`}
                  >
                    <span className={`w-10 h-10 rounded-full flex items-center justify-center ${item.tint}`}>
                      <Icon className="w-5 h-5" />
                    </span>
                    <span className="text-xs font-black leading-tight">{item.title}</span>
                  </button>
                );
              })}
            </div>

            {role === "parent" && (
              <div className="p-3.5 rounded-2xl bg-white/75 dark:bg-white/8 border border-[#E5A93C]/60 space-y-2">
                <label className="text-xs font-extrabold flex items-center gap-1.5">
                  <KeyRound className="w-4 h-4 text-[#E5A93C]" />
                  Đặt mã PIN 6 số của bố mẹ
                </label>
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={6}
                  value={parentPin6}
                  onChange={(e) => {
                    setParentPin6(e.target.value.replace(/\D/g, "").slice(0, 6));
                    setPinError(null);
                  }}
                  placeholder="Nhập 6 chữ số"
                  className="w-full rounded-xl border border-black/15 dark:border-white/15 bg-white/90 dark:bg-black/30 px-3 py-2 text-center text-base font-mono font-black tracking-[0.35em]"
                />
                {pinError && (
                  <p className="text-xs font-bold text-[#B9525B] dark:text-[#F29AA2]">
                    {pinError}
                  </p>
                )}
              </div>
            )}

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setStrictness("strict")}
                className={`p-3.5 rounded-2xl border-2 text-left flex flex-col gap-2 cursor-pointer transition-all ${
                  strictness === "strict"
                    ? "bg-[#E5A93C]/20 border-[#E5A93C]"
                    : "bg-white/65 dark:bg-white/6 border-black/8 dark:border-white/12"
                }`}
              >
                <span className="w-9 h-9 rounded-full bg-amber-500/20 text-[#9A6311] dark:text-[#E5A93C] flex items-center justify-center">
                  <Shield className="w-4 h-4" />
                </span>
                <div>
                  <p className="text-sm font-black">Nghiêm khắc</p>
                  <p className="text-[11px] font-bold opacity-75">Cấm xóa, xong mới mở</p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setStrictness("hardcore")}
                className={`p-3.5 rounded-2xl border-2 text-left flex flex-col gap-2 cursor-pointer transition-all ${
                  strictness === "hardcore"
                    ? "bg-[#D9777F]/20 border-[#D9777F]"
                    : "bg-white/65 dark:bg-white/6 border-black/8 dark:border-white/12"
                }`}
              >
                <span className="w-9 h-9 rounded-full bg-rose-500/20 text-[#B9525B] dark:text-[#F29AA2] flex items-center justify-center">
                  <Flame className="w-4 h-4" />
                </span>
                <div>
                  <p className="text-sm font-black">Tử chiến</p>
                  <p className="text-[11px] font-bold opacity-75">Cấm xóa, cấm mở gấp</p>
                </div>
              </button>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="btn-3d btn-3d-soft px-4 py-3 text-sm"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleNextFromStep2}
                className="flex-1 py-3 rounded-2xl bg-[#E5A93C] text-[#3E2723] font-black text-sm sm:text-base border-b-4 border-[#B87D18] active:border-b-0 active:translate-y-1 transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>Tiếp tục</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* STEP 3: Luật thưởng & App khóa */}
        {step === 3 && (
          <div className="space-y-5">
            <div className="flex items-center justify-between gap-2">
              <h1 className="text-xl sm:text-2xl font-black">Luật thưởng & App khóa</h1>
              <button
                type="button"
                onClick={handleAiRecommend}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-extrabold bg-white/80 dark:bg-white/10 border border-[#E5A93C]/60 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#E5A93C]" />
                <span>Gợi ý</span>
              </button>
            </div>

            {aiTip && (
              <p className="text-xs font-bold text-[#6D4C41] dark:text-[#FCE29F] bg-amber-100/75 dark:bg-amber-400/15 px-3 py-2 rounded-xl">
                {aiTip}
              </p>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setRewardMode("per_task")}
                className={`p-3.5 rounded-2xl border-2 text-left flex items-center gap-3 cursor-pointer transition-all ${
                  rewardMode === "per_task"
                    ? "bg-[#E5A93C]/20 border-[#E5A93C]"
                    : "bg-white/65 dark:bg-white/6 border-black/8 dark:border-white/12"
                }`}
              >
                <span className="w-9 h-9 rounded-full bg-amber-500/20 text-[#9A6311] dark:text-[#E5A93C] flex items-center justify-center shrink-0">
                  <Gift className="w-4 h-4" />
                </span>
                <div>
                  <p className="text-sm font-black">Xong từng việc → Thưởng ngay</p>
                  <p className="text-[11px] font-bold opacity-75">Cộng phút vào Ví Thưởng</p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setRewardMode("all_done")}
                className={`p-3.5 rounded-2xl border-2 text-left flex items-center gap-3 cursor-pointer transition-all ${
                  rewardMode === "all_done"
                    ? "bg-[#D9777F]/20 border-[#D9777F]"
                    : "bg-white/65 dark:bg-white/6 border-black/8 dark:border-white/12"
                }`}
              >
                <span className="w-9 h-9 rounded-full bg-rose-500/20 text-[#B9525B] dark:text-[#F29AA2] flex items-center justify-center shrink-0">
                  <Lock className="w-4 h-4" />
                </span>
                <div>
                  <p className="text-sm font-black">Xong hết mới mở tất cả</p>
                  <p className="text-[11px] font-bold opacity-75">Hoàn thành 100% mở hết</p>
                </div>
              </button>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-extrabold text-[#6D4C41] dark:text-[#D2C5B8]">
                Chọn nhanh app muốn nhốt vào Két sắt:
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {QUICK_BLOCK_APPS.map((app) => {
                  const Icon = app.icon;
                  const active = blockedTargets.includes(app.domain);
                  return (
                    <button
                      key={app.domain}
                      type="button"
                      onClick={() => toggleBlockedApp(app.domain)}
                      className={`p-3 rounded-2xl border-2 flex flex-col items-center gap-1.5 transition-all cursor-pointer ${
                        active
                          ? "bg-[#D9777F]/18 border-[#D9777F]"
                          : "bg-white/65 dark:bg-white/6 border-black/8 dark:border-white/12 opacity-70"
                      }`}
                    >
                      <span className={`w-9 h-9 rounded-full flex items-center justify-center ${app.tint}`}>
                        <Icon className="w-4 h-4" />
                      </span>
                      <span className="text-xs font-black">{app.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="btn-3d btn-3d-soft px-4 py-3 text-sm"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setStep(4)}
                className="flex-1 py-3 rounded-2xl bg-[#E5A93C] text-[#3E2723] font-black text-sm sm:text-base border-b-4 border-[#B87D18] active:border-b-0 active:translate-y-1 transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>Tiếp tục</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* STEP 4: Kích hoạt tự động (1 chạm) */}
        {step === 4 && (
          <div className="space-y-5">
            <div className="text-center space-y-1">
              <h1 className="text-xl sm:text-2xl font-black">Kích hoạt tự động</h1>
              <p className="text-xs font-bold text-[#6D4C41] dark:text-[#D2C5B8]">
                Bật nhanh các quyền hỗ trợ (có thể bỏ qua và bật sau)
              </p>
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                disabled={calendarBusy}
                onClick={handleConnectCalendar}
                className={`w-full p-3.5 rounded-2xl border-2 flex items-center justify-between gap-3 cursor-pointer transition-all ${
                  calendarConnected
                    ? "bg-emerald-500/15 border-emerald-500/60"
                    : "bg-white/70 dark:bg-white/6 border-black/8 dark:border-white/12"
                }`}
              >
                <div className="flex items-center gap-3">
                  <span className="w-9 h-9 rounded-full bg-rose-500/18 text-[#B9525B] dark:text-[#F29AA2] flex items-center justify-center">
                    <Calendar className="w-4 h-4" />
                  </span>
                  <span className="text-sm font-black">Đồng bộ Google Lịch</span>
                </div>
                <span className="text-xs font-extrabold px-2.5 py-1 rounded-full bg-black/5 dark:bg-white/10">
                  {calendarBusy ? "Đang bật..." : calendarConnected ? "✓ Đã bật" : "Bật ngay"}
                </span>
              </button>

              <button
                type="button"
                onClick={handleEnableNotifications}
                className={`w-full p-3.5 rounded-2xl border-2 flex items-center justify-between gap-3 cursor-pointer transition-all ${
                  notifEnabled
                    ? "bg-emerald-500/15 border-emerald-500/60"
                    : "bg-white/70 dark:bg-white/6 border-black/8 dark:border-white/12"
                }`}
              >
                <div className="flex items-center gap-3">
                  <span className="w-9 h-9 rounded-full bg-amber-500/18 text-[#9A6311] dark:text-[#E5A93C] flex items-center justify-center">
                    <Bell className="w-4 h-4" />
                  </span>
                  <span className="text-sm font-black">Bật thông báo nhắc giờ</span>
                </div>
                <span className="text-xs font-extrabold px-2.5 py-1 rounded-full bg-black/5 dark:bg-white/10">
                  {notifEnabled ? "✓ Đã bật" : "Cho phép"}
                </span>
              </button>

              <a
                href="/api/v1/download-shield"
                download="thamie-ky-luat-shield.zip"
                className={`w-full p-3.5 rounded-2xl border-2 flex items-center justify-between gap-3 cursor-pointer transition-all ${
                  shieldInstalled
                    ? "bg-emerald-500/15 border-emerald-500/60"
                    : "bg-white/70 dark:bg-white/6 border-black/8 dark:border-white/12"
                }`}
              >
                <div className="flex items-center gap-3">
                  <span className="w-9 h-9 rounded-full bg-emerald-500/18 text-emerald-700 dark:text-emerald-300 flex items-center justify-center">
                    <ShieldCheck className="w-4 h-4" />
                  </span>
                  <span className="text-sm font-black">Tải Lá chắn trình duyệt (.zip)</span>
                </div>
                <span className="text-xs font-extrabold px-2.5 py-1 rounded-full bg-black/5 dark:bg-white/10">
                  {shieldInstalled ? "✓ Đã cài" : "Tải ngay"}
                </span>
              </a>
            </div>

            {step4Note && (
              <p className="text-xs font-bold text-center text-[#6D4C41] dark:text-[#D2C5B8]">
                {step4Note}
              </p>
            )}

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setStep(3)}
                className="btn-3d btn-3d-soft px-4 py-3 text-sm"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={handleFinish}
                className="flex-1 py-3.5 rounded-2xl bg-[#E5A93C] text-[#3E2723] font-black text-sm sm:text-base border-b-4 border-[#B87D18] active:border-b-0 active:translate-y-1 transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                {saving ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <span>Vào Két Sắt ngay</span>
                )}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
