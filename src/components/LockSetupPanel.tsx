"use client";

import React, { useEffect, useState } from "react";
import {
  CheckCircle2,
  Download,
  Globe,
  KeyRound,
  Laptop,
  Lock,
  Plus,
  Shield,
  Smartphone,
  X,
} from "lucide-react";
import { hashParentPin } from "@/lib/firebase";
import type { DisciplineProfile } from "@/types/discipline";

interface LockSetupPanelProps {
  blockedTargets: string[];
  isVaultLocked: boolean;
  profile: DisciplineProfile | null;
  fallbackParentPin: string;
  onUpdateBlockedTargets: (nextTargets: string[]) => void;
}

const POPULAR_TARGETS = [
  { domain: "facebook.com", name: "Facebook", emoji: "📘" },
  { domain: "tiktok.com", name: "TikTok", emoji: "🎵" },
  { domain: "youtube.com", name: "YouTube", emoji: "▶️" },
  { domain: "instagram.com", name: "Instagram", emoji: "📸" },
  { domain: "threads.net", name: "Threads", emoji: "🧵" },
  { domain: "shopee.vn", name: "Shopee", emoji: "🛍️" },
  { domain: "netflix.com", name: "Netflix", emoji: "🎬" },
  { domain: "poki.com", name: "Game / Web", emoji: "🎮" },
];

type DeviceKind = "desktop" | "ios" | "android";

export function LockSetupPanel({
  blockedTargets,
  isVaultLocked,
  profile,
  fallbackParentPin,
  onUpdateBlockedTargets,
}: LockSetupPanelProps) {
  const [deviceKind, setDeviceKind] = useState<DeviceKind>("desktop");
  const [extensionActive, setExtensionActive] = useState(false);

  // Add custom web modal
  const [showAddWeb, setShowAddWeb] = useState(false);
  const [customDomain, setCustomDomain] = useState("");

  const [iosShortcutMsg, setIosShortcutMsg] = useState(false);

  // Lock enforcement feedback & Parent 6-digit PIN modal to turn OFF while LOCKED
  const [lockNotice, setLockNotice] = useState<string | null>(null);
  const [pendingUnlockTarget, setPendingUnlockTarget] = useState<string | null>(null);
  const [pinInput, setPinInput] = useState("");
  const [pinError, setPinError] = useState<string | null>(null);

  // Hydration-safe User-Agent & Chrome Extension real-time bridge detection
  useEffect(() => {
    const ua = navigator.userAgent || "";
    if (/iPhone|iPad|iPod/i.test(ua)) {
      setDeviceKind("ios");
    } else if (/Android/i.test(ua)) {
      setDeviceKind("android");
    } else {
      setDeviceKind("desktop");
    }

    const win = window as unknown as { __THAMIE_SHIELD_ACTIVE__?: boolean };
    if (
      win.__THAMIE_SHIELD_ACTIVE__ ||
      document.documentElement.dataset.thamieShieldInstalled === "true"
    ) {
      setExtensionActive(true);
    }

    const onPong = () => setExtensionActive(true);
    window.addEventListener("thamie-shield-pong", onPong);
    window.dispatchEvent(new CustomEvent("thamie-shield-ping"));

    return () => window.removeEventListener("thamie-shield-pong", onPong);
  }, []);

  const isParentRole = profile?.role === "parent";

  const customTargets = blockedTargets.filter(
    (d) => !POPULAR_TARGETS.some((p) => p.domain === d)
  );

  const handleToggleTarget = (domain: string) => {
    setLockNotice(null);
    const currentlyBlocked = blockedTargets.includes(domain);

    if (!currentlyBlocked) {
      // Turning ON a lock is always allowed!
      onUpdateBlockedTargets([...blockedTargets, domain]);
      return;
    }

    // Turning OFF a lock while Vault is LOCKED -> forbidden unless Parent PIN!
    if (isVaultLocked) {
      if (isParentRole) {
        setPendingUnlockTarget(domain);
        setPinInput("");
        setPinError(null);
      } else {
        setLockNotice("Hoàn thành giao ước để gỡ app đang khóa!");
      }
      return;
    }

    onUpdateBlockedTargets(blockedTargets.filter((d) => d !== domain));
  };

  const handleVerifyParentPinForUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinError(null);
    if (!/^\d{6}$/.test(pinInput)) {
      setPinError("Nhập đủ 6 chữ số mã PIN bố mẹ.");
      return;
    }
    let ok = false;
    if (profile?.parentPinHash) {
      ok = (await hashParentPin(pinInput)) === profile.parentPinHash;
    } else if (pinInput.startsWith(fallbackParentPin)) {
      ok = true;
    }

    if (!ok) {
      setPinError("Mã PIN 6 số chưa đúng!");
      return;
    }

    if (pendingUnlockTarget) {
      onUpdateBlockedTargets(
        blockedTargets.filter((d) => d !== pendingUnlockTarget)
      );
    }
    setPendingUnlockTarget(null);
  };

  const handleAddCustomDomain = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = customDomain
      .trim()
      .toLowerCase()
      .replace(/^https?:\/\//, "")
      .replace(/^www\./, "")
      .split("/")[0];
    if (!clean) return;
    if (!blockedTargets.includes(clean)) {
      onUpdateBlockedTargets([...blockedTargets, clean]);
    }
    setCustomDomain("");
    setShowAddWeb(false);
  };

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      {/* KHỐI 1: CHỌN APP & WEB MUỐN NHỐT VÀO KÉT SẮT */}
      <section className="thamie-card p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base sm:text-lg font-black text-[#3E2723] dark:text-[#F5EFE6] flex items-center gap-2">
            <Lock className="w-4 h-4 text-[#D9777F]" />
            App & Web bị nhốt vào Két
          </h2>
          <span className="text-xs font-extrabold text-[#6D4C41] dark:text-[#D2C5B8]">
            Đang khóa {blockedTargets.length}
          </span>
        </div>

        {lockNotice && (
          <p className="text-xs font-extrabold text-[#B9525B] dark:text-[#F29AA2] bg-[#D9777F]/15 px-3 py-2 rounded-xl">
            🔒 {lockNotice}
          </p>
        )}

        {/* Square Grid: 3 cols on mobile, 4 cols on PC */}
        <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
          {POPULAR_TARGETS.map((item) => {
            const active = blockedTargets.includes(item.domain);
            return (
              <button
                key={item.domain}
                type="button"
                onClick={() => handleToggleTarget(item.domain)}
                className={`relative aspect-square rounded-2xl border-2 p-2.5 flex flex-col items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  active
                    ? "bg-[#D9777F]/18 border-[#D9777F] text-[#3E2723] dark:text-[#F5EFE6] shadow-xs"
                    : "bg-white/60 dark:bg-white/6 border-white/80 dark:border-white/10 opacity-70 hover:opacity-100"
                }`}
              >
                {active && (
                  <span className="absolute top-2 right-2 w-4 h-4 rounded-full bg-[#D9777F] text-white flex items-center justify-center">
                    <Lock className="w-2.5 h-2.5" />
                  </span>
                )}
                <span className="text-2xl sm:text-3xl">{item.emoji}</span>
                <span className="text-xs font-black truncate max-w-full">
                  {item.name}
                </span>
              </button>
            );
          })}

          {/* Custom Domains */}
          {customTargets.map((domain) => (
            <button
              key={domain}
              type="button"
              onClick={() => handleToggleTarget(domain)}
              className="relative aspect-square rounded-2xl border-2 p-2.5 flex flex-col items-center justify-center gap-1.5 bg-[#D9777F]/18 border-[#D9777F] text-[#3E2723] dark:text-[#F5EFE6] cursor-pointer"
            >
              <span className="absolute top-2 right-2 w-4 h-4 rounded-full bg-[#D9777F] text-white flex items-center justify-center">
                <Lock className="w-2.5 h-2.5" />
              </span>
              <Globe className="w-6 h-6 text-[#8D5434] dark:text-[#E5A93C]" />
              <span className="text-[11px] font-black truncate max-w-full">
                {domain}
              </span>
            </button>
          ))}

          {/* + Thêm web khác */}
          <button
            type="button"
            onClick={() => setShowAddWeb(true)}
            className="aspect-square rounded-2xl border-2 border-dashed border-black/20 dark:border-white/25 bg-white/45 dark:bg-white/5 hover:border-[#E5A93C] p-2.5 flex flex-col items-center justify-center gap-1.5 text-[#6D4C41] dark:text-[#D2C5B8] cursor-pointer"
          >
            <Plus className="w-6 h-6" />
            <span className="text-[11px] font-extrabold text-center leading-tight">
              Thêm web khác
            </span>
          </button>
        </div>
      </section>

      {/* KHỐI 2: CÀI LÁ CHẮN BẢO VỆ CHO THIẾT BỊ (Tự nhận diện Máy tính / iOS / Android) */}
      <section className="thamie-card p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base sm:text-lg font-black text-[#3E2723] dark:text-[#F5EFE6] flex items-center gap-2">
            <Shield className="w-4 h-4 text-[#E5A93C]" />
            Lá chắn cho thiết bị này
          </h2>

          {deviceKind === "desktop" && (
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-extrabold ${
                extensionActive
                  ? "bg-emerald-500/18 text-emerald-800 dark:text-emerald-200"
                  : "bg-amber-400/20 text-[#8A5A0A] dark:text-[#FCE29F]"
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  extensionActive ? "bg-emerald-500" : "bg-amber-500"
                }`}
              />
              {extensionActive ? "Đã kích hoạt Lá chắn" : "Chưa cài Lá chắn"}
            </span>
          )}
        </div>

        {/* Auto-detected Desktop Card */}
        {deviceKind === "desktop" && (
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-[#E5A93C]/22 text-[#8A5A0A] dark:text-[#FCE29F] flex items-center justify-center shrink-0">
                <Laptop className="w-6 h-6" />
              </div>
              <div>
                <p className="text-sm font-black text-[#3E2723] dark:text-[#F5EFE6]">
                  Lá chắn Trình duyệt (Chrome / Edge)
                </p>
                <p className="text-xs font-semibold text-[#6D4C41] dark:text-[#D2C5B8]">
                  Tự động đồng bộ tài khoản, không cần nhập mã.
                </p>
              </div>
            </div>

            <a
              href="/api/v1/download-shield"
              download="thamie-ky-luat-shield.zip"
              className="w-full py-3.5 rounded-2xl bg-[#E5A93C] text-[#3E2723] font-black text-sm sm:text-base border-b-4 border-[#B87D18] active:border-b-0 active:translate-y-1 transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>
                {extensionActive
                  ? "Tải lại gói Lá chắn (.zip)"
                  : "Tải Lá chắn Trình duyệt (.zip)"}
              </span>
            </a>
          </div>
        )}

        {/* Auto-detected iOS Card (1-tap Shortcut, zero JSON!) */}
        {deviceKind === "ios" && (
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-[#E5A93C]/22 text-[#8A5A0A] dark:text-[#FCE29F] flex items-center justify-center shrink-0">
                <Smartphone className="w-6 h-6" />
              </div>
              <div>
                <p className="text-sm font-black text-[#3E2723] dark:text-[#F5EFE6]">
                  Phím tắt Lá Chắn cho iPhone
                </p>
                <p className="text-xs font-semibold text-[#6D4C41] dark:text-[#D2C5B8]">
                  Tự động khóa app giải trí khi Két đang khóa.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setIosShortcutMsg(true)}
              className="btn-3d btn-3d-gold w-full py-3 text-sm sm:text-base"
            >
              <Download className="w-4 h-4" />
              <span>Cài Phím tắt Lá Chắn 1 chạm</span>
            </button>

            {iosShortcutMsg && (
              <p className="text-xs font-bold text-emerald-700 dark:text-emerald-300 text-center">
                ✓ Mở app Phím tắt (Shortcuts) → Tự động hóa → chọn ứng dụng cần khóa để bật Lá chắn!
              </p>
            )}
          </div>
        )}

        {/* Auto-detected Android Card */}
        {deviceKind === "android" && (
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-[#E5A93C]/22 text-[#8A5A0A] dark:text-[#FCE29F] flex items-center justify-center shrink-0">
                <Smartphone className="w-6 h-6" />
              </div>
              <div>
                <p className="text-sm font-black text-[#3E2723] dark:text-[#F5EFE6]">
                  Thamie Shield cho Android
                </p>
                <p className="text-xs font-semibold text-[#6D4C41] dark:text-[#D2C5B8]">
                  Bản Shield APK chính thức đang hoàn thiện.
                </p>
              </div>
            </div>

            <button
              type="button"
              disabled
              className="btn-3d btn-3d-soft w-full py-3 text-sm"
            >
              <Download className="w-4 h-4" />
              <span>Tải Thamie Shield APK (Sắp ra mắt)</span>
            </button>
          </div>
        )}
      </section>

      {/* MODAL 1: THÊM WEB KHÁC */}
      {showAddWeb && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white/95 dark:bg-[#24201C]/95 backdrop-blur-2xl rounded-3xl border border-white/80 dark:border-[#F5EFE6]/15 shadow-2xl max-w-sm w-full p-5 space-y-4 text-[#3E2723] dark:text-[#F5EFE6]">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black">Thêm web cần khóa</h3>
              <button
                type="button"
                onClick={() => setShowAddWeb(false)}
                className="p-1 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleAddCustomDomain} className="space-y-3">
              <input
                type="text"
                autoFocus
                required
                value={customDomain}
                onChange={(e) => setCustomDomain(e.target.value)}
                placeholder="VD: x.com, twitch.tv..."
                className="w-full rounded-xl border border-black/15 dark:border-white/15 bg-white/90 dark:bg-black/30 px-3.5 py-2.5 text-sm font-bold"
              />
              <button type="submit" className="btn-3d btn-3d-gold w-full py-2.5 text-sm">
                Nhốt vào Két Sắt
              </button>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: PHỤ HUYNH NHẬP PIN 6 SỐ ĐỂ TẮT KHÓA KHI KÉT ĐANG KHÓA */}
      {pendingUnlockTarget && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white/95 dark:bg-[#24201C]/95 backdrop-blur-2xl rounded-3xl border border-white/80 dark:border-[#F5EFE6]/15 shadow-2xl max-w-sm w-full p-5 space-y-4 text-[#3E2723] dark:text-[#F5EFE6]">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black flex items-center gap-1.5">
                <KeyRound className="w-4 h-4 text-[#E5A93C]" />
                Nhập PIN 6 số để gỡ khóa {pendingUnlockTarget}
              </h3>
              <button
                type="button"
                onClick={() => setPendingUnlockTarget(null)}
                className="p-1 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleVerifyParentPinForUnlock} className="space-y-3">
              <input
                type="password"
                inputMode="numeric"
                maxLength={6}
                autoFocus
                value={pinInput}
                onChange={(e) =>
                  setPinInput(e.target.value.replace(/\D/g, "").slice(0, 6))
                }
                placeholder="Nhập 6 chữ số..."
                className="w-full rounded-xl border border-black/15 dark:border-white/15 bg-white/90 dark:bg-black/30 px-3 py-2.5 text-center text-lg font-mono font-black tracking-[0.3em]"
              />
              {pinError && (
                <p className="text-xs font-bold text-rose-600">{pinError}</p>
              )}
              <button type="submit" className="btn-3d btn-3d-gold w-full py-2.5 text-xs">
                Xác nhận gỡ khóa
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
