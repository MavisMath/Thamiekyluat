"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  Check,
  CheckCircle2,
  Code2,
  Copy,
  Crown,
  Flame,
  Loader2,
  Lock,
  Megaphone,
  Play,
  RefreshCw,
  Save,
  Search,
  Sparkles,
  Terminal,
  Unlock,
  Users,
} from "lucide-react";
import {
  fetchAllUsersForAdmin,
  isFirebaseConfigured,
  loadSystemBroadcast,
  saveSystemBroadcast,
  updateUserAdminSettings,
  type CloudUserVaultData,
  type SystemBroadcastConfig,
} from "@/lib/firebase";

interface AdminPanelProps {
  adminEmail: string;
}

export function AdminPanel({ adminEmail }: AdminPanelProps) {
  const [users, setUsers] = useState<CloudUserVaultData[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [savingUid, setSavingUid] = useState<string | null>(null);
  const [limitDrafts, setLimitDrafts] = useState<Record<string, number>>({});

  // System Broadcast Banner state (`system_config/global`)
  const [broadcast, setBroadcast] = useState<SystemBroadcastConfig>({
    enabled: false,
    message: "",
    tone: "info",
  });
  const [savingBroadcast, setSavingBroadcast] = useState(false);
  const [broadcastSaved, setBroadcastSaved] = useState(false);

  // Technical Debug & API Bridge (moved here exclusively for Admin)
  const [debugEmail, setDebugEmail] = useState(adminEmail);
  const [debugOrigin, setDebugOrigin] = useState("https://thamiekyluat.vercel.app");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [testingApi, setTestingApi] = useState(false);
  const [apiTestResult, setApiTestResult] = useState<{
    deviceText?: string;
    shieldJson?: string;
    error?: string;
  } | null>(null);

  // Universal Webhook / Deep Link generator
  const [whSource, setWhSource] = useState("Thamie Study");
  const [whTitle, setWhTitle] = useState("Hoàn thành 1 bài học trên Thamie Study");
  const [whTaskId, setWhTaskId] = useState("study-lesson-01");
  const [whReturnUrl, setWhReturnUrl] = useState("https://mavisstudy.vercel.app");
  const [whRewardMinutes, setWhRewardMinutes] = useState(15);

  useEffect(() => {
    if (typeof window !== "undefined") {
      setDebugOrigin(window.location.origin);
    }
  }, []);

  const copyDebugText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // ignore
    }
  };

  const normalizedDebugEmail = (debugEmail || adminEmail).trim().toLowerCase();
  const shieldStateUrl = `${debugOrigin}/api/v1/shield-state?email=${encodeURIComponent(
    normalizedDebugEmail
  )}`;
  const deviceStatusUrl = `${debugOrigin}/api/v1/device-status?email=${encodeURIComponent(
    normalizedDebugEmail
  )}&format=text`;
  const deepLinkUrl = `${debugOrigin}/connect?source=${encodeURIComponent(
    whSource
  )}&taskId=${encodeURIComponent(whTaskId)}&title=${encodeURIComponent(
    whTitle
  )}&returnUrl=${encodeURIComponent(whReturnUrl)}&rewardMinutes=${whRewardMinutes}`;
  const webhookSnippet = `await fetch("${debugOrigin}/api/v1/ecosystem/complete", {\n  method: "POST",\n  headers: {\n    "Content-Type": "application/json",\n    "x-ecosystem-secret": process.env.ECOSYSTEM_SECRET\n  },\n  body: JSON.stringify({\n    email: "${normalizedDebugEmail}",\n    source: "${whSource}",\n    taskId: "${whTaskId}",\n    rewardMinutes: ${whRewardMinutes}\n  })\n});`;

  const handleTestApis = async () => {
    setTestingApi(true);
    setApiTestResult(null);
    try {
      const [textRes, jsonRes] = await Promise.all([
        fetch(
          `/api/v1/device-status?email=${encodeURIComponent(
            normalizedDebugEmail
          )}&format=text`,
          { cache: "no-store" }
        ),
        fetch(
          `/api/v1/shield-state?email=${encodeURIComponent(normalizedDebugEmail)}`,
          { cache: "no-store" }
        ),
      ]);
      const deviceText = await textRes.text();
      const shieldData = await jsonRes.json();
      setApiTestResult({
        deviceText,
        shieldJson: JSON.stringify(shieldData, null, 2),
      });
    } catch (err) {
      setApiTestResult({
        error: err instanceof Error ? err.message : "Lỗi gọi API kiểm tra.",
      });
    } finally {
      setTestingApi(false);
    }
  };

  const loadData = useCallback(async () => {
    setLoadingUsers(true);
    setLoadError(null);
    try {
      const [fetchedUsers, fetchedBroadcast] = await Promise.all([
        fetchAllUsersForAdmin(),
        loadSystemBroadcast(),
      ]);
      setUsers(fetchedUsers);
      const drafts: Record<string, number> = {};
      for (const u of fetchedUsers) {
        drafts[u.uid] =
          typeof u.dailyAiLimit === "number"
            ? u.dailyAiLimit
            : u.plan === "pro"
            ? 999
            : 20;
      }
      setLimitDrafts(drafts);

      if (fetchedBroadcast) {
        setBroadcast(fetchedBroadcast);
      }
    } catch (err) {
      setLoadError(
        err instanceof Error
          ? err.message
          : "Không thể đọc dữ liệu Firestore. Hãy kiểm tra lại firestore.rules và cấu hình Firebase."
      );
    } finally {
      setLoadingUsers(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // KPI Metrics computed from live Firestore `users` collection
  const kpis = useMemo(() => {
    const todayPrefix = new Date().toISOString().slice(0, 10);
    const totalUsers = users.length;
    const activeToday = users.filter(
      (u) => typeof u.updatedAt === "string" && u.updatedAt.startsWith(todayPrefix)
    ).length;

    let totalApprovedCommitments = 0;
    let totalEmergencyUnlocks = 0;

    for (const u of users) {
      if (Array.isArray(u.commitments)) {
        totalApprovedCommitments += u.commitments.filter(
          (c) => c.status === "COMPLETED"
        ).length;
      }
      if (Array.isArray(u.emergencyLogs)) {
        totalEmergencyUnlocks += u.emergencyLogs.length;
      }
    }

    return {
      totalUsers,
      activeToday,
      totalApprovedCommitments,
      totalEmergencyUnlocks,
    };
  }, [users]);

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        (u.email || "").toLowerCase().includes(q) ||
        (u.displayName || "").toLowerCase().includes(q) ||
        u.uid.toLowerCase().includes(q)
    );
  }, [users, searchQuery]);

  const handleTogglePlan = async (userRow: CloudUserVaultData) => {
    const nextPlan = userRow.plan === "pro" ? "free" : "pro";
    const nextLimit = nextPlan === "pro" ? 999 : 20;
    setSavingUid(userRow.uid);
    try {
      await updateUserAdminSettings(userRow.uid, {
        plan: nextPlan,
        dailyAiLimit: nextLimit,
      });
      setUsers((prev) =>
        prev.map((u) =>
          u.uid === userRow.uid
            ? { ...u, plan: nextPlan, dailyAiLimit: nextLimit }
            : u
        )
      );
      setLimitDrafts((prev) => ({ ...prev, [userRow.uid]: nextLimit }));
    } finally {
      setSavingUid(null);
    }
  };

  const handleSaveUserLimit = async (uid: string) => {
    const limit = Math.max(0, Math.min(9999, Number(limitDrafts[uid] ?? 20)));
    setSavingUid(uid);
    try {
      await updateUserAdminSettings(uid, { dailyAiLimit: limit });
      setUsers((prev) =>
        prev.map((u) => (u.uid === uid ? { ...u, dailyAiLimit: limit } : u))
      );
    } finally {
      setSavingUid(null);
    }
  };

  const handleSaveBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingBroadcast(true);
    setBroadcastSaved(false);
    try {
      await saveSystemBroadcast({
        ...broadcast,
        updatedBy: adminEmail,
      });
      setBroadcastSaved(true);
      setTimeout(() => setBroadcastSaved(false), 2500);
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : "Không thể lưu thông báo hệ thống."
      );
    } finally {
      setSavingBroadcast(false);
    }
  };

  return (
    <div className="space-y-5">
      {!isFirebaseConfigured && (
        <div className="thamie-card p-4 border-amber-400/80 text-xs sm:text-sm font-bold text-amber-900 dark:text-amber-200 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>
            Chưa cấu hình đầy đủ biến Firebase trong <code>.env.local</code> nên chưa đọc được dữ liệu Firestore thật.
          </span>
        </div>
      )}

      {/* 1. 4 KPI CARDS */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="thamie-card p-4 space-y-1">
          <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#665448] dark:text-[#C8CEDB] flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5 text-[#985A35] dark:text-[#FCE29F]" />
            Tổng người dùng
          </p>
          <p className="text-2xl sm:text-3xl font-black text-[#2D241E] dark:text-[#F6F4EF]">
            {kpis.totalUsers}
          </p>
        </div>

        <div className="thamie-card p-4 space-y-1">
          <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#665448] dark:text-[#C8CEDB] flex items-center gap-1.5">
            <Activity className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            Hoạt động hôm nay
          </p>
          <p className="text-2xl sm:text-3xl font-black text-emerald-700 dark:text-emerald-300">
            {kpis.activeToday}
          </p>
        </div>

        <div className="thamie-card p-4 space-y-1">
          <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#665448] dark:text-[#C8CEDB] flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
            Cam kết đã duyệt
          </p>
          <p className="text-2xl sm:text-3xl font-black text-[#2D241E] dark:text-[#F6F4EF]">
            {kpis.totalApprovedCommitments}
          </p>
        </div>

        <div className="thamie-card p-4 space-y-1">
          <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#665448] dark:text-[#C8CEDB] flex items-center gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
            Lượt mở khẩn cấp
          </p>
          <p className="text-2xl sm:text-3xl font-black text-rose-700 dark:text-rose-300">
            {kpis.totalEmergencyUnlocks}
          </p>
        </div>
      </div>

      {/* 2. SYSTEM BROADCAST BANNER (`system_config/global`) */}
      <section className="thamie-card p-5 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Megaphone className="w-5 h-5 text-[#985A35] dark:text-[#FCE29F]" />
            <h2 className="text-base font-black text-[#2D241E] dark:text-[#F6F4EF]">
              Thông báo Hệ thống (System Broadcast Banner)
            </h2>
          </div>

          <button
            type="button"
            onClick={() =>
              setBroadcast((prev) => ({ ...prev, enabled: !prev.enabled }))
            }
            className={`btn-3d px-3.5 py-1.5 text-xs ${
              broadcast.enabled ? "btn-3d-emerald" : "btn-3d-soft"
            }`}
          >
            {broadcast.enabled ? "Đang Bật hiển thị" : "Đang Tắt"}
          </button>
        </div>

        <form onSubmit={handleSaveBroadcast} className="space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
            <input
              type="text"
              value={broadcast.message}
              onChange={(e) =>
                setBroadcast((prev) => ({ ...prev, message: e.target.value }))
              }
              placeholder="VD: Chào mừng phiên bản Thamie Kỷ Luật mới! Chúc bạn giữ vững chuỗi Streak tuần này nhé 🦋"
              className="md:col-span-8 w-full rounded-xl border border-black/15 dark:border-white/15 bg-white/80 dark:bg-black/25 px-3.5 py-2.5 text-sm font-semibold"
            />
            <select
              value={broadcast.tone}
              onChange={(e) =>
                setBroadcast((prev) => ({
                  ...prev,
                  tone: e.target.value as SystemBroadcastConfig["tone"],
                }))
              }
              aria-label="Chọn tông màu thông báo"
              className="md:col-span-2 rounded-xl border border-black/15 dark:border-white/15 bg-white/80 dark:bg-black/25 px-3 py-2.5 text-xs font-extrabold"
            >
              <option value="info">Nhẹ nhàng (Info)</option>
              <option value="celebrate">Chúc mừng (Green)</option>
              <option value="warning">Lưu ý (Amber)</option>
            </select>
            <button
              type="submit"
              disabled={savingBroadcast}
              className="md:col-span-2 btn-3d btn-3d-caramel py-2.5 text-xs sm:text-sm"
            >
              {savingBroadcast ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : broadcastSaved ? (
                <Check className="w-4 h-4" />
              ) : (
                <Save className="w-4 h-4" />
              )}
              <span>{broadcastSaved ? "Đã lưu!" : "Lưu Banner"}</span>
            </button>
          </div>
          <p className="text-[11px] font-semibold text-[#665448] dark:text-[#C8CEDB]">
            Lưu tại Firestore <code>system_config/global</code> — hiển thị nhẹ trên đầu trang cho tất cả người dùng khi bật.
          </p>
        </form>
      </section>

      {/* 3. USER MANAGEMENT TABLE (`users` collection) */}
      <section className="thamie-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <h2 className="text-base font-black text-[#2D241E] dark:text-[#F6F4EF]">
            Quản lý Người dùng ({filteredUsers.length})
          </h2>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <div className="relative flex-1 sm:w-64">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 opacity-55" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm theo email hoặc tên..."
                className="w-full rounded-xl border border-black/15 dark:border-white/15 bg-white/80 dark:bg-black/25 pl-8 pr-3 py-2 text-xs font-semibold"
              />
            </div>
            <button
              type="button"
              onClick={loadData}
              disabled={loadingUsers}
              className="btn-3d btn-3d-soft px-3 py-2 text-xs shrink-0"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${loadingUsers ? "animate-spin" : ""}`}
              />
              <span>Làm mới</span>
            </button>
          </div>
        </div>

        {loadError && (
          <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-400/50 text-xs font-bold text-rose-800 dark:text-rose-200">
            ⚠️ {loadError}
          </div>
        )}

        {loadingUsers ? (
          <div className="py-10 text-center text-xs font-bold opacity-70 flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Đang tải danh sách người dùng từ Firestore...</span>
          </div>
        ) : filteredUsers.length === 0 ? (
          <div className="py-10 text-center text-xs font-bold text-[#665448] dark:text-[#C8CEDB]">
            Chưa có người dùng nào trong collection <code>users</code> trên Firestore.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-black/10 dark:border-white/15 text-[11px] uppercase tracking-wider text-[#665448] dark:text-[#C8CEDB]">
                  <th className="py-2.5 pr-3">Người dùng</th>
                  <th className="py-2.5 px-2">Trạng thái Két</th>
                  <th className="py-2.5 px-2">Streak</th>
                  <th className="py-2.5 px-2">AI đã dùng</th>
                  <th className="py-2.5 px-2">Gói (Free / Pro)</th>
                  <th className="py-2.5 pl-2">Giới hạn AI / ngày</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/8 dark:divide-white/10">
                {filteredUsers.map((u) => {
                  const isPro = u.plan === "pro";
                  const isSaving = savingUid === u.uid;
                  return (
                    <tr key={u.uid} className="align-middle">
                      <td className="py-3 pr-3">
                        <p className="font-extrabold text-[#2D241E] dark:text-[#F6F4EF] truncate max-w-[200px]">
                          {u.email || u.displayName || u.uid}
                        </p>
                        <p className="text-[11px] text-[#665448] dark:text-[#C8CEDB] font-mono truncate max-w-[200px]">
                          {u.uid.slice(0, 14)}...
                        </p>
                      </td>

                      <td className="py-3 px-2">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-extrabold ${
                            u.status === "UNLOCKED"
                              ? "bg-emerald-100/80 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-200"
                              : "bg-rose-100/80 dark:bg-rose-500/20 text-rose-800 dark:text-rose-200"
                          }`}
                        >
                          {u.status === "UNLOCKED" ? (
                            <Unlock className="w-3 h-3" />
                          ) : (
                            <Lock className="w-3 h-3" />
                          )}
                          {u.status || "LOCKED"}
                        </span>
                      </td>

                      <td className="py-3 px-2 font-extrabold">
                        <span className="inline-flex items-center gap-1">
                          <Flame className="w-3.5 h-3.5 text-orange-500" />
                          {u.streakDays ?? 0} ngày
                        </span>
                      </td>

                      <td className="py-3 px-2 font-bold">
                        <span className="inline-flex items-center gap-1">
                          <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                          {u.aiUsageCount ?? 0} lượt
                        </span>
                      </td>

                      <td className="py-3 px-2">
                        <button
                          type="button"
                          disabled={isSaving}
                          onClick={() => handleTogglePlan(u)}
                          className={`btn-3d px-2.5 py-1 text-xs ${
                            isPro ? "btn-3d-gold" : "btn-3d-soft"
                          }`}
                        >
                          {isPro && <Crown className="w-3.5 h-3.5" />}
                          <span>{isPro ? "Pro" : "Free"}</span>
                        </button>
                      </td>

                      <td className="py-3 pl-2">
                        <div className="flex items-center gap-1.5">
                          <input
                            type="number"
                            min={0}
                            max={9999}
                            value={limitDrafts[u.uid] ?? 20}
                            onChange={(e) =>
                              setLimitDrafts((prev) => ({
                                ...prev,
                                [u.uid]: Number(e.target.value),
                              }))
                            }
                            className="w-20 rounded-xl border border-black/15 dark:border-white/15 bg-white/80 dark:bg-black/25 px-2 py-1 text-xs font-bold"
                          />
                          <button
                            type="button"
                            disabled={isSaving}
                            onClick={() => handleSaveUserLimit(u.uid)}
                            className="btn-3d btn-3d-caramel px-2.5 py-1 text-xs"
                          >
                            {isSaving ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : (
                              "Lưu"
                            )}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* 4. ADMIN TECHNICAL DEBUG, API TESTER & UNIVERSAL WEBHOOK GENERATOR */}
      <section className="thamie-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Terminal className="w-5 h-5 text-[#985A35] dark:text-[#FCE29F]" />
            <h2 className="text-base font-black text-[#2D241E] dark:text-[#F6F4EF]">
              Công cụ Kỹ thuật & API Bridge (Chỉ Admin)
            </h2>
          </div>
          <span className="text-[11px] font-extrabold px-2.5 py-0.5 rounded-full bg-amber-100/80 dark:bg-amber-500/20 text-amber-900 dark:text-amber-200">
            Hub-and-Spoke Debug
          </span>
        </div>

        {/* Email selector + Live API Test */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-end">
          <div className="md:col-span-8 space-y-1">
            <label className="text-[11px] font-extrabold uppercase tracking-wider text-[#665448] dark:text-[#C8CEDB]">
              Email cần kiểm tra trạng thái Két & Lá Chắn
            </label>
            <input
              type="email"
              value={debugEmail}
              onChange={(e) => setDebugEmail(e.target.value)}
              placeholder="email@example.com"
              className="w-full rounded-xl border border-black/15 dark:border-white/15 bg-white/80 dark:bg-black/25 px-3.5 py-2 text-xs sm:text-sm font-semibold"
            />
          </div>
          <button
            type="button"
            onClick={handleTestApis}
            disabled={testingApi}
            className="md:col-span-4 btn-3d btn-3d-caramel py-2 text-xs sm:text-sm"
          >
            {testingApi ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Play className="w-4 h-4" />
            )}
            <span>Test API ngay</span>
          </button>
        </div>

        {/* Endpoint URLs */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="p-3 rounded-2xl bg-white/60 dark:bg-black/25 border border-black/10 dark:border-white/10 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-black text-[#665448] dark:text-[#C8CEDB]">
                Shield State API (Chrome Extension JSON)
              </span>
              <button
                type="button"
                onClick={() => copyDebugText("shield", shieldStateUrl)}
                className="inline-flex items-center gap-1 text-[11px] font-extrabold text-[#985A35] dark:text-[#FCE29F] cursor-pointer"
              >
                {copiedKey === "shield" ? (
                  <Check className="w-3.5 h-3.5" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>{copiedKey === "shield" ? "Đã copy" : "Copy"}</span>
              </button>
            </div>
            <p className="text-[11px] font-mono break-all text-[#2D241E] dark:text-[#E8EDF5]">
              {shieldStateUrl}
            </p>
          </div>

          <div className="p-3 rounded-2xl bg-white/60 dark:bg-black/25 border border-black/10 dark:border-white/10 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-black text-[#665448] dark:text-[#C8CEDB]">
                Device Status API (iOS Shortcuts / MacroDroid Text)
              </span>
              <button
                type="button"
                onClick={() => copyDebugText("device", deviceStatusUrl)}
                className="inline-flex items-center gap-1 text-[11px] font-extrabold text-[#985A35] dark:text-[#FCE29F] cursor-pointer"
              >
                {copiedKey === "device" ? (
                  <Check className="w-3.5 h-3.5" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>{copiedKey === "device" ? "Đã copy" : "Copy"}</span>
              </button>
            </div>
            <p className="text-[11px] font-mono break-all text-[#2D241E] dark:text-[#E8EDF5]">
              {deviceStatusUrl}
            </p>
          </div>
        </div>

        {/* Live API Test Result */}
        {apiTestResult && (
          <div className="p-3.5 rounded-2xl bg-[#1E1A17] text-[#F5EFE6] text-xs font-mono space-y-2 overflow-x-auto">
            {apiTestResult.error ? (
              <p className="text-rose-300">Error: {apiTestResult.error}</p>
            ) : (
              <>
                <p>
                  <span className="text-amber-300">device-status (text):</span>{" "}
                  <strong className="px-2 py-0.5 rounded bg-white/10">
                    {apiTestResult.deviceText}
                  </strong>
                </p>
                <div>
                  <p className="text-amber-300 mb-1">shield-state (json):</p>
                  <pre className="text-[11px] leading-relaxed whitespace-pre-wrap">
                    {apiTestResult.shieldJson}
                  </pre>
                </div>
              </>
            )}
          </div>
        )}

        {/* Universal Webhook & Deep Link Generator */}
        <div className="pt-3 border-t border-black/10 dark:border-white/10 space-y-3">
          <div className="flex items-center gap-2">
            <Code2 className="w-4 h-4 text-[#985A35] dark:text-[#FCE29F]" />
            <h3 className="text-sm font-black text-[#2D241E] dark:text-[#F6F4EF]">
              Tạo kết nối App Vệ Tinh (Deep Link & Universal Webhook)
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
            <input
              type="text"
              value={whSource}
              onChange={(e) => setWhSource(e.target.value)}
              placeholder="Tên App (Thamie Study)"
              className="rounded-xl border border-black/15 dark:border-white/15 bg-white/80 dark:bg-black/25 px-3 py-2 text-xs font-semibold"
            />
            <input
              type="text"
              value={whTaskId}
              onChange={(e) => setWhTaskId(e.target.value)}
              placeholder="taskId"
              className="rounded-xl border border-black/15 dark:border-white/15 bg-white/80 dark:bg-black/25 px-3 py-2 text-xs font-semibold"
            />
            <input
              type="text"
              value={whTitle}
              onChange={(e) => setWhTitle(e.target.value)}
              placeholder="Tiêu đề cam kết"
              className="rounded-xl border border-black/15 dark:border-white/15 bg-white/80 dark:bg-black/25 px-3 py-2 text-xs font-semibold"
            />
            <input
              type="text"
              value={whReturnUrl}
              onChange={(e) => setWhReturnUrl(e.target.value)}
              placeholder="returnUrl"
              className="rounded-xl border border-black/15 dark:border-white/15 bg-white/80 dark:bg-black/25 px-3 py-2 text-xs font-semibold"
            />
            <input
              type="number"
              min={5}
              max={120}
              value={whRewardMinutes}
              onChange={(e) => setWhRewardMinutes(Number(e.target.value) || 15)}
              placeholder="Phút thưởng"
              className="rounded-xl border border-black/15 dark:border-white/15 bg-white/80 dark:bg-black/25 px-3 py-2 text-xs font-semibold"
            />
          </div>

          <div className="space-y-2">
            <div className="p-3 rounded-xl bg-white/60 dark:bg-black/25 border border-black/10 dark:border-white/10">
              <div className="flex items-center justify-between mb-1">
                <span className="text-[11px] font-extrabold text-[#665448] dark:text-[#C8CEDB]">
                  1. Deep Link gửi cam kết (/connect)
                </span>
                <button
                  type="button"
                  onClick={() => copyDebugText("deeplink", deepLinkUrl)}
                  className="inline-flex items-center gap-1 text-[11px] font-extrabold text-[#985A35] dark:text-[#FCE29F] cursor-pointer"
                >
                  {copiedKey === "deeplink" ? (
                    <Check className="w-3.5 h-3.5" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>{copiedKey === "deeplink" ? "Đã copy" : "Copy Link"}</span>
                </button>
              </div>
              <p className="text-[11px] font-mono break-all">{deepLinkUrl}</p>
            </div>

            <div className="p-3 rounded-xl bg-[#1E1A17] text-[#F5EFE6]">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[11px] font-extrabold text-amber-300">
                  2. Webhook báo hoàn thành (POST /api/v1/ecosystem/complete)
                </span>
                <button
                  type="button"
                  onClick={() => copyDebugText("webhook", webhookSnippet)}
                  className="inline-flex items-center gap-1 text-[11px] font-extrabold text-amber-300 cursor-pointer"
                >
                  {copiedKey === "webhook" ? (
                    <Check className="w-3.5 h-3.5" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>{copiedKey === "webhook" ? "Đã copy" : "Copy Code"}</span>
                </button>
              </div>
              <pre className="text-[11px] font-mono overflow-x-auto leading-relaxed">
                {webhookSnippet}
              </pre>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
