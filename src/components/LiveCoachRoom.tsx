"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Camera,
  Check,
  CheckCircle2,
  Copy,
  FlipHorizontal2,
  Loader2,
  Monitor,
  Pause,
  Play,
  Radio,
  ScanEye,
  Sparkles,
  Square,
  SwitchCamera,
  Volume2,
  VolumeX,
  Zap,
} from "lucide-react";
import { Commitment, ModeratorPersona, OperationMode } from "@/types/discipline";
import { PERSONA_META } from "@/lib/mock-data";
import type { LiveCoachResponse } from "@/app/api/v1/live-coach/route";

interface LiveCoachRoomProps {
  activeTask: Commitment;
  geminiApiKey: string;
  userEmail?: string | null;
  userId?: string | null;
  persona: ModeratorPersona;
  operationMode: OperationMode;
  onSwitchToQuickProof: () => void;
  onSessionComplete: (payload: {
    commitmentId: string;
    totalMinutes: number;
    postureTipsCount: number;
    distractionCount: number;
    summary: string;
  }) => void;
}

function parseMinutesFromTitle(title: string): number {
  const match = title.match(/(\d+)\s*(phút|p\b|min)/i);
  if (!match) return 20;
  const val = Number(match[1]);
  return val >= 1 && val <= 120 ? val : 20;
}

function formatMMSS(totalSeconds: number): string {
  const safe = Math.max(0, totalSeconds);
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function LiveCoachRoom({
  activeTask,
  geminiApiKey,
  userEmail,
  userId,
  persona,
  operationMode,
  onSwitchToQuickProof,
  onSessionComplete,
}: LiveCoachRoomProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const isCheckingRef = useRef(false);

  // Source mode: camera mirror vs desktop screen share
  const [sourceMode, setSourceMode] = useState<"camera" | "screen">("camera");
  const [canShareScreen, setCanShareScreen] = useState(false);

  // Camera controls
  const [facingMode, setFacingMode] = useState<"user" | "environment">("user");
  const [mirrorView, setMirrorView] = useState(true);
  const [streamActive, setStreamActive] = useState(false);
  const [mediaError, setMediaError] = useState<string | null>(null);

  // Timer & Iron Discipline states
  const defaultTargetMins = useMemo(
    () => parseMinutesFromTitle(activeTask.title),
    [activeTask.title]
  );
  const [targetMinutes, setTargetMinutes] = useState<number>(defaultTargetMins);
  const [remainingSeconds, setRemainingSeconds] = useState<number>(
    defaultTargetMins * 60
  );
  const [sessionRunning, setSessionRunning] = useState(false);
  const [pausedBySlacking, setPausedBySlacking] = useState(false);
  const [sessionDone, setSessionDone] = useState(false);

  // Smart Saver vs Beta Realtime WebSocket
  const [engineMode, setEngineMode] = useState<"smart-saver" | "beta-ws">(
    "smart-saver"
  );
  const [wsStatus, setWsStatus] = useState<string | null>(null);
  const [checkIntervalSec, setCheckIntervalSec] = useState<5 | 15 | 30>(15);
  const [voiceEnabled, setVoiceEnabled] = useState(true);

  // Coach feedback & stats
  const [checkingNow, setCheckingNow] = useState(false);
  const [subtitle, setSubtitle] = useState<string>(
    "Bấm Bắt đầu để mở Gương Giám Sát Live. Giám thị AI sẽ đồng hành và sửa tư thế cho bạn!"
  );
  const [lastCheckSource, setLastCheckSource] = useState<
    "gemini-vision" | "smart-fallback" | null
  >(null);
  const [postureTipsCount, setPostureTipsCount] = useState(0);
  const [distractionCount, setDistractionCount] = useState(0);

  // External AI Pro (Solo Mode only)
  const [sessionCode] = useState(
    () => `LIVE-${Math.floor(1000 + Math.random() * 9000)}`
  );
  const [copiedPrompt, setCopiedPrompt] = useState(false);

  // Hydration-safe feature detection for getDisplayMedia
  useEffect(() => {
    if (
      typeof navigator !== "undefined" &&
      navigator.mediaDevices &&
      typeof navigator.mediaDevices.getDisplayMedia === "function"
    ) {
      setCanShareScreen(true);
    }
  }, []);

  // Reset timer when task changes
  useEffect(() => {
    const mins = parseMinutesFromTitle(activeTask.title);
    setTargetMinutes(mins);
    setRemainingSeconds(mins * 60);
    setSessionRunning(false);
    setPausedBySlacking(false);
    setSessionDone(false);
    setPostureTipsCount(0);
    setDistractionCount(0);
  }, [activeTask.id, activeTask.title]);

  const speakFeedback = useCallback(
    (text: string) => {
      if (!voiceEnabled || typeof window === "undefined") return;
      try {
        if (!("speechSynthesis" in window)) return;
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(text);
        utter.lang = "vi-VN";
        utter.rate = 1.02;
        window.speechSynthesis.speak(utter);
      } catch {
        // Safari/iOS may block auto-speech before user gesture; ignore gracefully
      }
    },
    [voiceEnabled]
  );

  const stopAllStreams = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    if (wsRef.current) {
      try {
        wsRef.current.close();
      } catch {
        // ignore
      }
      wsRef.current = null;
    }
    setStreamActive(false);
  }, []);

  useEffect(() => {
    return () => stopAllStreams();
  }, [stopAllStreams]);

  const startMediaStream = useCallback(
    async (mode: "camera" | "screen", camFacing: "user" | "environment") => {
      setMediaError(null);
      stopAllStreams();
      try {
        let stream: MediaStream;
        if (mode === "screen") {
          stream = await navigator.mediaDevices.getDisplayMedia({
            video: true,
            audio: false,
          });
        } else {
          stream = await navigator.mediaDevices.getUserMedia({
            video: {
              facingMode: { ideal: camFacing },
              width: { ideal: 1280 },
              height: { ideal: 720 },
            },
            audio: false,
          });
        }

        // If user clicks browser "Stop sharing" button
        const videoTrack = stream.getVideoTracks()[0];
        if (videoTrack) {
          videoTrack.onended = () => {
            setStreamActive(false);
            setSessionRunning(false);
          };
        }

        streamRef.current = stream;
        setStreamActive(true);
        requestAnimationFrame(() => {
          if (videoRef.current) {
            videoRef.current.srcObject = stream;
            videoRef.current.play().catch(() => {});
          }
        });
        return true;
      } catch {
        setMediaError(
          mode === "screen"
            ? "Bạn đã hủy hoặc trình duyệt không cấp quyền Share màn hình."
            : "Không mở được Camera (chưa cấp quyền hoặc máy tính chưa gắn webcam)."
        );
        return false;
      }
    },
    [stopAllStreams]
  );

  const captureSingleFrame = useCallback((): string | null => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return null;
    const maxW = 640;
    const scale = Math.min(1, maxW / video.videoWidth);
    const w = Math.round(video.videoWidth * scale);
    const h = Math.round(video.videoHeight * scale);
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.drawImage(video, 0, 0, w, h);
    return canvas.toDataURL("image/jpeg", 0.72);
  }, []);

  /**
   * Chụp ngầm 2 khung hình cách nhau 1.5 giây (cho Camera) hoặc 1 khung hình (cho Screen)
   * rồi gửi lên /api/v1/live-coach.
   */
  const runLiveCoachCheck = useCallback(async () => {
    if (!streamActive || isCheckingRef.current) return;
    isCheckingRef.current = true;
    setCheckingNow(true);

    try {
      const frame1 = captureSingleFrame();
      if (!frame1) return;

      const frames: string[] = [frame1];
      if (sourceMode === "camera") {
        await new Promise((resolve) => setTimeout(resolve, 1500));
        const frame2 = captureSingleFrame();
        if (frame2) frames.push(frame2);
      }

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 15000);
      const res = await fetch("/api/v1/live-coach", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          frames,
          mimeType: "image/jpeg",
          mode: sourceMode,
          taskTitle: activeTask.title,
          persona,
          apiKey: geminiApiKey || undefined,
          userEmail: userEmail || undefined,
          userId: userId || undefined,
        }),
      });
      clearTimeout(timeout);

      const data: LiveCoachResponse = await res.json();
      setLastCheckSource(data.source);
      setSubtitle(data.posture_feedback);
      speakFeedback(data.posture_feedback);

      if (!data.is_active) {
        setPausedBySlacking(true);
        setDistractionCount((c) => c + 1);
      } else {
        setPausedBySlacking(false);
        setPostureTipsCount((c) => c + 1);
      }
    } catch {
      setSubtitle(
        "Mạng hơi chậm, Giám thị AI vẫn đang giữ nhịp đồng hồ cho bạn — cố lên nhé!"
      );
    } finally {
      isCheckingRef.current = false;
      setCheckingNow(false);
    }
  }, [
    streamActive,
    captureSingleFrame,
    sourceMode,
    activeTask.title,
    persona,
    geminiApiKey,
    speakFeedback,
  ]);

  // Try Beta Gemini Live Realtime WebSocket with automatic fallback to Smart Saver
  const connectBetaWebSocket = useCallback(() => {
    if (!geminiApiKey) {
      setWsStatus(
        "Chưa có Gemini API Key trả phí — tự động chuyển về Chế độ Tiết kiệm Thông minh."
      );
      setEngineMode("smart-saver");
      return;
    }
    setWsStatus("Đang thử bắt tay Gemini Multimodal Live WebSocket (Beta)...");
    try {
      const wsUrl = `wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1alpha.GenerativeService.BidiGenerateContent?key=${encodeURIComponent(
        geminiApiKey
      )}`;
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      const fallbackTimer = setTimeout(() => {
        if (ws.readyState !== WebSocket.OPEN) {
          ws.close();
          setWsStatus(
            "Không kết nối được WebSocket Live Realtime (có thể key chưa bật quyền Beta) — đã tự fallback mượt về Chế độ Tiết kiệm Thông minh!"
          );
          setEngineMode("smart-saver");
        }
      }, 4500);

      ws.onopen = () => {
        clearTimeout(fallbackTimer);
        setWsStatus(
          "🟢 Đã kết nối Gemini Live Realtime WebSocket (Beta)! (Tiếp tục kết hợp bộ đếm kỷ luật thép)"
        );
      };

      ws.onerror = () => {
        clearTimeout(fallbackTimer);
        setWsStatus(
          "⚠️ Mất kết nối WebSocket Live — đã tự động fallback mượt về Chế độ Tiết kiệm Thông minh để không gián đoạn buổi tập!"
        );
        setEngineMode("smart-saver");
      };
    } catch {
      setWsStatus(
        "⚠️ Trình duyệt chưa hỗ trợ WebSocket Live — đã tự động chuyển về Chế độ Tiết kiệm Thông minh."
      );
      setEngineMode("smart-saver");
    }
  }, [geminiApiKey]);

  const handleStartSession = async () => {
    setSessionDone(false);
    setPausedBySlacking(false);
    if (!streamActive) {
      const ok = await startMediaStream(sourceMode, facingMode);
      if (!ok) return;
    }
    setSessionRunning(true);
    const startLine =
      sourceMode === "screen"
        ? "Bắt đầu phiên học Live! Đóng hết tab giải trí và tập trung cao độ nhé!"
        : "Bắt đầu tính giờ tập thật! Giám thị AI đang theo dõi và sẽ nhắc tư thế cho bạn!";
    setSubtitle(startLine);
    speakFeedback(startLine);

    if (engineMode === "beta-ws") {
      connectBetaWebSocket();
    }
  };

  const handleStopSession = () => {
    setSessionRunning(false);
    setPausedBySlacking(false);
    stopAllStreams();
  };

  const handleSwitchCamera = async () => {
    const next = facingMode === "user" ? "environment" : "user";
    setFacingMode(next);
    setMirrorView(next === "user");
    if (streamActive && sourceMode === "camera") {
      await startMediaStream("camera", next);
    }
  };

  const handleChangeDuration = (mins: number) => {
    if (sessionRunning) return;
    setTargetMinutes(mins);
    setRemainingSeconds(mins * 60);
    setSessionDone(false);
  };

  // Active countdown ticker (ONLY counts down when sessionRunning && !pausedBySlacking!)
  useEffect(() => {
    if (!sessionRunning || pausedBySlacking || sessionDone) return;
    const timer = setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [sessionRunning, pausedBySlacking, sessionDone]);

  // Detect 00:00 completion -> finalize & unlock Vault!
  useEffect(() => {
    if (sessionRunning && remainingSeconds === 0 && !sessionDone) {
      setSessionDone(true);
      setSessionRunning(false);
      setPausedBySlacking(false);
      stopAllStreams();

      const summary = `Hoàn thành 100% phiên Live AI Coach (${targetMinutes} phút thực tế, ${
        sourceMode === "screen" ? "Share màn hình học tập" : "Gương Camera Live"
      }). Giám thị AI đã nhắc sửa tư thế/động viên ${postureTipsCount} lần, phát hiện xao nhãng ${distractionCount} lần.`;
      setSubtitle("🎉 XUẤT SẮC! Bạn đã hoàn thành 100% thời gian tập thật — Két Sắt đã mở!");
      speakFeedback("Xuất sắc! Bạn đã hoàn thành 100 phần trăm buổi tập. Két sắt đã mở khóa!");

      onSessionComplete({
        commitmentId: activeTask.id,
        totalMinutes: targetMinutes,
        postureTipsCount,
        distractionCount,
        summary,
      });
    }
  }, [
    sessionRunning,
    remainingSeconds,
    sessionDone,
    stopAllStreams,
    targetMinutes,
    sourceMode,
    postureTipsCount,
    distractionCount,
    speakFeedback,
    onSessionComplete,
    activeTask.id,
  ]);

  // Periodic Smart Saver AI Check every 5s / 15s / 30s
  useEffect(() => {
    if (!sessionRunning || !streamActive || sessionDone) return;
    const intervalId = setInterval(() => {
      runLiveCoachCheck();
    }, checkIntervalSec * 1000);
    return () => clearInterval(intervalId);
  }, [sessionRunning, streamActive, sessionDone, checkIntervalSec, runLiveCoachCheck]);

  const progressPct = Math.min(
    100,
    Math.round(((targetMinutes * 60 - remainingSeconds) / Math.max(1, targetMinutes * 60)) * 100)
  );

  const externalAiPrompt = `Bạn là Giám thị Kỷ Luật của Thamie Kỷ Luật (${PERSONA_META[persona].name}). Mã phiên: #${sessionCode}.
Nhiệm vụ của tôi: "${activeTask.title}" (Mục tiêu: ${targetMinutes} phút).
Hãy bật camera/màn hình theo dõi tôi làm thật trong ${targetMinutes} phút, nhắc sửa lỗi tư thế và nhắc tôi quay lại nếu xao nhãng. Khi tôi hoàn thành đủ ${targetMinutes} phút thật sự, hãy ghi rõ dòng xác nhận: "XÁC NHẬN HOÀN THÀNH #${sessionCode} — ĐẠT CHUẨN" để tôi chụp màn hình nộp mở khóa Két Sắt!`;

  const handleCopyExternalPrompt = async () => {
    try {
      await navigator.clipboard.writeText(externalAiPrompt);
      setCopiedPrompt(true);
      setTimeout(() => setCopiedPrompt(false), 2500);
    } catch {
      // ignore
    }
  };

  return (
    <div className="space-y-4">
      {/* Top Source & Engine Selector */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 p-3 rounded-2xl bg-[#FFF6EB] dark:bg-[#231915] border border-[#EBD5C3] dark:border-[#4A352B]">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={sessionRunning}
            onClick={() => {
              stopAllStreams();
              setSourceMode("camera");
            }}
            className={`btn-3d px-3.5 py-2 text-xs ${
              sourceMode === "camera" ? "btn-3d-pink" : "btn-3d-soft"
            }`}
          >
            <Camera className="w-4 h-4" />
            <span>Gương Camera Live</span>
          </button>

          {canShareScreen ? (
            <button
              type="button"
              disabled={sessionRunning}
              onClick={() => {
                stopAllStreams();
                setSourceMode("screen");
              }}
              className={`btn-3d px-3.5 py-2 text-xs ${
                sourceMode === "screen" ? "btn-3d-caramel" : "btn-3d-soft"
              }`}
            >
              <Monitor className="w-4 h-4" />
              <span>Share Màn Hình Học Tập</span>
            </button>
          ) : (
            <span className="text-[11px] font-bold text-[#8C5B3E] dark:text-[#D8B49E] px-2">
              💻 Tính năng Share màn hình khả dụng trên máy tính
            </span>
          )}
        </div>

        {/* Engine Mode Toggle: Smart Saver vs Beta WebSocket */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setEngineMode("smart-saver");
              setWsStatus(null);
            }}
            className={`px-2.5 py-1.5 rounded-xl text-[11px] font-extrabold border-2 cursor-pointer ${
              engineMode === "smart-saver"
                ? "bg-[#FDE293] text-[#3A2418] border-[#C48814]"
                : "bg-white dark:bg-[#1F1612] text-[#765442] dark:text-[#D4B8A6] border-[#EBD5C3] dark:border-[#4A352B]"
            }`}
          >
            <Zap className="w-3 h-3 inline mr-1" />
            Tiết kiệm Thông minh
          </button>
          <button
            type="button"
            onClick={() => setEngineMode("beta-ws")}
            className={`px-2.5 py-1.5 rounded-xl text-[11px] font-extrabold border-2 cursor-pointer ${
              engineMode === "beta-ws"
                ? "bg-violet-200 text-violet-950 border-violet-500"
                : "bg-white dark:bg-[#1F1612] text-[#765442] dark:text-[#D4B8A6] border-[#EBD5C3] dark:border-[#4A352B]"
            }`}
          >
            <Radio className="w-3 h-3 inline mr-1" />
            Gemini Live (Beta)
          </button>
        </div>
      </div>

      {/* Beta WebSocket Warning Banner */}
      {engineMode === "beta-ws" && (
        <div className="p-3 rounded-2xl bg-violet-50 dark:bg-violet-950/40 border border-violet-300 dark:border-violet-700 text-xs space-y-1">
          <p className="font-black text-violet-950 dark:text-violet-200">
            ⚡ Chế độ Beta: Gemini Multimodal Live Realtime (WebSocket)
          </p>
          <p className="font-semibold text-violet-900/85 dark:text-violet-200/85">
            ⚠️ <strong>Cảnh báo tiêu thụ token:</strong> Kết nối video/giọng nói liên tục tiêu thụ nhiều token hơn đáng kể (khuyên dùng với API Key trả phí). Nếu mất kết nối hoặc key chưa hỗ trợ, hệ thống sẽ tự động fallback mượt về <strong>Chế độ Tiết kiệm Thông minh</strong>.
          </p>
          {wsStatus && (
            <p className="font-extrabold text-[#9C5A32] dark:text-[#F5C358] pt-0.5">
              {wsStatus}
            </p>
          )}
        </div>
      )}

      {/* Timer + Progress + Quick Presets + Frequency + Voice Controls */}
      <div className="p-4 rounded-2xl bg-gradient-to-r from-[#FFF7EC] via-[#FFFFFF] to-[#FFF0F5] dark:from-[#2C1F1A] dark:via-[#281D18] dark:to-[#321F27] border-2 border-[#EBD5C3] dark:border-[#4A352B] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#765442] dark:text-[#D4B8A6]">
              Đồng hồ Kỷ Luật Thép {pausedBySlacking ? "• ⚠️ TẠM DỪNG DO XAO NHÃNG!" : ""}
            </p>
            <div className="flex items-baseline gap-2.5">
              <span
                className={`text-4xl sm:text-5xl font-black font-mono tracking-wider ${
                  pausedBySlacking
                    ? "text-rose-600 dark:text-rose-400 animate-pulse"
                    : sessionDone
                    ? "text-emerald-600 dark:text-emerald-400"
                    : "text-[#3A2418] dark:text-[#FDF5EC]"
                }`}
              >
                {formatMMSS(remainingSeconds)}
              </span>
              <span className="text-xs font-extrabold text-[#765442] dark:text-[#D4B8A6]">
                / {targetMinutes}:00 ({progressPct}%)
              </span>
            </div>
          </div>

          {/* Voice & Check Frequency Controls */}
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={checkIntervalSec}
              onChange={(e) => setCheckIntervalSec(Number(e.target.value) as 5 | 15 | 30)}
              aria-label="Tần suất AI kiểm tra"
              className="rounded-xl border-2 border-[#EBD5C3] dark:border-[#4A352B] bg-white dark:bg-[#1F1612] px-2.5 py-2 text-xs font-extrabold text-[#3A2418] dark:text-[#FDF5EC]"
            >
              <option value={5}>Soi mỗi 5s</option>
              <option value={15}>Soi mỗi 15s (Tối ưu)</option>
              <option value={30}>Soi mỗi 30s (Tiết kiệm)</option>
            </select>

            <button
              type="button"
              onClick={() => setVoiceEnabled((v) => !v)}
              className={`btn-3d px-3 py-2 text-xs ${
                voiceEnabled ? "btn-3d-gold" : "btn-3d-soft"
              }`}
            >
              {voiceEnabled ? (
                <Volume2 className="w-4 h-4" />
              ) : (
                <VolumeX className="w-4 h-4" />
              )}
              <span>{voiceEnabled ? "Đọc to: Bật" : "Đọc to: Tắt"}</span>
            </button>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="h-3 w-full rounded-full bg-[#F3DFCE] dark:bg-[#3E2C24] overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-500 ${
              pausedBySlacking
                ? "bg-rose-500"
                : "bg-gradient-to-r from-[#F28BA8] via-[#EAB038] to-emerald-500"
            }`}
            style={{ width: `${progressPct}%` }}
          />
        </div>

        {/* Duration Presets (when not running) */}
        {!sessionRunning && !sessionDone && (
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="font-bold text-[#765442] dark:text-[#D4B8A6] mr-1">
              Thời lượng mục tiêu:
            </span>
            {[1, 10, 20, 30, 45].map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => handleChangeDuration(m)}
                className={`px-2.5 py-1 rounded-lg font-extrabold border cursor-pointer ${
                  targetMinutes === m
                    ? "bg-[#9C5A32] text-white border-[#753F1F]"
                    : "bg-white dark:bg-[#1F1612] text-[#5C3D2E] dark:text-[#E5CFC1] border-[#EBD5C3] dark:border-[#4A352B]"
                }`}
              >
                {m === 1 ? "1p (Test)" : `${m}p`}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* LARGE MIRROR MONITOR VIEWFINDER */}
      <div
        className={`relative rounded-3xl overflow-hidden bg-[#18110E] border-4 transition-all ${
          pausedBySlacking
            ? "border-rose-500 ring-4 ring-rose-500/50 animate-pulse"
            : sessionRunning
            ? "border-emerald-400"
            : "border-[#D9B59B] dark:border-[#5C4134]"
        }`}
      >
        <div className="relative aspect-video min-h-[280px] sm:min-h-[380px] w-full flex items-center justify-center bg-black">
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className={`w-full h-full object-cover ${
              streamActive ? "block" : "hidden"
            } ${sourceMode === "camera" && mirrorView ? "scale-x-[-1]" : ""}`}
          />

          {!streamActive && (
            <div className="p-6 text-center space-y-3 max-w-md">
              <div className="w-16 h-16 mx-auto rounded-2xl bg-[#3A281E] text-[#F8CA59] flex items-center justify-center">
                {sourceMode === "screen" ? (
                  <Monitor className="w-8 h-8" />
                ) : (
                  <Camera className="w-8 h-8" />
                )}
              </div>
              <p className="text-base sm:text-lg font-black text-[#FDF5EC]">
                {sourceMode === "screen"
                  ? "Sẵn sàng Share Màn Hình Học Tập"
                  : "Gương Giám Sát Live cùng Giám thị AI"}
              </p>
              <p className="text-xs sm:text-sm font-medium text-[#D4B8A6]">
                {sourceMode === "screen"
                  ? "Bấm Bắt đầu để chia sẻ màn hình học bài. Mở Facebook/YouTube giải trí sẽ bị tạm dừng đồng hồ ngay!"
                  : "Đặt điện thoại cách 2–3 mét, bật loa to để Giám thị AI vừa đếm giờ vừa sửa lỗi tư thế theo thời gian thực!"}
              </p>
              {mediaError && (
                <p className="text-xs font-bold text-rose-400">{mediaError}</p>
              )}
            </div>
          )}

          {/* Top Status Pill Overlay */}
          {streamActive && (
            <div className="absolute top-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2">
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black backdrop-blur-sm ${
                  pausedBySlacking
                    ? "bg-rose-600 text-white"
                    : "bg-black/65 text-[#FDE293]"
                }`}
              >
                {checkingNow ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Đang soi 2 khung hình chuyển động...</span>
                  </>
                ) : pausedBySlacking ? (
                  <>
                    <AlertTriangle className="w-3.5 h-3.5" />
                    <span>ĐÃ TẠM DỪNG! QUAY LẠI TẬP NGAY!</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>
                      {PERSONA_META[persona].emoji} Đang giám sát (
                      {lastCheckSource === "gemini-vision"
                        ? "Gemini Vision"
                        : `Mỗi ${checkIntervalSec}s`}
                      )
                    </span>
                  </>
                )}
              </span>

              {sourceMode === "camera" && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setMirrorView((v) => !v)}
                    title="Bật/Tắt chế độ soi gương"
                    className="px-2.5 py-1.5 rounded-xl bg-black/65 text-white text-xs font-bold hover:bg-black/80 cursor-pointer inline-flex items-center gap-1"
                  >
                    <FlipHorizontal2 className="w-3.5 h-3.5" />
                    <span>{mirrorView ? "Gương: Bật" : "Gương: Tắt"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleSwitchCamera}
                    title="Xoay camera trước / sau"
                    className="px-2.5 py-1.5 rounded-xl bg-black/65 text-white text-xs font-bold hover:bg-black/80 cursor-pointer inline-flex items-center gap-1"
                  >
                    <SwitchCamera className="w-3.5 h-3.5" />
                    <span>Xoay cam</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* LARGE SUBTITLE BOX (Readable from 2-3 meters away!) */}
          <div className="absolute bottom-3 inset-x-3">
            <div
              className={`px-4 py-3 sm:px-5 sm:py-3.5 rounded-2xl backdrop-blur-md border-2 text-center shadow-lg ${
                pausedBySlacking
                  ? "bg-rose-950/90 border-rose-400 text-white"
                  : "bg-black/78 border-[#F8CA59]/80 text-[#FFF9F2]"
              }`}
            >
              <p className="text-base sm:text-xl font-black leading-snug tracking-tight">
                {PERSONA_META[persona].emoji} “{subtitle}”
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Main Action Controls Row */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          {!sessionRunning ? (
            <button
              type="button"
              onClick={handleStartSession}
              className="btn-3d btn-3d-emerald px-5 py-2.5 text-sm"
            >
              <Play className="w-4 h-4" />
              <span>
                {remainingSeconds < targetMinutes * 60
                  ? "Tiếp tục phiên Live"
                  : "Bắt đầu tập / học Live"}
              </span>
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() => setPausedBySlacking((v) => !v)}
                className="btn-3d btn-3d-soft px-4 py-2.5 text-xs sm:text-sm"
              >
                {pausedBySlacking ? (
                  <>
                    <Play className="w-4 h-4 text-emerald-600" />
                    <span>Đã quay lại — Tiếp tục tính giờ</span>
                  </>
                ) : (
                  <>
                    <Pause className="w-4 h-4" />
                    <span>Tạm dừng</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={handleStopSession}
                className="btn-3d btn-3d-danger px-4 py-2.5 text-xs sm:text-sm"
              >
                <Square className="w-4 h-4" />
                <span>Dừng phiên</span>
              </button>
            </>
          )}

          {/* Instant Check Button */}
          <button
            type="button"
            disabled={!streamActive || checkingNow}
            onClick={runLiveCoachCheck}
            className="btn-3d btn-3d-gold px-4 py-2.5 text-xs sm:text-sm"
          >
            {checkingNow ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <ScanEye className="w-4 h-4" />
            )}
            <span>Soi kỹ động tác ngay</span>
          </button>
        </div>

        {/* Live Session Stats */}
        <div className="flex items-center gap-2 text-xs font-extrabold">
          <span className="px-2.5 py-1 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-200">
            ✓ Sửa/Khen: {postureTipsCount}
          </span>
          <span className="px-2.5 py-1 rounded-xl bg-rose-100 dark:bg-rose-950/60 text-rose-800 dark:text-rose-200">
            ⚠️ Xao nhãng: {distractionCount}
          </span>
        </div>
      </div>

      {/* Completion Banner */}
      {sessionDone && (
        <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border-2 border-emerald-400 flex items-center gap-3">
          <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0" />
          <p className="text-xs sm:text-sm font-black text-emerald-950 dark:text-emerald-100">
            Hoàn thành 100% thời gian tập thật ({targetMinutes} phút)! Đã tự động tạo Phiếu Report, cộng phút thưởng và mở khóa Két Sắt!
          </p>
        </div>
      )}

      {/* SOLO MODE ONLY: Dùng AI Pro ngoài (Gemini Live app / Claude Pro) */}
      {operationMode === "SOLO" && (
        <div className="p-4 rounded-2xl bg-[#FFF7EC] dark:bg-[#261C17] border-2 border-dashed border-[#D99B72] dark:border-[#6A4A38] space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="inline-flex px-2 py-0.5 rounded-full text-[10px] font-black bg-[#FDE293] text-[#4A2B18] mb-1">
                Chỉ mở ở Solo Mode
              </span>
              <h4 className="text-sm font-black text-[#3A2418] dark:text-[#FDF5EC]">
                Dùng AI Pro ngoài (Gemini Live app / Claude Pro)
              </h4>
              <p className="text-xs font-medium text-[#765442] dark:text-[#D4B8A6]">
                Copy lệnh giám thị kèm mã phiên <code>#{sessionCode}</code> dán sang app AI Pro có sẵn của bạn, xong việc chụp màn hình xác nhận dán lại để mở khóa Két!
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleCopyExternalPrompt}
                className="btn-3d btn-3d-caramel px-3.5 py-2 text-xs"
              >
                {copiedPrompt ? (
                  <Check className="w-3.5 h-3.5" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>
                  {copiedPrompt ? "Đã Copy Lệnh Giám Thị!" : "Copy Lệnh Giám Thị"}
                </span>
              </button>
              <button
                type="button"
                onClick={onSwitchToQuickProof}
                className="btn-3d btn-3d-soft px-3.5 py-2 text-xs"
              >
                Nộp ảnh xác nhận →
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
