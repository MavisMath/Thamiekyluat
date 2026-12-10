export type VerifierType =
  | "HEALTH_SYNC"
  | "LIVE_PHOTO"
  | "HOMEWORK_GRADE"
  | "STUDY_QUIZ";

export type TaskCategory =
  | "HEALTH_WORKOUT"
  | "HOMEWORK_PAPER"
  | "WEB_STUDY"
  | "SLEEP_HABIT"
  | "NUTRITION_HABIT"
  | "CUSTOM_LIFE";

export type ModeratorPersona =
  | "STRICT_MAVIS"
  | "FUNNY_COACH"
  | "GENTLE_THAMIE";

export type UnlockStrategy = "ALL_OR_NOTHING" | "TIME_BANK";

export type ApprovalMode =
  | "AI_AUTO"
  | "HUMAN_APPROVAL"
  | "HYBRID_CONDITIONAL";

export type OperationMode = "SOLO" | "SUPERVISOR";

export type CommitmentStatus =
  | "PENDING"
  | "WAITING_APPROVAL"
  | "COMPLETED"
  | "REJECTED";

export type AppTab = "vault" | "rules" | "rewards" | "shield";

export type DisciplineProfileRole = "self" | "parent" | "group";
export type StrictnessLevel = "balanced" | "strict" | "hardcore";
export type RewardMode = "per_task" | "all_done";
export type DisciplineModeId =
  | "balanced"
  | "strict"
  | "hardcore"
  | "parent"
  | "buddy";

export interface DisciplineProfile {
  email?: string;
  displayName?: string;
  primaryGoals?: string[];
  onboardingCompleted: boolean;
  tourCompleted?: boolean;
  modeId?: DisciplineModeId;
  role: DisciplineProfileRole;
  strictness: StrictnessLevel;
  rewardMode: RewardMode;
  parentPinHash?: string;
  buddyContact?: string;
  blockedTargets: string[];
  updatedAt: string;
}

export interface VaultAppItem {
  id: string;
  name: string;
  category: string;
  emoji: string;
  isLocked: boolean;
  isCustom?: boolean;
}

export interface EcosystemQuickTask {
  id: string;
  label: string;
  appName: string;
  appUrl: string;
  emoji: string;
  defaultTitle: string;
  taskCategory: TaskCategory;
  verifierType: VerifierType;
  defaultRewardMinutes: number;
  targetCriteria: string;
  antiCheatTemplate: string;
  accentClass: string;
}

export type RubricCategory = "homework" | "reading" | "writing" | "fitness";

export type ExecutionEnvironment =
  | "thamie_ecosystem"
  | "web_url"
  | "external_app"
  | "paper_study"
  | "physical_activity"
  | "offline"; // legacy alias -> normalized to "paper_study" at runtime

export type VerificationMode =
  | "api_webhook"
  | "screen_tab_monitor"
  | "before_after_timer"
  | "oral_ai"
  | "live_photo"
  | "focus_camera"
  | "health_sync";

export interface AntiCheatConfig {
  requireBeforeAfter?: boolean;
  warnTabSwitch?: boolean;
  randomCameraCheck?: boolean;
  autoFailLate10m?: boolean;
}

export interface RubricCheckpoint {
  id: string;
  time: string; // e.g. "15:30"
  deliverable: string; // e.g. "Xong 5 câu đầu"
}

export interface GradingRubric {
  category: RubricCategory;
  quantity: number;
  unit: string;
  deadline: string; // e.g. "21:00"
  qualityCriteria: string[];
  minAiScore: number;
  requireBeforeAfter: boolean;
  autoFailLate: boolean;
  checkpoints: RubricCheckpoint[];
  verificationMethod: "live_photo" | "oral_quiz" | "focus_camera" | "external_app";
  executionEnvironment?: ExecutionEnvironment;
  targetUrl?: string;
  targetAppName?: string;
  locationNote?: string;
  verificationMode?: VerificationMode;
  antiCheatConfig?: AntiCheatConfig;
  externalApp?: {
    name: string;
    url?: string;
    mode: "auto_sync" | "web_timer" | "screen_scan";
    requiredFocusMinutes?: number;
  };
}

export interface Commitment {
  id: string;
  title: string;
  taskCategory: TaskCategory;
  verifierType: VerifierType;
  verificationMethod: string;
  targetCriteria: string;
  antiCheatChallenge: string | null;
  approvalMode: ApprovalMode;
  minPassScore: number;
  minCompletionPercent?: number;
  rewardMinutes: number;
  rewardLabel?: string;
  rewardType?: "app_time" | "unlock_all" | "custom";
  rewardApp?: string;
  lockedAt?: number;
  ironSealed?: boolean;
  status: CommitmentStatus;
  assignedBy: "Tự cam kết (Solo)" | "Phụ huynh / Giám sát";
  dueDate: string;
  ecosystemAppName?: string;
  ecosystemAppUrl?: string;
  externalAppName?: string;
  externalAppUrl?: string;
  externalVerifyType?: "auto_sync" | "web_timer" | "screen_scan";
  requiredFocusMinutes?: number;
  executionEnvironment?: ExecutionEnvironment;
  targetUrl?: string;
  targetAppName?: string;
  locationNote?: string;
  verificationMode?: VerificationMode;
  antiCheatConfig?: AntiCheatConfig;
  calendarEventId?: string;
  scheduledStart?: string;
  scheduledEnd?: string;
  durationMinutes?: number;
  rubric?: GradingRubric;
  aiNote?: string;
  parentNote?: string | null;
  ruleSource?: "gemini" | "smart-fallback" | "ecosystem";
}

export interface ReportSubmission {
  id: string;
  commitmentId: string;
  commitmentTitle: string;
  studentName: string;
  submittedAt: string;
  verifierType: VerifierType;
  proofImageUrl?: string | null;
  antiCheatChallenge?: string | null;
  antiCheatPassed: boolean;
  aiCompletionRate: number;
  aiScore: number;
  aiReportSummary: string;
  feedbackMessage: string;
  emergencyCountAtSubmit?: number;
  parentMessage?: string | null;
  bonusMinutesAwarded?: number;
  status: "WAITING_APPROVAL" | "APPROVED" | "REJECTED";
}

export interface GeneratedRuleResponse {
  task_category: TaskCategory;
  verifier_type: VerifierType;
  verification_method: string;
  target_criteria: string;
  anti_cheat_challenge: string;
  suggested_reward_minutes: number;
  ai_note: string;
  source: "gemini" | "smart-fallback";
}

export interface EmergencyLog {
  id: string;
  reason: string;
  timestamp: string;
  deductedMinutes: number;
  addedDebtMinutes: number;
}

export interface UnlockedRewardItem {
  id: string;
  title: string;
  target: string;
  minutes: number;
  sourceTaskTitle: string;
  used: boolean;
  unlockedAt: number;
}

export interface ActiveRewardSession {
  target: string;
  title: string;
  expiresAt: number;
}

