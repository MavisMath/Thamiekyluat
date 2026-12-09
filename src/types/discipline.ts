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

export type AppTab = "vault" | "verify" | "supervisor" | "setup";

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
  status: CommitmentStatus;
  assignedBy: "Tự cam kết (Solo)" | "Phụ huynh / Giám sát";
  dueDate: string;
  ecosystemAppName?: string;
  ecosystemAppUrl?: string;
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

