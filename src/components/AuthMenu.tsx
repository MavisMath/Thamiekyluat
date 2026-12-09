"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Check,
  Cloud,
  CloudOff,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  LogIn,
  LogOut,
  Mail,
  ShieldCheck,
  Sparkles,
  SunMedium,
  UserCircle2,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import type { User } from "firebase/auth";
import { isAdminEmail } from "@/lib/admin";
import {
  isFirebaseConfigured,
  signInWithEmail,
  signInWithGooglePopup,
  signOutFirebase,
  signUpWithEmail,
} from "@/lib/firebase";
import { ModeratorPersona } from "@/types/discipline";
import { PERSONA_META } from "@/lib/mock-data";
import { SKY_LABELS, type SkyTimeOfDay } from "@/components/MeadowBackdrop";

interface AuthMenuProps {
  user: User | null;
  cloudSyncing: boolean;
  persona: ModeratorPersona;
  geminiApiKey: string;
  effectsEnabled: boolean;
  soundEnabled: boolean;
  mascotVisible: boolean;
  skyPreference: SkyTimeOfDay | "auto";
  onChangePersona: (p: ModeratorPersona) => void;
  onSaveGeminiKey: (key: string) => void;
  onToggleEffects: () => void;
  onToggleSound: () => void;
  onToggleMascot: () => void;
  onChangeSkyPreference: (sky: SkyTimeOfDay | "auto") => void;
}

const PERSONA_LIST: ModeratorPersona[] = [
  "STRICT_MAVIS",
  "FUNNY_COACH",
  "GENTLE_THAMIE",
];

const SKY_OPTIONS: (SkyTimeOfDay | "auto")[] = [
  "auto",
  "dawn",
  "noon",
  "sunset",
  "twilight",
  "night",
];

export function AuthMenu({
  user,
  cloudSyncing,
  persona,
  geminiApiKey,
  effectsEnabled,
  soundEnabled,
  mascotVisible,
  skyPreference,
  onChangePersona,
  onSaveGeminiKey,
  onToggleEffects,
  onToggleSound,
  onToggleMascot,
  onChangeSkyPreference,
}: AuthMenuProps) {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authTab, setAuthTab] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // BYOK Gemini API Key inline input
  const [keyDraft, setKeyDraft] = useState(geminiApiKey);
  const [showKey, setShowKey] = useState(false);
  const [keySaved, setKeySaved] = useState(false);

  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setKeyDraft(geminiApiKey);
  }, [geminiApiKey]);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    }
    if (dropdownOpen) {
      document.addEventListener("mousedown", handleOutside);
    }
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [dropdownOpen]);

  const handleGoogle = async () => {
    setErrorMsg(null);
    setLoading(true);
    try {
      await signInWithGooglePopup();
      setAuthModalOpen(false);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Không thể đăng nhập bằng Google. Vui lòng thử lại."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);
    try {
      if (authTab === "login") {
        await signInWithEmail(email.trim(), password);
      } else {
        await signUpWithEmail(email.trim(), password);
      }
      setEmail("");
      setPassword("");
      setAuthModalOpen(false);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Email hoặc mật khẩu chưa hợp lệ."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSaveKeyInline = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveGeminiKey(keyDraft.trim());
    setKeySaved(true);
    setTimeout(() => setKeySaved(false), 2000);
  };

  const initials = user
    ? (user.displayName || user.email || "U").slice(0, 1).toUpperCase()
    : null;
  const isAdmin = isAdminEmail(user?.email);

  return (
    <div ref={menuRef} className="relative">
      {/* Avatar Trigger Button */}
      <button
        type="button"
        onClick={() => setDropdownOpen((v) => !v)}
        aria-expanded={dropdownOpen}
        aria-label="Mở menu Tài khoản & Cài đặt"
        className="h-9 pl-1.5 pr-2.5 rounded-full btn-3d-soft inline-flex items-center gap-1.5 cursor-pointer"
      >
        <span
          className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-black ${
            user
              ? "bg-emerald-500 text-white"
              : "bg-gradient-to-br from-[#F8CF68] to-[#F28BA8] text-[#3A2418]"
          }`}
        >
          {initials || <UserCircle2 className="w-4 h-4" />}
        </span>
        <span className="hidden sm:inline text-xs font-bold text-[#2D241E] dark:text-[#F6F4EF] max-w-[90px] truncate">
          {user ? user.displayName || user.email?.split("@")[0] : "Cài đặt"}
        </span>
      </button>

      {/* Consolidated Glassmorphism Avatar Dropdown */}
      {dropdownOpen && (
        <div className="absolute right-0 mt-2.5 w-80 sm:w-88 rounded-2xl glass-strong p-3.5 z-50 space-y-3.5 max-h-[82vh] overflow-y-auto">
          {/* Section 1: Account / Cloud Sync */}
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-black/10 dark:border-white/10">
            <div className="min-w-0">
              <p className="text-xs font-black text-[#2D241E] dark:text-[#F6F4EF] truncate">
                {user
                  ? user.displayName || user.email
                  : "Chế độ Khách (Local)"}
              </p>
              <p className="text-[11px] font-semibold text-[#665448] dark:text-[#C8CEDB] flex items-center gap-1">
                {user ? (
                  <>
                    <Cloud className={`w-3 h-3 text-emerald-500 ${cloudSyncing ? "animate-pulse" : ""}`} />
                    <span>{cloudSyncing ? "Đang đồng bộ..." : "Đã đồng bộ Firestore"}</span>
                  </>
                ) : (
                  <>
                    <CloudOff className="w-3 h-3" />
                    <span>Đăng nhập để đồng bộ đa thiết bị</span>
                  </>
                )}
              </p>
            </div>
            {user ? (
              <button
                type="button"
                onClick={async () => {
                  await signOutFirebase();
                  setDropdownOpen(false);
                }}
                className="btn-3d btn-3d-soft px-2.5 py-1.5 text-xs text-rose-600 dark:text-rose-300"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Thoát</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setDropdownOpen(false);
                  setErrorMsg(null);
                  setAuthModalOpen(true);
                }}
                className="btn-3d btn-3d-gold px-3 py-1.5 text-xs"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Đăng nhập</span>
              </button>
            )}
          </div>

          {/* Admin-only shortcut — ẨN HOÀN TOÀN với khách và user thường */}
          {isAdmin && (
            <Link
              href="/admin"
              onClick={() => setDropdownOpen(false)}
              className="btn-3d btn-3d-caramel w-full py-2 text-xs"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>Bảng Quản Trị (Admin)</span>
            </Link>
          )}

          {/* Section 2: Giọng điệu Giám thị AI */}
          <div className="space-y-1.5">
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#665448] dark:text-[#C8CEDB]">
              Giọng điệu Giám thị AI
            </p>
            <div className="grid grid-cols-3 gap-1.5">
              {PERSONA_LIST.map((pId) => {
                const meta = PERSONA_META[pId];
                const active = persona === pId;
                return (
                  <button
                    key={pId}
                    type="button"
                    onClick={() => onChangePersona(pId)}
                    className={`px-2 py-2 rounded-xl text-[11px] font-bold border text-center transition-all cursor-pointer ${
                      active
                        ? "bg-amber-200/80 dark:bg-amber-400/25 border-amber-400 text-[#2D241E] dark:text-[#FFF8E6]"
                        : "bg-white/55 dark:bg-white/5 border-black/10 dark:border-white/10 text-[#5C4A3F] dark:text-[#D5DCE8]"
                    }`}
                  >
                    <span className="block text-sm mb-0.5">{meta.emoji}</span>
                    <span className="truncate block">{meta.shortName}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Section 3: Khung giờ bầu trời (5 khung giờ tĩnh) */}
          <div className="space-y-1.5">
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#665448] dark:text-[#C8CEDB] flex items-center gap-1">
              <SunMedium className="w-3.5 h-3.5" />
              Nền bầu trời (Tĩnh camera)
            </p>
            <div className="grid grid-cols-3 gap-1.5">
              {SKY_OPTIONS.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => onChangeSkyPreference(opt)}
                  className={`px-2 py-1.5 rounded-xl text-[11px] font-bold border transition-all cursor-pointer ${
                    skyPreference === opt
                      ? "bg-sky-200/80 dark:bg-sky-400/25 border-sky-400 text-[#1F2A38] dark:text-white"
                      : "bg-white/55 dark:bg-white/5 border-black/10 dark:border-white/10 text-[#5C4A3F] dark:text-[#D5DCE8]"
                  }`}
                >
                  {SKY_LABELS[opt]}
                </button>
              ))}
            </div>
          </div>

          {/* Section 4: Công tắc nhanh (Hiệu ứng, Âm thanh, Bé Bướm) */}
          <div className="space-y-1.5">
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#665448] dark:text-[#C8CEDB]">
              Tùy chỉnh nhanh
            </p>
            <div className="space-y-1.5">
              <button
                type="button"
                onClick={onToggleEffects}
                className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-white/55 dark:bg-white/5 hover:bg-white/80 dark:hover:bg-white/10 text-xs font-bold cursor-pointer"
              >
                <span className="inline-flex items-center gap-2">
                  <Sparkles className="w-3.5 h-3.5 text-pink-500" />
                  Hiệu ứng hạt sáng / cánh hoa
                </span>
                <span className={effectsEnabled ? "text-emerald-600 dark:text-emerald-400" : "opacity-55"}>
                  {effectsEnabled ? "Bật" : "Tắt"}
                </span>
              </button>

              <button
                type="button"
                onClick={onToggleSound}
                className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-white/55 dark:bg-white/5 hover:bg-white/80 dark:hover:bg-white/10 text-xs font-bold cursor-pointer"
              >
                <span className="inline-flex items-center gap-2">
                  {soundEnabled ? (
                    <Volume2 className="w-3.5 h-3.5 text-amber-500" />
                  ) : (
                    <VolumeX className="w-3.5 h-3.5 opacity-60" />
                  )}
                  Âm thanh Duolingo (Web Audio)
                </span>
                <span className={soundEnabled ? "text-emerald-600 dark:text-emerald-400" : "opacity-55"}>
                  {soundEnabled ? "Bật" : "Tắt"}
                </span>
              </button>

              <button
                type="button"
                onClick={onToggleMascot}
                className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-white/55 dark:bg-white/5 hover:bg-white/80 dark:hover:bg-white/10 text-xs font-bold cursor-pointer"
              >
                <span className="inline-flex items-center gap-2">
                  <span>🦋</span>
                  Bé Bướm Trợ Lý
                </span>
                <span className={mascotVisible ? "text-emerald-600 dark:text-emerald-400" : "opacity-55"}>
                  {mascotVisible ? "Hiện" : "Ẩn"}
                </span>
              </button>
            </div>
          </div>

          {/* Section 5: BYOK Gemini API Key */}
          <form onSubmit={handleSaveKeyInline} className="space-y-1.5 pt-2 border-t border-black/10 dark:border-white/10">
            <label className="text-[11px] font-extrabold uppercase tracking-wider text-[#665448] dark:text-[#C8CEDB] flex items-center gap-1">
              <KeyRound className="w-3.5 h-3.5" />
              Gemini API Key riêng (BYOK)
            </label>
            <div className="flex gap-1.5">
              <div className="relative flex-1">
                <input
                  type={showKey ? "text" : "password"}
                  value={keyDraft}
                  onChange={(e) => setKeyDraft(e.target.value)}
                  placeholder="Dán AIzaSy... hoặc để trống"
                  className="w-full rounded-xl border border-black/15 dark:border-white/15 bg-white/80 dark:bg-black/25 pl-2.5 pr-8 py-1.5 text-xs font-mono"
                />
                <button
                  type="button"
                  onClick={() => setShowKey((v) => !v)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 opacity-60 hover:opacity-100 cursor-pointer"
                >
                  {showKey ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
              </div>
              <button
                type="submit"
                className="btn-3d btn-3d-caramel px-3 py-1.5 text-xs shrink-0"
              >
                {keySaved ? <Check className="w-3.5 h-3.5" /> : "Lưu"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Firebase Auth Modal */}
      {authModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="glass-strong rounded-3xl max-w-md w-full p-5 sm:p-6 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-base sm:text-lg font-black text-[#2D241E] dark:text-[#F6F4EF]">
                  Đăng nhập Thamie Kỷ Luật
                </h3>
                <p className="text-xs font-medium text-[#665448] dark:text-[#C8CEDB]">
                  Đồng bộ Két Sắt & Phiếu Report qua Cloud Firestore
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAuthModalOpen(false)}
                aria-label="Đóng"
                className="p-1.5 rounded-xl hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {!isFirebaseConfigured && (
              <div className="p-3 rounded-2xl bg-amber-50/90 dark:bg-amber-950/50 border border-amber-300 text-xs font-semibold text-amber-950 dark:text-amber-200 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  Chưa đủ biến <code>NEXT_PUBLIC_FIREBASE_*</code> trong <code>.env.local</code>. Bạn vẫn có thể dùng đầy đủ tính năng ở Chế độ Khách.
                </span>
              </div>
            )}

            <button
              type="button"
              disabled={loading || !isFirebaseConfigured}
              onClick={handleGoogle}
              className="btn-3d btn-3d-soft w-full py-2.5 text-sm"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <span>G</span>}
              <span>Tiếp tục bằng Google</span>
            </button>

            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-black/5 dark:bg-white/10">
              <button
                type="button"
                onClick={() => setAuthTab("login")}
                className={`py-1.5 rounded-lg text-xs font-extrabold cursor-pointer ${
                  authTab === "login"
                    ? "bg-white dark:bg-white/15 shadow-xs"
                    : "opacity-70"
                }`}
              >
                Đăng nhập
              </button>
              <button
                type="button"
                onClick={() => setAuthTab("register")}
                className={`py-1.5 rounded-lg text-xs font-extrabold cursor-pointer ${
                  authTab === "register"
                    ? "bg-white dark:bg-white/15 shadow-xs"
                    : "opacity-70"
                }`}
              >
                Tạo tài khoản
              </button>
            </div>

            <form onSubmit={handleEmailSubmit} className="space-y-2.5">
              <input
                type="email"
                required
                disabled={!isFirebaseConfigured || loading}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email..."
                className="w-full rounded-xl border border-black/15 dark:border-white/15 bg-white/80 dark:bg-black/25 px-3.5 py-2.5 text-sm font-semibold"
              />
              <input
                type="password"
                required
                minLength={6}
                disabled={!isFirebaseConfigured || loading}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Mật khẩu (≥ 6 ký tự)..."
                className="w-full rounded-xl border border-black/15 dark:border-white/15 bg-white/80 dark:bg-black/25 px-3.5 py-2.5 text-sm font-semibold"
              />
              {errorMsg && (
                <p className="text-xs font-bold text-rose-600 dark:text-rose-400">
                  {errorMsg}
                </p>
              )}
              <button
                type="submit"
                disabled={loading || !isFirebaseConfigured}
                className="btn-3d btn-3d-caramel w-full py-2.5 text-sm"
              >
                <Mail className="w-4 h-4" />
                <span>{authTab === "login" ? "Đăng nhập" : "Đăng ký"}</span>
              </button>
            </form>

            <button
              type="button"
              onClick={() => setAuthModalOpen(false)}
              className="w-full py-2 rounded-xl text-xs font-bold opacity-75 hover:opacity-100 cursor-pointer"
            >
              Tiếp tục với Chế độ Khách / Local
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
