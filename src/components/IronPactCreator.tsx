"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Calendar,
  Camera,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Code2,
  Dumbbell,
  FileText,
  Flame,
  Gift,
  Globe,
  Headphones,
  Leaf,
  Link2,
  Loader2,
  Lock,
  Mic,
  Monitor,
  NotebookPen,
  RefreshCw,
  Settings2,
  Shield,
  ShieldAlert,
  Smartphone,
  Sparkles,
  Ticket,
  Timer,
  Unlock,
  Video,
  X,
  Zap,
} from "lucide-react";
import {
  fetchTodayGoogleCalendarEvents,
  type GoogleCalendarEventItem,
} from "@/lib/firebase";
import { thamieSound } from "@/lib/sound";
import {
  buildAutoCheckpoints,
  detectCategoryFromTitle,
  getVietnamDayOfWeek,
  isTitleVague,
  suggestQuantitiesForTitle,
  type ParsedScheduleTask,
} from "@/lib/schedule-utils";
import type {
  AntiCheatConfig,
  Commitment,
  ExecutionEnvironment,
  GradingRubric,
  ModeratorPersona,
  RubricCategory,
  RubricCheckpoint,
  TaskCategory,
  VerificationMode,
  VerifierType,
} from "@/types/discipline";

interface IronPactCreatorProps {
  geminiApiKey: string;
  userEmail?: string | null;
  userId?: string | null;
  persona: ModeratorPersona;
  recentCommitments?: Commitment[];
  soundEnabled?: boolean;
  autoOpenCalendar?: boolean;
  onOpenScheduleScan?: () => void;
  onOpenDraftTasks?: (tasks: ParsedScheduleTask[]) => void;
  onCancel: () => void;
  onSealPact: (commitment: Commitment) => Promise<void>;
}

type WizardStep = 1 | 2 | 3 | 4;
type ActiveEnv = Exclude<ExecutionEnvironment, "offline">;
type AiLevel = "gentle" | "serious" | "iron";
type RewardChoice = "app_time" | "unlock_all" | "custom";

interface QuickGoalCard {
  id: string;
  label: string;
  suggestedTitle: string;
  icon: React.ComponentType<{ className?: string }>;
  tint: string;
  category: RubricCategory;
  taskCategory: TaskCategory;
  env: ActiveEnv;
  defaultQty: number;
  defaultUnit: string;
  quickQuantities: Array<{ qty: number; unit: string; label: string }>;
}

const STEP_META: Array<{ id: WizardStep; label: string }> = [
  { id: 1, label: "Chọn việc" },
  { id: 2, label: "Định lượng & Nơi làm" },
  { id: 3, label: 'Độ "gắt" AI' },
  { id: 4, label: "Thưởng & Ký khóa" },
];

const QUICK_GOAL_CARDS: QuickGoalCard[] = [
  {
    id: "ielts",
    label: "Học ngoại ngữ / IELTS",
    suggestedTitle: "Luyện IELTS tập trung",
    icon: Headphones,
    tint: "bg-sky-500/18 text-sky-700 dark:text-sky-300",
    category: "reading",
    taskCategory: "WEB_STUDY",
    env: "web_url",
    defaultQty: 1,
    defaultUnit: "giờ",
    quickQuantities: [
      { qty: 30, unit: "phút", label: "30 phút" },
      { qty: 1, unit: "giờ", label: "1 giờ" },
      { qty: 2, unit: "giờ", label: "2 giờ" },
    ],
  },
  {
    id: "homework",
    label: "Làm bài tập / Luyện đề",
    suggestedTitle: "Hoàn thành đề luyện tập",
    icon: NotebookPen,
    tint: "bg-amber-500/18 text-[#9A6311] dark:text-[#FCE29F]",
    category: "homework",
    taskCategory: "HOMEWORK_PAPER",
    env: "paper_study",
    defaultQty: 1,
    defaultUnit: "đề",
    quickQuantities: [
      { qty: 10, unit: "câu", label: "10 câu" },
      { qty: 1, unit: "đề", label: "1 đề" },
      { qty: 2, unit: "đề", label: "2 đề" },
    ],
  },
  {
    id: "code",
    label: "Code / Viết lách",
    suggestedTitle: "Tập trung code / viết bài",
    icon: Code2,
    tint: "bg-purple-500/18 text-purple-700 dark:text-purple-300",
    category: "writing",
    taskCategory: "CUSTOM_LIFE",
    env: "web_url",
    defaultQty: 45,
    defaultUnit: "phút",
    quickQuantities: [
      { qty: 30, unit: "phút", label: "30 phút" },
      { qty: 45, unit: "phút", label: "45 phút" },
      { qty: 2, unit: "giờ", label: "2 giờ" },
    ],
  },
  {
    id: "reading",
    label: "Đọc sách / Tài liệu",
    suggestedTitle: "Đọc sách tập trung",
    icon: BookOpen,
    tint: "bg-emerald-500/18 text-emerald-700 dark:text-emerald-300",
    category: "reading",
    taskCategory: "WEB_STUDY",
    env: "paper_study",
    defaultQty: 15,
    defaultUnit: "trang",
    quickQuantities: [
      { qty: 10, unit: "trang", label: "10 trang" },
      { qty: 15, unit: "trang", label: "15 trang" },
      { qty: 30, unit: "trang", label: "30 trang" },
    ],
  },
  {
    id: "fitness",
    label: "Thể thao / Nhảy / Đời thực",
    suggestedTitle: "Tập luyện giữ phong độ",
    icon: Dumbbell,
    tint: "bg-rose-500/18 text-[#B9525B] dark:text-[#F29AA2]",
    category: "fitness",
    taskCategory: "HEALTH_WORKOUT",
    env: "physical_activity",
    defaultQty: 30,
    defaultUnit: "phút",
    quickQuantities: [
      { qty: 20, unit: "phút", label: "20 phút" },
      { qty: 30, unit: "phút", label: "30 phút" },
      { qty: 1, unit: "giờ", label: "1 giờ" },
    ],
  },
  {
    id: "custom",
    label: "Tự nhập mục tiêu khác",
    suggestedTitle: "",
    icon: Sparkles,
    tint: "bg-[#E5A93C]/22 text-[#8A5A0A] dark:text-[#FCE29F]",
    category: "homework",
    taskCategory: "CUSTOM_LIFE",
    env: "paper_study",
    defaultQty: 30,
    defaultUnit: "phút",
    quickQuantities: [
      { qty: 30, unit: "phút", label: "30 phút" },
      { qty: 1, unit: "giờ", label: "1 giờ" },
      { qty: 2, unit: "giờ", label: "2 giờ" },
    ],
  },
];

const QUICK_UNITS = ["câu", "đề", "trang", "từ", "chữ", "phút", "giờ", "km", "lần"];
const ICS_URL_STORAGE_KEY = "thamie_ics_calendar_url";

const THAMIE_ECOSYSTEM_APPS = [
  { name: "Thamie Study", url: "https://mavisstudy.vercel.app" },
  { name: "Mavis Ôn Thi", url: "https://mavisagentquanlycuocsong-252.streamlit.app" },
  { name: "MathBoard", url: "https://mavischamhoc.onrender.com" },
];

const WEB_URL_SUGGESTIONS = [
  "study4.com",
  "ieltsonlinetests.com",
  "notion.so",
  "leetcode.com",
  "youtube.com",
];

const EXTERNAL_APP_SUGGESTIONS = [
  "Duolingo",
  "Anki",
  "VS Code",
  "Strava",
  "Apple Health",
];

const ENV_QUALITY_CHIPS: Record<ActiveEnv, string[]> = {
  thamie_ecosystem: ["Hoàn thành bài hôm nay", "Đạt tối thiểu 80% chính xác"],
  web_url: [
    "Đủ thời lượng tập trung",
    "Tăng % tiến độ / điểm số",
    "Không rời tab quá 3 lần",
    "Chụp rõ kết quả cuối",
  ],
  external_app: [
    "Tăng XP / tiến độ thật",
    "Đủ thời lượng trên app",
    "Ảnh chụp rõ giờ máy",
  ],
  paper_study: [
    "Có bước giải chi tiết",
    "Viết tay sạch sẽ",
    "Đạt tối thiểu 8/10 điểm",
    "Gạch chân đáp án cuối",
  ],
  physical_activity: [
    "Đủ thời lượng vận động",
    "Giữ toàn thân trong khung hình",
    "Hoàn thành đủ bài / set",
    "Không gian sạch gọn rõ rệt",
  ],
};

const VERIFY_MODES_BY_ENV: Record<
  ActiveEnv,
  Array<{
    id: VerificationMode;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }>
> = {
  thamie_ecosystem: [
    { id: "api_webhook", label: "Tự động qua API Hệ sinh thái", icon: Link2 },
  ],
  web_url: [
    { id: "screen_tab_monitor", label: "Giám sát Tab / Màn hình", icon: Monitor },
    { id: "before_after_timer", label: "Hẹn giờ + Ảnh Trước & Sau", icon: Timer },
    { id: "oral_ai", label: "Kiểm tra miệng AI", icon: Mic },
  ],
  external_app: [
    { id: "before_after_timer", label: "Hẹn giờ + Ảnh Trước & Sau", icon: Timer },
    { id: "oral_ai", label: "Kiểm tra miệng AI", icon: Mic },
    { id: "health_sync", label: "Đồng bộ Shortcuts / Health", icon: Activity },
  ],
  paper_study: [
    { id: "live_photo", label: "Chụp ảnh trực tiếp", icon: Camera },
    { id: "focus_camera", label: "Phòng Focus (Camera)", icon: Video },
    { id: "oral_ai", label: "Kiểm tra miệng AI", icon: Mic },
  ],
  physical_activity: [
    { id: "focus_camera", label: "Phòng Focus (Camera AI)", icon: Video },
    { id: "live_photo", label: "Chụp ảnh Trước & Sau", icon: Camera },
    { id: "health_sync", label: "Đồng bộ Sức khỏe / Strava", icon: Activity },
  ],
};

const APP_PRESETS = [
  { name: "Facebook", short: "FB" },
  { name: "YouTube", short: "YT" },
  { name: "TikTok", short: "TikTok" },
  { name: "Game", short: "Game" },
];

function ensureHttpsUrl(raw: string): string {
  const clean = raw.trim();
  if (!clean) return "";
  if (/^https?:\/\//i.test(clean)) return clean;
  return `https://${clean}`;
}

function formatAppRewardLabel(appName: string, minutes: number): string {
  const found = APP_PRESETS.find(
    (a) => a.name.toLowerCase() === appName.trim().toLowerCase()
  );
  const short = found ? found.short : appName.trim().slice(0, 8) || "App";
  return `${short} ${minutes}p`;
}

function todayVietnamDateStr(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function getMinutesUntilDeadlineVN(deadlineHHMM: string): number | null {
  if (!/^\d{2}:\d{2}$/.test(deadlineHHMM)) return null;
  try {
    const nowVN = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Ho_Chi_Minh",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(new Date());
    const [nh, nm] = nowVN.split(":").map(Number);
    const [dh, dm] = deadlineHHMM.split(":").map(Number);
    if ([nh, nm, dh, dm].some((n) => Number.isNaN(n))) return null;
    return dh * 60 + dm - (nh * 60 + nm);
  } catch {
    return null;
  }
}

export function IronPactCreator({
  recentCommitments = [],
  soundEnabled = true,
  autoOpenCalendar = false,
  onOpenScheduleScan,
  onOpenDraftTasks,
  onCancel,
  onSealPact,
}: IronPactCreatorProps) {
  const [step, setStep] = useState<WizardStep>(1);
  const [mobileTicketOpen, setMobileTicketOpen] = useState(false);

  // Step 1: Goal card + title
  const [selectedCardId, setSelectedCardId] = useState<string>("ielts");
  const [category, setCategory] = useState<RubricCategory>("reading");
  const [title, setTitle] = useState("");
  const titleInputRef = useRef<HTMLInputElement>(null);

  // Step 2: Quantity, Environment & Deadline
  const [quantity, setQuantity] = useState<number>(1);
  const [unit, setUnit] = useState<string>("giờ");
  const [showCustomQtyPanel, setShowCustomQtyPanel] = useState(false);
  const [customUnits, setCustomUnits] = useState<string[]>([]);
  const [customUnitMode, setCustomUnitMode] = useState(false);
  const [customUnitDraft, setCustomUnitDraft] = useState("");

  const [executionEnvironment, setExecutionEnvironment] =
    useState<ActiveEnv>("web_url");
  const [thamieAppName, setThamieAppName] = useState<string>("Thamie Study");
  const [targetUrlInput, setTargetUrlInput] = useState<string>("");
  const [targetAppNameInput, setTargetAppNameInput] = useState<string>("Duolingo");
  const [locationNote, setLocationNote] = useState<string>("");

  const [deadline, setDeadline] = useState<string>("22:00");
  const [customDeadlineOpen, setCustomDeadlineOpen] = useState(false);
  const [enableScheduleWindow, setEnableScheduleWindow] = useState(false);
  const [scheduleStartTime, setScheduleStartTime] = useState("19:00");
  const [scheduleEndTime, setScheduleEndTime] = useState("22:00");

  // Step 3: AI Strictness Level (3 intuitive cards) + Collapsible Advanced Drawer
  const [aiLevel, setAiLevel] = useState<AiLevel>("serious");
  const [showAdvancedDrawer, setShowAdvancedDrawer] = useState(false);
  const [verificationMode, setVerificationMode] =
    useState<VerificationMode>("screen_tab_monitor");
  const [selectedPresetCriteria, setSelectedPresetCriteria] = useState<string[]>(
    ENV_QUALITY_CHIPS.web_url.slice(0, 2)
  );
  const [customCriteria, setCustomCriteria] = useState<string[]>([]);
  const [customCriterionInput, setCustomCriterionInput] = useState("");
  const [requireBeforeAfter, setRequireBeforeAfter] = useState(false);
  const [warnTabSwitch, setWarnTabSwitch] = useState(true);
  const [randomCameraCheck, setRandomCameraCheck] = useState(false);
  const [autoFailLate10m, setAutoFailLate10m] = useState(false);

  // Google Calendar Import (OAuth + .ics)
  const [calendarModalOpen, setCalendarModalOpen] = useState(false);
  const [calendarTab, setCalendarTab] = useState<"oauth" | "ics">("oauth");
  const [icsUrlInput, setIcsUrlInput] = useState("");
  const [calendarLoading, setCalendarLoading] = useState(false);
  const [calendarError, setCalendarError] = useState<string | null>(null);
  const [calendarEvents, setCalendarEvents] = useState<GoogleCalendarEventItem[]>([]);
  const [selectedCalendarEvent, setSelectedCalendarEvent] =
    useState<GoogleCalendarEventItem | null>(null);

  // Step 4: Reward & Seal
  const [rewardType, setRewardType] = useState<RewardChoice>("app_time");
  const [rewardApp, setRewardApp] = useState("Facebook");
  const [rewardMinutes, setRewardMinutes] = useState(15);
  const [customRewardText, setCustomRewardText] = useState("+20k tiêu vặt");
  const [sealMethod, setSealMethod] = useState<"hold" | "type">("hold");
  const [holdProgress, setHoldProgress] = useState(0);
  const [confirmText, setConfirmText] = useState("");
  const [sealing, setSealing] = useState(false);

  const holdIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const holdStartRef = useRef<number>(0);
  const sealedRef = useRef(false);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const savedIcs = window.localStorage.getItem(ICS_URL_STORAGE_KEY);
      if (savedIcs) setIcsUrlInput(savedIcs);
    }
    return () => {
      if (holdIntervalRef.current) clearInterval(holdIntervalRef.current);
    };
  }, []);

  const playClick = () => thamieSound.click(soundEnabled);

  const goToStep = (next: WizardStep) => {
    playClick();
    setStep(next);
  };

  // Map (environment + aiLevel) -> exact verificationMode, qualityCriteria, antiCheatConfig
  const applyAiLevelForEnv = (env: ActiveEnv, level: AiLevel) => {
    setAiLevel(level);
    setSelectedPresetCriteria(ENV_QUALITY_CHIPS[env].slice(0, 2));

    if (env === "thamie_ecosystem") {
      setVerificationMode("api_webhook");
      setRequireBeforeAfter(false);
      setWarnTabSwitch(false);
      setRandomCameraCheck(false);
      setAutoFailLate10m(level === "iron");
      return;
    }

    if (level === "gentle") {
      setAutoFailLate10m(false);
      setWarnTabSwitch(false);
      setRandomCameraCheck(false);
      if (env === "web_url" || env === "external_app") {
        setVerificationMode("before_after_timer");
        setRequireBeforeAfter(false);
      } else {
        setVerificationMode("live_photo");
        setRequireBeforeAfter(false);
      }
      return;
    }

    if (level === "serious") {
      setAutoFailLate10m(false);
      setRandomCameraCheck(false);
      if (env === "web_url") {
        setVerificationMode("screen_tab_monitor");
        setWarnTabSwitch(true);
        setRequireBeforeAfter(false);
      } else if (env === "external_app") {
        setVerificationMode("before_after_timer");
        setRequireBeforeAfter(true);
        setWarnTabSwitch(false);
      } else {
        setVerificationMode("live_photo");
        setRequireBeforeAfter(true);
        setWarnTabSwitch(false);
      }
      return;
    }

    // level === "iron"
    setAutoFailLate10m(true);
    if (env === "web_url") {
      setVerificationMode("screen_tab_monitor");
      setWarnTabSwitch(true);
      setRequireBeforeAfter(false);
      setRandomCameraCheck(false);
    } else if (env === "external_app") {
      setVerificationMode("before_after_timer");
      setRequireBeforeAfter(true);
      setWarnTabSwitch(false);
      setRandomCameraCheck(false);
    } else {
      setVerificationMode("focus_camera");
      setRandomCameraCheck(true);
      setRequireBeforeAfter(false);
      setWarnTabSwitch(false);
    }
  };

  const handleSelectQuickGoal = (card: QuickGoalCard) => {
    playClick();
    setSelectedCardId(card.id);
    setCategory(card.category);
    setQuantity(card.defaultQty);
    setUnit(card.defaultUnit);
    setShowCustomQtyPanel(false);
    setExecutionEnvironment(card.env);
    applyAiLevelForEnv(card.env, aiLevel);

    if (card.id === "custom") {
      setTitle("");
      setTimeout(() => titleInputRef.current?.focus(), 60);
    } else if (!title.trim() || QUICK_GOAL_CARDS.some((c) => c.suggestedTitle === title)) {
      setTitle(card.suggestedTitle);
    }
  };

  const handleReuseRecent = (c: Commitment) => {
    playClick();
    const rawEnv = c.executionEnvironment || c.rubric?.executionEnvironment || "paper_study";
    const normEnv: ActiveEnv = rawEnv === "offline" ? "paper_study" : rawEnv;
    setTitle(c.title);
    setCategory(c.rubric?.category || "homework");
    setQuantity(c.rubric?.quantity || 1);
    setUnit(c.rubric?.unit || "giờ");
    setDeadline(c.rubric?.deadline || "22:00");
    setExecutionEnvironment(normEnv);
    if (c.targetUrl || c.ecosystemAppUrl) {
      setTargetUrlInput(c.targetUrl || c.ecosystemAppUrl || "");
    }
    if (c.targetAppName || c.ecosystemAppName) {
      if (normEnv === "thamie_ecosystem") {
        setThamieAppName(c.targetAppName || c.ecosystemAppName || "Thamie Study");
      } else {
        setTargetAppNameInput(c.targetAppName || c.ecosystemAppName || "Duolingo");
      }
    }
    if (c.locationNote) setLocationNote(c.locationNote);
    if (c.verificationMode) setVerificationMode(c.verificationMode);
    if (c.rewardType) setRewardType(c.rewardType);
    if (c.rewardApp) setRewardApp(c.rewardApp);
    if (c.rewardMinutes) setRewardMinutes(c.rewardMinutes);
    setStep(4);
  };

  const handleSelectEnvironment = (nextEnv: ActiveEnv) => {
    playClick();
    setExecutionEnvironment(nextEnv);
    applyAiLevelForEnv(nextEnv, aiLevel);
  };

  const commitCustomUnit = () => {
    const clean = customUnitDraft.trim();
    if (clean) {
      if (!QUICK_UNITS.includes(clean) && !customUnits.includes(clean)) {
        setCustomUnits((prev) => [...prev, clean]);
      }
      setUnit(clean);
    }
    setCustomUnitDraft("");
    setCustomUnitMode(false);
  };

  const loadCalendarEvents = async (forceReauth = false) => {
    setCalendarLoading(true);
    setCalendarError(null);
    try {
      const events = await fetchTodayGoogleCalendarEvents(forceReauth);
      setCalendarEvents(events);
    } catch (err) {
      setCalendarError(
        err instanceof Error
          ? err.message
          : "Không thể tải sự kiện Google Lịch hôm nay."
      );
    } finally {
      setCalendarLoading(false);
    }
  };

  const loadIcsCalendarEvents = async () => {
    const targetUrl = icsUrlInput.trim();
    if (!targetUrl) {
      setCalendarError("Vui lòng dán link lịch (.ics) của bạn.");
      return;
    }
    setCalendarLoading(true);
    setCalendarError(null);
    try {
      if (typeof window !== "undefined") {
        window.localStorage.setItem(ICS_URL_STORAGE_KEY, targetUrl);
      }
      const res = await fetch("/api/calendar/ics", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ icsUrl: targetUrl }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "Không đọc được lịch từ link .ics.");
      setCalendarEvents(Array.isArray(data.events) ? data.events : []);
    } catch (err) {
      setCalendarError(
        err instanceof Error ? err.message : "Không tải được lịch từ link .ics."
      );
    } finally {
      setCalendarLoading(false);
    }
  };

  useEffect(() => {
    if (autoOpenCalendar) {
      setCalendarModalOpen(true);
      void loadCalendarEvents(false);
    }
  }, [autoOpenCalendar]);

  const handlePickCalendarEvent = (ev: GoogleCalendarEventItem) => {
    playClick();
    setTitle(ev.summary);
    setSelectedCalendarEvent(ev);
    if (!ev.isAllDay && ev.startLabel && ev.endLabel) {
      setEnableScheduleWindow(true);
      setScheduleStartTime(ev.startLabel);
      setScheduleEndTime(ev.endLabel);
      setDeadline(ev.endLabel);
    }
    if (ev.durationMinutes >= 60 && ev.durationMinutes % 60 === 0) {
      setQuantity(ev.durationMinutes / 60);
      setUnit("giờ");
    } else {
      setQuantity(ev.durationMinutes);
      setUnit("phút");
    }
    setCalendarModalOpen(false);
    setStep(2);
  };

  const handleSendCalendarToDraftRoom = () => {
    if (!onOpenDraftTasks || calendarEvents.length === 0) return;
    const todayDow = getVietnamDayOfWeek();
    const mapped: ParsedScheduleTask[] = calendarEvents.map((ev) => {
      const cat = detectCategoryFromTitle(ev.summary);
      return {
        id: `gcal-draft-${ev.id}`,
        title: ev.summary,
        dayOfWeek: todayDow,
        startTime: ev.isAllDay ? "08:00" : ev.startLabel,
        endTime: ev.isAllDay ? "21:00" : ev.endLabel,
        durationMinutes: ev.durationMinutes,
        isVague: isTitleVague(ev.summary),
        suggestedQuantities: suggestQuantitiesForTitle(ev.summary),
        suggestedCategory: cat,
        suggestedMethod:
          cat === "fitness"
            ? "focus_camera"
            : cat === "reading"
            ? "oral_quiz"
            : "live_photo",
        suggestedCheckpoints: buildAutoCheckpoints(
          ev.summary,
          ev.isAllDay ? "09:00" : ev.startLabel,
          ev.durationMinutes
        ),
        calendarEventId: ev.id,
        scheduledStart: ev.startIso,
        scheduledEnd: ev.endIso,
      };
    });
    setCalendarModalOpen(false);
    onOpenDraftTasks(mapped);
  };

  const activeGoalCard =
    QUICK_GOAL_CARDS.find((c) => c.id === selectedCardId) || QUICK_GOAL_CARDS[0];
  const verifyModeOptions = VERIFY_MODES_BY_ENV[executionEnvironment];
  const allActiveQualityCriteria = useMemo(
    () => Array.from(new Set([...selectedPresetCriteria, ...customCriteria])),
    [selectedPresetCriteria, customCriteria]
  );

  const estimatedDurationMinutes = useMemo(() => {
    if (selectedCalendarEvent) return selectedCalendarEvent.durationMinutes;
    if (unit === "giờ") return quantity * 60;
    if (unit === "phút") return quantity;
    return 0;
  }, [selectedCalendarEvent, unit, quantity]);

  const deadlineWarningText = useMemo(() => {
    if (unit !== "giờ" && unit !== "phút") return null;
    const targetMins = unit === "giờ" ? quantity * 60 : quantity;
    const remainUntilDeadline = getMinutesUntilDeadlineVN(deadline);
    if (remainUntilDeadline === null) return null;
    if (remainUntilDeadline <= 0) {
      return `Hạn ${deadline} đã qua giờ hiện tại — bạn nên chọn giờ muộn hơn.`;
    }
    if (targetMins > remainUntilDeadline) {
      const h = Math.floor(remainUntilDeadline / 60);
      const m = remainUntilDeadline % 60;
      return `Mục tiêu ${quantity} ${unit} dài hơn quỹ thời gian còn lại tới ${deadline} (còn ${
        h > 0 ? `${h}g ${m}p` : `${m}p`
      }).`;
    }
    return null;
  }, [unit, quantity, deadline]);

  const resolvedTargetAppName =
    executionEnvironment === "thamie_ecosystem"
      ? thamieAppName
      : executionEnvironment === "external_app"
      ? targetAppNameInput.trim() || "App ngoài"
      : undefined;

  const resolvedTargetUrl =
    executionEnvironment === "thamie_ecosystem"
      ? THAMIE_ECOSYSTEM_APPS.find((a) => a.name === thamieAppName)?.url || undefined
      : executionEnvironment === "web_url"
      ? targetUrlInput.trim()
        ? ensureHttpsUrl(targetUrlInput)
        : undefined
      : undefined;

  const placeShortLabel = (() => {
    if (executionEnvironment === "thamie_ecosystem") return thamieAppName;
    if (executionEnvironment === "web_url") {
      if (!resolvedTargetUrl) return "Trang Web";
      try {
        return new URL(resolvedTargetUrl).hostname.replace(/^www\./, "");
      } catch {
        return resolvedTargetUrl;
      }
    }
    if (executionEnvironment === "external_app") {
      return resolvedTargetAppName || "App khác";
    }
    if (executionEnvironment === "physical_activity") {
      return locationNote.trim() || "Vận động / Đời thực";
    }
    return locationNote.trim() || "Giấy / Sách vở";
  })();

  const currentVerifyLabel =
    verifyModeOptions.find((o) => o.id === verificationMode)?.label ||
    "Chụp ảnh trực tiếp";

  const computedRewardLabel =
    rewardType === "unlock_all"
      ? "Mở toàn bộ"
      : rewardType === "custom"
      ? customRewardText.trim() || "Tự thưởng"
      : formatAppRewardLabel(rewardApp, rewardMinutes);

  const antiCheatSummary = [
    executionEnvironment === "thamie_ecosystem" ? "API tự động xác thực" : null,
    requireBeforeAfter ? "Ảnh Trước & Sau" : null,
    warnTabSwitch ? "Cảnh báo rời Tab" : null,
    randomCameraCheck ? "Quét cam ngẫu nhiên" : null,
    autoFailLate10m ? "Auto-Fail trễ > 10p" : null,
  ]
    .filter(Boolean)
    .join(" • ") || "Kiểm duyệt tiêu chuẩn";

  const mapVerifyToVerifierType = (): VerifierType => {
    if (verificationMode === "oral_ai" || verificationMode === "api_webhook") {
      return "STUDY_QUIZ";
    }
    if (
      verificationMode === "focus_camera" ||
      verificationMode === "screen_tab_monitor" ||
      verificationMode === "health_sync"
    ) {
      return "HEALTH_SYNC";
    }
    return category === "homework" ? "HOMEWORK_GRADE" : "LIVE_PHOTO";
  };

  const mapModeToLegacyRubricMethod = (): GradingRubric["verificationMethod"] => {
    if (verificationMode === "oral_ai") return "oral_quiz";
    if (
      verificationMode === "focus_camera" ||
      verificationMode === "screen_tab_monitor"
    ) {
      return "focus_camera";
    }
    if (verificationMode === "api_webhook") return "external_app";
    return "live_photo";
  };

  const finalizeSeal = async () => {
    if (sealedRef.current || sealing) return;
    sealedRef.current = true;
    setSealing(true);

    const now = Date.now();
    const randomCode = `#${Math.floor(1000 + Math.random() * 9000)}`;
    const minAiScore = allActiveQualityCriteria.some((c) => c.includes("8/10"))
      ? 8.0
      : 7.0;
    const todayVN = todayVietnamDateStr();

    const scheduledStart = selectedCalendarEvent
      ? selectedCalendarEvent.startIso
      : enableScheduleWindow
      ? `${todayVN}T${scheduleStartTime}:00+07:00`
      : undefined;
    const scheduledEnd = selectedCalendarEvent
      ? selectedCalendarEvent.endIso
      : enableScheduleWindow
      ? `${todayVN}T${scheduleEndTime}:00+07:00`
      : undefined;

    const autoCheckpoints: RubricCheckpoint[] =
      estimatedDurationMinutes > 60
        ? buildAutoCheckpoints(
            title.trim(),
            enableScheduleWindow ? scheduleStartTime : "19:00",
            estimatedDurationMinutes
          )
        : [];

    const antiCheatConfig: AntiCheatConfig = {
      requireBeforeAfter,
      warnTabSwitch,
      randomCameraCheck,
      autoFailLate10m,
    };

    const rubric: GradingRubric = {
      category,
      quantity: Math.max(1, Number(quantity) || 1),
      unit: unit.trim() || "phút",
      deadline,
      qualityCriteria: allActiveQualityCriteria,
      minAiScore,
      requireBeforeAfter,
      autoFailLate: autoFailLate10m,
      checkpoints: autoCheckpoints,
      verificationMethod: mapModeToLegacyRubricMethod(),
      executionEnvironment,
      targetUrl: resolvedTargetUrl,
      targetAppName: resolvedTargetAppName,
      locationNote: locationNote.trim() || undefined,
      verificationMode,
      antiCheatConfig,
    };

    const newCommitment: Commitment = {
      id: `pact-${now}`,
      title: title.trim(),
      taskCategory: activeGoalCard.taskCategory,
      verifierType: mapVerifyToVerifierType(),
      verificationMethod: currentVerifyLabel,
      targetCriteria: `${rubric.quantity} ${rubric.unit} • Tại ${placeShortLabel} • Hạn ${deadline}`,
      antiCheatChallenge: `${currentVerifyLabel} (${randomCode})`,
      approvalMode: "AI_AUTO",
      minPassScore: minAiScore,
      rewardMinutes: rewardType === "unlock_all" ? 30 : rewardMinutes,
      rewardLabel: computedRewardLabel,
      rewardType,
      rewardApp: rewardType === "app_time" ? rewardApp : undefined,
      lockedAt: now,
      ironSealed: true,
      status: "PENDING",
      assignedBy: "Tự cam kết (Solo)",
      dueDate: `Hôm nay ${deadline}`,
      executionEnvironment,
      targetUrl: resolvedTargetUrl,
      targetAppName: resolvedTargetAppName,
      locationNote: locationNote.trim() || undefined,
      verificationMode,
      antiCheatConfig,
      ecosystemAppName: resolvedTargetAppName,
      ecosystemAppUrl: resolvedTargetUrl,
      externalAppName: resolvedTargetAppName,
      externalAppUrl: resolvedTargetUrl,
      calendarEventId: selectedCalendarEvent?.id,
      scheduledStart,
      scheduledEnd,
      durationMinutes:
        estimatedDurationMinutes > 0 ? estimatedDurationMinutes : undefined,
      rubric,
    };

    try {
      await onSealPact(newCommitment);
    } catch {
      sealedRef.current = false;
      setSealing(false);
    }
  };

  const startHold = () => {
    if (sealing || sealedRef.current) return;
    holdStartRef.current = Date.now();
    setHoldProgress(4);
    if (holdIntervalRef.current) clearInterval(holdIntervalRef.current);

    holdIntervalRef.current = setInterval(() => {
      const elapsed = Date.now() - holdStartRef.current;
      const pct = Math.min(100, Math.round((elapsed / 2000) * 100));
      setHoldProgress(pct);
      if (pct >= 100) {
        if (holdIntervalRef.current) clearInterval(holdIntervalRef.current);
        void finalizeSeal();
      }
    }, 35);
  };

  const cancelHold = () => {
    if (holdIntervalRef.current) {
      clearInterval(holdIntervalRef.current);
      holdIntervalRef.current = null;
    }
    if (!sealedRef.current) setHoldProgress(0);
  };

  const uniqueRecent = useMemo(() => {
    const seen = new Set<string>();
    const out: Commitment[] = [];
    for (const c of recentCommitments) {
      const k = c.title.trim().toLowerCase();
      if (k && !seen.has(k)) {
        seen.add(k);
        out.push(c);
      }
      if (out.length >= 3) break;
    }
    return out;
  }, [recentCommitments]);

  // Reusable Live Preview Ticket Content (Desktop sticky right column + Mobile modal)
  const renderLiveTicketContent = () => {
    const rows: Array<{
      label: string;
      value: string;
      targetStep: WizardStep;
      accent?: boolean;
    }> = [
      {
        label: "Mục tiêu",
        value: title.trim() || "Chưa nhập mục tiêu",
        targetStep: 1,
      },
      {
        label: "Định lượng",
        value: `${quantity} ${unit}`,
        targetStep: 2,
      },
      {
        label: "Nơi thực hiện",
        value: placeShortLabel,
        targetStep: 2,
      },
      {
        label: "Hạn chót",
        value: `Trước ${deadline} hôm nay`,
        targetStep: 2,
      },
      {
        label: "Giám sát AI",
        value: currentVerifyLabel,
        targetStep: 3,
      },
      {
        label: "Chống gian lận",
        value: antiCheatSummary,
        targetStep: 3,
      },
      {
        label: "Phần thưởng",
        value: computedRewardLabel,
        targetStep: 4,
        accent: true,
      },
    ];

    return (
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-dashed border-black/15 dark:border-white/15">
          <div className="flex items-center gap-2">
            <Ticket className="w-4 h-4 text-[#E5A93C]" />
            <span className="text-sm font-black text-[#3E2723] dark:text-[#F5EFE6]">
              Tấm Vé Giao Ước
            </span>
          </div>
          <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-[#E5A93C]/22 text-[#8A5A0A] dark:text-[#FCE29F]">
            Chạm để sửa
          </span>
        </div>

        <div className="space-y-1.5">
          {rows.map((row) => {
            const isActiveRow = step === row.targetStep;
            return (
              <button
                key={row.label}
                type="button"
                onClick={() => {
                  setMobileTicketOpen(false);
                  goToStep(row.targetStep);
                }}
                className={`w-full px-3 py-2 rounded-xl text-left flex items-center justify-between gap-3 transition-all duration-200 cursor-pointer ${
                  isActiveRow
                    ? "bg-[#E5A93C]/20 border border-[#E5A93C]/60"
                    : "bg-white/55 dark:bg-white/5 border border-transparent hover:border-black/10 dark:hover:border-white/15"
                }`}
              >
                <span className="text-[11px] font-bold opacity-70 shrink-0">
                  {row.label}
                </span>
                <span
                  className={`text-xs font-black text-right truncate ${
                    row.accent
                      ? "text-[#B57B14] dark:text-[#E5A93C]"
                      : "text-[#3E2723] dark:text-[#F5EFE6]"
                  }`}
                >
                  {row.value}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="max-w-5xl mx-auto space-y-4 overflow-x-hidden">
      {/* SINGLE UNIFIED 4-STEP PROGRESS HEADER */}
      <div className="thamie-card px-4 py-3 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={step === 1 ? onCancel : () => goToStep((step - 1) as WizardStep)}
            className="btn-3d btn-3d-soft px-3 py-1.5 text-xs"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{step === 1 ? "Két Sắt" : "Quay lại"}</span>
          </button>

          <span className="text-xs font-black text-[#3E2723] dark:text-[#FCE29F]">
            Bước {step}/4 • {STEP_META[step - 1].label}
          </span>

          {/* Mobile Compact Ticket Trigger */}
          <button
            type="button"
            onClick={() => setMobileTicketOpen(true)}
            className="lg:hidden inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-black bg-[#E5A93C]/22 text-[#8A5A0A] dark:text-[#FCE29F] cursor-pointer"
          >
            <Ticket className="w-3.5 h-3.5" />
            <span>Xem Vé</span>
          </button>
          <span className="hidden lg:inline-block w-16" />
        </div>

        {/* 4 Illuminated Step Bars */}
        <div className="grid grid-cols-4 gap-1.5">
          {STEP_META.map((s) => (
            <button
              key={s.id}
              type="button"
              disabled={s.id > step && !title.trim()}
              onClick={() => {
                if (s.id <= step || title.trim()) goToStep(s.id);
              }}
              className="text-left space-y-1 cursor-pointer disabled:cursor-not-allowed"
            >
              <div
                className={`h-1.5 w-full rounded-full transition-all duration-300 ${
                  s.id <= step
                    ? "bg-gradient-to-r from-[#E5A93C] to-[#F2C76E]"
                    : "bg-black/10 dark:bg-white/15"
                }`}
              />
              <p
                className={`hidden sm:block text-[10px] font-extrabold truncate ${
                  s.id === step
                    ? "text-[#3E2723] dark:text-[#FCE29F]"
                    : "opacity-55"
                }`}
              >
                {s.id}. {s.label}
              </p>
            </button>
          ))}
        </div>
      </div>

      {/* MOBILE 1-LINE SUMMARY STRIP */}
      <button
        type="button"
        onClick={() => setMobileTicketOpen(true)}
        className="lg:hidden w-full px-3.5 py-2 rounded-2xl bg-white/75 dark:bg-[#1E1A17]/80 backdrop-blur-xl border border-[#E5A93C]/40 flex items-center justify-between gap-2 text-xs font-bold text-left cursor-pointer"
      >
        <span className="truncate">
          🎟️ {title.trim() || "Chưa chọn việc"} • {quantity} {unit} • {placeShortLabel}
        </span>
        <span className="text-[11px] font-black text-[#B57B14] dark:text-[#E5A93C] shrink-0">
          {computedRewardLabel}
        </span>
      </button>

      {/* DESKTOP 2-COLUMN GRID (7 cols Quiz + 5 cols Sticky Live Ticket) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT 7 COLS: MAIN 1-QUESTION-PER-SCREEN QUIZ CARD */}
        <div className="lg:col-span-7 rounded-3xl bg-white/85 dark:bg-[#1E1A17]/82 backdrop-blur-xl border border-white/85 dark:border-[#E5A93C]/20 shadow-xl p-5 sm:p-7 space-y-5 transition-all duration-200 text-[#3E2723] dark:text-[#F5EFE6]">
          {/* ================= STEP 1/4: CHỌN VIỆC ================= */}
          {step === 1 && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-xl sm:text-2xl font-black">
                  Hôm nay bạn muốn chiến việc gì?
                </h2>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      playClick();
                      setCalendarModalOpen(true);
                      void loadCalendarEvents(false);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-[11px] font-extrabold bg-white/80 dark:bg-white/10 border border-black/10 dark:border-white/15 hover:border-[#E5A93C] cursor-pointer"
                  >
                    <Calendar className="w-3.5 h-3.5 text-[#D9777F]" />
                    <span>Google Lịch</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      playClick();
                      onOpenScheduleScan?.();
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-[11px] font-extrabold bg-white/80 dark:bg-white/10 border border-black/10 dark:border-white/15 hover:border-[#E5A93C] cursor-pointer"
                  >
                    <FileText className="w-3.5 h-3.5 text-[#8D5434] dark:text-[#E5A93C]" />
                    <span>Quét lịch</span>
                  </button>
                </div>
              </div>

              {/* Quick 3-second reuse chips if user has past commitments */}
              {uniqueRecent.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-[11px] font-black text-[#8D5434] dark:text-[#E5A93C] flex items-center gap-1">
                    <Zap className="w-3.5 h-3.5" />
                    Dùng lại nhanh (3 giây)
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {uniqueRecent.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => handleReuseRecent(c)}
                        className="px-3 py-1.5 rounded-full text-xs font-extrabold bg-[#E5A93C]/18 hover:bg-[#E5A93C]/35 border border-[#E5A93C]/60 truncate max-w-[220px] cursor-pointer"
                      >
                        ⚡ {c.title}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* 6 Big Quick Goal Cards (2x3 Desktop, 2 cols Mobile) */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {QUICK_GOAL_CARDS.map((card) => {
                  const Icon = card.icon;
                  const active = selectedCardId === card.id;
                  return (
                    <button
                      key={card.id}
                      type="button"
                      onClick={() => handleSelectQuickGoal(card)}
                      className={`p-3.5 rounded-2xl border-2 text-left flex flex-col gap-2.5 transition-all duration-200 cursor-pointer ${
                        active
                          ? "bg-[#E5A93C]/20 border-[#E5A93C] shadow-xs"
                          : "bg-white/70 dark:bg-white/6 border-black/8 dark:border-white/12 hover:border-[#E5A93C]/50"
                      }`}
                    >
                      <span
                        className={`w-9 h-9 rounded-full flex items-center justify-center ${card.tint}`}
                      >
                        <Icon className="w-4 h-4" />
                      </span>
                      <span className="text-xs sm:text-sm font-black leading-snug">
                        {card.label}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Specific Goal Input */}
              <input
                ref={titleInputRef}
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && title.trim()) {
                    e.preventDefault();
                    goToStep(2);
                  }
                }}
                placeholder="Nhập tên mục tiêu cụ thể của bạn..."
                className="w-full rounded-2xl border-2 border-black/12 dark:border-white/15 bg-white/90 dark:bg-black/25 px-4 py-3 text-sm font-bold"
              />

              <button
                type="button"
                disabled={!title.trim()}
                onClick={() => goToStep(2)}
                className="w-full py-3.5 rounded-2xl bg-[#E5A93C] text-[#3E2723] font-black text-sm sm:text-base border-b-4 border-[#B87D18] active:border-b-0 active:translate-y-1 disabled:opacity-45 transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>Tiếp tục</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* ================= STEP 2/4: ĐỊNH LƯỢNG & NƠI LÀM ================= */}
          {step === 2 && (
            <div className="space-y-5">
              <h2 className="text-xl sm:text-2xl font-black">
                Làm bao nhiêu, ở đâu & khi nào xong?
              </h2>

              {/* 1-Tap Quantity Chips */}
              <div className="space-y-2">
                <p className="text-xs font-extrabold text-[#6D4C41] dark:text-[#D2C5B8]">
                  Định lượng mục tiêu
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {activeGoalCard.quickQuantities.map((q) => {
                    const active =
                      !showCustomQtyPanel && quantity === q.qty && unit === q.unit;
                    return (
                      <button
                        key={q.label}
                        type="button"
                        onClick={() => {
                          playClick();
                          setQuantity(q.qty);
                          setUnit(q.unit);
                          setShowCustomQtyPanel(false);
                        }}
                        className={`py-2.5 px-3 rounded-2xl border-2 text-xs sm:text-sm font-black transition-all cursor-pointer ${
                          active
                            ? "bg-[#E5A93C] text-[#3E2723] border-[#B87D18]"
                            : "bg-white/75 dark:bg-white/6 border-black/10 dark:border-white/12"
                        }`}
                      >
                        {q.label}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() => {
                      playClick();
                      setShowCustomQtyPanel((v) => !v);
                    }}
                    className={`py-2.5 px-3 rounded-2xl border-2 text-xs sm:text-sm font-black transition-all cursor-pointer ${
                      showCustomQtyPanel
                        ? "bg-[#3E2723] text-[#FFFBF5] border-[#3E2723] dark:bg-[#E5A93C] dark:text-[#3E2723]"
                        : "bg-white/75 dark:bg-white/6 border-black/10 dark:border-white/12"
                    }`}
                  >
                    Tự nhập
                  </button>
                </div>

                {showCustomQtyPanel && (
                  <div className="p-3 rounded-2xl bg-white/70 dark:bg-white/6 border border-black/10 dark:border-white/12 space-y-2">
                    <div className="flex items-start gap-2">
                      <input
                        type="number"
                        min={1}
                        max={9999}
                        value={quantity}
                        onChange={(e) =>
                          setQuantity(Math.max(1, Number(e.target.value) || 1))
                        }
                        className="w-20 rounded-xl border border-black/15 dark:border-white/15 bg-white dark:bg-black/30 px-2.5 py-2 text-sm font-black text-center shrink-0"
                      />
                      {customUnitMode ? (
                        <div className="flex-1 flex items-center gap-1.5">
                          <input
                            type="text"
                            autoFocus
                            value={customUnitDraft}
                            onChange={(e) => setCustomUnitDraft(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                commitCustomUnit();
                              }
                            }}
                            placeholder="VD: chương, video, set..."
                            className="flex-1 min-w-0 rounded-xl border border-[#E5A93C] bg-white dark:bg-black/30 px-3 py-2 text-xs font-bold"
                          />
                          <button
                            type="button"
                            onClick={commitCustomUnit}
                            className="text-xs font-black px-3 py-2 rounded-xl bg-[#E5A93C] text-[#3E2723] cursor-pointer"
                          >
                            Xong
                          </button>
                        </div>
                      ) : (
                        <div className="flex-1 flex flex-wrap gap-1">
                          {Array.from(
                            new Set([...QUICK_UNITS, ...customUnits, unit])
                          ).map((u) => (
                            <button
                              key={u}
                              type="button"
                              onClick={() => setUnit(u)}
                              className={`px-2.5 py-1 rounded-lg text-xs font-extrabold border cursor-pointer ${
                                unit === u
                                  ? "bg-[#E5A93C] text-[#3E2723] border-[#c0861f]"
                                  : "bg-white/85 dark:bg-white/10 border-black/10"
                              }`}
                            >
                              {u}
                            </button>
                          ))}
                          <button
                            type="button"
                            onClick={() => {
                              setCustomUnitDraft("");
                              setCustomUnitMode(true);
                            }}
                            className="px-2.5 py-1 rounded-lg text-xs font-bold bg-black/5 dark:bg-white/10 cursor-pointer"
                          >
                            + Khác
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* 5 Compact Environment Chips */}
              <div className="space-y-2">
                <p className="text-xs font-extrabold text-[#6D4C41] dark:text-[#D2C5B8]">
                  Nơi thực hiện
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { id: "thamie_ecosystem" as const, label: "Thamie API", icon: Sparkles },
                    { id: "web_url" as const, label: "Trang Web", icon: Globe },
                    { id: "external_app" as const, label: "App khác", icon: Smartphone },
                    { id: "paper_study" as const, label: "Giấy vở", icon: NotebookPen },
                    { id: "physical_activity" as const, label: "Vận động", icon: Dumbbell },
                  ].map((env) => {
                    const Icon = env.icon;
                    const active = executionEnvironment === env.id;
                    return (
                      <button
                        key={env.id}
                        type="button"
                        onClick={() => handleSelectEnvironment(env.id)}
                        className={`px-3 py-2 rounded-xl border-2 text-xs font-black inline-flex items-center gap-1.5 transition-all cursor-pointer ${
                          active
                            ? "bg-[#E5A93C]/22 border-[#E5A93C]"
                            : "bg-white/75 dark:bg-white/6 border-black/10 dark:border-white/12"
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5 text-[#8D5434] dark:text-[#E5A93C]" />
                        <span>{env.label}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Inline Sub-Input by Environment */}
                {executionEnvironment === "web_url" && (
                  <div className="space-y-1.5 pt-1">
                    <input
                      type="text"
                      value={targetUrlInput}
                      onChange={(e) => setTargetUrlInput(e.target.value)}
                      onBlur={() => {
                        if (targetUrlInput.trim()) {
                          setTargetUrlInput(ensureHttpsUrl(targetUrlInput));
                        }
                      }}
                      placeholder="Dán Link Web mục tiêu (https://...)"
                      className="w-full rounded-xl border border-black/15 dark:border-white/15 bg-white/90 dark:bg-black/30 px-3 py-2 text-xs font-bold"
                    />
                    <div className="flex flex-wrap gap-1">
                      {WEB_URL_SUGGESTIONS.map((d) => (
                        <button
                          key={d}
                          type="button"
                          onClick={() => setTargetUrlInput(`https://${d}`)}
                          className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-white/80 dark:bg-white/10 border border-black/10 hover:border-[#E5A93C] cursor-pointer"
                        >
                          {d}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {executionEnvironment === "thamie_ecosystem" && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {THAMIE_ECOSYSTEM_APPS.map((app) => (
                      <button
                        key={app.name}
                        type="button"
                        onClick={() => setThamieAppName(app.name)}
                        className={`px-3 py-1 rounded-full text-xs font-extrabold border cursor-pointer ${
                          thamieAppName === app.name
                            ? "bg-[#3E2723] text-white border-[#3E2723] dark:bg-[#E5A93C] dark:text-[#3E2723]"
                            : "bg-white/80 dark:bg-white/10 border-black/10"
                        }`}
                      >
                        {app.name}
                      </button>
                    ))}
                  </div>
                )}

                {executionEnvironment === "external_app" && (
                  <div className="space-y-1.5 pt-1">
                    <input
                      type="text"
                      value={targetAppNameInput}
                      onChange={(e) => setTargetAppNameInput(e.target.value)}
                      placeholder="Nhập tên App..."
                      className="w-full rounded-xl border border-black/15 dark:border-white/15 bg-white/90 dark:bg-black/30 px-3 py-2 text-xs font-bold"
                    />
                    <div className="flex flex-wrap gap-1">
                      {EXTERNAL_APP_SUGGESTIONS.map((a) => (
                        <button
                          key={a}
                          type="button"
                          onClick={() => setTargetAppNameInput(a)}
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border cursor-pointer ${
                            targetAppNameInput === a
                              ? "bg-[#3E2723] text-white border-[#3E2723] dark:bg-[#E5A93C] dark:text-[#3E2723]"
                              : "bg-white/80 dark:bg-white/10 border-black/10"
                          }`}
                        >
                          {a}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {(executionEnvironment === "paper_study" ||
                  executionEnvironment === "physical_activity") && (
                  <input
                    type="text"
                    value={locationNote}
                    onChange={(e) => setLocationNote(e.target.value)}
                    placeholder={
                      executionEnvironment === "paper_study"
                        ? "Ghi chú sách / bàn học (không bắt buộc)..."
                        : "Ghi chú địa điểm tập (không bắt buộc)..."
                    }
                    className="w-full rounded-xl border border-black/12 dark:border-white/15 bg-white/85 dark:bg-black/25 px-3 py-2 text-xs font-bold"
                  />
                )}
              </div>

              {/* 1-Tap Deadline */}
              <div className="space-y-2">
                <p className="text-xs font-extrabold text-[#6D4C41] dark:text-[#D2C5B8] flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-[#D9777F]" />
                  Hạn chót hôm nay
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {[
                    { label: "Trước 12:00", val: "12:00" },
                    { label: "Trước 18:00", val: "18:00" },
                    { label: "Trước 22:00", val: "22:00" },
                  ].map((d) => (
                    <button
                      key={d.val}
                      type="button"
                      onClick={() => {
                        playClick();
                        setDeadline(d.val);
                        setCustomDeadlineOpen(false);
                      }}
                      className={`py-2 px-2.5 rounded-xl border-2 text-xs font-black cursor-pointer ${
                        !customDeadlineOpen && deadline === d.val
                          ? "bg-[#E5A93C] text-[#3E2723] border-[#B87D18]"
                          : "bg-white/75 dark:bg-white/6 border-black/10 dark:border-white/12"
                      }`}
                    >
                      {d.label}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => {
                      playClick();
                      setCustomDeadlineOpen((v) => !v);
                    }}
                    className={`py-2 px-2.5 rounded-xl border-2 text-xs font-black cursor-pointer ${
                      customDeadlineOpen
                        ? "bg-[#3E2723] text-white border-[#3E2723] dark:bg-[#E5A93C] dark:text-[#3E2723]"
                        : "bg-white/75 dark:bg-white/6 border-black/10 dark:border-white/12"
                    }`}
                  >
                    Giờ khác
                  </button>
                </div>

                {customDeadlineOpen && (
                  <input
                    type="time"
                    value={deadline}
                    onChange={(e) => setDeadline(e.target.value)}
                    className="rounded-xl border border-[#E5A93C] bg-white dark:bg-black/30 px-3 py-1.5 text-sm font-black"
                  />
                )}

                {deadlineWarningText && (
                  <div className="p-2.5 rounded-xl bg-amber-100/85 dark:bg-amber-500/15 border border-amber-400/70 flex items-start gap-2 text-[11px] font-bold text-amber-900 dark:text-amber-200">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    <span>{deadlineWarningText}</span>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => goToStep(3)}
                className="w-full py-3.5 rounded-2xl bg-[#E5A93C] text-[#3E2723] font-black text-sm sm:text-base border-b-4 border-[#B87D18] active:border-b-0 active:translate-y-1 transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>Chọn độ &ldquo;gắt&rdquo; của AI</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* ================= STEP 3/4: ĐỘ "GẮT" CỦA AI ================= */}
          {step === 3 && (
            <div className="space-y-4">
              <h2 className="text-xl sm:text-2xl font-black">
                Chọn mức độ giám sát AI
              </h2>

              {executionEnvironment === "thamie_ecosystem" ? (
                <div className="p-5 rounded-2xl bg-emerald-500/15 border-2 border-emerald-500/60 space-y-2">
                  <div className="flex items-center gap-2 text-emerald-800 dark:text-emerald-200 font-black text-base">
                    <Zap className="w-5 h-5" />
                    <span>Tự động mở khóa qua API Hệ sinh thái</span>
                  </div>
                  <p className="text-xs font-bold opacity-80">
                    Đồng bộ tiến độ thật 100% từ {thamieAppName} — xong bài tự mở Két.
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {[
                    {
                      id: "gentle" as const,
                      title: "Nhẹ nhàng",
                      sub: "Tập trung tự giác, không phạt Auto-Fail",
                      icon: Leaf,
                      tint: "bg-emerald-500/18 text-emerald-700 dark:text-emerald-300",
                    },
                    {
                      id: "serious" as const,
                      title: "Nghiêm túc (Khuyên dùng)",
                      sub: "Chống lướt dạo & đối chiếu tiến độ thật",
                      icon: Flame,
                      tint: "bg-[#E5A93C]/22 text-[#9A6311] dark:text-[#FCE29F]",
                    },
                    {
                      id: "iron" as const,
                      title: "Kỷ luật thép",
                      sub: "Giám sát chặt nhất + Auto-Fail trễ > 10p",
                      icon: Shield,
                      tint: "bg-[#D9777F]/22 text-[#B9525B] dark:text-[#F29AA2]",
                    },
                  ].map((lvl) => {
                    const Icon = lvl.icon;
                    const active = aiLevel === lvl.id;
                    return (
                      <button
                        key={lvl.id}
                        type="button"
                        onClick={() => {
                          playClick();
                          applyAiLevelForEnv(executionEnvironment, lvl.id);
                        }}
                        className={`w-full p-4 rounded-2xl border-2 text-left flex items-center gap-3.5 transition-all cursor-pointer ${
                          active
                            ? "bg-[#E5A93C]/20 border-[#E5A93C] shadow-xs"
                            : "bg-white/70 dark:bg-white/6 border-black/8 dark:border-white/12 hover:border-[#E5A93C]/50"
                        }`}
                      >
                        <span
                          className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${lvl.tint}`}
                        >
                          <Icon className="w-5 h-5" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-black">{lvl.title}</p>
                          <p className="text-xs font-bold opacity-75">{lvl.sub}</p>
                        </div>
                        {active && (
                          <Check className="w-5 h-5 text-[#8A5A0A] dark:text-[#E5A93C] shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Collapsible Advanced Settings (Closed by default!) */}
              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => setShowAdvancedDrawer((v) => !v)}
                  className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#6D4C41] dark:text-[#D2C5B8] hover:text-[#3E2723] dark:hover:text-[#FCE29F] cursor-pointer"
                >
                  <Settings2 className="w-3.5 h-3.5" />
                  <span>Tùy chỉnh chi tiết tiêu chuẩn & chống gian lận</span>
                  {showAdvancedDrawer ? (
                    <ChevronUp className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" />
                  )}
                </button>

                {showAdvancedDrawer && (
                  <div className="mt-3 p-3.5 rounded-2xl bg-white/70 dark:bg-white/6 border border-black/10 dark:border-white/12 space-y-3">
                    {/* Exact verificationMode */}
                    <div className="space-y-1.5">
                      <p className="text-[11px] font-black opacity-75">
                        Hình thức nghiệm thu:
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {verifyModeOptions.map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setVerificationMode(opt.id)}
                            className={`px-2.5 py-1 rounded-xl text-xs font-extrabold border cursor-pointer ${
                              verificationMode === opt.id
                                ? "bg-[#E5A93C] text-[#3E2723] border-[#B87D18]"
                                : "bg-white/80 dark:bg-white/10 border-black/10"
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Quality Chips */}
                    <div className="space-y-1.5">
                      <p className="text-[11px] font-black opacity-75">
                        Tiêu chuẩn chất lượng:
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {ENV_QUALITY_CHIPS[executionEnvironment].map((chip) => {
                          const active = selectedPresetCriteria.includes(chip);
                          return (
                            <button
                              key={chip}
                              type="button"
                              onClick={() =>
                                setSelectedPresetCriteria((prev) =>
                                  prev.includes(chip)
                                    ? prev.filter((c) => c !== chip)
                                    : [...prev, chip]
                                )
                              }
                              className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold border cursor-pointer ${
                                active
                                  ? "bg-[#329D72]/18 border-[#329D72] text-[#1D6B4B] dark:text-emerald-200"
                                  : "bg-white/80 dark:bg-white/10 border-black/10 opacity-70"
                              }`}
                            >
                              {active ? "✓ " : ""}
                              {chip}
                            </button>
                          );
                        })}
                      </div>
                      <div className="flex gap-1.5">
                        <input
                          type="text"
                          value={customCriterionInput}
                          onChange={(e) => setCustomCriterionInput(e.target.value)}
                          placeholder="Thêm tiêu chuẩn riêng..."
                          className="flex-1 rounded-xl border border-black/12 dark:border-white/15 bg-white dark:bg-black/30 px-2.5 py-1.5 text-xs font-bold"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const clean = customCriterionInput.trim();
                            if (clean && !customCriteria.includes(clean)) {
                              setCustomCriteria((prev) => [...prev, clean]);
                            }
                            setCustomCriterionInput("");
                          }}
                          className="px-3 py-1.5 rounded-xl bg-black/8 dark:bg-white/12 text-xs font-extrabold cursor-pointer"
                        >
                          Thêm
                        </button>
                      </div>
                    </div>

                    {/* Anti-Cheat Toggles */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => setRequireBeforeAfter((v) => !v)}
                        className={`px-2.5 py-1.5 rounded-xl border text-xs font-extrabold flex justify-between cursor-pointer ${
                          requireBeforeAfter
                            ? "bg-[#E5A93C]/22 border-[#E5A93C]"
                            : "bg-white/75 dark:bg-white/5 border-black/10 opacity-75"
                        }`}
                      >
                        <span>Ảnh Trước & Sau</span>
                        <span>{requireBeforeAfter ? "BẬT" : "TẮT"}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setAutoFailLate10m((v) => !v)}
                        className={`px-2.5 py-1.5 rounded-xl border text-xs font-extrabold flex justify-between cursor-pointer ${
                          autoFailLate10m
                            ? "bg-[#D9777F]/22 border-[#D9777F]"
                            : "bg-white/75 dark:bg-white/5 border-black/10 opacity-75"
                        }`}
                      >
                        <span>Auto-Fail trễ &gt; 10p</span>
                        <span>{autoFailLate10m ? "BẬT" : "TẮT"}</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => goToStep(4)}
                className="w-full py-3.5 rounded-2xl bg-[#E5A93C] text-[#3E2723] font-black text-sm sm:text-base border-b-4 border-[#B87D18] active:border-b-0 active:translate-y-1 transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>Chọn phần thưởng & Ký khóa</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* ================= STEP 4/4: CHỌN THƯỞNG & KÝ KHÓA ================= */}
          {step === 4 && (
            <div className="space-y-4">
              <h2 className="text-xl sm:text-2xl font-black">
                Chọn phần thưởng & Ký Giao Ước
              </h2>

              <div className="space-y-2">
                {/* Reward 1: Specific App + Time */}
                <div
                  onClick={() => setRewardType("app_time")}
                  className={`p-3.5 rounded-2xl border-2 space-y-2.5 cursor-pointer transition-all ${
                    rewardType === "app_time"
                      ? "bg-[#E5A93C]/18 border-[#E5A93C]"
                      : "bg-white/65 dark:bg-white/6 border-black/8 dark:border-white/12"
                  }`}
                >
                  <div className="flex items-center gap-2 font-black text-sm">
                    <Gift className="w-4 h-4 text-[#E5A93C]" />
                    <span>Mở khóa App cụ thể</span>
                  </div>
                  {rewardType === "app_time" && (
                    <div className="space-y-2">
                      <div className="flex flex-wrap gap-1.5">
                        {APP_PRESETS.map((a) => (
                          <button
                            key={a.name}
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setRewardApp(a.name);
                            }}
                            className={`px-3 py-1 rounded-full text-xs font-extrabold border cursor-pointer ${
                              rewardApp === a.name
                                ? "bg-[#3E2723] text-white border-[#3E2723] dark:bg-[#E5A93C] dark:text-[#3E2723]"
                                : "bg-white/80 dark:bg-white/10 border-black/10"
                            }`}
                          >
                            {a.name}
                          </button>
                        ))}
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {[5, 10, 15, 20, 30].map((m) => (
                          <button
                            key={m}
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setRewardMinutes(m);
                            }}
                            className={`px-2.5 py-1 rounded-xl text-xs font-black border cursor-pointer ${
                              rewardMinutes === m
                                ? "bg-[#E5A93C] text-[#3E2723] border-[#c0861f]"
                                : "bg-white/80 dark:bg-white/10 border-black/10"
                            }`}
                          >
                            {m}p
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Reward 2: Unlock All */}
                <button
                  type="button"
                  onClick={() => setRewardType("unlock_all")}
                  className={`w-full p-3.5 rounded-2xl border-2 text-left flex items-center gap-2.5 cursor-pointer transition-all ${
                    rewardType === "unlock_all"
                      ? "bg-[#E5A93C]/18 border-[#E5A93C]"
                      : "bg-white/65 dark:bg-white/6 border-black/8 dark:border-white/12"
                  }`}
                >
                  <Unlock className="w-4 h-4 text-[#329D72]" />
                  <div>
                    <p className="text-sm font-black">Góp vào khóa Mở Toàn Bộ</p>
                    <p className="text-[11px] font-bold opacity-75">
                      Xong hết danh sách hôm nay mở hết giới hạn
                    </p>
                  </div>
                </button>

                {/* Reward 3: Custom */}
                <div
                  onClick={() => setRewardType("custom")}
                  className={`p-3.5 rounded-2xl border-2 space-y-2 cursor-pointer transition-all ${
                    rewardType === "custom"
                      ? "bg-[#E5A93C]/18 border-[#E5A93C]"
                      : "bg-white/65 dark:bg-white/6 border-black/8 dark:border-white/12"
                  }`}
                >
                  <p className="text-sm font-black">Phần thưởng tự nhập</p>
                  {rewardType === "custom" && (
                    <input
                      type="text"
                      value={customRewardText}
                      onClick={(e) => e.stopPropagation()}
                      onChange={(e) => setCustomRewardText(e.target.value)}
                      placeholder="VD: +20k tiêu vặt, Xem 1 tập phim..."
                      className="w-full rounded-xl border border-black/15 dark:border-white/15 bg-white dark:bg-black/30 px-3 py-2 text-xs font-bold"
                    />
                  )}
                </div>
              </div>

              {/* Iron Lock Warning */}
              <div className="p-3 rounded-2xl bg-[#D9777F]/18 border border-[#D9777F] flex items-center gap-2.5">
                <ShieldAlert className="w-5 h-5 text-[#B9525B] dark:text-[#F29AA2] shrink-0" />
                <p className="text-xs font-black leading-snug">
                  KHÓA CỨNG: Không thể xóa sau khi ký. Hoàn thành mới mở thưởng.
                </p>
              </div>

              {/* Hold 2s or Type CAM KET */}
              {sealMethod === "hold" ? (
                <div className="space-y-2 text-center">
                  <button
                    type="button"
                    disabled={sealing}
                    onPointerDown={startHold}
                    onPointerUp={cancelHold}
                    onPointerLeave={cancelHold}
                    onPointerCancel={cancelHold}
                    className="relative w-full py-4 rounded-2xl overflow-hidden bg-[#3E2723] text-[#FFFBF5] font-black text-sm sm:text-base border-b-4 border-black/40 active:translate-y-0.5 select-none touch-none cursor-pointer"
                  >
                    <span
                      className="absolute inset-y-0 left-0 bg-gradient-to-r from-[#D9777F] to-[#E5A93C] transition-all duration-75"
                      style={{ width: `${holdProgress}%` }}
                    />
                    <span className="relative z-10 inline-flex items-center gap-2">
                      {sealing ? (
                        <>
                          <Loader2 className="w-5 h-5 animate-spin" />
                          <span>Đang niêm phong Két Sắt...</span>
                        </>
                      ) : (
                        <>
                          <Lock className="w-4 h-4" />
                          <span>
                            {holdProgress > 0
                              ? `Đang khóa... ${holdProgress}%`
                              : "Giữ 2 giây — Ký & Khóa Két Sắt"}
                          </span>
                        </>
                      )}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSealMethod("type")}
                    className="text-xs font-bold opacity-70 hover:opacity-100 underline cursor-pointer"
                  >
                    Hoặc gõ CAM KET để ký nhanh
                  </button>
                </div>
              ) : (
                <div className="space-y-2.5">
                  <input
                    type="text"
                    autoFocus
                    value={confirmText}
                    onChange={(e) => setConfirmText(e.target.value)}
                    placeholder="Gõ chính xác: CAM KET"
                    className="w-full rounded-2xl border-2 border-[#D9777F] bg-white dark:bg-black/30 px-4 py-2.5 text-center text-sm font-black tracking-widest uppercase"
                  />
                  <button
                    type="button"
                    disabled={
                      sealing || confirmText.trim().toUpperCase() !== "CAM KET"
                    }
                    onClick={finalizeSeal}
                    className="w-full py-3 rounded-2xl bg-[#D9777F] text-white font-black text-sm border-b-4 border-[#A64A52] active:border-b-0 active:translate-y-1 disabled:opacity-45 cursor-pointer"
                  >
                    🔒 Ký & Khóa Két Sắt
                  </button>
                  <button
                    type="button"
                    onClick={() => setSealMethod("hold")}
                    className="w-full text-xs font-bold opacity-70 underline cursor-pointer"
                  >
                    Quay lại nút Giữ 2 giây
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* RIGHT 5 COLS (DESKTOP STICKY): LIVE PREVIEW TICKET */}
        <aside className="hidden lg:block lg:col-span-5 lg:sticky lg:top-20 rounded-3xl bg-white/80 dark:bg-[#1E1A17]/80 backdrop-blur-xl border border-white/85 dark:border-[#E5A93C]/20 shadow-xl p-5">
          {renderLiveTicketContent()}
        </aside>
      </div>

      {/* MOBILE FULL TICKET MODAL */}
      {mobileTicketOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 lg:hidden"
          onClick={() => setMobileTicketOpen(false)}
        >
          <div
            className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-[#FFFBF5] dark:bg-[#1E1A17] border border-white/80 dark:border-[#E5A93C]/25 p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {renderLiveTicketContent()}
            <button
              type="button"
              onClick={() => setMobileTicketOpen(false)}
              className="mt-4 btn-3d btn-3d-soft w-full py-2.5 text-xs"
            >
              Đóng
            </button>
          </div>
        </div>
      )}

      {/* GOOGLE CALENDAR (OAUTH + ICS) MODAL */}
      {calendarModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/45 backdrop-blur-xs"
          onClick={() => setCalendarModalOpen(false)}
        >
          <div
            className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-[#FFFBF5] dark:bg-[#24201C] border border-white/80 dark:border-white/15 shadow-2xl p-5 space-y-4 max-h-[80dvh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Calendar className="w-5 h-5 text-[#D9777F]" />
                <h3 className="text-base font-black text-[#3E2723] dark:text-[#F5EFE6]">
                  Nhập từ Google Lịch
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setCalendarModalOpen(false)}
                aria-label="Đóng"
                className="p-1.5 rounded-xl hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-black/5 dark:bg-white/8">
              <button
                type="button"
                onClick={() => {
                  setCalendarTab("oauth");
                  setCalendarError(null);
                  void loadCalendarEvents(false);
                }}
                className={`py-2 px-2.5 rounded-xl text-xs font-black transition-all cursor-pointer ${
                  calendarTab === "oauth"
                    ? "bg-white dark:bg-[#2E2924] text-[#3E2723] dark:text-[#FCE29F] shadow-xs"
                    : "opacity-75"
                }`}
              >
                Kết nối Google (OAuth)
              </button>
              <button
                type="button"
                onClick={() => {
                  setCalendarTab("ics");
                  setCalendarError(null);
                }}
                className={`py-2 px-2.5 rounded-xl text-xs font-black transition-all cursor-pointer ${
                  calendarTab === "ics"
                    ? "bg-white dark:bg-[#2E2924] text-[#3E2723] dark:text-[#FCE29F] shadow-xs"
                    : "opacity-75"
                }`}
              >
                Dán link lịch (.ics)
              </button>
            </div>

            {calendarTab === "ics" && (
              <div className="space-y-2">
                <div className="flex gap-1.5">
                  <input
                    type="url"
                    value={icsUrlInput}
                    onChange={(e) => setIcsUrlInput(e.target.value)}
                    placeholder="https://calendar.google.com/calendar/ical/.../basic.ics"
                    className="flex-1 min-w-0 rounded-xl border border-black/15 dark:border-white/15 bg-white/90 dark:bg-black/30 px-3 py-2 text-xs font-bold"
                  />
                  <button
                    type="button"
                    disabled={calendarLoading}
                    onClick={() => void loadIcsCalendarEvents()}
                    className="btn-3d btn-3d-gold px-3.5 py-2 text-xs shrink-0"
                  >
                    Tải lịch
                  </button>
                </div>
                <p className="text-[11px] font-semibold text-[#6D4C41] dark:text-[#D2C5B8]">
                  Không cần cấp quyền: Mở Google Calendar (PC) → Cài đặt lịch → sao chép{" "}
                  <strong>Địa chỉ bí mật ở định dạng iCal</strong>.
                </p>
              </div>
            )}

            {calendarLoading ? (
              <div className="py-10 flex flex-col items-center justify-center gap-2.5 text-xs font-bold text-[#6D4C41] dark:text-[#D2C5B8]">
                <Loader2 className="w-6 h-6 animate-spin text-[#E5A93C]" />
                <span>Đang lấy lịch trình...</span>
              </div>
            ) : calendarError ? (
              <div className="p-4 rounded-2xl bg-[#D9777F]/15 border border-[#D9777F]/50 space-y-3 text-center">
                <p className="text-xs sm:text-sm font-bold text-[#8E2F38] dark:text-[#F4A6AE]">
                  {calendarError}
                </p>
                <button
                  type="button"
                  onClick={() =>
                    calendarTab === "oauth"
                      ? void loadCalendarEvents(true)
                      : void loadIcsCalendarEvents()
                  }
                  className="btn-3d btn-3d-gold px-4 py-2 text-xs"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Thử lại</span>
                </button>
              </div>
            ) : calendarEvents.length === 0 ? (
              <div className="py-6 text-center space-y-3">
                <p className="text-sm font-bold text-[#6D4C41] dark:text-[#D2C5B8]">
                  {calendarTab === "ics"
                    ? "Dán link .ics ở trên rồi bấm Tải lịch."
                    : "Hôm nay bạn chưa có sự kiện nào trên Google Lịch."}
                </p>
              </div>
            ) : (
              <div className="space-y-2 overflow-y-auto pr-1">
                {onOpenDraftTasks && calendarEvents.length > 0 && (
                  <button
                    type="button"
                    onClick={handleSendCalendarToDraftRoom}
                    className="btn-3d btn-3d-gold w-full py-2.5 text-xs mb-1"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>
                      Đưa cả {calendarEvents.length} việc vào Phòng Nháp (Đèn Vàng)
                    </span>
                  </button>
                )}
                {calendarEvents.map((ev) => (
                  <button
                    key={ev.id}
                    type="button"
                    onClick={() => handlePickCalendarEvent(ev)}
                    className="w-full p-3.5 rounded-2xl bg-white/85 dark:bg-white/8 hover:bg-[#E5A93C]/18 border border-black/10 dark:border-white/12 text-left flex items-center justify-between gap-3 transition-all cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-[#8D5434] dark:text-[#E5A93C]">
                        {ev.dateLabel ? `${ev.dateLabel} • ` : ""}
                        {ev.isAllDay
                          ? "Cả ngày"
                          : `${ev.startLabel} - ${ev.endLabel}`}
                      </p>
                      <p className="text-sm font-black text-[#3E2723] dark:text-[#F5EFE6] truncate">
                        {ev.summary}
                      </p>
                    </div>
                    <span className="text-[11px] font-extrabold px-2.5 py-1 rounded-full bg-black/5 dark:bg-white/10 shrink-0">
                      {ev.durationMinutes}p
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
