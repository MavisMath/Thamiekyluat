"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Camera,
  Lock,
  Moon,
  PartyPopper,
  Settings,
  Sparkles,
  Sun,
  Users,
  X,
} from "lucide-react";
import { ThamieLogo } from "@/components/ThamieLogo";
import { MascotGuide } from "@/components/MascotGuide";
import { AmbientEffects } from "@/components/AmbientEffects";
import { AuthMenu } from "@/components/AuthMenu";
import {
  EcosystemFooter,
  EcosystemSwitcher,
} from "@/components/EcosystemSwitcher";
import { VaultDashboard } from "@/components/VaultDashboard";
import { VerificationCenter } from "@/components/VerificationCenter";
import { SupervisorPanel } from "@/components/SupervisorPanel";
import { LockSetupPanel } from "@/components/LockSetupPanel";
import {
  INITIAL_COMMITMENTS,
  INITIAL_REPORTS,
  INITIAL_VAULT_APPS,
  PERSONA_META,
} from "@/lib/mock-data";
import {
  CLIENT_STORAGE_KEYS,
  clientStorage,
} from "@/lib/client-storage";
import {
  compressProofImageThumbnail,
  loadUserVaultFromCloud,
  saveUserVaultToCloud,
  subscribeAuthState,
} from "@/lib/firebase";
import type { User } from "firebase/auth";
import {
  ApprovalMode,
  AppTab,
  Commitment,
  EcosystemQuickTask,
  EmergencyLog,
  GeneratedRuleResponse,
  ModeratorPersona,
  OperationMode,
  ReportSubmission,
  TaskCategory,
  UnlockStrategy,
  VaultAppItem,
  VerifierType,
} from "@/types/discipline";

const NAV_ITEMS: {
  id: AppTab;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: "vault", label: "Két Sắt Hôm Nay", shortLabel: "Két Sắt", icon: Lock },
  { id: "verify", label: "Khu Kiểm Duyệt", shortLabel: "Kiểm Duyệt", icon: Camera },
  { id: "supervisor", label: "Giám Sát & Phụ Huynh", shortLabel: "Giám Sát", icon: Users },
  { id: "setup", label: "Cài đặt Khóa App", shortLabel: "Khóa App", icon: Settings },
];

const STORAGE_KEYS = {
  commitments: "thamie_commitments_v2",
  vaultApps: "thamie_vault_apps_v2",
  strategy: "thamie_unlock_strategy_v2",
  persona: "thamie_ai_persona_v2",
  timeBank: "thamie_time_bank_v2",
  debtMinutes: "thamie_debt_minutes_v3",
  emergencyLogs: "thamie_emergency_logs_v3",
  operationMode: "thamie_operation_mode_v5",
  parentPin: "thamie_parent_pin_v5",
};

function mapVerifierToCategory(verifierType: VerifierType): TaskCategory {
  if (verifierType === "HEALTH_SYNC") return "HEALTH_WORKOUT";
  if (verifierType === "HOMEWORK_GRADE") return "HOMEWORK_PAPER";
  if (verifierType === "STUDY_QUIZ") return "WEB_STUDY";
  return "CUSTOM_LIFE";
}

export default function HomePage() {
  const [activeTab, setActiveTab] = useState<AppTab>("vault");
  const [darkMode, setDarkMode] = useState(false);
  const [effectsEnabled, setEffectsEnabled] = useState(true);
  const [hydrated, setHydrated] = useState(false);

  const [commitments, setCommitments] = useState<Commitment[]>(INITIAL_COMMITMENTS);
  const [vaultApps, setVaultApps] = useState<VaultAppItem[]>(INITIAL_VAULT_APPS);
  const [reports, setReports] = useState<ReportSubmission[]>(INITIAL_REPORTS);
  const [timeBankMinutes, setTimeBankMinutes] = useState<number>(30);
  const [debtMinutes, setDebtMinutes] = useState<number>(0);
  const [emergencyLogs, setEmergencyLogs] = useState<EmergencyLog[]>([]);
  const [unlockStrategy, setUnlockStrategy] = useState<UnlockStrategy>("ALL_OR_NOTHING");
  const [persona, setPersona] = useState<ModeratorPersona>("GENTLE_THAMIE");
  const [operationMode, setOperationMode] = useState<OperationMode>("SUPERVISOR");
  const [parentPin, setParentPin] = useState<string>("1234");
  const [parentUnlocked, setParentUnlocked] = useState<boolean>(false);
  const [selectedVerifyTaskId, setSelectedVerifyTaskId] = useState<string | null>("c-1");

  // Live Unlock Countdown Timer (seconds remaining; auto-locks when 0)
  const [unlockRemainingSeconds, setUnlockRemainingSeconds] = useState<number>(0);
  const [isEmergencyCountdown, setIsEmergencyCountdown] = useState<boolean>(false);

  // Celebration Banner when passing a task
  const [celebration, setCelebration] = useState<{
    title: string;
    subtitle: string;
    unlockedNow: boolean;
  } | null>(null);

  const [isGeneratingRule, setIsGeneratingRule] = useState(false);
  const [lastRuleBanner, setLastRuleBanner] = useState<string | null>(null);

  const [geminiApiKey, setGeminiApiKey] = useState<string>("");
  const [vaultApiKey, setVaultApiKey] = useState<string>("thm_vault_252_local_key");
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [cloudSyncing, setCloudSyncing] = useState<boolean>(false);

  // Load saved state & preferences safely via clientStorage (Safari iPhone safe)
  useEffect(() => {
    try {
      const savedTheme = clientStorage.getString(CLIENT_STORAGE_KEYS.theme);
      if (savedTheme === "dark") {
        setDarkMode(true);
        document.documentElement.classList.add("dark");
      }
      const savedEffects = clientStorage.getString(CLIENT_STORAGE_KEYS.effects);
      if (savedEffects === "off") {
        setEffectsEnabled(false);
      }
      const savedGemini = clientStorage.getString(CLIENT_STORAGE_KEYS.geminiKey);
      if (savedGemini) {
        setGeminiApiKey(savedGemini);
      }
      const savedVaultKey = clientStorage.getString(CLIENT_STORAGE_KEYS.vaultToken);
      if (savedVaultKey) {
        setVaultApiKey(savedVaultKey);
      } else {
        const generated = `thm_${Math.random().toString(36).slice(2, 10)}_${Date.now().toString(36).slice(-4)}`;
        clientStorage.setString(CLIENT_STORAGE_KEYS.vaultToken, generated);
        setVaultApiKey(generated);
      }

      const savedCommitments = clientStorage.getJson<Commitment[]>(
        STORAGE_KEYS.commitments
      );
      if (Array.isArray(savedCommitments) && savedCommitments.length > 0) {
        setCommitments(savedCommitments);
      }
      const savedVaultApps = clientStorage.getJson<VaultAppItem[]>(
        STORAGE_KEYS.vaultApps
      );
      if (Array.isArray(savedVaultApps) && savedVaultApps.length > 0) {
        setVaultApps(savedVaultApps);
      }
      const savedStrategy = clientStorage.getString(STORAGE_KEYS.strategy);
      if (savedStrategy === "ALL_OR_NOTHING" || savedStrategy === "TIME_BANK") {
        setUnlockStrategy(savedStrategy);
      }
      const savedPersona = clientStorage.getString(STORAGE_KEYS.persona);
      if (
        savedPersona === "STRICT_MAVIS" ||
        savedPersona === "FUNNY_COACH" ||
        savedPersona === "GENTLE_THAMIE"
      ) {
        setPersona(savedPersona);
      }
      const savedTimeBank = clientStorage.getString(STORAGE_KEYS.timeBank);
      if (savedTimeBank && !Number.isNaN(Number(savedTimeBank))) {
        setTimeBankMinutes(Number(savedTimeBank));
      }
      const savedDebt = clientStorage.getString(STORAGE_KEYS.debtMinutes);
      if (savedDebt && !Number.isNaN(Number(savedDebt))) {
        setDebtMinutes(Number(savedDebt));
      }
      const savedLogs = clientStorage.getJson<EmergencyLog[]>(
        STORAGE_KEYS.emergencyLogs
      );
      if (Array.isArray(savedLogs)) {
        setEmergencyLogs(savedLogs);
      }
      const savedOpMode = clientStorage.getString(STORAGE_KEYS.operationMode);
      if (savedOpMode === "SOLO" || savedOpMode === "SUPERVISOR") {
        setOperationMode(savedOpMode);
      }
      const savedPin = clientStorage.getString(STORAGE_KEYS.parentPin);
      if (savedPin && /^\d{4}$/.test(savedPin)) {
        setParentPin(savedPin);
      }

      // Support deep-linking from Apple Shortcuts / Windows Watchdog (?tab=verify | ?tab=setup)
      const params = new URLSearchParams(window.location.search);
      const tabParam = params.get("tab");
      if (
        tabParam === "vault" ||
        tabParam === "verify" ||
        tabParam === "supervisor" ||
        tabParam === "setup"
      ) {
        setActiveTab(tabParam);
      }
    } catch {
      // Ignore storage restrictions
    } finally {
      setHydrated(true);
    }
  }, []);

  // Persist user data changes & sync live state to server API bridge
  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_KEYS.commitments, JSON.stringify(commitments));
      localStorage.setItem(STORAGE_KEYS.vaultApps, JSON.stringify(vaultApps));
      localStorage.setItem(STORAGE_KEYS.strategy, unlockStrategy);
      localStorage.setItem(STORAGE_KEYS.persona, persona);
      localStorage.setItem(STORAGE_KEYS.timeBank, String(timeBankMinutes));
      localStorage.setItem(STORAGE_KEYS.debtMinutes, String(debtMinutes));
      localStorage.setItem(
        STORAGE_KEYS.emergencyLogs,
        JSON.stringify(emergencyLogs)
      );
      localStorage.setItem(STORAGE_KEYS.operationMode, operationMode);
      localStorage.setItem(STORAGE_KEYS.parentPin, parentPin);
    } catch {
      // ignore
    }

    // Push current state to /api/v1/sync-state so iPhone Shortcuts & Windows .ps1 read real-time status
    fetch("/api/v1/sync-state", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        token: vaultApiKey,
        commitments,
        unlockStrategy,
        persona,
        timeBankMinutes,
        debtMinutes,
        emergencyLogs,
        unlockRemainingSeconds,
        isEmergencyCountdown,
      }),
    }).catch(() => {});

    // Sync to Cloud Firestore when signed in with Firebase Auth
    if (authUser) {
      const pendingCount = commitments.filter((c) => c.status !== "COMPLETED").length;
      const isUnlockedNow =
        unlockRemainingSeconds > 0 ||
        (unlockStrategy === "ALL_OR_NOTHING" &&
          pendingCount === 0 &&
          commitments.length > 0);
      setCloudSyncing(true);
      saveUserVaultToCloud(authUser.uid, {
        uid: authUser.uid,
        email: authUser.email,
        displayName: authUser.displayName,
        syncToken: vaultApiKey,
        status: isUnlockedNow ? "UNLOCKED" : "LOCKED",
        unlockStrategy,
        persona,
        operationMode,
        parentPin,
        timeBankMinutes,
        debtMinutes,
        unlockUntilMs:
          unlockRemainingSeconds > 0
            ? Date.now() + unlockRemainingSeconds * 1000
            : null,
        isEmergencyUnlock: isEmergencyCountdown,
        vaultApps,
        commitments,
        reports,
        emergencyLogs,
        updatedAt: new Date().toISOString(),
      }).finally(() => setCloudSyncing(false));
    }
  }, [
    hydrated,
    authUser,
    vaultApiKey,
    commitments,
    vaultApps,
    reports,
    unlockStrategy,
    persona,
    timeBankMinutes,
    debtMinutes,
    emergencyLogs,
    operationMode,
    parentPin,
    unlockRemainingSeconds,
    isEmergencyCountdown,
  ]);

  // Subscribe to Firebase Auth & hydrate from Cloud Firestore on sign-in
  useEffect(() => {
    const unsub = subscribeAuthState(async (user) => {
      setAuthUser(user);
      if (user) {
        setCloudSyncing(true);
        const cloud = await loadUserVaultFromCloud(user.uid);
        if (cloud) {
          if (Array.isArray(cloud.commitments) && cloud.commitments.length > 0) {
            setCommitments(cloud.commitments);
          }
          if (Array.isArray(cloud.vaultApps) && cloud.vaultApps.length > 0) {
            setVaultApps(cloud.vaultApps);
          }
          if (Array.isArray(cloud.reports)) {
            setReports(cloud.reports);
          }
          if (Array.isArray(cloud.emergencyLogs)) {
            setEmergencyLogs(cloud.emergencyLogs);
          }
          if (cloud.syncToken) {
            setVaultApiKey(cloud.syncToken);
            clientStorage.setString(CLIENT_STORAGE_KEYS.vaultToken, cloud.syncToken);
          }
          if (cloud.unlockStrategy) setUnlockStrategy(cloud.unlockStrategy);
          if (cloud.persona) setPersona(cloud.persona);
          if (cloud.operationMode) setOperationMode(cloud.operationMode);
          if (cloud.parentPin && /^\d{4}$/.test(cloud.parentPin)) {
            setParentPin(cloud.parentPin);
          }
          if (typeof cloud.timeBankMinutes === "number") {
            setTimeBankMinutes(cloud.timeBankMinutes);
          }
          if (typeof cloud.debtMinutes === "number") {
            setDebtMinutes(cloud.debtMinutes);
          }
        }
        setCloudSyncing(false);
      }
    });
    return () => unsub();
  }, []);

  // Real-time Unlock Countdown Ticker -> auto-locks when hitting 0
  useEffect(() => {
    if (unlockRemainingSeconds <= 0) return;
    const timer = setInterval(() => {
      setUnlockRemainingSeconds((prev) => {
        if (prev <= 1) {
          setIsEmergencyCountdown(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [unlockRemainingSeconds]);

  const toggleDarkMode = () => {
    setDarkMode((prev) => {
      const next = !prev;
      document.documentElement.classList.toggle("dark", next);
      try {
        localStorage.setItem("thamie_theme", next ? "dark" : "light");
      } catch {
        // ignore
      }
      return next;
    });
  };

  const toggleEffects = () => {
    setEffectsEnabled((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("thamie_effects", next ? "on" : "off");
      } catch {
        // ignore
      }
      return next;
    });
  };

  const handleSaveGeminiKey = (key: string) => {
    setGeminiApiKey(key);
    try {
      if (key) {
        localStorage.setItem("thamie_gemini_api_key", key);
      } else {
        localStorage.removeItem("thamie_gemini_api_key");
      }
    } catch {
      // ignore
    }
  };

  const handleRegenerateToken = () => {
    const nextToken = `thm_${Math.random().toString(36).slice(2, 10)}_${Date.now().toString(36).slice(-4)}`;
    setVaultApiKey(nextToken);
    try {
      localStorage.setItem("thamie_vault_api_key", nextToken);
    } catch {
      // ignore
    }
  };

  const handlePullServerState = async () => {
    try {
      const res = await fetch(
        `/api/v1/sync-state?token=${encodeURIComponent(vaultApiKey)}`,
        { cache: "no-store" }
      );
      if (!res.ok) return;
      const data = await res.json();
      if (data?.state) {
        if (Array.isArray(data.state.commitments)) {
          setCommitments(data.state.commitments);
        }
        if (typeof data.state.timeBankMinutes === "number") {
          setTimeBankMinutes(data.state.timeBankMinutes);
        }
        if (typeof data.state.debtMinutes === "number") {
          setDebtMinutes(data.state.debtMinutes);
        }
        if (Array.isArray(data.state.emergencyLogs)) {
          setEmergencyLogs(data.state.emergencyLogs);
        }
      }
      if (data?.computed) {
        setUnlockRemainingSeconds(Number(data.computed.remaining_seconds ?? 0));
        setIsEmergencyCountdown(Boolean(data.computed.is_emergency));
      }
    } catch {
      // ignore
    }
  };

  // Cách 2: Gọi API /api/v1/generate-rule dùng Gemini AI tự ra luật kiểm duyệt
  const handleAddNaturalCommitment = async (
    title: string,
    rewardMinutes: number
  ) => {
    setIsGeneratingRule(true);
    setLastRuleBanner(null);
    try {
      const res = await fetch("/api/v1/generate-rule", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          rewardMinutes,
          persona,
          apiKey: geminiApiKey || undefined,
        }),
      });

      if (!res.ok) {
        throw new Error("Generate rule failed");
      }

      const rule: GeneratedRuleResponse = await res.json();

      const newItem: Commitment = {
        id: `c-${Date.now()}`,
        title,
        taskCategory: rule.task_category,
        verifierType: rule.verifier_type,
        verificationMethod: rule.verification_method,
        targetCriteria: rule.target_criteria,
        antiCheatChallenge: rule.anti_cheat_challenge,
        approvalMode: "AI_AUTO",
        minPassScore: 7.0,
        rewardMinutes: rule.suggested_reward_minutes || rewardMinutes,
        status: "PENDING",
        assignedBy: "Tự cam kết (Solo)",
        dueDate: "Hôm nay • 22:00",
        aiNote: rule.ai_note,
        ruleSource: rule.source,
      };

      setCommitments((prev) => [newItem, ...prev]);
      const sourceTag =
        rule.source === "gemini"
          ? "✨ Gemini AI vừa ra luật"
          : "🤖 Bộ phân tích thông minh vừa ra luật (nhập Gemini Key ở tab Khóa App để dùng AI trực tiếp)";
      setLastRuleBanner(`${sourceTag}: ${rule.ai_note}`);
    } catch {
      setLastRuleBanner(
        "⚠️ Không thể kết nối API tạo luật lúc này. Vui lòng thử lại sau."
      );
    } finally {
      setIsGeneratingRule(false);
    }
  };

  // Cách 1: Tạo nhanh nhiệm vụ từ Hệ sinh thái Thamie Mavis
  const handleAddEcosystemQuickTask = (tpl: EcosystemQuickTask) => {
    const code = `#${Math.floor(1000 + Math.random() * 9000)}`;
    const antiCheat = tpl.antiCheatTemplate.includes("ngẫu nhiên")
      ? `${tpl.antiCheatTemplate} (Mã phiên: ${code})`
      : `${tpl.antiCheatTemplate} • Mã: ${code}`;

    const newItem: Commitment = {
      id: `c-eco-${Date.now()}`,
      title: tpl.defaultTitle,
      taskCategory: tpl.taskCategory,
      verifierType: tpl.verifierType,
      verificationMethod: `Thực hiện trực tiếp trên ${tpl.appName} và nộp minh chứng xác thực`,
      targetCriteria: tpl.targetCriteria,
      antiCheatChallenge: antiCheat,
      approvalMode: "AI_AUTO",
      minPassScore: 7.0,
      rewardMinutes: tpl.defaultRewardMinutes,
      status: "PENDING",
      assignedBy: "Tự cam kết (Solo)",
      dueDate: "Hôm nay • 21:30",
      ecosystemAppName: tpl.appName,
      ecosystemAppUrl: tpl.appUrl,
      aiNote: `${PERSONA_META[persona].name} đã thêm nhiệm vụ liên kết ${tpl.appName}! Bấm "Mở app làm ngay" để bắt đầu nhé.`,
      ruleSource: "ecosystem",
    };

    setCommitments((prev) => [newItem, ...prev]);
    setLastRuleBanner(
      `🦋 Đã thêm nhanh nhiệm vụ liên kết "${tpl.appName}" kèm nút Mở app làm ngay!`
    );
  };

  const handleDeleteCommitment = (id: string) => {
    setCommitments((prev) => prev.filter((c) => c.id !== id));
  };

  const handleUnlockParent = (pinAttempt: string) => {
    if (pinAttempt === parentPin) {
      setParentUnlocked(true);
      return true;
    }
    return false;
  };

  const handleChangeParentPin = (newPin: string) => {
    setParentPin(newPin);
  };

  const handleAssignRemoteTask = (payload: {
    title: string;
    verifierType: VerifierType;
    approvalMode: ApprovalMode;
    minPassScore: number;
    minCompletionPercent: number;
    rewardMinutes: number;
  }) => {
    const randomCode = Math.floor(1000 + Math.random() * 9000);
    const antiCheat =
      payload.verifierType === "HOMEWORK_GRADE"
        ? `Viết tay mã #${randomCode} vào góc giấy bài làm trước khi chụp`
        : payload.verifierType === "LIVE_PHOTO"
        ? "Đặt 1 cây bút ngang khung hình khi chụp ảnh trực tiếp"
        : `Chụp ảnh kết quả kèm mã phiên #${randomCode}`;

    const newItem: Commitment = {
      id: `c-${Date.now()}`,
      title: payload.title,
      taskCategory: mapVerifierToCategory(payload.verifierType),
      verifierType: payload.verifierType,
      verificationMethod: "Nộp minh chứng theo yêu cầu Phụ huynh / Người giám sát",
      targetCriteria:
        payload.approvalMode === "HYBRID_CONDITIONAL"
          ? `Hoàn thành ≥ ${payload.minCompletionPercent}% bài và đạt ≥ ${payload.minPassScore.toFixed(1)}/10 điểm → Tự mở ${payload.rewardMinutes} phút`
          : `Phụ huynh duyệt tay sau khi AI chấm sơ bộ (Thưởng ${payload.rewardMinutes} phút)`,
      antiCheatChallenge: antiCheat,
      approvalMode: payload.approvalMode,
      minPassScore: payload.minPassScore,
      minCompletionPercent: payload.minCompletionPercent,
      rewardMinutes: payload.rewardMinutes,
      status: "PENDING",
      assignedBy: "Phụ huynh / Giám sát",
      dueDate: "Hôm nay • 21:30",
      ruleSource: "smart-fallback",
    };
    setCommitments((prev) => [newItem, ...prev]);
  };

  const handleToggleVaultApp = (id: string) => {
    setVaultApps((prev) =>
      prev.map((app) => (app.id === id ? { ...app, isLocked: !app.isLocked } : app))
    );
  };

  const handleAddVaultApp = (name: string, category: string) => {
    const newApp: VaultAppItem = {
      id: `app-${Date.now()}`,
      name,
      category,
      emoji: "🔒",
      isLocked: true,
      isCustom: true,
    };
    setVaultApps((prev) => [...prev, newApp]);
  };

  const handleRemoveVaultApp = (id: string) => {
    setVaultApps((prev) => prev.filter((a) => a.id !== id));
  };

  const handleSelectVerifyTask = (commitmentId: string) => {
    setSelectedVerifyTaskId(commitmentId);
    setActiveTab("verify");
  };

  // Xử lý kết quả chấm thật từ /api/v1/verify hoặc Quiz AI (nén ảnh thumbnail <100KB cho Firestore)
  const handleVerificationResult = async (payload: {
    commitmentId: string;
    passed: boolean;
    antiCheatVerified: boolean;
    completionPercent: number;
    score: number;
    feedback: string;
    proofImageUrl?: string | null;
  }) => {
    const target = commitments.find((c) => c.id === payload.commitmentId);
    if (!target) return;

    const compressedThumb = payload.proofImageUrl
      ? await compressProofImageThumbnail(payload.proofImageUrl, 480, 0.6)
      : null;

    const minPct = target.minCompletionPercent ?? 70;
    const meetsConditional =
      payload.passed &&
      payload.completionPercent >= minPct &&
      payload.score >= target.minPassScore;

    const needsHuman =
      operationMode === "SUPERVISOR" &&
      (target.approvalMode === "HUMAN_APPROVAL" ||
        (target.approvalMode === "HYBRID_CONDITIONAL" && !meetsConditional));

    const newReport: ReportSubmission = {
      id: `r-${Date.now()}`,
      commitmentId: target.id,
      commitmentTitle: target.title,
      studentName:
        operationMode === "SUPERVISOR" ? "Con / Người được giám sát" : "Bạn (Solo)",
      submittedAt: new Date().toLocaleTimeString("vi-VN", {
        hour: "2-digit",
        minute: "2-digit",
      }),
      verifierType: target.verifierType,
      proofImageUrl: compressedThumb,
      antiCheatChallenge: target.antiCheatChallenge,
      antiCheatPassed: payload.antiCheatVerified,
      aiCompletionRate: payload.completionPercent,
      aiScore: payload.score,
      aiReportSummary: payload.feedback,
      feedbackMessage: payload.passed
        ? needsHuman
          ? "AI đã chấm sơ bộ và chuyển sang trạng thái PENDING_APPROVAL chờ Phụ huynh bấm duyệt!"
          : PERSONA_META[persona].passFeedback(target.rewardMinutes)
        : PERSONA_META[persona].failFeedback,
      emergencyCountAtSubmit: emergencyLogs.length,
      parentMessage: null,
      bonusMinutesAwarded: 0,
      status: !payload.passed
        ? "REJECTED"
        : needsHuman
        ? "WAITING_APPROVAL"
        : "APPROVED",
    };
    setReports((prev) => [newReport, ...prev]);

    if (!payload.passed) return;

    const updatedCommitments: Commitment[] = commitments.map((c) =>
      c.id === payload.commitmentId
        ? {
            ...c,
            status: needsHuman ? "WAITING_APPROVAL" : "COMPLETED",
            parentNote: null,
          }
        : c
    );
    setCommitments(updatedCommitments);

    if (!needsHuman) {
      // Trả nợ phút (nếu có từ Mở khẩn cấp) trước khi cộng vào Ngân hàng Thời gian
      const paidDebt = Math.min(debtMinutes, target.rewardMinutes);
      const netReward = target.rewardMinutes - paidDebt;
      const nextTimeBank = timeBankMinutes + netReward;

      if (paidDebt > 0) {
        setDebtMinutes((prev) => Math.max(0, prev - paidDebt));
      }
      setTimeBankMinutes(nextTimeBank);

      const remainingPending = updatedCommitments.filter(
        (c) => c.status !== "COMPLETED"
      ).length;

      const unlockedNow =
        unlockStrategy === "TIME_BANK"
          ? netReward > 0
          : remainingPending === 0;

      if (unlockedNow) {
        setIsEmergencyCountdown(false);
        const minutesToGrant =
          unlockStrategy === "TIME_BANK"
            ? Math.max(netReward, 1)
            : Math.max(nextTimeBank, 30);
        setUnlockRemainingSeconds((prev) => prev + minutesToGrant * 60);
      }

      setCelebration({
        title: unlockedNow
          ? "🎉 KÉT SẮT ĐÃ MỞ KHÓA!"
          : `✨ Hoàn thành xuất sắc (+${target.rewardMinutes} phút)!`,
        subtitle:
          paidDebt > 0
            ? `Đã trừ ${paidDebt}p nợ khẩn cấp và cộng +${netReward}p vào Ngân hàng Thời gian.${
                unlockedNow ? " Bộ đếm ngược thời gian giải trí đã bắt đầu!" : ""
              }`
            : unlockedNow
            ? `Bạn đã đạt chuẩn (${payload.score}/10). Đồng hồ đếm ngược thời gian giải trí đã kích hoạt — hết giờ sẽ tự động khóa lại!`
            : `Đã cộng +${netReward} phút vào Ngân hàng Thời gian. Còn ${remainingPending} nhiệm vụ nữa để mở toàn bộ Két!`,
        unlockedNow,
      });
    }
  };

  const handleReviewReport = (
    reportId: string,
    decision: "APPROVED" | "REJECTED",
    parentMessage?: string
  ) => {
    const targetReport = reports.find((r) => r.id === reportId);
    setReports((prev) =>
      prev.map((r) =>
        r.id === reportId
          ? { ...r, status: decision, parentMessage: parentMessage || r.parentMessage }
          : r
      )
    );
    if (targetReport) {
      const targetTask = commitments.find((c) => c.id === targetReport.commitmentId);
      const rewardToGrant = targetTask?.rewardMinutes ?? 25;

      setCommitments((prev) =>
        prev.map((c) =>
          c.id === targetReport.commitmentId
            ? {
                ...c,
                status: decision === "APPROVED" ? "COMPLETED" : "PENDING",
                parentNote:
                  decision === "REJECTED" ? parentMessage || "Hãy kiểm tra lại và nộp lại nhé!" : null,
              }
            : c
        )
      );
      if (decision === "APPROVED") {
        setTimeBankMinutes((prev) => prev + rewardToGrant);
        setIsEmergencyCountdown(false);
        setUnlockRemainingSeconds((prev) => prev + rewardToGrant * 60);
        setCelebration({
          title: "👩‍👦 Phụ huynh đã duyệt & mở khóa!",
          subtitle: `Đã cộng +${rewardToGrant} phút thưởng vào Ngân hàng Thời gian và kích hoạt mở khóa Két Sắt.`,
          unlockedNow: true,
        });
      }
    }
  };

  const handleBonusMinutes = (reportId: string, bonusMinutes: number) => {
    setReports((prev) =>
      prev.map((r) =>
        r.id === reportId
          ? { ...r, bonusMinutesAwarded: (r.bonusMinutesAwarded || 0) + bonusMinutes }
          : r
      )
    );
    setTimeBankMinutes((prev) => prev + bonusMinutes);
    setCelebration({
      title: `🎁 Phụ huynh thưởng thêm +${bonusMinutes} phút!`,
      subtitle: "Phần thưởng khích lệ đã được cộng trực tiếp vào Ngân hàng Thời gian.",
      unlockedNow: false,
    });
  };

  const handleStartTimeBankSession = () => {
    if (timeBankMinutes <= 0) return;
    setIsEmergencyCountdown(false);
    setUnlockRemainingSeconds(timeBankMinutes * 60);
    setTimeBankMinutes(0);
  };

  const handleLockVaultNow = () => {
    // If ending a normal session early, refund remaining whole minutes to Time Bank
    if (!isEmergencyCountdown && unlockRemainingSeconds > 60) {
      setTimeBankMinutes((prev) => prev + Math.floor(unlockRemainingSeconds / 60));
    }
    setUnlockRemainingSeconds(0);
    setIsEmergencyCountdown(false);
  };

  const handleEmergencyUnlock = (reason: string) => {
    const penalty = 10;
    const deductedFromBank = Math.min(timeBankMinutes, penalty);
    const addedDebt = penalty - deductedFromBank;

    setTimeBankMinutes((prev) => Math.max(0, prev - penalty));
    if (addedDebt > 0) {
      setDebtMinutes((prev) => prev + addedDebt);
    }

    // Activate 3-minute (180s) emergency unlock countdown
    setIsEmergencyCountdown(true);
    setUnlockRemainingSeconds(3 * 60);

    const timeStr = new Date().toLocaleTimeString("vi-VN", {
      hour: "2-digit",
      minute: "2-digit",
    });

    const newLog: EmergencyLog = {
      id: `emg-${Date.now()}`,
      reason,
      timestamp: `Hôm nay, ${timeStr}`,
      deductedMinutes: deductedFromBank,
      addedDebtMinutes: addedDebt,
    };
    setEmergencyLogs((prev) => [newLog, ...prev]);

    const logReport: ReportSubmission = {
      id: `r-emg-${Date.now()}`,
      commitmentId: "emergency",
      commitmentTitle: "⚠️ Mở khóa khẩn cấp 3 phút (Trừ 10p quỹ thưởng)",
      studentName: "Bạn (Thamie User)",
      submittedAt: timeStr,
      verifierType: "LIVE_PHOTO",
      antiCheatPassed: true,
      aiCompletionRate: 0,
      aiScore: 0,
      aiReportSummary: `Lý do mở khẩn cấp: "${reason}". Đã trừ ${deductedFromBank}p quỹ thưởng${
        addedDebt > 0 ? ` và cộng ${addedDebt}p nợ sang hôm sau` : ""
      }.`,
      feedbackMessage:
        "Hệ thống đã ghi nhận lịch sử vi phạm mở khẩn cấp và tự động khóa lại sau đúng 3 phút.",
      status: "APPROVED",
    };
    setReports((prev) => [logReport, ...prev]);
  };

  const mascotContent = useMemo(() => {
    const pending = commitments.filter((c) => c.status !== "COMPLETED").length;
    const pMeta = PERSONA_META[persona];
    if (activeTab === "vault") {
      return {
        mood:
          pending === 0 || unlockRemainingSeconds > 0
            ? ("happy" as const)
            : pMeta.mood,
        badgeLabel: pMeta.badgeLabel,
        message:
          pending === 0 || unlockRemainingSeconds > 0
            ? pMeta.vaultUnlockedLine
            : pMeta.vaultLockedLine(pending),
      };
    }
    if (activeTab === "verify") {
      return {
        mood: "strict" as const,
        badgeLabel: pMeta.badgeLabel,
        message: pMeta.verifyPromptLine,
      };
    }
    if (activeTab === "supervisor") {
      return {
        mood: pMeta.mood,
        badgeLabel: pMeta.badgeLabel,
        message: pMeta.supervisorLine,
      };
    }
    return {
      mood: "setup" as const,
      badgeLabel: pMeta.badgeLabel,
      message: pMeta.setupLine,
    };
  }, [activeTab, commitments, persona, unlockRemainingSeconds]);

  return (
    <div className="min-h-dvh flex flex-col relative">
      {/* Hiệu ứng nhẹ nhàng ở nền (tắt/bật được) */}
      <AmbientEffects enabled={effectsEnabled} />

      {/* Top Sticky Header */}
      <header className="sticky top-0 z-40 border-b-2 border-[#EBD5C3] dark:border-[#4A352B] bg-[#FFF9F2]/92 dark:bg-[#1C1411]/92 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-3 sm:px-4 h-16 sm:h-[72px] flex items-center justify-between gap-2">
          {/* Brand Logo + Title */}
          <div className="flex items-center gap-2.5 min-w-0">
            <ThamieLogo size={42} className="shrink-0 drop-shadow-xs" />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h1 className="text-base sm:text-lg font-black tracking-tight text-[#3A2418] dark:text-[#FDF5EC] truncate">
                  Thamie Kỷ Luật
                </h1>
                <span className="hidden sm:inline-flex px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-[#FDE293] text-[#4A2B18]">
                  Vault AI
                </span>
              </div>
              <p className="text-[11px] sm:text-xs font-bold text-[#8C5B3E] dark:text-[#D8B49E] truncate">
                by Thamie Mavis Ecosystem • Làm thật, Mở thưởng thật
              </p>
            </div>
          </div>

          {/* Right Controls */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={toggleEffects}
              title={
                effectsEnabled
                  ? "Tắt hiệu ứng nền (tiết kiệm pin iPhone)"
                  : "Bật hiệu ứng cánh hoa & bướm"
              }
              aria-label="Bật hoặc tắt hiệu ứng nền"
              className={`btn-3d px-2.5 py-2 text-xs ${
                effectsEnabled ? "btn-3d-pink" : "btn-3d-soft"
              }`}
            >
              <Sparkles className="w-4 h-4" />
              <span className="hidden lg:inline">
                {effectsEnabled ? "Hiệu ứng: Bật" : "Hiệu ứng: Tắt"}
              </span>
            </button>

            <button
              type="button"
              onClick={toggleDarkMode}
              title={darkMode ? "Chuyển sang chế độ Ngày" : "Chuyển sang chế độ Đêm"}
              aria-label="Chuyển chế độ Ngày hoặc Đêm"
              className="btn-3d btn-3d-soft px-2.5 py-2 text-xs"
            >
              {darkMode ? (
                <Sun className="w-4 h-4 text-[#F5C358]" />
              ) : (
                <Moon className="w-4 h-4 text-[#7C4D32]" />
              )}
            </button>

            {/* Firebase Auth Login / Account */}
            <AuthMenu user={authUser} cloudSyncing={cloudSyncing} />

            <EcosystemSwitcher />
          </div>
        </div>

        {/* Desktop 4-Tab Bar */}
        <div className="hidden md:block border-t border-[#F3E2D4] dark:border-[#34251E] bg-[#FFF5EA]/85 dark:bg-[#231915]/85">
          <nav
            aria-label="Điều hướng chính"
            className="max-w-6xl mx-auto px-4 py-2 flex items-center gap-2"
          >
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`btn-3d px-4 py-2 text-sm ${
                    active ? "btn-3d-caramel" : "btn-3d-soft"
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 flex-1 max-w-6xl w-full mx-auto px-3 sm:px-4 pt-4 sm:pt-6 space-y-5">
        {/* Celebration Banner */}
        {celebration && (
          <div className="thamie-card p-4 sm:p-5 bg-gradient-to-r from-[#ECFDF5] via-[#FEF3C7] to-[#FCE7F3] dark:from-[#163127] dark:via-[#3B2E16] dark:to-[#3A1F2B] border-2 border-emerald-400 flex flex-wrap items-center justify-between gap-3 animate-bounce [animation-iteration-count:1]">
            <div className="flex items-start gap-3">
              <div className="w-11 h-11 rounded-2xl bg-emerald-500 text-white flex items-center justify-center shrink-0">
                <PartyPopper className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base sm:text-lg font-black text-emerald-950 dark:text-emerald-100">
                  {celebration.title}
                </h3>
                <p className="text-xs sm:text-sm font-bold text-[#4A2B18] dark:text-[#FDE8D3]">
                  {celebration.subtitle}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 ml-auto">
              {activeTab !== "vault" && (
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab("vault");
                    setCelebration(null);
                  }}
                  className="btn-3d btn-3d-emerald px-3.5 py-2 text-xs"
                >
                  Xem Két Sắt ngay
                </button>
              )}
              <button
                type="button"
                onClick={() => setCelebration(null)}
                aria-label="Đóng thông báo chúc mừng"
                className="p-2 rounded-xl bg-white/70 dark:bg-black/30 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Mascot Guide */}
        <MascotGuide
          message={mascotContent.message}
          mood={mascotContent.mood}
          badgeLabel={mascotContent.badgeLabel}
        />

        {/* Active View */}
        {activeTab === "vault" && (
          <VaultDashboard
            commitments={commitments}
            vaultApps={vaultApps}
            timeBankMinutes={timeBankMinutes}
            debtMinutes={debtMinutes}
            unlockStrategy={unlockStrategy}
            persona={persona}
            unlockRemainingSeconds={unlockRemainingSeconds}
            isEmergencyCountdown={isEmergencyCountdown}
            emergencyLogs={emergencyLogs}
            isGeneratingRule={isGeneratingRule}
            lastRuleBanner={lastRuleBanner}
            onChangeUnlockStrategy={setUnlockStrategy}
            onChangePersona={setPersona}
            onAddNaturalCommitment={handleAddNaturalCommitment}
            onAddEcosystemQuickTask={handleAddEcosystemQuickTask}
            onDeleteCommitment={handleDeleteCommitment}
            onToggleVaultApp={handleToggleVaultApp}
            onAddVaultApp={handleAddVaultApp}
            onRemoveVaultApp={handleRemoveVaultApp}
            onSelectVerifyTask={handleSelectVerifyTask}
            onEmergencyUnlock={handleEmergencyUnlock}
            onStartTimeBankSession={handleStartTimeBankSession}
            onLockVaultNow={handleLockVaultNow}
          />
        )}

        {activeTab === "verify" && (
          <VerificationCenter
            commitments={commitments}
            selectedTaskId={selectedVerifyTaskId}
            geminiApiKey={geminiApiKey}
            persona={persona}
            operationMode={operationMode}
            onSelectTask={setSelectedVerifyTaskId}
            onOpenSetupTab={() => setActiveTab("setup")}
            onVerificationResult={handleVerificationResult}
          />
        )}

        {activeTab === "supervisor" && (
          <SupervisorPanel
            operationMode={operationMode}
            parentPin={parentPin}
            parentUnlocked={parentUnlocked}
            commitments={commitments}
            reports={reports}
            emergencyLogs={emergencyLogs}
            onChangeOperationMode={setOperationMode}
            onUnlockParent={handleUnlockParent}
            onLockParent={() => setParentUnlocked(false)}
            onChangeParentPin={handleChangeParentPin}
            onAssignRemoteTask={handleAssignRemoteTask}
            onReviewReport={handleReviewReport}
            onBonusMinutes={handleBonusMinutes}
          />
        )}

        {activeTab === "setup" && (
          <LockSetupPanel
            geminiApiKey={geminiApiKey}
            syncToken={vaultApiKey}
            unlockStrategy={unlockStrategy}
            effectsEnabled={effectsEnabled}
            vaultApps={vaultApps}
            onSaveGeminiKey={handleSaveGeminiKey}
            onRegenerateToken={handleRegenerateToken}
            onChangeUnlockStrategy={setUnlockStrategy}
            onToggleEffects={toggleEffects}
            onPullServerState={handlePullServerState}
          />
        )}
      </main>

      {/* Ecosystem Footer */}
      <div className="relative z-10">
        <EcosystemFooter />
      </div>

      {/* Mobile Bottom Navigation Bar (Pinned for iPhone) */}
      <nav
        aria-label="Thanh điều hướng di động"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t-2 border-[#EBD5C3] dark:border-[#4A352B] bg-[#FFF9F2]/96 dark:bg-[#1E1612]/96 backdrop-blur-md pb-safe"
      >
        <div className="grid grid-cols-4 gap-1 px-2 pt-1.5 pb-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex flex-col items-center justify-center gap-0.5 py-1.5 px-1 rounded-2xl transition-all cursor-pointer ${
                  active
                    ? "bg-[#FDE293] text-[#3A2418] font-black shadow-xs"
                    : "text-[#765442] dark:text-[#D4B8A6] font-bold"
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[10px] leading-tight truncate max-w-full">
                  {item.shortLabel}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
