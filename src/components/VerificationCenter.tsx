"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Activity,
  BookOpenCheck,
  Camera,
  CheckCircle2,
  ExternalLink,
  ImagePlus,
  Loader2,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  SwitchCamera,
  Video,
  VideoOff,
  XCircle,
} from "lucide-react";
import { Commitment, ModeratorPersona, OperationMode } from "@/types/discipline";
import { PERSONA_META, TASK_CATEGORY_META, VERIFIER_META } from "@/lib/mock-data";
import { LiveCoachRoom } from "@/components/LiveCoachRoom";
import type { VerifyApiResponse } from "@/app/api/v1/verify/route";
import type {
  GenerateQuizResponse,
  QuizQuestionItem,
} from "@/app/api/v1/generate-quiz/route";

interface VerificationCenterProps {
  commitments: Commitment[];
  selectedTaskId: string | null;
  preferredSubTab?: "quick" | "live-coach";
  geminiApiKey: string;
  userEmail?: string | null;
  userId?: string | null;
  persona: ModeratorPersona;
  operationMode: OperationMode;
  onSelectTask: (id: string) => void;
  onOpenSetupTab: () => void;
  onVerificationResult: (payload: {
    commitmentId: string;
    passed: boolean;
    antiCheatVerified: boolean;
    completionPercent: number;
    score: number;
    feedback: string;
    proofImageUrl?: string | null;
  }) => void;
}

export function VerificationCenter({
  commitments,
  selectedTaskId,
  preferredSubTab = "quick",
  geminiApiKey,
  userEmail,
  userId,
  persona,
  operationMode,
  onSelectTask,
  onOpenSetupTab,
  onVerificationResult,
}: VerificationCenterProps) {
  const [verifyTab, setVerifyTab] = useState<"quick" | "live-coach">(preferredSubTab);

  useEffect(() => {
    setVerifyTab(preferredSubTab);
  }, [preferredSubTab, selectedTaskId]);
  const pendingTasks = commitments.filter((c) => c.status !== "COMPLETED");
  const activeTask =
    commitments.find((c) => c.id === selectedTaskId) ||
    pendingTasks[0] ||
    commitments[0];

  // Camera & photo states
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const uploadInputRef = useRef<HTMLInputElement>(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [facingMode, setFacingMode] = useState<"environment" | "user">("environment");
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [pcTestUploadMode, setPcTestUploadMode] = useState(false);

  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [capturedMime, setCapturedMime] = useState<string>("image/jpeg");

  // Sub-mode for STUDY_QUIZ and HEALTH_SYNC
  const [studyMode, setStudyMode] = useState<"quiz" | "screenshot">("quiz");
  const [healthMode, setHealthMode] = useState<"screenshot" | "api">("screenshot");

  // Quiz states
  const [studyNotes, setStudyNotes] = useState("");
  const [quizQuestions, setQuizQuestions] = useState<QuizQuestionItem[] | null>(null);
  const [quizSource, setQuizSource] = useState<"gemini" | "smart-fallback" | null>(null);
  const [quizAnswers, setQuizAnswers] = useState<Record<number, number>>({});
  const [generatingQuiz, setGeneratingQuiz] = useState(false);

  // Verify submission states
  const [verifying, setVerifying] = useState(false);
  const [verifyResult, setVerifyResult] = useState<VerifyApiResponse | null>(null);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  }, []);

  const startCamera = useCallback(
    async (mode: "environment" | "user") => {
      setCameraError(null);
      stopCamera();
      try {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
          setCameraError(
            "Trình duyệt không hỗ trợ mở Camera trực tiếp. Hãy bật 'Chế độ Test trên máy tính' hoặc dùng Safari/Chrome HTTPS."
          );
          return;
        }
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: mode },
            width: { ideal: 1280 },
            height: { ideal: 960 },
          },
          audio: false,
        });
        streamRef.current = stream;
        setCameraActive(true);
        // Attach stream on next frame once <video> mounts
        requestAnimationFrame(() => {
          if (videoRef.current) {
            videoRef.current.srcObject = stream;
            videoRef.current.play().catch(() => {});
          }
        });
      } catch {
        setCameraError(
          "Không thể truy cập Camera (chưa cấp quyền hoặc máy tính không có webcam). Bạn có thể bật công tắc 'Chế độ Test trên máy tính' bên dưới để tải ảnh thử."
        );
      }
    },
    [stopCamera]
  );

  // Clean up camera when unmounting or switching task
  useEffect(() => {
    return () => stopCamera();
  }, [stopCamera]);

  const handleSelectTaskLocal = (id: string) => {
    stopCamera();
    onSelectTask(id);
    setCapturedImage(null);
    setVerifyResult(null);
    setQuizQuestions(null);
    setQuizAnswers({});
    setCameraError(null);
  };

  const handleSwitchCamera = () => {
    const nextMode = facingMode === "environment" ? "user" : "environment";
    setFacingMode(nextMode);
    if (cameraActive) {
      startCamera(nextMode);
    }
  };

  const handleCaptureSnapshot = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;

    const maxDim = 1024;
    const scale = Math.min(1, maxDim / Math.max(video.videoWidth, video.videoHeight));
    const width = Math.round(video.videoWidth * scale);
    const height = Math.round(video.videoHeight * scale);

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, width, height);
    const dataUrl = canvas.toDataURL("image/jpeg", 0.86);
    setCapturedImage(dataUrl);
    setCapturedMime("image/jpeg");
    setVerifyResult(null);
    stopCamera();
  };

  const handleTestFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setCapturedImage(reader.result);
        setCapturedMime(file.type || "image/jpeg");
        setVerifyResult(null);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmitPhotoToAI = async () => {
    if (!activeTask || !capturedImage || verifying) return;
    setVerifying(true);
    setVerifyResult(null);
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 25000);
    try {
      const res = await fetch("/api/v1/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          imageBase64: capturedImage,
          mimeType: capturedMime,
          taskTitle: activeTask.title,
          targetCriteria: activeTask.targetCriteria,
          antiCheatChallenge: activeTask.antiCheatChallenge,
          taskCategory: activeTask.taskCategory,
          verifierType: activeTask.verifierType,
          persona,
          apiKey: geminiApiKey || undefined,
          userEmail: userEmail || undefined,
          userId: userId || undefined,
        }),
      });
      const data: VerifyApiResponse = await res.json();
      setVerifyResult(data);
      onVerificationResult({
        commitmentId: activeTask.id,
        passed: data.passed,
        antiCheatVerified: data.anti_cheat_verified,
        completionPercent: data.completion_percent,
        score: data.score,
        feedback: data.feedback,
        proofImageUrl: capturedImage,
      });
    } catch {
      setVerifyResult({
        passed: false,
        anti_cheat_verified: false,
        completion_percent: 0,
        score: 0,
        feedback:
          "Kết nối tới Gemini Vision bị chậm hoặc gián đoạn. Bạn kiểm tra mạng hoặc xem lại Gemini API Key trong mục Cài đặt Khóa App rồi thử lại nhé!",
        source: "smart-fallback",
      });
    } finally {
      clearTimeout(timeoutId);
      setVerifying(false);
    }
  };

  const handleGenerateQuiz = async () => {
    if (!activeTask || generatingQuiz) return;
    setGeneratingQuiz(true);
    setVerifyResult(null);
    setQuizAnswers({});
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 20000);
    try {
      const res = await fetch("/api/v1/generate-quiz", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          topic: studyNotes.trim() || activeTask.title,
          taskTitle: activeTask.title,
          apiKey: geminiApiKey || undefined,
          userEmail: userEmail || undefined,
          userId: userId || undefined,
        }),
      });
      const data: GenerateQuizResponse = await res.json();
      setQuizQuestions(data.questions);
      setQuizSource(data.source);
    } catch {
      setVerifyResult({
        passed: false,
        anti_cheat_verified: false,
        completion_percent: 0,
        score: 0,
        feedback:
          "Tạo câu hỏi Quiz đang bị chậm do mạng hoặc API Key. Vui lòng thử bấm lại hoặc kiểm tra Gemini API Key ở tab Cài đặt Khóa App.",
        source: "smart-fallback",
      });
    } finally {
      clearTimeout(timeoutId);
      setGeneratingQuiz(false);
    }
  };

  const handleGradeQuiz = () => {
    if (!activeTask || !quizQuestions) return;
    const correctCount = quizQuestions.reduce(
      (acc, q, idx) => (quizAnswers[idx] === q.correctIndex ? acc + 1 : acc),
      0
    );
    const passed = correctCount >= 2;
    const score = Number(((correctCount / quizQuestions.length) * 10).toFixed(1));
    const completionPercent = Math.round((correctCount / quizQuestions.length) * 100);
    const feedback = passed
      ? `Đúng ${correctCount}/${quizQuestions.length} câu hiểu bài! ${PERSONA_META[persona].passFeedback(activeTask.rewardMinutes)}`
      : `Bạn chỉ mới đúng ${correctCount}/${quizQuestions.length} câu (cần tối thiểu 2/3). ${PERSONA_META[persona].failFeedback}`;

    const resObj: VerifyApiResponse = {
      passed,
      anti_cheat_verified: passed,
      completion_percent: completionPercent,
      score,
      feedback,
      source: quizSource === "gemini" ? "gemini-vision" : "smart-fallback",
    };
    setVerifyResult(resObj);
    onVerificationResult({
      commitmentId: activeTask.id,
      passed,
      antiCheatVerified: passed,
      completionPercent,
      score,
      feedback,
    });
  };

  if (!activeTask) {
    return (
      <div className="thamie-card p-8 text-center">
        <p className="font-bold text-[#765442] dark:text-[#D4B8A6]">
          Chưa có nhiệm vụ nào cần kiểm duyệt. Hãy thêm cam kết ở tab Két Sắt Hôm Nay!
        </p>
      </div>
    );
  }

  const meta = VERIFIER_META[activeTask.verifierType];
  const catMeta = TASK_CATEGORY_META[activeTask.taskCategory];

  const showCameraWidget =
    activeTask.verifierType === "LIVE_PHOTO" ||
    activeTask.verifierType === "HOMEWORK_GRADE" ||
    (activeTask.verifierType === "STUDY_QUIZ" && studyMode === "screenshot") ||
    (activeTask.verifierType === "HEALTH_SYNC" && healthMode === "screenshot");

  const isScreenshotContext =
    (activeTask.verifierType === "STUDY_QUIZ" && studyMode === "screenshot") ||
    (activeTask.verifierType === "HEALTH_SYNC" && healthMode === "screenshot");

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* Left: Task Selector */}
      <div className="lg:col-span-4 space-y-2.5">
        <h3 className="text-sm font-extrabold uppercase tracking-wider text-[#765442] dark:text-[#D4B8A6] px-1">
          Chọn nhiệm vụ cần nộp ({pendingTasks.length} đang chờ)
        </h3>
        <div className="space-y-2">
          {commitments.map((task) => {
            const isSelected = task.id === activeTask.id;
            const isDone = task.status === "COMPLETED";
            return (
              <button
                key={task.id}
                type="button"
                onClick={() => handleSelectTaskLocal(task.id)}
                className={`w-full text-left p-3.5 rounded-2xl border-2 transition-all cursor-pointer ${
                  isSelected
                    ? "bg-[#FFF1DA] dark:bg-[#3A281E] border-[#C97D4D] shadow-sm"
                    : "bg-white dark:bg-[#281D18] border-[#EBD5C3] dark:border-[#4A352B] hover:border-[#D99B72]"
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="text-[11px] font-extrabold text-[#9C5A32] dark:text-[#F5C358]">
                    {TASK_CATEGORY_META[task.taskCategory].emoji}{" "}
                    {VERIFIER_META[task.verifierType].label}
                  </span>
                  {isDone ? (
                    <span className="text-[11px] font-extrabold text-emerald-600 dark:text-emerald-400">
                      ✓ Đã đạt
                    </span>
                  ) : (
                    <span className="text-[11px] font-extrabold text-rose-600 dark:text-rose-400">
                      +{task.rewardMinutes}p
                    </span>
                  )}
                </div>
                <p className="text-sm font-extrabold text-[#3A2418] dark:text-[#FDF5EC] line-clamp-2">
                  {task.title}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Right: Proof Submission Area */}
      <div className="lg:col-span-8 thamie-card p-5 sm:p-6 space-y-4">
        {/* Task Header */}
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-1.5 flex-wrap">
              <span
                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-extrabold border ${catMeta.badgeClass}`}
              >
                <span>{catMeta.emoji}</span>
                <span>{catMeta.label}</span>
              </span>
              <span
                className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-extrabold border ${meta.badgeClass}`}
              >
                {meta.label}
              </span>
            </div>
            <h2 className="text-lg sm:text-xl font-black text-[#3A2418] dark:text-[#FDF5EC] mt-1.5">
              {activeTask.title}
            </h2>
            <p className="text-xs sm:text-sm font-medium text-[#765442] dark:text-[#D4B8A6] mt-0.5">
              Tiêu chí: {activeTask.targetCriteria}
            </p>
            {activeTask.ecosystemAppUrl && (
              <a
                href={activeTask.ecosystemAppUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 mt-2 btn-3d btn-3d-soft px-3 py-1.5 text-xs"
              >
                <span>Mở {activeTask.ecosystemAppName || "app hệ sinh thái"} làm ngay</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </div>
          <div className="flex flex-col items-end gap-1">
            <span
              className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold border ${
                geminiApiKey
                  ? "bg-emerald-50 text-emerald-800 border-emerald-300 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-700"
                  : "bg-amber-50 text-amber-900 border-amber-300 dark:bg-amber-950/50 dark:text-amber-200 dark:border-amber-700"
              }`}
            >
              {geminiApiKey ? "Gemini Vision: Đã kết nối" : "Chưa nhập Key (Dùng fallback)"}
            </span>
            <span className="text-[11px] font-bold text-[#8C5B3E] dark:text-[#D8B49E]">
              {PERSONA_META[persona].emoji} {PERSONA_META[persona].name}
            </span>
          </div>
        </div>

        {/* Top Switcher: Nộp Minh Chứng Nhanh vs Phòng Tập & Học Live cùng Giám Thị AI */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pb-1">
          <button
            type="button"
            onClick={() => setVerifyTab("quick")}
            className={`btn-3d py-2.5 text-xs sm:text-sm ${
              verifyTab === "quick" ? "btn-3d-caramel" : "btn-3d-soft"
            }`}
          >
            <Camera className="w-4 h-4" />
            <span>Nộp Minh Chứng Nhanh (Ảnh / Quiz)</span>
          </button>
          <button
            type="button"
            onClick={() => {
              stopCamera();
              setVerifyTab("live-coach");
            }}
            className={`btn-3d py-2.5 text-xs sm:text-sm ${
              verifyTab === "live-coach" ? "btn-3d-pink" : "btn-3d-soft"
            }`}
          >
            <Video className="w-4 h-4" />
            <span>Phòng Tập & Học Live cùng Giám Thị AI</span>
          </button>
        </div>

        {/* LIVE AI COACH ROOM */}
        {verifyTab === "live-coach" && (
          <LiveCoachRoom
            activeTask={activeTask}
            geminiApiKey={geminiApiKey}
            userEmail={userEmail}
            userId={userId}
            persona={persona}
            operationMode={operationMode}
            onSwitchToQuickProof={() => {
              setVerifyTab("quick");
              setPcTestUploadMode(true);
            }}
            onSessionComplete={({
              commitmentId,
              distractionCount,
              summary,
            }) => {
              const score = Math.max(7.0, Number((10 - distractionCount * 0.5).toFixed(1)));
              onVerificationResult({
                commitmentId,
                passed: true,
                antiCheatVerified: true,
                completionPercent: 100,
                score,
                feedback: summary,
              });
            }}
          />
        )}

        {/* QUICK PROOF FLOW */}
        {verifyTab === "quick" && (
          <>
        {/* Friendly hint if Gemini API Key is not yet configured */}
        {!geminiApiKey && (
          <div className="p-3 rounded-xl bg-[#FFF6E5] dark:bg-[#33251A] border border-[#EAB038] flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-bold text-[#5C3418] dark:text-[#FDE293]">
              💡 Bạn chưa nhập Gemini API Key cá nhân (ứng dụng sẽ dùng chế độ dự phòng nếu server chưa cài <code>.env.local</code>).
            </span>
            <button
              type="button"
              onClick={onOpenSetupTab}
              className="font-black text-[#9C5A32] dark:text-[#F5C358] underline cursor-pointer shrink-0"
            >
              Dán Gemini Key ngay →
            </button>
          </div>
        )}

        {/* Anti-Cheat Banner */}
        {activeTask.antiCheatChallenge && (
          <div className="p-3.5 rounded-2xl bg-gradient-to-r from-[#FFF1DF] to-[#FDE8EE] dark:from-[#3B261C] dark:to-[#3A1F29] border-2 border-[#EAB038] flex items-start gap-3">
            <ShieldAlert className="w-5 h-5 text-[#9C5A32] dark:text-[#F5C358] shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-extrabold uppercase tracking-wide text-[#9C5A32] dark:text-[#F5C358]">
                Thử thách Chống gian lận bắt buộc (Anti-Cheat)
              </p>
              <p className="text-sm font-extrabold text-[#3A2418] dark:text-[#FDF5EC] mt-0.5">
                {activeTask.antiCheatChallenge}
              </p>
            </div>
          </div>
        )}

        {/* Mode Switcher for STUDY_QUIZ */}
        {activeTask.verifierType === "STUDY_QUIZ" && (
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                stopCamera();
                setStudyMode("quiz");
              }}
              className={`btn-3d py-2 text-xs sm:text-sm ${
                studyMode === "quiz" ? "btn-3d-caramel" : "btn-3d-soft"
              }`}
            >
              <BookOpenCheck className="w-4 h-4" />
              <span>AI Sinh 3 câu Quiz hiểu bài</span>
            </button>
            <button
              type="button"
              onClick={() => setStudyMode("screenshot")}
              className={`btn-3d py-2 text-xs sm:text-sm ${
                studyMode === "screenshot" ? "btn-3d-caramel" : "btn-3d-soft"
              }`}
            >
              <Camera className="w-4 h-4" />
              <span>Chụp màn hình kết quả</span>
            </button>
          </div>
        )}

        {/* Mode Switcher for HEALTH_SYNC */}
        {activeTask.verifierType === "HEALTH_SYNC" && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setHealthMode("screenshot")}
              className={`btn-3d py-2 text-xs sm:text-sm ${
                healthMode === "screenshot" ? "btn-3d-caramel" : "btn-3d-soft"
              }`}
            >
              <Camera className="w-4 h-4" />
              <span>Chụp app thể thao (AI đọc km/phút)</span>
            </button>
            <button
              type="button"
              onClick={() => {
                stopCamera();
                setHealthMode("api");
              }}
              className={`btn-3d py-2 text-xs sm:text-sm ${
                healthMode === "api" ? "btn-3d-caramel" : "btn-3d-soft"
              }`}
            >
              <Activity className="w-4 h-4" />
              <span>Đồng bộ API Sức khỏe (Bước 4)</span>
            </button>
          </div>
        )}

        {/* LIVE CAMERA & VISION PROOF WIDGET */}
        {showCameraWidget && (
          <div className="space-y-3">
            {/* Hidden file input for PC test mode or screenshot mode */}
            <input
              ref={uploadInputRef}
              type="file"
              accept="image/*"
              onChange={handleTestFileUpload}
              className="hidden"
            />

            {/* Viewfinder or Captured Preview */}
            <div className="relative rounded-2xl overflow-hidden border-2 border-[#D9B59B] dark:border-[#5C4134] bg-[#1E1512]">
              {cameraActive ? (
                <div className="relative">
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className="w-full max-h-[380px] object-cover bg-black"
                  />
                  {/* Anti-Cheat Overlay directly on camera viewfinder */}
                  {activeTask.antiCheatChallenge && (
                    <div className="absolute top-3 left-3 right-3 p-2.5 rounded-xl bg-black/70 backdrop-blur-xs border border-[#F8CA59] text-white">
                      <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#F8CA59]">
                        🛡️ Yêu cầu Anti-Cheat khi chụp
                      </p>
                      <p className="text-xs font-bold leading-snug">
                        {activeTask.antiCheatChallenge}
                      </p>
                    </div>
                  )}

                  {/* Camera Controls Overlay */}
                  <div className="absolute bottom-3 inset-x-3 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={stopCamera}
                      className="btn-3d btn-3d-soft px-3 py-2 text-xs"
                    >
                      <VideoOff className="w-4 h-4" />
                      <span>Tắt</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleCaptureSnapshot}
                      className="btn-3d btn-3d-gold px-5 py-2.5 text-sm"
                    >
                      <Camera className="w-4 h-4" />
                      <span>Chụp ngay</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleSwitchCamera}
                      className="btn-3d btn-3d-soft px-3 py-2 text-xs"
                      title="Đổi camera trước / sau"
                    >
                      <SwitchCamera className="w-4 h-4" />
                      <span className="hidden sm:inline">Đổi cam</span>
                    </button>
                  </div>
                </div>
              ) : capturedImage ? (
                <div className="p-4 bg-[#FFFBF7] dark:bg-[#1F1612] text-center space-y-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={capturedImage}
                    alt="Ảnh minh chứng đã chụp"
                    className="max-h-72 mx-auto rounded-xl border-2 border-[#EBD5C3] object-contain"
                  />
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setCapturedImage(null);
                        startCamera(facingMode);
                      }}
                      className="btn-3d btn-3d-soft px-3.5 py-2 text-xs"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Chụp lại bằng Camera</span>
                    </button>
                    {(pcTestUploadMode || isScreenshotContext) && (
                      <button
                        type="button"
                        onClick={() => uploadInputRef.current?.click()}
                        className="btn-3d btn-3d-soft px-3.5 py-2 text-xs"
                      >
                        <ImagePlus className="w-3.5 h-3.5" />
                        <span>Chọn ảnh khác</span>
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <div className="p-6 bg-[#FFFBF7] dark:bg-[#1F1612] text-center space-y-3">
                  <div className="w-14 h-14 mx-auto rounded-2xl bg-[#FDE8EE] dark:bg-[#3A222B] text-[#C65377] dark:text-[#F49BB4] flex items-center justify-center">
                    <Video className="w-7 h-7" />
                  </div>
                  <div>
                    <p className="text-sm font-extrabold text-[#3A2418] dark:text-[#FDF5EC]">
                      {isScreenshotContext
                        ? activeTask.verifierType === "HEALTH_SYNC"
                          ? "Chụp hoặc tải ảnh màn hình app thể thao (hiển thị rõ phút / km hôm nay)"
                          : "Chụp hoặc tải ảnh màn hình kết quả hoàn thành bài học"
                        : "Mở Camera trực tiếp trên trình duyệt (Chống dùng ảnh cũ)"}
                    </p>
                    <p className="text-xs font-medium text-[#765442] dark:text-[#D4B8A6] mt-0.5">
                      Ưu tiên camera sau trên điện thoại • Hiển thị sẵn yêu cầu Anti-Cheat trên khung chụp.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => startCamera(facingMode)}
                      className="btn-3d btn-3d-pink px-5 py-2.5 text-sm"
                    >
                      <Camera className="w-4 h-4" />
                      <span>Mở Camera trực tiếp</span>
                    </button>

                    {(pcTestUploadMode || isScreenshotContext) && (
                      <button
                        type="button"
                        onClick={() => uploadInputRef.current?.click()}
                        className="btn-3d btn-3d-soft px-4 py-2.5 text-xs sm:text-sm"
                      >
                        <ImagePlus className="w-4 h-4" />
                        <span>
                          {isScreenshotContext
                            ? "Tải ảnh màn hình lên"
                            : "Tải ảnh (Chế độ Test PC)"}
                        </span>
                      </button>
                    )}
                  </div>

                  {cameraError && (
                    <p className="text-xs font-bold text-rose-600 dark:text-rose-400 max-w-md mx-auto">
                      {cameraError}
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* PC Test Mode Toggle (only shown for live camera tasks) */}
            {!isScreenshotContext && (
              <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-[#FFF6EB] dark:bg-[#231915] border border-[#EBD5C3] dark:border-[#4A352B]">
                <div>
                  <p className="text-xs font-extrabold text-[#3A2418] dark:text-[#FDF5EC]">
                    Chế độ Test trên máy tính (Cho phép tải ảnh từ máy)
                  </p>
                  <p className="text-[11px] font-medium text-[#765442] dark:text-[#D4B8A6]">
                    Mặc định tắt để chống gian lận lấy ảnh cũ từ thư viện điện thoại.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPcTestUploadMode((v) => !v)}
                  className={`btn-3d px-3 py-1.5 text-xs shrink-0 ${
                    pcTestUploadMode ? "btn-3d-gold" : "btn-3d-soft"
                  }`}
                >
                  {pcTestUploadMode ? "Đang Bật" : "Đang Tắt"}
                </button>
              </div>
            )}

            {/* Submit to /api/v1/verify */}
            <button
              type="button"
              disabled={verifying || !capturedImage}
              onClick={handleSubmitPhotoToAI}
              className="btn-3d btn-3d-gold w-full py-3 text-sm sm:text-base"
            >
              {verifying ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Gemini Vision đang chấm minh chứng...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>Gửi ảnh cho Giám thị AI chấm điểm thật (/api/v1/verify)</span>
                </>
              )}
            </button>
          </div>
        )}

        {/* STUDY QUIZ FLOW */}
        {activeTask.verifierType === "STUDY_QUIZ" && studyMode === "quiz" && (
          <div className="space-y-4">
            <div className="space-y-2">
              <label className="block text-xs font-extrabold text-[#5C3D2E] dark:text-[#E5CFC1]">
                Dán nội dung / chủ đề bạn vừa học (AI sẽ sinh nhanh 3 câu trắc nghiệm hiểu bài):
              </label>
              <textarea
                rows={3}
                value={studyNotes}
                onChange={(e) => setStudyNotes(e.target.value)}
                placeholder="VD: Hôm nay mình học 20 từ vựng IELTS chủ đề Environment (sustainability, carbon footprint, renewable energy...) trên Thamie Study."
                className="w-full rounded-xl border-2 border-[#EBD5C3] dark:border-[#4A352B] bg-[#FFFBF7] dark:bg-[#1F1612] p-3 text-sm font-semibold text-[#3A2418] dark:text-[#FDF5EC]"
              />
              <button
                type="button"
                disabled={generatingQuiz}
                onClick={handleGenerateQuiz}
                className="btn-3d btn-3d-caramel px-4 py-2 text-xs sm:text-sm"
              >
                {generatingQuiz ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>AI đang sinh 3 câu hỏi...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    <span>
                      {quizQuestions
                        ? "Tạo lại 3 câu trắc nghiệm mới"
                        : "AI sinh 3 câu trắc nghiệm kiểm tra hiểu bài"}
                    </span>
                  </>
                )}
              </button>
            </div>

            {quizQuestions && (
              <div className="space-y-3">
                {quizQuestions.map((item, qIdx) => (
                  <div
                    key={qIdx}
                    className="p-3.5 rounded-2xl bg-[#FFF9F2] dark:bg-[#221814] border border-[#EBD5C3] dark:border-[#4A352B]"
                  >
                    <p className="text-xs sm:text-sm font-extrabold text-[#3A2418] dark:text-[#FDF5EC] mb-2">
                      Câu {qIdx + 1}/3: {item.question}
                    </p>
                    <div className="space-y-1.5">
                      {item.options.map((opt, optIdx) => {
                        const checked = quizAnswers[qIdx] === optIdx;
                        return (
                          <button
                            key={optIdx}
                            type="button"
                            onClick={() =>
                              setQuizAnswers((prev) => ({ ...prev, [qIdx]: optIdx }))
                            }
                            className={`w-full text-left px-3 py-2 rounded-xl text-xs sm:text-sm font-bold border-2 transition-colors cursor-pointer ${
                              checked
                                ? "bg-[#FDE293] text-[#3A2418] border-[#C48814]"
                                : "bg-white dark:bg-[#2C201A] text-[#5C3D2E] dark:text-[#E5CFC1] border-[#EBD5C3] dark:border-[#4A352B]"
                            }`}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}

                <button
                  type="button"
                  disabled={Object.keys(quizAnswers).length < quizQuestions.length}
                  onClick={handleGradeQuiz}
                  className="btn-3d btn-3d-gold w-full py-3 text-sm sm:text-base"
                >
                  <BookOpenCheck className="w-4 h-4" />
                  <span>Nộp bài kiểm tra hiểu bài (Đúng ≥ 2/3 là Đạt)</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* HEALTH API PLACEHOLDER (Step 4 preview) */}
        {activeTask.verifierType === "HEALTH_SYNC" && healthMode === "api" && (
          <div className="p-4 rounded-2xl bg-emerald-50/80 dark:bg-emerald-950/30 border-2 border-emerald-300 dark:border-emerald-700 space-y-2.5">
            <div className="flex items-center gap-2 text-emerald-800 dark:text-emerald-300">
              <Activity className="w-5 h-5" />
              <p className="text-sm font-black">
                Đồng bộ tự động Apple HealthKit / Health Connect đã sẵn sàng!
              </p>
            </div>
            <p className="text-xs font-semibold text-emerald-900/85 dark:text-emerald-200/85">
              Endpoint <code>POST /api/v1/health-sync</code> tự động nhận số phút chạy & số bước từ Apple Shortcuts (chặn dữ liệu nhập tay <code>wasUserEntered == true</code>) và đánh dấu hoàn thành nhiệm vụ vận động ngay lập tức. Bạn có thể cấu hình hoặc bấm <strong>Test Health-Sync</strong> trong tab <strong>Cài đặt Khóa App</strong>, hoặc chuyển sang tab <strong>&quot;Chụp app thể thao&quot;</strong> ở trên!
            </p>
          </div>
        )}

        {/* DETAILED VERIFY RESULT CARD */}
        {verifyResult && (
          <div
            className={`p-4 sm:p-5 rounded-2xl border-2 space-y-2.5 ${
              verifyResult.passed
                ? "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-400 text-emerald-950 dark:text-emerald-100"
                : "bg-rose-50 dark:bg-rose-950/40 border-rose-400 text-rose-950 dark:text-rose-100"
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-sm sm:text-base font-black">
                {verifyResult.passed ? (
                  <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                ) : (
                  <XCircle className="w-5 h-5 text-rose-600" />
                )}
                {verifyResult.passed
                  ? "ĐẠT CHUẨN — ĐÃ CẬP NHẬT KÉT SẮT!"
                  : "CHƯA ĐẠT — HÃY LÀM LẠI & NỘP LẠI!"}
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-black bg-white/80 dark:bg-black/30">
                {verifyResult.source === "gemini-vision"
                  ? "✨ Gemini Vision"
                  : "🤖 Smart Fallback"}
              </span>
            </div>

            {/* Structured Metrics */}
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="p-2 rounded-xl bg-white/75 dark:bg-black/25">
                <p className="text-[10px] font-extrabold uppercase opacity-75">
                  Anti-Cheat
                </p>
                <p className="text-xs sm:text-sm font-black mt-0.5 flex items-center justify-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  {verifyResult.anti_cheat_verified ? "Hợp lệ" : "Không đạt"}
                </p>
              </div>
              <div className="p-2 rounded-xl bg-white/75 dark:bg-black/25">
                <p className="text-[10px] font-extrabold uppercase opacity-75">
                  Hoàn thành
                </p>
                <p className="text-xs sm:text-sm font-black mt-0.5">
                  {verifyResult.completion_percent}%
                </p>
              </div>
              <div className="p-2 rounded-xl bg-white/75 dark:bg-black/25">
                <p className="text-[10px] font-extrabold uppercase opacity-75">
                  Điểm số
                </p>
                <p className="text-xs sm:text-sm font-black mt-0.5">
                  {verifyResult.score} / 10
                </p>
              </div>
            </div>

            <p className="text-xs sm:text-sm font-bold leading-relaxed">
              {PERSONA_META[persona].emoji} {verifyResult.feedback}
            </p>
          </div>
        )}
          </>
        )}
      </div>
    </div>
  );
}
