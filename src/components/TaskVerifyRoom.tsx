"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Camera,
  Check,
  CheckCircle2,
  Clock,
  ExternalLink,
  Flag,
  Gift,
  KeyRound,
  Keyboard,
  Loader2,
  Mic,
  MicOff,
  ShieldCheck,
  Sparkles,
  X,
  XCircle,
} from "lucide-react";
import { LiveCoachRoom } from "@/components/LiveCoachRoom";
import { ScreenTabMonitorRoom } from "@/components/ScreenTabMonitorRoom";
import { hashParentPin } from "@/lib/firebase";
import type {
  Commitment,
  DisciplineProfile,
  ModeratorPersona,
  OperationMode,
} from "@/types/discipline";
import type {
  RubricChecklistItem,
  VerifyApiResponse,
} from "@/app/api/v1/verify/route";
import type { GenerateQuizResponse } from "@/app/api/v1/generate-quiz/route";

interface TaskVerifyRoomProps {
  task: Commitment;
  profile: DisciplineProfile | null;
  fallbackParentPin: string;
  geminiApiKey: string;
  userEmail?: string | null;
  userId?: string | null;
  persona: ModeratorPersona;
  operationMode: OperationMode;
  onBack: () => void;
  onTaskPassed: (payload: {
    commitmentId: string;
    score: number;
    completionPercent: number;
    feedback: string;
    proofImageUrl?: string | null;
  }) => void;
  onParentCancelTask: (commitmentId: string) => void;
  onAcceptFailure: (commitmentId: string) => void;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

function compressClientImage(file: File, maxDim = 1024): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Không đọc được ảnh"));
    reader.onload = () => {
      const img = new window.Image();
      img.onerror = () => reject(new Error("Ảnh lỗi"));
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height, 1));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(String(reader.result || ""));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.75));
      };
      img.src = String(reader.result || "");
    };
    reader.readAsDataURL(file);
  });
}

function formatMMSS(sec: number): string {
  const s = Math.max(0, sec);
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
}

export function TaskVerifyRoom({
  task,
  profile,
  fallbackParentPin,
  geminiApiKey,
  userEmail,
  userId,
  persona,
  operationMode,
  onBack,
  onTaskPassed,
  onParentCancelTask,
  onAcceptFailure,
}: TaskVerifyRoomProps) {
  const beforeInputRef = useRef<HTMLInputElement>(null);
  const afterInputRef = useRef<HTMLInputElement>(null);

  const rubric = task.rubric;
  const checkpoints = rubric?.checkpoints || [];
  const [fallbackFromScreenShare, setFallbackFromScreenShare] = useState<string | null>(
    null
  );
  const vMode = task.verificationMode || rubric?.verificationMode;
  const requireBeforeAfter =
    Boolean(task.antiCheatConfig?.requireBeforeAfter) ||
    Boolean(rubric?.antiCheatConfig?.requireBeforeAfter) ||
    Boolean(rubric?.requireBeforeAfter) ||
    vMode === "before_after_timer" ||
    Boolean(fallbackFromScreenShare);

  // Minimum focus timer for `before_after_timer` when unit is phút / giờ
  const minTimerSeconds = (() => {
    if (rubric?.unit === "giờ" && rubric.quantity > 0) return rubric.quantity * 3600;
    if (rubric?.unit === "phút" && rubric.quantity > 0) return rubric.quantity * 60;
    return 0;
  })();
  const [focusRemainingSec, setFocusRemainingSec] = useState<number>(minTimerSeconds);
  const [focusTimerRunning, setFocusTimerRunning] = useState<boolean>(false);

  // Sequential Checkpoints progress
  const [currentCheckpointIdx, setCurrentCheckpointIdx] = useState(0);

  // Before & After photos
  const [beforePhoto, setBeforePhoto] = useState<{
    dataUrl: string;
    timeLabel: string;
  } | null>(null);
  const [afterPhotoUrl, setAfterPhotoUrl] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Oral Exam AI state (3 questions, 30s each, Web Speech API VI/EN + typing fallback + 3-min lockout on fail)
  const [oralTopicContext, setOralTopicContext] = useState("");
  const [oralQuestions, setOralQuestions] = useState<string[] | null>(null);
  const [oralIdx, setOralIdx] = useState(0);
  const [oralAnswers, setOralAnswers] = useState<string[]>(["", "", ""]);
  const [oralSecondsLeft, setOralSecondsLeft] = useState(30);
  const [oralLang, setOralLang] = useState<"vi-VN" | "en-US">("vi-VN");
  const [oralTypingMode, setOralTypingMode] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [generatingOral, setGeneratingOral] = useState(false);
  const [oralCooldownSec, setOralCooldownSec] = useState(0);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  // Structured AI Referee Verdict
  const [verdict, setVerdict] = useState<{
    passed: boolean;
    score: number;
    verdictShort: string;
    checklist: RubricChecklistItem[];
  } | null>(null);

  // Parent 6-digit PIN override modal
  const [showParentModal, setShowParentModal] = useState(false);
  const [parentPinInput, setParentPinInput] = useState("");
  const [parentPinVerified, setParentPinVerified] = useState(false);
  const [parentPinError, setParentPinError] = useState<string | null>(null);

  // Self strict 60s "Chấp nhận thất bại" modal
  const [showFailModal, setShowFailModal] = useState(false);
  const [failCountdown, setFailCountdown] = useState(60);

  const role = profile?.role || "self";
  const strictness = profile?.strictness || "strict";
  const isHardcore =
    profile?.modeId === "hardcore" || strictness === "hardcore";
  const isDone = task.status === "COMPLETED";
  const rewardBadge =
    task.rewardLabel ||
    (task.rewardType === "unlock_all" ? "Mở toàn bộ" : `+${task.rewardMinutes}p`);

  const activeCheckpoint =
    checkpoints.length > 0 ? checkpoints[currentCheckpointIdx] || null : null;

  // Restore saved Before photo for this task from session/localStorage
  useEffect(() => {
    if (typeof window === "undefined" || !requireBeforeAfter) return;
    try {
      const saved = window.localStorage.getItem(`thamie_before_${task.id}`);
      if (saved) {
        setBeforePhoto(JSON.parse(saved));
      }
    } catch {
      // ignore
    }
  }, [task.id, requireBeforeAfter]);

  // 60s mandatory wait timer for "Chấp nhận thất bại"
  useEffect(() => {
    if (!showFailModal || failCountdown <= 0) return;
    const t = setInterval(() => setFailCountdown((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(t);
  }, [showFailModal, failCountdown]);

  // 3-minute cooldown lockout timer after failing Oral Exam
  useEffect(() => {
    if (oralCooldownSec <= 0) return;
    const t = setInterval(() => setOralCooldownSec((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(t);
  }, [oralCooldownSec]);

  // Minimum focus countdown for `before_after_timer`
  useEffect(() => {
    if (!focusTimerRunning || focusRemainingSec <= 0) return;
    const t = setInterval(() => {
      setFocusRemainingSec((s) => {
        if (s <= 1) {
          setFocusTimerRunning(false);
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [focusTimerRunning, focusRemainingSec]);

  // 30-second countdown per Oral Exam question
  useEffect(() => {
    if (!oralQuestions || submitting || oralSecondsLeft <= 0) return;
    const t = setInterval(() => {
      setOralSecondsLeft((prev) => {
        if (prev <= 1) {
          stopSpeechRecognition();
          if (oralIdx < oralQuestions.length - 1) {
            setOralIdx((i) => i + 1);
            return 30;
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [oralQuestions, oralIdx, oralSecondsLeft, submitting]);

  const stopSpeechRecognition = () => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore
    }
    setIsListening(false);
  };

  const toggleSpeechRecognition = () => {
    if (isListening) {
      stopSpeechRecognition();
      return;
    }
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const Rec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!Rec) {
      setOralTypingMode(true);
      return;
    }
    const rec = new Rec();
    rec.lang = oralLang;
    rec.continuous = true;
    rec.interimResults = true;
    rec.onresult = (evt) => {
      let full = "";
      for (let i = 0; i < evt.results.length; i++) {
        full += evt.results[i][0].transcript + " ";
      }
      setOralAnswers((prev) => {
        const next = [...prev];
        next[oralIdx] = full.trim();
        return next;
      });
    };
    rec.onerror = () => setIsListening(false);
    rec.onend = () => setIsListening(false);
    recognitionRef.current = rec;
    rec.start();
    setIsListening(true);
  };

  const handleBeforePhotoPick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const compressed = await compressClientImage(file, 800);
    const timeLabel = new Date().toLocaleTimeString("vi-VN", {
      hour: "2-digit",
      minute: "2-digit",
    });
    const payload = { dataUrl: compressed, timeLabel };
    setBeforePhoto(payload);
    if (minTimerSeconds > 0 && focusRemainingSec > 0) {
      setFocusTimerRunning(true);
    }
    try {
      window.localStorage.setItem(`thamie_before_${task.id}`, JSON.stringify(payload));
    } catch {
      // ignore quota
    }
  };

  const handleAfterPhotoPick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const compressed = await compressClientImage(file, 1024);
    setAfterPhotoUrl(compressed);
    setVerdict(null);
  };

  const handleApprovalOutcome = (data: VerifyApiResponse, proofUrl?: string | null) => {
    setVerdict({
      passed: data.passed,
      score: data.score,
      verdictShort: data.verdictShort || data.feedback,
      checklist: data.checklist || [],
    });

    if (!data.passed) return;

    // If sequential checkpoints remain, advance to next checkpoint!
    if (checkpoints.length > 0 && currentCheckpointIdx < checkpoints.length - 1) {
      setCurrentCheckpointIdx((idx) => idx + 1);
      setAfterPhotoUrl(null);
      return;
    }

    onTaskPassed({
      commitmentId: task.id,
      score: data.score,
      completionPercent: data.completion_percent,
      feedback: data.verdictShort || data.feedback,
      proofImageUrl: proofUrl,
    });
  };

  const handleSubmitPhoto = async () => {
    if (!afterPhotoUrl || submitting) return;
    setSubmitting(true);
    setVerdict(null);
    try {
      const res = await fetch("/api/v1/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "photo",
          imageBase64: afterPhotoUrl,
          mimeType: "image/jpeg",
          beforeImageBase64: requireBeforeAfter ? beforePhoto?.dataUrl : undefined,
          beforeMimeType: "image/jpeg",
          taskTitle: task.title,
          targetCriteria: task.targetCriteria,
          antiCheatChallenge: task.antiCheatChallenge,
          executionEnvironment:
            task.executionEnvironment || rubric?.executionEnvironment,
          targetUrl: task.targetUrl || rubric?.targetUrl,
          targetAppName: task.targetAppName || rubric?.targetAppName,
          locationNote: task.locationNote || rubric?.locationNote,
          qualityCriteria: rubric?.qualityCriteria,
          antiCheatConfig: task.antiCheatConfig || rubric?.antiCheatConfig,
          rubric,
          checkpointLabel: activeCheckpoint
            ? `Chặng ${currentCheckpointIdx + 1}: ${activeCheckpoint.deliverable}`
            : undefined,
          persona,
          apiKey: geminiApiKey || undefined,
          userEmail: userEmail || undefined,
          userId: userId || undefined,
        }),
      });
      const data: VerifyApiResponse = await res.json();
      handleApprovalOutcome(data, afterPhotoUrl);
    } catch {
      setVerdict({
        passed: false,
        score: 0,
        verdictShort: "Mất kết nối AI Trọng tài, hãy nộp lại.",
        checklist: [],
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleStartOralExam = async () => {
    if (generatingOral || oralCooldownSec > 0) return;
    setGeneratingOral(true);
    setVerdict(null);
    setOralAnswers(["", "", ""]);
    setOralIdx(0);
    setOralSecondsLeft(30);
    try {
      const res = await fetch("/api/v1/generate-quiz", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topic: `${oralTopicContext.trim() || task.title} (lượt ${Date.now().toString().slice(-4)})`,
          taskTitle: task.title,
          targetUrl: task.targetUrl || task.ecosystemAppUrl || undefined,
          targetAppName: task.targetAppName || task.ecosystemAppName || undefined,
          quantity: rubric?.quantity,
          unit: rubric?.unit,
          apiKey: geminiApiKey || undefined,
          userEmail: userEmail || undefined,
          userId: userId || undefined,
        }),
      });
      const data: GenerateQuizResponse = await res.json();
      const qs = (data.questions || []).slice(0, 3).map((q) => q.question);
      setOralQuestions(
        qs.length > 0
          ? qs
          : [
              `Hãy tóm tắt ý cốt lõi nhất bạn vừa làm trong "${task.title}"?`,
              `Điểm khó nhất bạn gặp phải và cách bạn giải quyết là gì?`,
              `Cho 1 ví dụ thực tế áp dụng kiến thức vừa học.`,
            ]
      );
    } finally {
      setGeneratingOral(false);
    }
  };

  const handleGradeOralExam = async () => {
    if (!oralQuestions || submitting) return;
    stopSpeechRecognition();
    setSubmitting(true);
    setVerdict(null);
    try {
      const res = await fetch("/api/v1/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "oral_exam",
          taskTitle: task.title,
          targetCriteria: task.targetCriteria,
          rubric,
          checkpointLabel: activeCheckpoint
            ? `Chặng ${currentCheckpointIdx + 1}: ${activeCheckpoint.deliverable}`
            : undefined,
          oralQA: oralQuestions.map((q, i) => ({
            question: q,
            answer: oralAnswers[i] || "",
          })),
          persona,
          apiKey: geminiApiKey || undefined,
          userEmail: userEmail || undefined,
          userId: userId || undefined,
        }),
      });
      const data: VerifyApiResponse = await res.json();
      if (!data.passed) {
        // 3-minute cooldown lockout on failure
        setOralCooldownSec(180);
        setOralQuestions(null);
      }
      handleApprovalOutcome(data, null);
    } catch {
      setVerdict({
        passed: false,
        score: 0,
        verdictShort: "Lỗi kết nối AI chấm miệng, vui lòng thử lại.",
        checklist: [],
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyParentPin = async (e: React.FormEvent) => {
    e.preventDefault();
    setParentPinError(null);
    const entered = parentPinInput.trim();
    if (!/^\d{6}$/.test(entered)) {
      setParentPinError("Nhập đủ 6 chữ số mã PIN bố mẹ.");
      return;
    }
    if (profile?.parentPinHash) {
      const hashed = await hashParentPin(entered);
      if (hashed === profile.parentPinHash) {
        setParentPinVerified(true);
        return;
      }
    } else if (entered.startsWith(fallbackParentPin)) {
      setParentPinVerified(true);
      return;
    }
    setParentPinError("Mã PIN 6 số chưa đúng!");
  };

  const isScreenTabMonitor =
    vMode === "screen_tab_monitor" && !fallbackFromScreenShare;
  const isSatellite =
    vMode === "api_webhook" ||
    (Boolean(task.ecosystemAppUrl) &&
      !vMode &&
      task.externalVerifyType !== "screen_scan");
  const isLive =
    vMode === "focus_camera" ||
    (!vMode &&
      (rubric?.verificationMethod === "focus_camera" ||
        task.verifierType === "HEALTH_SYNC"));
  const isOralQuiz =
    vMode === "oral_ai" ||
    (!vMode &&
      (rubric?.verificationMethod === "oral_quiz" ||
        task.verifierType === "STUDY_QUIZ") &&
      !isSatellite);

  return (
    <div className="max-w-2xl mx-auto space-y-4">
      {/* Back Bar */}
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={onBack}
          className="btn-3d btn-3d-soft px-3.5 py-2 text-xs"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Quay lại Két Sắt</span>
        </button>
        <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-black bg-[#E5A93C]/22 text-[#8A5A0A] dark:text-[#FCE29F]">
          <Gift className="w-3.5 h-3.5" />
          {rewardBadge}
        </span>
      </div>

      {/* Main Single-Task Focus Card */}
      <div className="thamie-card p-5 sm:p-7 space-y-5">
        {/* 1. RUBRIC CARD HEADER */}
        <div className="space-y-3">
          <h1 className="text-xl sm:text-2xl font-black text-[#3E2723] dark:text-[#F5EFE6] leading-snug">
            {task.title}
          </h1>

          {/* Compact Sealed Grading Rubric Card */}
          <div className="p-3.5 rounded-2xl bg-white/70 dark:bg-white/8 border border-black/10 dark:border-white/12 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-[#8D5434] dark:text-[#E5A93C]">
                <ShieldCheck className="w-3.5 h-3.5" />
                Bảng Tiêu Chí Chấm Điểm (Rubric)
              </span>
              {rubric?.deadline && (
                <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-[#B9525B] dark:text-[#F29AA2]">
                  <Clock className="w-3 h-3" />
                  Hạn {rubric.deadline}
                </span>
              )}
            </div>

            <div className="flex flex-wrap gap-1.5">
              {rubric ? (
                <>
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-[#E5A93C]/22 text-[#3E2723] dark:text-[#FCE29F]">
                    🎯 {rubric.quantity} {rubric.unit}
                  </span>
                  {rubric.qualityCriteria.map((c) => (
                    <span
                      key={c}
                      className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-black/5 dark:bg-white/10"
                    >
                      ✓ {c}
                    </span>
                  ))}
                  {rubric.requireBeforeAfter && (
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-sky-500/15 text-sky-800 dark:text-sky-200">
                      📸 Ảnh Trước & Sau
                    </span>
                  )}
                  {rubric.autoFailLate && (
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-rose-500/15 text-rose-800 dark:text-rose-200">
                      ⏱️ Auto-Fail trễ &gt; 10p
                    </span>
                  )}
                </>
              ) : (
                <span className="text-xs font-bold text-[#6D4C41] dark:text-[#D2C5B8]">
                  {task.antiCheatChallenge || task.verificationMethod}
                </span>
              )}
            </div>

            {/* Sequential Checkpoints Progress Bar */}
            {checkpoints.length > 0 && (
              <div className="pt-2 border-t border-black/8 dark:border-white/10 space-y-1.5">
                <span className="text-[11px] font-black text-[#6D4C41] dark:text-[#D2C5B8] flex items-center gap-1">
                  <Flag className="w-3 h-3 text-[#D9777F]" />
                  Tiến độ chặng ({currentCheckpointIdx + 1}/{checkpoints.length})
                </span>
                <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                  {checkpoints.map((cp, idx) => {
                    const doneCp = isDone || idx < currentCheckpointIdx;
                    const activeCp = !isDone && idx === currentCheckpointIdx;
                    return (
                      <div
                        key={cp.id}
                        className={`px-2.5 py-1 rounded-xl text-[11px] font-extrabold border shrink-0 flex items-center gap-1 ${
                          doneCp
                            ? "bg-emerald-500/18 border-emerald-500/50 text-emerald-800 dark:text-emerald-200"
                            : activeCp
                            ? "bg-[#E5A93C]/25 border-[#E5A93C] text-[#3E2723] dark:text-[#FCE29F]"
                            : "bg-black/5 dark:bg-white/5 border-transparent opacity-60"
                        }`}
                      >
                        {doneCp && <Check className="w-3 h-3" />}
                        <span>
                          Chặng {idx + 1} ({cp.time})
                        </span>
                      </div>
                    );
                  })}
                </div>
                {activeCheckpoint && !isDone && (
                  <p className="text-xs font-extrabold text-[#3E2723] dark:text-[#F5EFE6]">
                    Đang nộp Chặng {currentCheckpointIdx + 1}: {activeCheckpoint.deliverable}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>

        {/* 2. MODE-SPECIFIC VERIFICATION AREA */}
        {isDone ? (
          <div className="p-5 rounded-2xl bg-emerald-500/15 border border-emerald-400/60 text-center space-y-2">
            <CheckCircle2 className="w-10 h-10 text-emerald-600 dark:text-emerald-300 mx-auto" />
            <p className="text-base font-black text-emerald-900 dark:text-emerald-100">
              ĐẠT — ĐÃ MỞ KHÓA PHẦN THƯỞNG ({rewardBadge})
            </p>
          </div>
        ) : isScreenTabMonitor ? (
          <ScreenTabMonitorRoom
            task={task}
            geminiApiKey={geminiApiKey}
            userEmail={userEmail}
            userId={userId}
            persona={persona}
            checkpointLabel={
              activeCheckpoint
                ? `Chặng ${currentCheckpointIdx + 1}: ${activeCheckpoint.deliverable}`
                : undefined
            }
            onFallbackToBeforeAfter={(reason) =>
              setFallbackFromScreenShare(reason)
            }
            onVerificationResult={(res, finalFrame) =>
              handleApprovalOutcome(res, finalFrame)
            }
          />
        ) : isSatellite ? (
          <div className="space-y-3">
            <a
              href={task.ecosystemAppUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-3d btn-3d-gold w-full py-4 text-sm sm:text-base"
            >
              <span>Sang {task.ecosystemAppName || "App đã chọn"} làm bài</span>
              <ExternalLink className="w-4 h-4" />
            </a>
            <p className="text-xs text-center font-semibold text-[#6D4C41] dark:text-[#D2C5B8]">
              Hoàn thành xong hệ thống sẽ tự động cộng thưởng về Ví Thưởng.
            </p>
          </div>
        ) : isLive ? (
          <LiveCoachRoom
            activeTask={task}
            geminiApiKey={geminiApiKey}
            userEmail={userEmail}
            userId={userId}
            persona={persona}
            operationMode={operationMode}
            onSwitchToQuickProof={() => {}}
            onSessionComplete={({ commitmentId, distractionCount, summary }) => {
              const score = Math.max(7.0, Number((10 - distractionCount * 0.5).toFixed(1)));
              setVerdict({
                passed: true,
                score,
                verdictShort: `Hoàn thành 100% phiên Focus (${score}/10)!`,
                checklist: [
                  {
                    criterion: "Tập trung liên tục trên Camera",
                    met: true,
                    note: `Số lần rời khung hình: ${distractionCount}`,
                  },
                ],
              });
              onTaskPassed({
                commitmentId,
                score,
                completionPercent: 100,
                feedback: summary,
              });
            }}
          />
        ) : isOralQuiz ? (
          /* 3. ORAL EXAM AI FLOW (30s/question + Web Speech API VI/EN + 3-min cooldown) */
          <div className="space-y-4">
            {oralCooldownSec > 0 ? (
              <div className="p-5 rounded-2xl bg-[#D9777F]/18 border-2 border-[#D9777F] text-center space-y-2">
                <p className="text-sm font-black text-[#8E2F38] dark:text-[#FFC2C8]">
                  Tạm khóa thi lại để bạn ôn bài
                </p>
                <p className="text-3xl font-black font-mono text-[#B9525B] dark:text-[#F29AA2]">
                  {formatMMSS(oralCooldownSec)}
                </p>
                <p className="text-xs font-bold opacity-80">
                  Hết 3 phút hệ thống sẽ sinh bộ 3 câu hỏi hoàn toàn mới.
                </p>
              </div>
            ) : !oralQuestions ? (
              <div className="space-y-3">
                <input
                  type="text"
                  value={oralTopicContext}
                  onChange={(e) => setOralTopicContext(e.target.value)}
                  placeholder="Chủ đề / chương vừa học (tùy chọn để AI hỏi sát bài)..."
                  className="w-full rounded-2xl border border-black/15 dark:border-white/15 bg-white/85 dark:bg-black/25 px-4 py-3 text-sm font-bold"
                />
                <button
                  type="button"
                  disabled={generatingOral}
                  onClick={handleStartOralExam}
                  className="btn-3d btn-3d-gold w-full py-3.5 text-sm sm:text-base"
                >
                  {generatingOral ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : (
                    <Mic className="w-5 h-5" />
                  )}
                  <span>
                    {generatingOral ? "AI đang soạn 3 câu hỏi..." : "Bắt đầu trả bài miệng (3 câu)"}
                  </span>
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                {/* Top Status: Câu X/3 + 30s countdown + VI/EN switch */}
                <div className="flex items-center justify-between gap-2">
                  <span className="px-3 py-1 rounded-full text-xs font-black bg-[#E5A93C]/22 text-[#8A5A0A] dark:text-[#FCE29F]">
                    Câu {oralIdx + 1}/{oralQuestions.length}
                  </span>
                  <span
                    className={`px-3 py-1 rounded-full text-xs font-black font-mono ${
                      oralSecondsLeft <= 10
                        ? "bg-rose-500/20 text-rose-700 dark:text-rose-200"
                        : "bg-black/6 dark:bg-white/10"
                    }`}
                  >
                    ⏱️ {oralSecondsLeft}s
                  </span>
                  <div className="flex items-center gap-1">
                    {(["vi-VN", "en-US"] as const).map((lang) => (
                      <button
                        key={lang}
                        type="button"
                        onClick={() => setOralLang(lang)}
                        className={`px-2 py-0.5 rounded-lg text-[11px] font-black border cursor-pointer ${
                          oralLang === lang
                            ? "bg-[#3E2723] text-white border-[#3E2723] dark:bg-[#E5A93C] dark:text-[#3E2723]"
                            : "bg-white/70 dark:bg-white/10 border-black/10"
                        }`}
                      >
                        {lang === "vi-VN" ? "VI" : "EN"}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Question Card */}
                <div className="p-4 rounded-2xl bg-white/80 dark:bg-white/8 border border-black/10 dark:border-white/15">
                  <p className="text-sm sm:text-base font-black text-[#3E2723] dark:text-[#F5EFE6]">
                    {oralQuestions[oralIdx]}
                  </p>
                </div>

                {/* Center Big Mic Button or Typing Box */}
                {!oralTypingMode ? (
                  <div className="text-center space-y-3 py-2">
                    <button
                      type="button"
                      onClick={toggleSpeechRecognition}
                      className={`w-20 h-20 mx-auto rounded-full flex items-center justify-center shadow-lg transition-all cursor-pointer ${
                        isListening
                          ? "bg-[#D9777F] text-white animate-pulse scale-105"
                          : "bg-[#E5A93C] text-[#3E2723]"
                      }`}
                    >
                      {isListening ? (
                        <MicOff className="w-8 h-8" />
                      ) : (
                        <Mic className="w-8 h-8" />
                      )}
                    </button>
                    <p className="text-xs font-bold text-[#6D4C41] dark:text-[#D2C5B8]">
                      {isListening
                        ? "Đang nghe câu trả lời của bạn..."
                        : "Chạm nút Mic để trả lời bằng giọng nói"}
                    </p>
                    {oralAnswers[oralIdx] && (
                      <p className="text-xs font-bold p-3 rounded-xl bg-white/75 dark:bg-black/25 text-left">
                        “{oralAnswers[oralIdx]}”
                      </p>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        stopSpeechRecognition();
                        setOralTypingMode(true);
                      }}
                      className="inline-flex items-center gap-1 text-xs font-bold opacity-75 hover:opacity-100 underline cursor-pointer"
                    >
                      <Keyboard className="w-3.5 h-3.5" />
                      <span>Chuyển sang gõ chữ</span>
                    </button>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <textarea
                      rows={3}
                      value={oralAnswers[oralIdx] || ""}
                      onChange={(e) =>
                        setOralAnswers((prev) => {
                          const next = [...prev];
                          next[oralIdx] = e.target.value;
                          return next;
                        })
                      }
                      placeholder="Gõ ngắn gọn câu trả lời của bạn..."
                      className="w-full rounded-2xl border border-black/15 dark:border-white/15 bg-white/90 dark:bg-black/25 p-3 text-sm font-semibold"
                    />
                    <button
                      type="button"
                      onClick={() => setOralTypingMode(false)}
                      className="text-xs font-bold opacity-75 underline cursor-pointer"
                    >
                      Quay lại dùng Mic
                    </button>
                  </div>
                )}

                {/* Next Question / Submit */}
                {oralIdx < oralQuestions.length - 1 ? (
                  <button
                    type="button"
                    onClick={() => {
                      stopSpeechRecognition();
                      setOralIdx((i) => i + 1);
                      setOralSecondsLeft(30);
                    }}
                    className="btn-3d btn-3d-gold w-full py-3 text-sm"
                  >
                    <span>Câu tiếp theo</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={handleGradeOralExam}
                    className="btn-3d btn-3d-gold w-full py-3 text-sm"
                  >
                    {submitting ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Sparkles className="w-4 h-4" />
                    )}
                    <span>{submitting ? "AI đang chấm bài miệng..." : "Nộp bài cho AI Trọng tài"}</span>
                  </button>
                )}
              </div>
            )}
          </div>
        ) : (
          /* 4. PHOTO VERIFICATION (with mandatory Before & After + optional Focus Timer) */
          <div className="space-y-4">
            {fallbackFromScreenShare && (
              <div className="p-3 rounded-2xl bg-amber-100/80 dark:bg-amber-500/15 border border-amber-400/60 text-xs font-bold text-amber-900 dark:text-amber-200">
                📱 {fallbackFromScreenShare}
              </div>
            )}

            {requireBeforeAfter && minTimerSeconds > 0 && (
              <div className="p-3.5 rounded-2xl bg-white/75 dark:bg-white/8 border border-black/10 dark:border-white/12 flex items-center justify-between gap-2">
                <div>
                  <p className="text-[11px] font-extrabold text-[#6D4C41] dark:text-[#D2C5B8]">
                    Đồng hồ tập trung tối thiểu ({rubric?.quantity} {rubric?.unit})
                  </p>
                  <p className="text-xl font-black font-mono text-[#3E2723] dark:text-[#FCE29F]">
                    {formatMMSS(focusRemainingSec)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setFocusTimerRunning((r) => !r)}
                  className="btn-3d btn-3d-soft px-3.5 py-2 text-xs"
                >
                  {focusRemainingSec === 0
                    ? "✓ Đủ giờ"
                    : focusTimerRunning
                    ? "Tạm dừng"
                    : "Bấm chạy giờ"}
                </button>
              </div>
            )}

            <input
              ref={beforeInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handleBeforePhotoPick}
              className="hidden"
            />
            <input
              ref={afterInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handleAfterPhotoPick}
              className="hidden"
            />

            {/* Mandatory Before Photo Gate */}
            {requireBeforeAfter && (
              <div className="p-3.5 rounded-2xl bg-sky-50/80 dark:bg-sky-500/12 border border-sky-400/60 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-black text-sky-900 dark:text-sky-200">
                    Bước 1: Ảnh Trước khi làm (Bắt buộc)
                  </span>
                  {beforePhoto && (
                    <span className="text-[11px] font-extrabold text-emerald-700 dark:text-emerald-300">
                      ✓ Đã chụp lúc {beforePhoto.timeLabel}
                    </span>
                  )}
                </div>

                {beforePhoto ? (
                  <div className="flex items-center gap-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={beforePhoto.dataUrl}
                      alt="Ảnh trước khi làm"
                      className="w-16 h-16 rounded-xl object-cover border border-black/10"
                    />
                    <button
                      type="button"
                      onClick={() => beforeInputRef.current?.click()}
                      className="btn-3d btn-3d-soft px-3 py-1.5 text-xs"
                    >
                      Chụp lại Ảnh Trước
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => beforeInputRef.current?.click()}
                    className="btn-3d btn-3d-gold w-full py-3 text-xs sm:text-sm"
                  >
                    <Camera className="w-4 h-4" />
                    <span>Chụp Ảnh Trước khi làm để mở khóa bước nộp bài</span>
                  </button>
                )}
              </div>
            )}

            {/* After Photo (locked until Before photo exists if requireBeforeAfter) */}
            {(!requireBeforeAfter || Boolean(beforePhoto)) && (
              <div className="space-y-3">
                {afterPhotoUrl ? (
                  <div className="space-y-3 text-center">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={afterPhotoUrl}
                      alt="Ảnh sau khi làm"
                      className="max-h-72 mx-auto rounded-2xl border border-black/10 object-contain"
                    />
                    <div className="flex gap-2 justify-center">
                      <button
                        type="button"
                        onClick={() => afterInputRef.current?.click()}
                        className="btn-3d btn-3d-soft px-4 py-2 text-xs"
                      >
                        Chụp lại
                      </button>
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={handleSubmitPhoto}
                        className="btn-3d btn-3d-gold px-5 py-2 text-xs sm:text-sm"
                      >
                        {submitting ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Sparkles className="w-4 h-4" />
                        )}
                        <span>
                          {submitting
                            ? "AI đang đối chiếu Rubric..."
                            : requireBeforeAfter
                            ? "Gửi AI đối chiếu Trước & Sau"
                            : "Gửi AI Trọng tài"}
                        </span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => afterInputRef.current?.click()}
                    className="btn-3d btn-3d-gold w-full py-4 text-sm sm:text-base"
                  >
                    <Camera className="w-5 h-5" />
                    <span>
                      {requireBeforeAfter
                        ? "Bước 2: Chụp Ảnh Sau khi hoàn thành"
                        : "Mở Camera / Chụp ảnh minh chứng"}
                    </span>
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {/* 5. STRUCTURED AI REFEREE VERDICT + CHECKLIST ([✓] / [✗]) */}
        {verdict && (
          <div
            className={`p-4 rounded-2xl border-2 space-y-3 ${
              verdict.passed
                ? "bg-emerald-500/15 border-emerald-400 text-emerald-950 dark:text-emerald-100"
                : "bg-[#D9777F]/20 border-[#D9777F] text-[#8F2D3E] dark:text-[#FFC2C8]"
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                {verdict.passed ? (
                  <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0" />
                ) : (
                  <XCircle className="w-6 h-6 text-[#B9525B] shrink-0" />
                )}
                <div>
                  <p className="text-sm font-black">
                    {verdict.passed ? "ĐẠT" : "TỪ CHỐI"}{" "}
                    {verdict.score > 0 ? `• ${verdict.score}/10` : ""}
                  </p>
                  <p className="text-xs font-bold">{verdict.verdictShort}</p>
                </div>
              </div>
            </div>

            {verdict.checklist.length > 0 && (
              <ul className="space-y-1.5 pt-2 border-t border-black/10 dark:border-white/15">
                {verdict.checklist.map((item, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-2 text-xs font-bold"
                  >
                    <span
                      className={`font-black shrink-0 ${
                        item.met
                          ? "text-emerald-700 dark:text-emerald-300"
                          : "text-rose-700 dark:text-rose-300"
                      }`}
                    >
                      {item.met ? "[✓]" : "[✗]"}
                    </span>
                    <span>
                      <strong>{item.criterion}:</strong> {item.note}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>

      {/* ONLY ESCAPE HATCH AT BOTTOM (Role & Strictness enforced) */}
      {!isDone && role === "parent" && (
        <div className="text-center pt-2">
          <button
            type="button"
            onClick={() => {
              setParentPinInput("");
              setParentPinVerified(false);
              setParentPinError(null);
              setShowParentModal(true);
            }}
            className="text-xs font-bold opacity-65 hover:opacity-100 underline cursor-pointer"
          >
            Phụ huynh can thiệp
          </button>
        </div>
      )}

      {!isDone && role !== "parent" && !isHardcore && (
        <div className="text-center pt-2">
          <button
            type="button"
            onClick={() => {
              setFailCountdown(60);
              setShowFailModal(true);
            }}
            className="text-[11px] font-semibold opacity-40 hover:opacity-80 cursor-pointer"
          >
            Chấp nhận thất bại
          </button>
        </div>
      )}

      {/* MODAL 1: PHỤ HUYNH CAN THIỆP (6-digit PIN) */}
      {showParentModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white/95 dark:bg-[#24201C]/95 backdrop-blur-2xl rounded-3xl border border-white/80 dark:border-[#F5EFE6]/15 shadow-2xl max-w-sm w-full p-5 space-y-4 text-[#3E2723] dark:text-[#F5EFE6]">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black flex items-center gap-1.5">
                <KeyRound className="w-4 h-4 text-[#E5A93C]" />
                Phụ huynh can thiệp (PIN 6 số)
              </h3>
              <button
                type="button"
                onClick={() => setShowParentModal(false)}
                className="p-1 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {!parentPinVerified ? (
              <form onSubmit={handleVerifyParentPin} className="space-y-3">
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={6}
                  autoFocus
                  value={parentPinInput}
                  onChange={(e) =>
                    setParentPinInput(e.target.value.replace(/\D/g, "").slice(0, 6))
                  }
                  placeholder="Nhập mã PIN 6 số..."
                  className="w-full rounded-xl border border-black/15 dark:border-white/15 bg-white/90 dark:bg-black/30 px-3 py-2.5 text-center text-lg font-mono font-black tracking-[0.3em]"
                />
                {parentPinError && (
                  <p className="text-xs font-bold text-rose-600">{parentPinError}</p>
                )}
                <button type="submit" className="btn-3d btn-3d-gold w-full py-2.5 text-xs">
                  Xác thực PIN
                </button>
              </form>
            ) : (
              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={() => {
                    onTaskPassed({
                      commitmentId: task.id,
                      score: 10,
                      completionPercent: 100,
                      feedback: "Phụ huynh duyệt tay.",
                    });
                    setShowParentModal(false);
                  }}
                  className="btn-3d btn-3d-emerald w-full py-2.5 text-xs"
                >
                  Duyệt tay (Đánh dấu Đạt)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onParentCancelTask(task.id);
                    setShowParentModal(false);
                  }}
                  className="btn-3d btn-3d-danger w-full py-2.5 text-xs"
                >
                  Hủy nhiệm vụ này
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODAL 2: CHẤP NHẬN THẤT BẠI (Mandatory 60s countdown) */}
      {showFailModal && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white/95 dark:bg-[#24201C]/95 backdrop-blur-2xl rounded-3xl border border-[#D9777F] shadow-2xl max-w-sm w-full p-5 space-y-4 text-center text-[#3E2723] dark:text-[#F5EFE6]">
            <AlertTriangle className="w-8 h-8 text-[#B9525B] mx-auto" />
            <h3 className="text-base font-black">Chấp nhận thất bại?</h3>
            <p className="text-xs font-semibold opacity-80">
              Xác nhận sẽ đánh dấu <strong>thất bại</strong>, tịch thu toàn bộ phần thưởng hôm nay và trừ chuỗi Streak.
            </p>
            <div className="text-3xl font-black font-mono text-[#B9525B] dark:text-[#F29AA2]">
              {failCountdown > 0 ? `${failCountdown}s` : "0s"}
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setShowFailModal(false)}
                className="btn-3d btn-3d-gold flex-1 py-2.5 text-xs"
              >
                Quay lại làm tiếp
              </button>
              <button
                type="button"
                disabled={failCountdown > 0}
                onClick={() => {
                  onAcceptFailure(task.id);
                  setShowFailModal(false);
                }}
                className="btn-3d btn-3d-danger flex-1 py-2.5 text-xs"
              >
                {failCountdown > 0 ? `Chờ ${failCountdown}s` : "Xác nhận bỏ cuộc"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
