"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  Cloud,
  CloudOff,
  Loader2,
  LogIn,
  LogOut,
  Mail,
  UserCircle2,
  X,
} from "lucide-react";
import type { User } from "firebase/auth";
import {
  isFirebaseConfigured,
  signInWithEmail,
  signInWithGooglePopup,
  signOutFirebase,
  signUpWithEmail,
} from "@/lib/firebase";

interface AuthMenuProps {
  user: User | null;
  cloudSyncing: boolean;
}

export function AuthMenu({ user, cloudSyncing }: AuthMenuProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [authTab, setAuthTab] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleGoogle = async () => {
    setErrorMsg(null);
    setLoading(true);
    try {
      await signInWithGooglePopup();
      setModalOpen(false);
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
      setModalOpen(false);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Email hoặc mật khẩu chưa hợp lệ. Vui lòng kiểm tra lại."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSignOut = async () => {
    await signOutFirebase();
  };

  return (
    <>
      {user ? (
        <div className="flex items-center gap-1.5">
          <div
            title={`Đang đồng bộ đám mây: ${user.email || user.displayName || user.uid}`}
            className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border-2 border-emerald-300 dark:border-emerald-700 text-xs font-extrabold text-emerald-900 dark:text-emerald-200 max-w-[160px]"
          >
            <Cloud
              className={`w-3.5 h-3.5 shrink-0 ${
                cloudSyncing ? "animate-pulse" : ""
              }`}
            />
            <span className="truncate">
              {user.displayName || user.email?.split("@")[0] || "Tài khoản"}
            </span>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            title="Đăng xuất khỏi Firebase"
            aria-label="Đăng xuất"
            className="btn-3d btn-3d-soft px-2.5 py-2 text-xs"
          >
            <LogOut className="w-4 h-4 text-rose-600 dark:text-rose-400" />
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => {
            setErrorMsg(null);
            setModalOpen(true);
          }}
          className="btn-3d btn-3d-gold px-2.5 sm:px-3 py-2 text-xs"
          title="Đăng nhập Google / Email để đồng bộ đám mây"
        >
          <LogIn className="w-4 h-4" />
          <span className="hidden sm:inline font-extrabold">Đăng nhập</span>
        </button>
      )}

      {/* Auth Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="thamie-card max-w-md w-full p-5 sm:p-6 bg-white dark:bg-[#281D18] space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-[#FDE293] text-[#4A2B18] flex items-center justify-center">
                  <UserCircle2 className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-black text-[#3A2418] dark:text-[#FDF5EC]">
                    Đăng nhập Thamie Kỷ Luật
                  </h3>
                  <p className="text-xs font-medium text-[#765442] dark:text-[#D4B8A6]">
                    Đồng bộ Két Sắt, Nhiệm vụ & Phiếu Report đa thiết bị qua Firestore
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Đóng"
                className="p-1.5 rounded-xl hover:bg-[#FFF4E8] dark:hover:bg-[#3A281E] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {!isFirebaseConfigured && (
              <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border-2 border-amber-300 dark:border-amber-700 text-xs space-y-1">
                <p className="font-black text-amber-950 dark:text-amber-200 flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  Chưa cấu hình Firebase trong <code>.env.local</code>
                </p>
                <p className="font-semibold text-amber-900/90 dark:text-amber-200/85">
                  Bạn vẫn có thể dùng đầy đủ mọi tính năng ở <strong>Chế độ Khách / Local</strong>. Để bật đăng nhập Google/Email & đồng bộ đám mây, hãy điền các biến{" "}
                  <code>NEXT_PUBLIC_FIREBASE_*</code> trong file <code>.env.local</code> rồi khởi động lại server.
                </p>
              </div>
            )}

            {/* Google Sign-In Button */}
            <button
              type="button"
              disabled={loading || !isFirebaseConfigured}
              onClick={handleGoogle}
              className="btn-3d btn-3d-soft w-full py-2.5 text-sm"
            >
              {loading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <span className="text-base">G</span>
              )}
              <span>Tiếp tục bằng Google</span>
            </button>

            <div className="flex items-center gap-2 text-[11px] font-bold text-[#9C7D6B]">
              <div className="h-px flex-1 bg-[#EBD5C3] dark:bg-[#4A352B]" />
              <span>hoặc Email / Mật khẩu</span>
              <div className="h-px flex-1 bg-[#EBD5C3] dark:bg-[#4A352B]" />
            </div>

            {/* Login / Register Toggle */}
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#FFF4E8] dark:bg-[#1F1612]">
              <button
                type="button"
                onClick={() => setAuthTab("login")}
                className={`py-1.5 rounded-lg text-xs font-extrabold cursor-pointer ${
                  authTab === "login"
                    ? "bg-white dark:bg-[#33251F] text-[#3A2418] dark:text-[#FDF5EC] shadow-xs"
                    : "text-[#765442] dark:text-[#D4B8A6]"
                }`}
              >
                Đăng nhập
              </button>
              <button
                type="button"
                onClick={() => setAuthTab("register")}
                className={`py-1.5 rounded-lg text-xs font-extrabold cursor-pointer ${
                  authTab === "register"
                    ? "bg-white dark:bg-[#33251F] text-[#3A2418] dark:text-[#FDF5EC] shadow-xs"
                    : "text-[#765442] dark:text-[#D4B8A6]"
                }`}
              >
                Tạo tài khoản mới
              </button>
            </div>

            <form onSubmit={handleEmailSubmit} className="space-y-2.5">
              <input
                type="email"
                required
                disabled={!isFirebaseConfigured || loading}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email của bạn..."
                className="w-full rounded-xl border-2 border-[#EBD5C3] dark:border-[#4A352B] bg-[#FFFBF7] dark:bg-[#1F1612] px-3.5 py-2.5 text-sm font-semibold text-[#3A2418] dark:text-[#FDF5EC]"
              />
              <input
                type="password"
                required
                minLength={6}
                disabled={!isFirebaseConfigured || loading}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Mật khẩu (tối thiểu 6 ký tự)..."
                className="w-full rounded-xl border-2 border-[#EBD5C3] dark:border-[#4A352B] bg-[#FFFBF7] dark:bg-[#1F1612] px-3.5 py-2.5 text-sm font-semibold text-[#3A2418] dark:text-[#FDF5EC]"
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
                <span>
                  {authTab === "login"
                    ? "Đăng nhập bằng Email"
                    : "Đăng ký tài khoản"}
                </span>
              </button>
            </form>

            {/* Guest / Local Mode Fallback */}
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="w-full py-2 rounded-xl text-xs font-extrabold text-[#765442] dark:text-[#D4B8A6] hover:bg-[#FFF5EA] dark:hover:bg-[#33251F] flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <CloudOff className="w-3.5 h-3.5" />
              <span>Tiếp tục dùng thử ở Chế độ Khách / Local (không cần đăng nhập)</span>
            </button>
          </div>
        </div>
      )}
    </>
  );
}
