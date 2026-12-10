"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  ExternalLink,
  Loader2,
  Monitor,
  Play,
  Sparkles,
  Square,
} from "lucide-react";
import type { Commitment, ModeratorPersona } from "@/types/discipline";
import type { VerifyApiResponse } from "@/app/api/v1/verify/route";

interface ScreenTabMonitorRoomProps {
  task: Commitment;
  geminiApiKey: string;
  userEmail?: string | null;
  userId?: string | null;
  persona: ModeratorPersona;
  checkpointLabel?: string;
  onFallbackToBeforeAfter: (reason: string) => void;
  onVerificationResult: (res: VerifyApiResponse, finalFrameUrl?: string | null) => void;
}

function captureVideoFrameCompressed(
  video: HTMLVideoElement | null,
  maxWidth = 640,
  quality = 0.6
): string | null {
  if (!video || video.videoWidth <= 0 || video.videoHeight <= 0) return null;
  const scale = Math.min(1, maxWidth / video.videoWidth);
  const w = Math.max(1, Math.round(video.videoWidth * scale));
  const h = Math.max(1, Math.round(video.videoHeight * scale));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.drawImage(video, 0, 0, w, h);
  return canvas.toDataURL("image/jpeg", quality);
}

function formatMMSS(sec: number): string {
  const s = Math.max(0, sec);
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
}

export function ScreenTabMonitorRoom({
  task,
  geminiApiKey,
  userEmail,
  userId,
  persona,
  checkpointLabel,
  onFallbackToBeforeAfter,
  onVerificationResult,
}: ScreenTabMonitorRoomProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const startSnapshotRef = useRef<string | null>(null);

  const [supported, setSupported] = useState<boolean>(true);
  const [sharing, setSharing] = useState<boolean>(false);
  const [pausedWarning, setPausedWarning] = useState<string | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);
  const [snapshotCount, setSnapshotCount] = useState<number>(0);
  const [submitting, setSubmitting] = useState<boolean>(false);

  const rubric = task.rubric;
  const targetSeconds = (() => {
    if (rubric?.unit === "giờ" && rubric.quantity > 0) return rubric.quantity * 3600;
    if (rubric?.unit === "phút" && rubric.quantity > 0) return rubric.quantity * 60;
    if (task.durationMinutes && task.durationMinutes > 0) return task.durationMinutes * 60;
    return 25 * 60;
  })();

  const targetUrl = task.targetUrl || task.ecosystemAppUrl || "";

  // Hydration-safe detection: iPhone / iOS Safari / mobile browsers lack getDisplayMedia
  useEffect(() => {
    const ua = typeof navigator !== "undefined" ? navigator.userAgent || "" : "";
    const isMobile = /iPhone|iPad|iPod|Android/i.test(ua);
    const hasDisplayMedia =
      typeof navigator !== "undefined" &&
      Boolean(navigator.mediaDevices && navigator.mediaDevices.getDisplayMedia);

    if (isMobile || !hasDisplayMedia) {
      setSupported(false);
      onFallbackToBeforeAfter(
        "Thiết bị di động không hỗ trợ chia sẻ tab — đã tự chuyển sang chế độ Hẹn giờ + Ảnh Trước & Sau."
      );
    }
  }, [onFallbackToBeforeAfter]);

  // Stop stream on unmount
  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };
  }, []);

  // Timer ONLY ticks while screen-sharing stream is active
  useEffect(() => {
    if (!sharing) return;
    const t = setInterval(() => {
      setElapsedSeconds((s) => s + 1);
    }, 1000);
    return () => clearInterval(t);
  }, [sharing]);

  // Periodic Anti-AFK snapshot every 10 minutes (client-side only, <= 640px JPEG 0.6)
  useEffect(() => {
    if (!sharing) return;
    const firstSnap = setTimeout(() => {
      if (!startSnapshotRef.current) {
        const frame = captureVideoFrameCompressed(videoRef.current, 640, 0.6);
        if (frame) {
          startSnapshotRef.current = frame;
          setSnapshotCount((c) => c + 1);
        }
      }
    }, 3000);

    const tenMinInterval = setInterval(() => {
      const frame = captureVideoFrameCompressed(videoRef.current, 640, 0.6);
      if (frame) {
        if (!startSnapshotRef.current) startSnapshotRef.current = frame;
        setSnapshotCount((c) => c + 1);
      }
    }, 10 * 60 * 1000);

    return () => {
      clearTimeout(firstSnap);
      clearInterval(tenMinInterval);
    };
  }, [sharing]);

  const stopStream = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setSharing(false);
  };

  const handleStartMonitor = async () => {
    setPausedWarning(null);
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }
      setSharing(true);

      const videoTrack = stream.getVideoTracks()[0];
      if (videoTrack) {
        videoTrack.addEventListener("ended", () => {
          setSharing(false);
          setPausedWarning(
            "Bạn đã tắt chia sẻ màn hình — đồng hồ đã tự tạm dừng. Chia sẻ lại để tiếp tục tính giờ!"
          );
        });
      }
    } catch {
      setPausedWarning(
        "Chưa chọn cửa sổ/tab để chia sẻ. Hãy bấm Bắt đầu giám sát và chọn đúng tab học."
      );
    }
  };

  const handleSubmitAndVerify = async () => {
    if (submitting) return;
    setSubmitting(true);
    try {
      const finalFrame =
        captureVideoFrameCompressed(videoRef.current, 640, 0.6) ||
        startSnapshotRef.current;
      const startFrame = startSnapshotRef.current || finalFrame;

      stopStream();

      if (!finalFrame) {
        onVerificationResult({
          passed: false,
          anti_cheat_verified: false,
          completion_percent: 0,
          score: 0,
          feedback: "Chưa chụp được khung hình giám sát. Hãy chia sẻ tab học rồi nộp lại.",
          verdictShort: "Chưa có khung hình giám sát để AI đối chiếu.",
          checklist: [],
          source: "smart-fallback",
        });
        return;
      }

      const res = await fetch("/api/v1/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "photo",
          imageBase64: finalFrame,
          mimeType: "image/jpeg",
          beforeImageBase64: startFrame !== finalFrame ? startFrame : undefined,
          beforeMimeType: "image/jpeg",
          taskTitle: task.title,
          targetCriteria: `${task.targetCriteria} | Web mục tiêu: ${
            targetUrl || task.targetAppName || "Học trên PC"
          } | Thời gian chia sẻ thực tế: ${Math.floor(elapsedSeconds / 60)} phút`,
          antiCheatChallenge:
            "Kiểm tra chống treo máy (AFK): đối chiếu khung hình đầu phiên vs cuối phiên xác nhận đúng trang web/chủ đề và có tiến độ thay đổi thật.",
          executionEnvironment:
            task.executionEnvironment || rubric?.executionEnvironment,
          targetUrl: task.targetUrl || rubric?.targetUrl,
          targetAppName: task.targetAppName || rubric?.targetAppName,
          locationNote: task.locationNote || rubric?.locationNote,
          qualityCriteria: rubric?.qualityCriteria,
          antiCheatConfig: task.antiCheatConfig || rubric?.antiCheatConfig,
          rubric,
          checkpointLabel,
          persona,
          apiKey: geminiApiKey || undefined,
          userEmail: userEmail || undefined,
          userId: userId || undefined,
        }),
      });
      const data: VerifyApiResponse = await res.json();
      onVerificationResult(data, finalFrame);
    } catch {
      onVerificationResult({
        passed: false,
        anti_cheat_verified: false,
        completion_percent: 0,
        score: 0,
        feedback: "Lỗi kết nối AI khi nghiệm thu màn hình.",
        verdictShort: "Mất kết nối AI, vui lòng thử nộp lại.",
        checklist: [],
        source: "smart-fallback",
      });
    } finally {
      setSubmitting(false);
    }
  };

  if (!supported) {
    return null;
  }

  const remainSec = Math.max(0, targetSeconds - elapsedSeconds);

  return (
    <div className="space-y-4">
      {/* Target Web Launch Bar */}
      {targetUrl && (
        <a
          href={targetUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="w-full p-3 rounded-2xl bg-white/75 dark:bg-white/8 border border-black/10 dark:border-white/12 flex items-center justify-between gap-2 text-xs font-extrabold hover:border-[#E5A93C] transition-all"
        >
          <span className="truncate">🌐 Mở trang mục tiêu: {targetUrl}</span>
          <ExternalLink className="w-3.5 h-3.5 shrink-0 text-[#8D5434] dark:text-[#E5A93C]" />
        </a>
      )}

      {/* Live Stream Preview + Focus Timer */}
      <div className="p-4 rounded-2xl bg-white/70 dark:bg-white/6 border border-black/10 dark:border-white/12 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span
              className={`w-2.5 h-2.5 rounded-full ${
                sharing ? "bg-emerald-500 animate-pulse" : "bg-amber-500"
              }`}
            />
            <span className="text-xs font-black">
              {sharing
                ? "Đang giám sát Tab / Màn hình"
                : "Chưa chia sẻ màn hình"}
            </span>
          </div>
          <span className="text-xs font-mono font-black px-2.5 py-1 rounded-full bg-[#E5A93C]/22 text-[#8A5A0A] dark:text-[#FCE29F]">
            ⏱️ {formatMMSS(elapsedSeconds)} / {formatMMSS(targetSeconds)}
          </span>
        </div>

        <video
          ref={videoRef}
          muted
          playsInline
          className={`w-full rounded-xl bg-black/80 max-h-56 object-contain ${
            sharing ? "block" : "hidden"
          }`}
        />

        {pausedWarning && (
          <div className="p-3 rounded-xl bg-amber-100/80 dark:bg-amber-500/15 border border-amber-400/60 flex items-center gap-2 text-xs font-bold text-amber-900 dark:text-amber-200">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{pausedWarning}</span>
          </div>
        )}

        <div className="flex items-center justify-between text-[11px] font-bold opacity-75">
          <span>
            {remainSec > 0
              ? `Còn ${formatMMSS(remainSec)} đạt mục tiêu`
              : "✓ Đã đủ thời gian mục tiêu!"}
          </span>
          <span>Ảnh chống AFK: {snapshotCount} (nén tại máy)</span>
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          {!sharing ? (
            <button
              type="button"
              onClick={handleStartMonitor}
              className="flex-1 py-3 rounded-2xl bg-[#E5A93C] text-[#3E2723] font-black text-sm border-b-4 border-[#B87D18] active:border-b-0 active:translate-y-1 transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              <Monitor className="w-4 h-4" />
              <span>
                {elapsedSeconds > 0
                  ? "Chia sẻ lại để chạy tiếp đồng hồ"
                  : "Bắt đầu giám sát Tab / Màn hình"}
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                stopStream();
                setPausedWarning("Đã tạm dừng giám sát.");
              }}
              className="btn-3d btn-3d-soft px-4 py-3 text-xs"
            >
              <Square className="w-3.5 h-3.5" />
              <span>Tạm dừng</span>
            </button>
          )}

          {(sharing || elapsedSeconds > 0) && (
            <button
              type="button"
              disabled={submitting}
              onClick={handleSubmitAndVerify}
              className="flex-1 py-3 rounded-2xl bg-[#329D72] text-white font-black text-sm border-b-4 border-[#227352] active:border-b-0 active:translate-y-1 transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              {submitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Sparkles className="w-4 h-4" />
              )}
              <span>
                {submitting ? "AI đang chấm chống AFK..." : "Nộp bài nghiệm thu"}
              </span>
            </button>
          )}
        </div>
      </div>

      {!sharing && elapsedSeconds === 0 && (
        <p className="text-[11px] text-center font-semibold text-[#6D4C41] dark:text-[#D2C5B8] flex items-center justify-center gap-1">
          <Play className="w-3 h-3" />
          <span>
            Chọn đúng tab web/cửa sổ đang học — đồng hồ tự dừng nếu bạn tắt chia sẻ.
          </span>
        </p>
      )}
    </div>
  );
}
