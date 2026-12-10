"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Gift,
  HelpCircle,
  Loader2,
  Lock,
  Megaphone,
  PartyPopper,
  Shield,
  Wand2,
  X,
} from "lucide-react";
import type { User } from "firebase/auth";
import { ThamieLogo } from "@/components/ThamieLogo";
import {
  detectTimeOfDayFromDate,
  MeadowBackdrop,
  type SkyTimeOfDay,
} from "@/components/MeadowBackdrop";
import { MascotGuide } from "@/components/MascotGuide";
import { AmbientEffects } from "@/components/AmbientEffects";
import { AuthMenu } from "@/components/AuthMenu";
import { EcosystemSwitcher } from "@/components/EcosystemSwitcher";
import { LoginGate } from "@/components/LoginGate";
import { OnboardingFlow } from "@/components/OnboardingFlow";
import { ProductTour } from "@/components/ProductTour";
import { ScheduleScanModal } from "@/components/ScheduleScanModal";
import { ModeDashboardModal } from "@/components/ModeDashboardModal";
import { IronPactCreator } from "@/components/IronPactCreator";
import { getModeSpec, resolveProfileModeId } from "@/lib/discipline-modes";
import type { ParsedScheduleTask } from "@/lib/schedule-utils";
import { TaskVerifyRoom } from "@/components/TaskVerifyRoom";
import { RewardWalletScreen } from "@/components/RewardWalletScreen";
import { VaultDashboard } from "@/components/VaultDashboard";
import { SupervisorPanel } from "@/components/SupervisorPanel";
import { LockSetupPanel } from "@/components/LockSetupPanel";
import {
  INITIAL_VAULT_APPS,
  PERSONA_META,
} from "@/lib/mock-data";
import { CLIENT_STORAGE_KEYS, clientStorage } from "@/lib/client-storage";
import {
  compressProofImageThumbnail,
  hashParentPin,
  loadDisciplineProfile,
  loadSystemBroadcast,
  loadUserVaultFromCloud,
  saveActiveRewardToCloud,
  saveDisciplineProfile,
  saveUserVaultToCloud,
  subscribeAuthState,
  upsertHubCommitmentFromClient,
  type SystemBroadcastConfig,
} from "@/lib/firebase";
import { thamieSound } from "@/lib/sound";
import {
  ActiveRewardSession,
  ApprovalMode,
  AppTab,
  Commitment,
  DisciplineModeId,
  DisciplineProfile,
  EcosystemQuickTask,
  EmergencyLog,
  GeneratedRuleResponse,
  ModeratorPersona,
  OperationMode,
  ReportSubmission,
  TaskCategory,
  UnlockedRewardItem,
  UnlockStrategy,
  VaultAppItem,
  VerifierType,
} from "@/types/discipline";

const NAV_ITEMS: {
  id: AppTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: "vault", label: "Két Sắt", icon: Lock },
  { id: "rules", label: "Tạo Luật", icon: Wand2 },
  { id: "rewards", label: "Thưởng", icon: Gift },
  { id: "shield", label: "Lá Chắn", icon: Shield },
];

const EXTRA_KEYS = {
  sound: "thamie_sound_v6",
  mascot: "thamie_mascot_v6",
  sky: "thamie_sky_v6",
  profile: "thamie_discipline_profile_v7",
  rewards: "thamie_unlocked_rewards_v8",
};

const DEFAULT_BLOCKED_TARGETS = [
  "facebook.com",
  "tiktok.com",
  "youtube.com",
  "instagram.com",
];

function mapVerifierToCategory(verifierType: VerifierType): TaskCategory {
  if (verifierType === "HEALTH_SYNC") return "HEALTH_WORKOUT";
  if (verifierType === "HOMEWORK_GRADE") return "HOMEWORK_PAPER";
  if (verifierType === "STUDY_QUIZ") return "WEB_STUDY";
  return "CUSTOM_LIFE";
}

export default function HomePage() {
  const [activeTab, setActiveTab] = useState<AppTab>("vault");
  const [hydrated, setHydrated] = useState(false);

  // Serene 5-time-of-day sky (defaults to "noon" on SSR to guarantee 0 hydration mismatch)
  const [skyPreference, setSkyPreference] = useState<SkyTimeOfDay | "auto">("auto");
  const [autoSky, setAutoSky] = useState<SkyTimeOfDay>("noon");

  // Lightweight toggles
  const [effectsEnabled, setEffectsEnabled] = useState(true);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [mascotVisible, setMascotVisible] = useState(true);

  // Core Vault & Commitment State (Clean empty defaults — zero mock/demo tasks for new users)
  const [commitments, setCommitments] = useState<Commitment[]>([]);
  const [vaultApps, setVaultApps] = useState<VaultAppItem[]>(INITIAL_VAULT_APPS);
  const [reports, setReports] = useState<ReportSubmission[]>([]);
  const [timeBankMinutes, setTimeBankMinutes] = useState<number>(0);
  const [debtMinutes, setDebtMinutes] = useState<number>(0);
  const [emergencyLogs, setEmergencyLogs] = useState<EmergencyLog[]>([]);
  const [unlockStrategy, setUnlockStrategy] = useState<UnlockStrategy>("ALL_OR_NOTHING");
  const [persona, setPersona] = useState<ModeratorPersona>("GENTLE_THAMIE");
  const [operationMode, setOperationMode] = useState<OperationMode>("SUPERVISOR");
  const [parentPin, setParentPin] = useState<string>("1234");
  const [parentUnlocked, setParentUnlocked] = useState<boolean>(false);

  const [selectedVerifyTaskId, setSelectedVerifyTaskId] = useState<string | null>("c-1");
  const [verifySubTab, setVerifySubTab] = useState<"quick" | "live-coach">("quick");
  const [inVerifyRoom, setInVerifyRoom] = useState<boolean>(false);

  const [unlockRemainingSeconds, setUnlockRemainingSeconds] = useState<number>(0);
  const [isEmergencyCountdown, setIsEmergencyCountdown] = useState<boolean>(false);
  const [disciplineDebt, setDisciplineDebt] = useState<number>(0);
  const [justUnlocked, setJustUnlocked] = useState<boolean>(false);

  const [celebration, setCelebration] = useState<{
    title: string;
    subtitle: string;
  } | null>(null);

  const [isGeneratingRule, setIsGeneratingRule] = useState(false);
  const [lastRuleBanner, setLastRuleBanner] = useState<string | null>(null);

  const [geminiApiKey, setGeminiApiKey] = useState<string>("");
  const [vaultApiKey, setVaultApiKey] = useState<string>("thm_vault_252_local_key");
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState<boolean>(false);
  const [cloudSyncing, setCloudSyncing] = useState<boolean>(false);
  const [broadcast, setBroadcast] = useState<SystemBroadcastConfig | null>(null);
  const [broadcastDismissed, setBroadcastDismissed] = useState(false);
  const [aiUsageCount, setAiUsageCount] = useState<number>(0);
  const [disciplineProfile, setDisciplineProfile] =
    useState<DisciplineProfile | null>(null);
  const [showOnboarding, setShowOnboarding] = useState<boolean>(false);
  const [showTour, setShowTour] = useState<boolean>(false);
  const [autoOpenCalendar, setAutoOpenCalendar] = useState<boolean>(false);
  const [scheduleScanOpen, setScheduleScanOpen] = useState<boolean>(false);
  const [initialDraftTasks, setInitialDraftTasks] = useState<ParsedScheduleTask[] | null>(
    null
  );
  const [modeModalOpen, setModeModalOpen] = useState<boolean>(false);
  const [unlockedRewards, setUnlockedRewards] = useState<UnlockedRewardItem[]>([]);
  const [activeReward, setActiveReward] = useState<ActiveRewardSession | null>(null);

  const activeSky: SkyTimeOfDay =
    skyPreference === "auto" ? autoSky : skyPreference;

  // Apply soft night/twilight contrast class automatically based on active sky
  useEffect(() => {
    const isDarkSky = activeSky === "twilight" || activeSky === "night";
    document.documentElement.classList.toggle("dark", isDarkSky);
  }, [activeSky]);

  // Real-time Sky Sync: update device time immediately on mount and every 60 seconds
  useEffect(() => {
    const syncClock = () => setAutoSky(detectTimeOfDayFromDate(new Date()));
    syncClock();
    const interval = setInterval(syncClock, 60 * 1000);
    return () => clearInterval(interval);
  }, []);

  // Hydrate saved preferences & auto-detect local hour on client
  useEffect(() => {
    try {
      const savedSky = clientStorage.getString(EXTRA_KEYS.sky);
      if (
        savedSky === "auto" ||
        savedSky === "dawn" ||
        savedSky === "noon" ||
        savedSky === "sunset" ||
        savedSky === "twilight" ||
        savedSky === "night"
      ) {
        setSkyPreference(savedSky);
      }

      if (clientStorage.getString(CLIENT_STORAGE_KEYS.effects) === "off") {
        setEffectsEnabled(false);
      }
      if (clientStorage.getString(EXTRA_KEYS.sound) === "off") {
        setSoundEnabled(false);
      }
      if (clientStorage.getString(EXTRA_KEYS.mascot) === "off") {
        setMascotVisible(false);
      }

      const savedGemini = clientStorage.getString(CLIENT_STORAGE_KEYS.geminiKey);
      if (savedGemini) setGeminiApiKey(savedGemini);

      const savedVaultKey = clientStorage.getString(CLIENT_STORAGE_KEYS.vaultToken);
      if (savedVaultKey) {
        setVaultApiKey(savedVaultKey);
      } else {
        const generated = `thm_${Math.random().toString(36).slice(2, 10)}_${Date.now().toString(36).slice(-4)}`;
        clientStorage.setString(CLIENT_STORAGE_KEYS.vaultToken, generated);
        setVaultApiKey(generated);
      }

      const savedCommitments = clientStorage.getJson<Commitment[]>(
        CLIENT_STORAGE_KEYS.commitments
      );
      if (Array.isArray(savedCommitments) && savedCommitments.length > 0) {
        setCommitments(savedCommitments);
      }
      const savedVaultApps = clientStorage.getJson<VaultAppItem[]>(
        CLIENT_STORAGE_KEYS.vaultApps
      );
      if (Array.isArray(savedVaultApps) && savedVaultApps.length > 0) {
        setVaultApps(savedVaultApps);
      }
      const savedStrategy = clientStorage.getString(CLIENT_STORAGE_KEYS.strategy);
      if (savedStrategy === "ALL_OR_NOTHING" || savedStrategy === "TIME_BANK") {
        setUnlockStrategy(savedStrategy);
      }
      const savedPersona = clientStorage.getString(CLIENT_STORAGE_KEYS.persona);
      if (
        savedPersona === "STRICT_MAVIS" ||
        savedPersona === "FUNNY_COACH" ||
        savedPersona === "GENTLE_THAMIE"
      ) {
        setPersona(savedPersona);
      }
      const savedTimeBank = clientStorage.getString(CLIENT_STORAGE_KEYS.timeBank);
      if (savedTimeBank && !Number.isNaN(Number(savedTimeBank))) {
        setTimeBankMinutes(Number(savedTimeBank));
      }
      const savedDebt = clientStorage.getString(CLIENT_STORAGE_KEYS.debtMinutes);
      if (savedDebt && !Number.isNaN(Number(savedDebt))) {
        setDebtMinutes(Number(savedDebt));
        setDisciplineDebt(Math.floor(Number(savedDebt) / 10));
      }
      const savedLogs = clientStorage.getJson<EmergencyLog[]>(
        CLIENT_STORAGE_KEYS.emergencyLogs
      );
      if (Array.isArray(savedLogs)) {
        setEmergencyLogs(savedLogs);
      }
      const savedOpMode = clientStorage.getString(CLIENT_STORAGE_KEYS.operationMode);
      if (savedOpMode === "SOLO" || savedOpMode === "SUPERVISOR") {
        setOperationMode(savedOpMode);
      }
      const savedPin = clientStorage.getString(CLIENT_STORAGE_KEYS.parentPin);
      if (savedPin && /^\d{4}$/.test(savedPin)) {
        setParentPin(savedPin);
      }

      const savedProfile = clientStorage.getJson<DisciplineProfile>(
        EXTRA_KEYS.profile
      );
      if (savedProfile?.onboardingCompleted) {
        setDisciplineProfile(savedProfile);
        setShowOnboarding(false);
      } else {
        setShowOnboarding(true);
      }

      const savedRewards = clientStorage.getJson<UnlockedRewardItem[]>(
        EXTRA_KEYS.rewards
      );
      if (Array.isArray(savedRewards)) {
        setUnlockedRewards(savedRewards);
      }

      const params = new URLSearchParams(window.location.search);
      const taskParam = params.get("task");
      if (taskParam) {
        setSelectedVerifyTaskId(taskParam);
        setInVerifyRoom(true);
      }
      const tabParam = params.get("tab");
      if (tabParam === "vault" || tabParam === "rules" || tabParam === "rewards" || tabParam === "shield") {
        setActiveTab(tabParam);
      } else if (tabParam === "verify") {
        setActiveTab("rules");
      } else if (tabParam === "setup") {
        setActiveTab("shield");
      } else if (tabParam === "supervisor") {
        setActiveTab("rewards");
      }
    } catch {
      // Ignore storage errors
    } finally {
      setHydrated(true);
    }

    // Load global System Broadcast Banner from Firestore `system_config/global`
    loadSystemBroadcast().then((cfg) => {
      if (cfg && cfg.enabled && cfg.message.trim()) {
        setBroadcast(cfg);
      }
    });
  }, []);

  // Persist changes to clientStorage, API bridge, and Cloud Firestore
  useEffect(() => {
    if (!hydrated) return;
    clientStorage.setJson(CLIENT_STORAGE_KEYS.commitments, commitments);
    clientStorage.setJson(CLIENT_STORAGE_KEYS.vaultApps, vaultApps);
    clientStorage.setString(CLIENT_STORAGE_KEYS.strategy, unlockStrategy);
    clientStorage.setString(CLIENT_STORAGE_KEYS.persona, persona);
    clientStorage.setString(CLIENT_STORAGE_KEYS.timeBank, String(timeBankMinutes));
    clientStorage.setString(CLIENT_STORAGE_KEYS.debtMinutes, String(debtMinutes));
    clientStorage.setJson(CLIENT_STORAGE_KEYS.emergencyLogs, emergencyLogs);
    clientStorage.setString(CLIENT_STORAGE_KEYS.operationMode, operationMode);
    clientStorage.setString(CLIENT_STORAGE_KEYS.parentPin, parentPin);
    clientStorage.setJson(EXTRA_KEYS.rewards, unlockedRewards);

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
        aiUsageCount,
        streakDays: commitments.some((c) => c.status === "COMPLETED") ? 7 : 6,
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
      if (!user) {
        setCommitments([]);
        setReports([]);
        setUnlockedRewards([]);
        setDisciplineProfile(null);
        setShowOnboarding(false);
        setShowTour(false);
        setAuthReady(true);
        return;
      }

      setCloudSyncing(true);
      try {
        const [cloud, cloudProfile] = await Promise.all([
          loadUserVaultFromCloud(user.uid),
          user.email ? loadDisciplineProfile(user.email) : Promise.resolve(null),
        ]);

        if (cloudProfile?.onboardingCompleted) {
          setDisciplineProfile(cloudProfile);
          clientStorage.setJson(EXTRA_KEYS.profile, cloudProfile);
          setShowOnboarding(false);
          setUnlockStrategy(
            cloudProfile.rewardMode === "all_done" ? "ALL_OR_NOTHING" : "TIME_BANK"
          );
          setOperationMode(cloudProfile.role === "parent" ? "SUPERVISOR" : "SOLO");
          if (cloudProfile.tourCompleted !== true) {
            setShowTour(true);
          }
        } else {
          setShowOnboarding(true);
        }

        if (cloud) {
          if (Array.isArray(cloud.commitments)) {
            setCommitments(cloud.commitments);
          } else {
            setCommitments([]);
          }
          if (Array.isArray(cloud.vaultApps) && cloud.vaultApps.length > 0) {
            setVaultApps(cloud.vaultApps);
          }
          if (Array.isArray(cloud.reports)) setReports(cloud.reports);
          if (Array.isArray(cloud.emergencyLogs)) setEmergencyLogs(cloud.emergencyLogs);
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
        } else {
          // Brand new account: clean empty vault, zero demo tasks
          setCommitments([]);
          setReports([]);
          setUnlockedRewards([]);
          setTimeBankMinutes(0);
        }
      } finally {
        setCloudSyncing(false);
        setAuthReady(true);
      }
    });
    return () => unsub();
  }, []);

  // Auto-sync signed-in email to localStorage + custom event for Chrome Extension (zero manual token)
  useEffect(() => {
    if (typeof window === "undefined") return;
    const email = authUser?.email?.trim().toLowerCase() || "";
    try {
      if (email) {
        window.localStorage.setItem("thamie_shield_email", email);
      } else {
        window.localStorage.removeItem("thamie_shield_email");
      }
      window.dispatchEvent(
        new CustomEvent("thamie-shield-sync", {
          detail: { email, apiBaseUrl: window.location.origin },
        })
      );
    } catch {
      // ignore storage errors
    }
  }, [authUser?.email]);

  // Notify Chrome Extension immediately whenever lock state, blocked targets, or active reward changes
  useEffect(() => {
    if (!hydrated || typeof window === "undefined") return;
    const email = authUser?.email?.trim().toLowerCase() || "";
    if (!email) return;
    const timer = setTimeout(() => {
      window.dispatchEvent(
        new CustomEvent("thamie-shield-state-changed", {
          detail: { email, apiBaseUrl: window.location.origin },
        })
      );
    }, 350);
    return () => clearTimeout(timer);
  }, [
    hydrated,
    authUser?.email,
    commitments,
    disciplineProfile?.blockedTargets,
    activeReward,
    unlockRemainingSeconds,
  ]);

  // Real-time unlock countdown ticker -> auto-locks immediately when hitting 00:00
  useEffect(() => {
    if (unlockRemainingSeconds <= 0) return;
    const timer = setInterval(() => {
      setUnlockRemainingSeconds((prev) => {
        if (prev <= 1) {
          setIsEmergencyCountdown(false);
          setActiveReward(null);
          if (authUser?.email) {
            saveActiveRewardToCloud(authUser.email, null).catch(() => {});
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [unlockRemainingSeconds, authUser?.email]);

  const toggleEffects = () => {
    thamieSound.click(soundEnabled);
    setEffectsEnabled((prev) => {
      const next = !prev;
      clientStorage.setString(CLIENT_STORAGE_KEYS.effects, next ? "on" : "off");
      return next;
    });
  };

  const toggleSound = () => {
    setSoundEnabled((prev) => {
      const next = !prev;
      clientStorage.setString(EXTRA_KEYS.sound, next ? "on" : "off");
      if (next) thamieSound.click(true);
      return next;
    });
  };

  const toggleMascot = () => {
    thamieSound.click(soundEnabled);
    setMascotVisible((prev) => {
      const next = !prev;
      clientStorage.setString(EXTRA_KEYS.mascot, next ? "on" : "off");
      return next;
    });
  };

  const handleChangeSkyPreference = (sky: SkyTimeOfDay | "auto") => {
    thamieSound.click(soundEnabled);
    setSkyPreference(sky);
    clientStorage.setString(EXTRA_KEYS.sky, sky);
  };

  const handleSaveGeminiKey = (key: string) => {
    setGeminiApiKey(key);
    if (key) {
      clientStorage.setString(CLIENT_STORAGE_KEYS.geminiKey, key);
    } else {
      clientStorage.remove(CLIENT_STORAGE_KEYS.geminiKey);
    }
    thamieSound.success(soundEnabled);
  };

  const handleRegenerateToken = () => {
    const nextToken = `thm_${Math.random().toString(36).slice(2, 10)}_${Date.now().toString(36).slice(-4)}`;
    setVaultApiKey(nextToken);
    clientStorage.setString(CLIENT_STORAGE_KEYS.vaultToken, nextToken);
    thamieSound.click(soundEnabled);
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
        if (Array.isArray(data.state.commitments)) setCommitments(data.state.commitments);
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

  const handleAddNaturalCommitment = async (title: string, rewardMinutes: number) => {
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
          userEmail: authUser?.email || undefined,
          userId: authUser?.uid || undefined,
        }),
      });
      if (!res.ok) throw new Error("Generate rule failed");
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
        dueDate: "Hôm nay",
        aiNote: rule.ai_note,
        ruleSource: rule.source,
      };
      setCommitments((prev) => [newItem, ...prev]);
      setAiUsageCount((c) => c + 1);
      setLastRuleBanner(`✨ ${rule.ai_note}`);
      thamieSound.success(soundEnabled);
    } catch {
      setLastRuleBanner("⚠️ Chưa kết nối được AI tạo luật, vui lòng thử lại.");
      thamieSound.alert(soundEnabled);
    } finally {
      setIsGeneratingRule(false);
    }
  };

  const handleAddEcosystemQuickTask = (tpl: EcosystemQuickTask) => {
    const code = `#${Math.floor(1000 + Math.random() * 9000)}`;
    const newItem: Commitment = {
      id: `c-eco-${Date.now()}`,
      title: tpl.defaultTitle,
      taskCategory: tpl.taskCategory,
      verifierType: tpl.verifierType,
      verificationMethod: `Thực hiện trên ${tpl.appName} và nộp minh chứng`,
      targetCriteria: tpl.targetCriteria,
      antiCheatChallenge: `${tpl.antiCheatTemplate} (${code})`,
      approvalMode: "AI_AUTO",
      minPassScore: 7.0,
      rewardMinutes: tpl.defaultRewardMinutes,
      status: "PENDING",
      assignedBy: "Tự cam kết (Solo)",
      dueDate: "Hôm nay",
      ecosystemAppName: tpl.appName,
      ecosystemAppUrl: tpl.appUrl,
      ruleSource: "ecosystem",
    };
    setCommitments((prev) => [newItem, ...prev]);
    setLastRuleBanner(`🦋 Đã thêm nhiệm vụ từ ${tpl.appName}`);
    thamieSound.success(soundEnabled);
  };

  const handleDeleteCommitment = (id: string) => {
    thamieSound.click(soundEnabled);
    setCommitments((prev) => prev.filter((c) => c.id !== id));
  };

  const handleUnlockParent = (pinAttempt: string) => {
    if (pinAttempt === parentPin) {
      setParentUnlocked(true);
      thamieSound.success(soundEnabled);
      return true;
    }
    thamieSound.alert(soundEnabled);
    return false;
  };

  const handleAssignRemoteTask = (payload: {
    title: string;
    verifierType: VerifierType;
    approvalMode: ApprovalMode;
    minPassScore: number;
    minCompletionPercent: number;
    rewardMinutes: number;
  }) => {
    const code = `#${Math.floor(1000 + Math.random() * 9000)}`;
    const antiCheat =
      payload.verifierType === "HOMEWORK_GRADE"
        ? `Viết tay mã ${code} vào góc giấy bài làm`
        : `Chụp trực tiếp kèm mã ${code}`;

    const newItem: Commitment = {
      id: `c-${Date.now()}`,
      title: payload.title,
      taskCategory: mapVerifierToCategory(payload.verifierType),
      verifierType: payload.verifierType,
      verificationMethod: "Nộp minh chứng theo yêu cầu Phụ huynh",
      targetCriteria:
        payload.approvalMode === "HYBRID_CONDITIONAL"
          ? `Đủ ≥ ${payload.minCompletionPercent}% và ≥ ${payload.minPassScore.toFixed(1)}/10`
          : "Chờ Phụ huynh duyệt tay",
      antiCheatChallenge: antiCheat,
      approvalMode: payload.approvalMode,
      minPassScore: payload.minPassScore,
      minCompletionPercent: payload.minCompletionPercent,
      rewardMinutes: payload.rewardMinutes,
      status: "PENDING",
      assignedBy: "Phụ huynh / Giám sát",
      dueDate: "Hôm nay",
      ruleSource: "smart-fallback",
    };
    setCommitments((prev) => [newItem, ...prev]);
    thamieSound.success(soundEnabled);
  };

  const handleToggleVaultApp = (id: string) => {
    thamieSound.click(soundEnabled);
    setVaultApps((prev) =>
      prev.map((app) => (app.id === id ? { ...app, isLocked: !app.isLocked } : app))
    );
  };

  const handleAddVaultApp = (name: string, category: string) => {
    thamieSound.click(soundEnabled);
    setVaultApps((prev) => [
      ...prev,
      { id: `app-${Date.now()}`, name, category, emoji: "🔒", isLocked: true, isCustom: true },
    ]);
  };

  const handleRemoveVaultApp = (id: string) => {
    thamieSound.click(soundEnabled);
    setVaultApps((prev) => prev.filter((a) => a.id !== id));
  };

  const handleCompleteOnboarding = async (
    profile: DisciplineProfile,
    rawParentPin?: string
  ) => {
    setDisciplineProfile(profile);
    clientStorage.setJson(EXTRA_KEYS.profile, profile);
    setUnlockStrategy(
      profile.rewardMode === "all_done" ? "ALL_OR_NOTHING" : "TIME_BANK"
    );
    setOperationMode(profile.role === "parent" ? "SUPERVISOR" : "SOLO");
    if (rawParentPin && rawParentPin.length >= 4) {
      setParentPin(rawParentPin.slice(0, 4));
    }
    if (authUser?.email) {
      await saveDisciplineProfile(authUser.email, profile);
    }
    setShowOnboarding(false);
    setActiveTab("vault");
    if (profile.tourCompleted !== true) {
      setShowTour(true);
    }
    thamieSound.unlock(soundEnabled);
  };

  const handleCompleteTour = async () => {
    setShowTour(false);
    if (!disciplineProfile) return;
    const updated: DisciplineProfile = {
      ...disciplineProfile,
      tourCompleted: true,
      updatedAt: new Date().toISOString(),
    };
    setDisciplineProfile(updated);
    clientStorage.setJson(EXTRA_KEYS.profile, updated);
    if (authUser?.email) {
      await saveDisciplineProfile(authUser.email, updated);
    }
  };

  const handleReplayTour = () => {
    thamieSound.click(soundEnabled);
    setInVerifyRoom(false);
    setActiveTab("vault");
    setShowTour(true);
  };

  const handleApplyDisciplineMode = async (payload: {
    modeId: DisciplineModeId;
    rawParentPin?: string;
    buddyContact?: string;
  }) => {
    const spec = getModeSpec(payload.modeId);
    const parentPinHash = payload.rawParentPin
      ? await hashParentPin(payload.rawParentPin)
      : disciplineProfile?.parentPinHash;

    const baseProfile: DisciplineProfile = disciplineProfile || {
      onboardingCompleted: true,
      role: spec.mappedRole,
      strictness: spec.mappedStrictness,
      rewardMode: unlockStrategy === "ALL_OR_NOTHING" ? "all_done" : "per_task",
      blockedTargets: DEFAULT_BLOCKED_TARGETS,
      updatedAt: new Date().toISOString(),
    };

    const updated: DisciplineProfile = {
      ...baseProfile,
      modeId: payload.modeId,
      role: spec.mappedRole,
      strictness: spec.mappedStrictness,
      ...(parentPinHash ? { parentPinHash } : {}),
      ...(payload.buddyContact !== undefined
        ? { buddyContact: payload.buddyContact }
        : {}),
      updatedAt: new Date().toISOString(),
    };

    setDisciplineProfile(updated);
    clientStorage.setJson(EXTRA_KEYS.profile, updated);
    setOperationMode(spec.mappedRole === "parent" ? "SUPERVISOR" : "SOLO");
    if (payload.rawParentPin && payload.rawParentPin.length >= 4) {
      setParentPin(payload.rawParentPin.slice(0, 4));
    }
    if (authUser?.email) {
      await saveDisciplineProfile(authUser.email, updated);
    }
    thamieSound.success(soundEnabled);
  };

  const handleResetProfile = () => {
    setShowOnboarding(true);
    thamieSound.click(soundEnabled);
  };

  const handleUpdateBlockedTargets = async (nextTargets: string[]) => {
    const baseProfile: DisciplineProfile = disciplineProfile || {
      onboardingCompleted: true,
      role: operationMode === "SUPERVISOR" ? "parent" : "self",
      strictness: "strict",
      rewardMode: unlockStrategy === "ALL_OR_NOTHING" ? "all_done" : "per_task",
      blockedTargets: DEFAULT_BLOCKED_TARGETS,
      updatedAt: new Date().toISOString(),
    };
    const updated: DisciplineProfile = {
      ...baseProfile,
      blockedTargets: nextTargets,
      updatedAt: new Date().toISOString(),
    };
    setDisciplineProfile(updated);
    clientStorage.setJson(EXTRA_KEYS.profile, updated);
    thamieSound.click(soundEnabled);

    if (authUser?.email) {
      await saveDisciplineProfile(authUser.email, updated);
    }
  };

  const handleSealIronPact = async (newCommitment: Commitment) => {
    setCommitments((prev) => [newCommitment, ...prev]);

    if (authUser?.email) {
      const todayVN = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Ho_Chi_Minh",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(new Date());

      await upsertHubCommitmentFromClient({
        email: authUser.email,
        source: newCommitment.ecosystemAppName || "Tự tạo",
        taskId: newCommitment.id,
        title: newCommitment.title,
        dueDate: todayVN,
        returnUrl: newCommitment.ecosystemAppUrl || "",
        rewardMinutes: newCommitment.rewardMinutes,
        rewardLabel: newCommitment.rewardLabel,
        status: "locked_pending",
        lockedAt: newCommitment.lockedAt || Date.now(),
        calendarEventId: newCommitment.calendarEventId,
        scheduledStart: newCommitment.scheduledStart,
        scheduledEnd: newCommitment.scheduledEnd,
        durationMinutes: newCommitment.durationMinutes,
      });
    }

    setActiveTab("vault");
    setInVerifyRoom(false);
    thamieSound.success(soundEnabled);
  };

  const handleSealBatchPacts = async (newList: Commitment[]) => {
    if (newList.length === 0) return;
    setCommitments((prev) => [...newList, ...prev]);

    if (authUser?.email) {
      const todayVN = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Ho_Chi_Minh",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(new Date());

      await Promise.all(
        newList.map((item) =>
          upsertHubCommitmentFromClient({
            email: authUser.email!,
            source: item.ecosystemAppName || "Tự tạo",
            taskId: item.id,
            title: item.title,
            dueDate: todayVN,
            returnUrl: item.ecosystemAppUrl || "",
            rewardMinutes: item.rewardMinutes,
            rewardLabel: item.rewardLabel,
            status: "locked_pending",
            lockedAt: item.lockedAt || Date.now(),
            calendarEventId: item.calendarEventId,
            scheduledStart: item.scheduledStart,
            scheduledEnd: item.scheduledEnd,
            durationMinutes: item.durationMinutes,
          })
        )
      );
    }

    setActiveTab("vault");
    setInVerifyRoom(false);
    setScheduleScanOpen(false);
    setInitialDraftTasks(null);
    thamieSound.unlock(soundEnabled);
  };

  const handleOpenTaskRoom = (commitmentId: string) => {
    const task = commitments.find((c) => c.id === commitmentId);
    thamieSound.click(soundEnabled);
    setSelectedVerifyTaskId(commitmentId);
    setVerifySubTab(task?.verifierType === "HEALTH_SYNC" ? "live-coach" : "quick");
    setInVerifyRoom(true);
  };

  const handleSelectVerifyTask = (commitmentId: string, openLiveCoach = false) => {
    thamieSound.click(soundEnabled);
    setSelectedVerifyTaskId(commitmentId);
    setVerifySubTab(openLiveCoach ? "live-coach" : "quick");
    setInVerifyRoom(true);
  };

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
      studentName: operationMode === "SUPERVISOR" ? "Con / Học sinh" : "Bạn (Solo)",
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
          ? "Đang ở trạng thái PENDING_APPROVAL chờ Phụ huynh bấm duyệt."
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
    setAiUsageCount((c) => c + 1);

    if (!payload.passed) {
      thamieSound.alert(soundEnabled);
      return;
    }

    const updatedCommitments: Commitment[] = commitments.map((c) =>
      c.id === payload.commitmentId
        ? { ...c, status: needsHuman ? "WAITING_APPROVAL" : "COMPLETED", parentNote: null }
        : c
    );
    setCommitments(updatedCommitments);

    if (!needsHuman) {
      const paidDebt = Math.min(debtMinutes, target.rewardMinutes);
      const netReward = target.rewardMinutes - paidDebt;
      const nextTimeBank = timeBankMinutes + netReward;

      if (paidDebt > 0) setDebtMinutes((prev) => Math.max(0, prev - paidDebt));
      setTimeBankMinutes(nextTimeBank);

      const remainingPending = updatedCommitments.filter((c) => c.status !== "COMPLETED").length;
      const unlockedNow =
        unlockStrategy === "TIME_BANK" ? netReward > 0 : remainingPending === 0;

      if (unlockedNow) {
        setIsEmergencyCountdown(false);
        const minutesToGrant =
          unlockStrategy === "TIME_BANK"
            ? Math.max(netReward, 1)
            : Math.max(nextTimeBank, 30);
        setUnlockRemainingSeconds((prev) => prev + minutesToGrant * 60);
        triggerUnlockCelebration();
      } else {
        thamieSound.success(soundEnabled);
      }

      setCelebration({
        title: unlockedNow ? "🎉 Két Sắt đã mở khóa!" : `✨ Hoàn thành (+${target.rewardMinutes}p)`,
        subtitle: unlockedNow
          ? "Đồng hồ giải trí đã bắt đầu — hết giờ sẽ tự khóa lại."
          : `Còn ${remainingPending} nhiệm vụ nữa để mở toàn bộ Két.`,
      });
    } else {
      thamieSound.success(soundEnabled);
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
                  decision === "REJECTED" ? parentMessage || "Kiểm tra lại rồi nộp lại nhé!" : null,
              }
            : c
        )
      );
      if (decision === "APPROVED") {
        setTimeBankMinutes((prev) => prev + rewardToGrant);
        setIsEmergencyCountdown(false);
        setUnlockRemainingSeconds((prev) => prev + rewardToGrant * 60);
        triggerUnlockCelebration();
      } else {
        thamieSound.alert(soundEnabled);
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
    thamieSound.success(soundEnabled);
  };

  const triggerUnlockCelebration = () => {
    setJustUnlocked(true);
    thamieSound.unlock(soundEnabled);
    setTimeout(() => setJustUnlocked(false), 6500);
  };

  const handleSpendTimeBank = async (minutes: number) => {
    if (timeBankMinutes < minutes) return;
    if (authUser?.email) {
      await fetch("/api/v1/time-bank/spend", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: authUser.email, minutes }),
      }).catch(() => {});
    }
    setTimeBankMinutes((prev) => Math.max(0, prev - minutes));
    setIsEmergencyCountdown(false);
    setUnlockRemainingSeconds((prev) => prev + minutes * 60);
    triggerUnlockCelebration();
  };

  const handleEmergencyLoan5Min = async () => {
    if (authUser?.email) {
      await fetch("/api/v1/emergency-loan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: authUser.email }),
      }).catch(() => {});
    }
    setDisciplineDebt((d) => d + 1);
    setDebtMinutes((prev) => prev + 10);
    setIsEmergencyCountdown(true);
    setUnlockRemainingSeconds(5 * 60);
    thamieSound.alert(soundEnabled);

    const timeStr = new Date().toLocaleTimeString("vi-VN", {
      hour: "2-digit",
      minute: "2-digit",
    });

    setEmergencyLogs((prev) => [
      {
        id: `emg-${Date.now()}`,
        reason: "Vay khẩn cấp 5 phút (vượt thử thách xác nhận)",
        timestamp: `Hôm nay, ${timeStr}`,
        deductedMinutes: 0,
        addedDebtMinutes: 10,
      },
      ...prev,
    ]);

    setReports((prev) => [
      {
        id: `r-emg-${Date.now()}`,
        commitmentId: "emergency",
        commitmentTitle: "⚠️ Vay khẩn cấp 5 phút (+1 Nợ kỷ luật)",
        studentName: authUser?.email || "Bạn",
        submittedAt: timeStr,
        verifierType: "LIVE_PHOTO",
        antiCheatPassed: true,
        aiCompletionRate: 0,
        aiScore: 0,
        aiReportSummary: "Đã vượt qua thử thách xác nhận và vay 5 phút mở khóa khẩn cấp (+1 Nợ kỷ luật).",
        feedbackMessage: "Tự động khóa lại sau đúng 5 phút.",
        status: "APPROVED",
      },
      ...prev,
    ]);
  };

  const handleTaskPassedFromRoom = async (payload: {
    commitmentId: string;
    score: number;
    completionPercent: number;
    feedback: string;
    proofImageUrl?: string | null;
  }) => {
    const target = commitments.find((c) => c.id === payload.commitmentId);
    if (!target) return;

    await handleVerificationResult({
      commitmentId: payload.commitmentId,
      passed: true,
      antiCheatVerified: true,
      completionPercent: payload.completionPercent,
      score: payload.score,
      feedback: payload.feedback,
      proofImageUrl: payload.proofImageUrl,
    });

    const rewardMode = disciplineProfile?.rewardMode || "per_task";
    const remainingAfter = commitments.filter(
      (c) => c.id !== payload.commitmentId && c.status !== "COMPLETED"
    ).length;

    if (rewardMode === "all_done") {
      if (remainingAfter === 0) {
        setUnlockedRewards((prev) => [
          {
            id: `rw-all-${Date.now()}`,
            title: "Mở Toàn Bộ Hôm Nay",
            target: "ALL",
            minutes: 60,
            sourceTaskTitle: "Hoàn thành 100% danh sách hôm nay",
            used: false,
            unlockedAt: Date.now(),
          },
          ...prev,
        ]);
      }
    } else {
      const rewardTitle =
        target.rewardType === "app_time" && target.rewardApp
          ? `${target.rewardApp} • ${target.rewardMinutes} phút`
          : target.rewardLabel || `Giải trí • ${target.rewardMinutes} phút`;
      const rewardTarget =
        target.rewardType === "app_time" && target.rewardApp
          ? `${target.rewardApp.toLowerCase()}.com`
          : target.rewardType === "unlock_all"
          ? "ALL"
          : "CUSTOM";

      setUnlockedRewards((prev) => [
        {
          id: `rw-${Date.now()}`,
          title: rewardTitle,
          target: rewardTarget,
          minutes: target.rewardMinutes,
          sourceTaskTitle: target.title,
          used: false,
          unlockedAt: Date.now(),
        },
        ...prev,
      ]);
    }
  };

  const handleParentCancelTask = (commitmentId: string) => {
    setCommitments((prev) => prev.filter((c) => c.id !== commitmentId));
    setInVerifyRoom(false);
    thamieSound.click(soundEnabled);
  };

  const handleAcceptFailure = (commitmentId: string) => {
    setCommitments((prev) =>
      prev.map((c) => (c.id === commitmentId ? { ...c, status: "REJECTED" } : c))
    );
    // Confiscate all today's unused rewards & reset Time Bank
    setUnlockedRewards((prev) => prev.filter((r) => r.used));
    setTimeBankMinutes(0);
    setInVerifyRoom(false);
    thamieSound.alert(soundEnabled);
  };

  const handleUseReward = async (reward: UnlockedRewardItem) => {
    const expiresAt = Date.now() + reward.minutes * 60 * 1000;
    const session: ActiveRewardSession = {
      target: reward.target,
      title: reward.title,
      expiresAt,
    };
    setUnlockedRewards((prev) =>
      prev.map((r) => (r.id === reward.id ? { ...r, used: true } : r))
    );
    setActiveReward(session);
    setIsEmergencyCountdown(false);
    setUnlockRemainingSeconds(reward.minutes * 60);
    triggerUnlockCelebration();

    if (authUser?.email) {
      await saveActiveRewardToCloud(authUser.email, session);
    }
  };

  const handleLockVaultNow = () => {
    if (!isEmergencyCountdown && unlockRemainingSeconds > 60) {
      setTimeBankMinutes((prev) => prev + Math.floor(unlockRemainingSeconds / 60));
    }
    setUnlockRemainingSeconds(0);
    setIsEmergencyCountdown(false);
    setActiveReward(null);
    setJustUnlocked(false);
    if (authUser?.email) {
      saveActiveRewardToCloud(authUser.email, null).catch(() => {});
    }
    thamieSound.click(soundEnabled);
  };

  // Concise 1-sentence Butterfly Mascot suggestion
  const mascotInfo = useMemo(() => {
    const firstPending = commitments.find((c) => c.status !== "COMPLETED");
    const pendingCount = commitments.filter((c) => c.status !== "COMPLETED").length;

    if (activeTab === "vault") {
      if (pendingCount === 0 || unlockRemainingSeconds > 0) {
        return {
          message: "Két đã mở rồi — tận hưởng phần thưởng xứng đáng nhé!",
        };
      }
      return {
        message: `Còn ${pendingCount} việc nhỏ nữa là mở Két — làm xong "${firstPending?.title}" nhé!`,
        actionLabel: "Làm ngay",
        onAction: firstPending
          ? () => handleSelectVerifyTask(firstPending.id, false)
          : undefined,
      };
    }
    if (activeTab === "rules") {
      return {
        message: "Chụp trực tiếp hoặc vào Phòng Live để mở khóa Két ngay.",
      };
    }
    if (activeTab === "rewards") {
      return {
        message: "Xem Phiếu Report, duyệt mở khóa và chuỗi Streak 7 ngày.",
      };
    }
    return {
      message: "Chọn app cần khóa và bật Lá chắn bảo vệ cho thiết bị.",
    };
  }, [activeTab, commitments, unlockRemainingSeconds]);

  const isVaultCurrentlyLocked = useMemo(() => {
    if (unlockRemainingSeconds > 0) return false;
    if (commitments.length === 0) return false;
    const pendingCount = commitments.filter((c) => c.status !== "COMPLETED").length;
    if (unlockStrategy === "ALL_OR_NOTHING" && pendingCount === 0) {
      return false;
    }
    return true;
  }, [unlockRemainingSeconds, commitments, unlockStrategy]);

  // 1. Auth Loading Screen (zero flicker while resolving Firebase Auth)
  if (!authReady) {
    return (
      <div className="min-h-dvh flex items-center justify-center relative overflow-hidden">
        <MeadowBackdrop timeOfDay={activeSky} />
        <div className="relative z-20 thamie-card px-6 py-4 flex items-center gap-3 text-sm font-extrabold text-[#3E2723] dark:text-[#F5EFE6]">
          <Loader2 className="w-5 h-5 animate-spin text-[#E5A93C]" />
          <span>Đang mở Két Sắt...</span>
        </div>
      </div>
    );
  }

  // 2. Mandatory Auth Gate (Zero Header, Zero Vault, Zero Demo Data when signed out)
  if (!authUser) {
    return (
      <div className="min-h-dvh flex flex-col relative overflow-x-hidden">
        <MeadowBackdrop timeOfDay={activeSky} />
        <AmbientEffects enabled={effectsEnabled} timeOfDay={activeSky} />
        <LoginGate />
      </div>
    );
  }

  // 3. Dedicated Fullscreen Onboarding (Zero Header / Vault behind it -> eliminates box-on-box!)
  if (hydrated && showOnboarding) {
    return (
      <div className="min-h-dvh flex flex-col relative overflow-x-hidden">
        <MeadowBackdrop timeOfDay={activeSky} />
        <AmbientEffects enabled={effectsEnabled} timeOfDay={activeSky} />
        <OnboardingFlow
          initialProfile={disciplineProfile}
          userEmail={authUser.email}
          userDisplayName={authUser.displayName}
          onComplete={handleCompleteOnboarding}
        />
      </div>
    );
  }

  return (
    <div className="min-h-dvh flex flex-col relative overflow-x-hidden">
      {/* Static 5-time-of-day Meadow/Sky Backdrop (NO zoom/pan/parallax, NO dark neon) */}
      <MeadowBackdrop timeOfDay={activeSky} />

      {/* Gentle light motes / fireflies / petals */}
      <AmbientEffects enabled={effectsEnabled} timeOfDay={activeSky} />

      {/* Interactive 4-Step Spotlight Product Tour */}
      <ProductTour open={showTour} onComplete={handleCompleteTour} />

      {/* AI Schedule Scanner & Draft Review Room (Yellow Light Gate) */}
      <ScheduleScanModal
        open={scheduleScanOpen}
        geminiApiKey={geminiApiKey}
        userEmail={authUser.email}
        userId={authUser.uid}
        initialDraftTasks={initialDraftTasks}
        onClose={() => {
          setScheduleScanOpen(false);
          setInitialDraftTasks(null);
        }}
        onSealBatch={handleSealBatchPacts}
      />

      {/* Discipline Mode Dashboard Modal (5 Modes + Anti-Bypass Lock) */}
      <ModeDashboardModal
        open={modeModalOpen}
        currentModeId={resolveProfileModeId(disciplineProfile)}
        isVaultLocked={isVaultCurrentlyLocked}
        profile={disciplineProfile}
        fallbackParentPin={parentPin}
        onClose={() => setModeModalOpen(false)}
        onApplyMode={handleApplyDisciplineMode}
      />

      {/* MINIMALIST GLASSMORPHISM HEADER */}
      <header className="sticky top-0 z-40 glass-strong border-x-0 border-t-0">
        <div className="max-w-5xl mx-auto px-3 sm:px-4 h-15 flex items-center justify-between gap-2">
          {/* Left: Logo + 9-dot EcosystemSwitcher */}
          <div className="flex items-center gap-2 min-w-0">
            <ThamieLogo size={36} className="shrink-0" />
            <span className="text-sm sm:text-base font-black tracking-tight text-[#2D241E] dark:text-[#F6F4EF] truncate">
              Thamie Kỷ Luật
            </span>
            <EcosystemSwitcher />
          </div>

          {/* Center (Desktop): 4 Compact Pill Tabs */}
          <nav
            aria-label="Điều hướng chính"
            className="hidden md:flex items-center gap-1 p-1 rounded-full bg-white/55 dark:bg-white/10 border border-white/70 dark:border-white/15"
          >
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  data-tour={`tab-${item.id}`}
                  onClick={() => {
                    thamieSound.click(soundEnabled);
                    setInVerifyRoom(false);
                    setAutoOpenCalendar(false);
                    setActiveTab(item.id);
                  }}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-extrabold transition-all cursor-pointer ${
                    active
                      ? "bg-[#985A35] text-white shadow-xs"
                      : "text-[#4A3B31] dark:text-[#DDE3EE] hover:bg-white/60 dark:hover:bg-white/10"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Right: Quick Tour (?) + Clean Avatar Dropdown */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleReplayTour}
              title="Xem lại hướng dẫn nhanh"
              aria-label="Xem lại hướng dẫn nhanh"
              className="w-8 h-8 rounded-full bg-white/65 dark:bg-white/10 hover:bg-white/90 dark:hover:bg-white/20 border border-white/80 dark:border-white/15 flex items-center justify-center text-[#5C4A3F] dark:text-[#DDE3EE] transition-all cursor-pointer"
            >
              <HelpCircle className="w-4 h-4" />
            </button>
            <AuthMenu
              user={authUser}
              cloudSyncing={cloudSyncing}
              persona={persona}
              geminiApiKey={geminiApiKey}
              effectsEnabled={effectsEnabled}
              soundEnabled={soundEnabled}
              mascotVisible={mascotVisible}
              skyPreference={skyPreference}
              isVaultLocked={isVaultCurrentlyLocked}
              profile={disciplineProfile}
              fallbackParentPin={parentPin}
              onChangePersona={(p) => {
                thamieSound.click(soundEnabled);
                setPersona(p);
              }}
              onSaveGeminiKey={handleSaveGeminiKey}
              onToggleEffects={toggleEffects}
              onToggleSound={toggleSound}
              onToggleMascot={toggleMascot}
              onChangeSkyPreference={handleChangeSkyPreference}
              onResetProfile={handleResetProfile}
            />
          </div>
        </div>
      </header>

      {/* MAIN CONTENT (Zero footer clutter, generous bottom padding for mobile bar) */}
      <main
        className={`relative z-10 flex-1 w-full mx-auto px-3 sm:px-4 pt-5 pb-24 md:pb-12 space-y-4 ${
          activeTab === "vault" ? "max-w-3xl" : "max-w-5xl"
        }`}
      >
        {/* System Broadcast Banner (from Firestore system_config/global) */}
        {broadcast?.enabled && broadcast.message && !broadcastDismissed && (
          <div
            className={`thamie-card px-4 py-2.5 flex items-center justify-between gap-2.5 text-xs sm:text-sm ${
              broadcast.tone === "warning"
                ? "border-amber-400/80"
                : broadcast.tone === "celebrate"
                ? "border-emerald-400/80"
                : "border-sky-300/80"
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <Megaphone className="w-4 h-4 text-[#985A35] dark:text-[#FCE29F] shrink-0" />
              <p className="font-bold text-[#2D241E] dark:text-[#F6F4EF] truncate sm:whitespace-normal">
                {broadcast.message}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setBroadcastDismissed(true)}
              aria-label="Ẩn thông báo"
              className="p-1 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 shrink-0 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Celebration Toast */}
        {celebration && (
          <div className="thamie-card px-4 py-3 flex items-center justify-between gap-3 border-emerald-400/80">
            <div className="flex items-center gap-2.5">
              <PartyPopper className="w-5 h-5 text-emerald-600 dark:text-emerald-300 shrink-0" />
              <div>
                <p className="text-sm font-black text-emerald-900 dark:text-emerald-100">
                  {celebration.title}
                </p>
                <p className="text-xs font-semibold text-[#5C4A3F] dark:text-[#D5DCE8]">
                  {celebration.subtitle}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setCelebration(null)}
              aria-label="Đóng"
              className="p-1.5 rounded-xl hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Emotional Butterfly Assistant (fixed bottom-6 right-6 z-40) */}
        <MascotGuide
          message={mascotInfo.message}
          isLocked={isVaultCurrentlyLocked}
          justUnlocked={justUnlocked}
          visible={mascotVisible}
          onToggleVisible={toggleMascot}
          actionLabel={mascotInfo.actionLabel}
          onAction={mascotInfo.onAction}
        />

        {/* DEDICATED SINGLE-TASK AI VERIFICATION ROOM */}
        {inVerifyRoom ? (
          (() => {
            const focusedTask =
              commitments.find((c) => c.id === selectedVerifyTaskId) ||
              commitments[0];
            if (!focusedTask) return null;
            return (
              <TaskVerifyRoom
                task={focusedTask}
                profile={disciplineProfile}
                fallbackParentPin={parentPin}
                geminiApiKey={geminiApiKey}
                userEmail={authUser?.email}
                userId={authUser?.uid}
                persona={persona}
                operationMode={operationMode}
                onBack={() => {
                  thamieSound.click(soundEnabled);
                  setInVerifyRoom(false);
                }}
                onTaskPassed={handleTaskPassedFromRoom}
                onParentCancelTask={handleParentCancelTask}
                onAcceptFailure={handleAcceptFailure}
              />
            );
          })()
        ) : (
          <>
            {/* TAB 1: KÉT SẮT (Ultra-minimalist Hero Card + Tap-to-Verify List) */}
            {activeTab === "vault" && (
              <VaultDashboard
                commitments={commitments}
                modeId={resolveProfileModeId(disciplineProfile)}
                unlockStrategy={unlockStrategy}
                unlockRemainingSeconds={unlockRemainingSeconds}
                isEmergencyCountdown={isEmergencyCountdown}
                onOpenModeDashboard={() => {
                  thamieSound.click(soundEnabled);
                  setModeModalOpen(true);
                }}
                onOpenCreatePact={() => {
                  thamieSound.click(soundEnabled);
                  setAutoOpenCalendar(false);
                  setActiveTab("rules");
                }}
                onOpenCreatePactWithCalendar={() => {
                  thamieSound.click(soundEnabled);
                  setAutoOpenCalendar(true);
                  setActiveTab("rules");
                }}
                onOpenScheduleScan={() => {
                  thamieSound.click(soundEnabled);
                  setInitialDraftTasks(null);
                  setScheduleScanOpen(true);
                }}
                onOpenTaskRoom={handleOpenTaskRoom}
                onLockVaultNow={handleLockVaultNow}
                onEmergencyLoan5Min={handleEmergencyLoan5Min}
              />
            )}

            {/* TAB 2: TẠO LUẬT (4-Step Duolingo Quiz Wizard + Live Preview Ticket) */}
            {activeTab === "rules" && (
              <IronPactCreator
                geminiApiKey={geminiApiKey}
                userEmail={authUser?.email}
                userId={authUser?.uid}
                persona={persona}
                recentCommitments={commitments}
                soundEnabled={soundEnabled}
                autoOpenCalendar={autoOpenCalendar}
                onOpenScheduleScan={() => {
                  thamieSound.click(soundEnabled);
                  setInitialDraftTasks(null);
                  setScheduleScanOpen(true);
                }}
                onOpenDraftTasks={(tasks) => {
                  setInitialDraftTasks(tasks);
                  setScheduleScanOpen(true);
                }}
                onCancel={() => {
                  setAutoOpenCalendar(false);
                  setActiveTab("vault");
                }}
                onSealPact={handleSealIronPact}
              />
            )}

            {/* TAB 3: THƯỞNG (Dedicated Reward Wallet Screen + Collapsible History/Parent) */}
            {activeTab === "rewards" && (
              <RewardWalletScreen
                rewardMode={disciplineProfile?.rewardMode || "per_task"}
                pendingCount={
                  commitments.filter((c) => c.status !== "COMPLETED").length
                }
                rewards={unlockedRewards}
                activeReward={activeReward}
                remainingSeconds={unlockRemainingSeconds}
                onUseReward={handleUseReward}
                onLockNow={handleLockVaultNow}
                supervisorSlot={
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
                    onChangeParentPin={setParentPin}
                    onAssignRemoteTask={handleAssignRemoteTask}
                    onReviewReport={handleReviewReport}
                    onBonusMinutes={handleBonusMinutes}
                  />
                }
              />
            )}

            {/* TAB 4: LÁ CHẮN (Consumer-grade Shield Screen) */}
            {activeTab === "shield" && (
              <LockSetupPanel
                blockedTargets={
                  disciplineProfile?.blockedTargets || DEFAULT_BLOCKED_TARGETS
                }
                isVaultLocked={isVaultCurrentlyLocked}
                profile={disciplineProfile}
                fallbackParentPin={parentPin}
                onUpdateBlockedTargets={handleUpdateBlockedTargets}
              />
            )}
          </>
        )}
      </main>

      {/* Mobile Bottom Glass Pill Bar (Pinned for iPhone Safari — zero overflow-x) */}
      <nav
        aria-label="Thanh điều hướng di động"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 glass-strong border-x-0 border-b-0 pb-safe"
      >
        <div className="grid grid-cols-4 gap-1 px-2 pt-1.5 pb-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                data-tour={`tab-${item.id}`}
                onClick={() => {
                  thamieSound.click(soundEnabled);
                  setInVerifyRoom(false);
                  setAutoOpenCalendar(false);
                  setActiveTab(item.id);
                }}
                className={`flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-2xl transition-all cursor-pointer ${
                  active
                    ? "bg-[#985A35] text-white font-black shadow-xs"
                    : "text-[#5C4A3F] dark:text-[#DDE3EE] font-bold"
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="text-[10px] leading-tight truncate max-w-full">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
