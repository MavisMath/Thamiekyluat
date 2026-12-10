"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Camera,
  Check,
  Clock,
  FileText,
  Flag,
  Gift,
  Image as ImageIcon,
  Loader2,
  Lock,
  Sparkles,
  Trash2,
  Type,
  Upload,
  X,
} from "lucide-react";
import {
  buildAutoCheckpoints,
  formatDayOfWeekVN,
  getVietnamDayOfWeek,
  isNonLockLeisureTask,
  type ParsedScheduleTask,
} from "@/lib/schedule-utils";
import type { Commitment, GradingRubric, TaskCategory, VerifierType } from "@/types/discipline";

interface ScheduleScanModalProps {
  open: boolean;
  geminiApiKey: string;
  userEmail?: string | null;
  userId?: string | null;
  initialDraftTasks?: ParsedScheduleTask[] | null;
  onClose: () => void;
  onSealBatch: (commitments: Commitment[]) => Promise<void>;
}

type InputTab = "image" | "file" | "text";
type GlobalRewardPreset = "all_done" | "per_task_15";

interface DraftItem extends ParsedScheduleTask {
  selected: boolean;
  rewardMinutes: number;
  customCriterionDraft: string;
  showCheckpointsEditor: boolean;
}

function compressImageToMax1024(file: File): Promise<{ base64: string; mimeType: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Không đọc được file ảnh."));
    reader.onload = () => {
      const img = new window.Image();
      img.onerror = () => reject(new Error("Ảnh không hợp lệ."));
      img.onload = () => {
        const maxDim = 1024;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height, 1));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Không nén được ảnh."));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        const dataUrl = canvas.toDataURL("image/jpeg", 0.78);
        resolve({ base64: dataUrl, mimeType: "image/jpeg" });
      };
      img.src = String(reader.result || "");
    };
    reader.readAsDataURL(file);
  });
}

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Không đọc được file."));
    reader.onload = () => resolve(String(reader.result || ""));
    reader.readAsDataURL(file);
  });
}

function toDraftItems(tasks: ParsedScheduleTask[]): DraftItem[] {
  return tasks.map((t) => ({
    ...t,
    selected: !isNonLockLeisureTask(t.title),
    rewardMinutes: 15,
    customCriterionDraft: "",
    showCheckpointsEditor: t.suggestedCheckpoints.length > 0,
  }));
}

function mapCategoryToTaskCategory(cat: ParsedScheduleTask["suggestedCategory"]): TaskCategory {
  if (cat === "homework") return "HOMEWORK_PAPER";
  if (cat === "reading") return "WEB_STUDY";
  if (cat === "fitness") return "HEALTH_WORKOUT";
  return "CUSTOM_LIFE";
}

function mapMethodToVerifier(method: ParsedScheduleTask["suggestedMethod"]): VerifierType {
  if (method === "oral_quiz" || method === "external_app") return "STUDY_QUIZ";
  if (method === "focus_camera") return "HEALTH_SYNC";
  return "LIVE_PHOTO";
}

export function ScheduleScanModal({
  open,
  geminiApiKey,
  userEmail,
  userId,
  initialDraftTasks,
  onClose,
  onSealBatch,
}: ScheduleScanModalProps) {
  const [phase, setPhase] = useState<"input" | "draft">("input");
  const [inputTab, setInputTab] = useState<InputTab>("image");

  // Input states (client-only, NEVER stored in Firebase Storage)
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [compressedImage, setCompressedImage] = useState<{
    base64: string;
    mimeType: string;
  } | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [filePayload, setFilePayload] = useState<{
    text?: string;
    fileBase64?: string;
    fileMimeType?: string;
  } | null>(null);
  const [pastedText, setPastedText] = useState("");
  const [parsing, setParsing] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);

  // Draft Review states
  const [drafts, setDrafts] = useState<DraftItem[]>([]);
  const [showWholeWeek, setShowWholeWeek] = useState(false);
  const [globalReward, setGlobalReward] = useState<GlobalRewardPreset>("all_done");

  // Hold-to-Lock 2s batch seal
  const [holdProgress, setHoldProgress] = useState(0);
  const [sealing, setSealing] = useState(false);
  const holdTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const holdStartRef = useRef<number>(0);
  const sealedRef = useRef(false);

  const todayDow = useMemo(() => getVietnamDayOfWeek(), []);

  useEffect(() => {
    if (!open) {
      setHoldProgress(0);
      setSealing(false);
      sealedRef.current = false;
      setParseError(null);
      return;
    }
    if (initialDraftTasks && initialDraftTasks.length > 0) {
      setDrafts(toDraftItems(initialDraftTasks));
      setPhase("draft");
    } else {
      setPhase("input");
    }
  }, [open, initialDraftTasks]);

  useEffect(() => {
    return () => {
      if (holdTimerRef.current) clearInterval(holdTimerRef.current);
    };
  }, []);

  if (!open) return null;

  const visibleDrafts = drafts.filter(
    (d) => showWholeWeek || d.dayOfWeek === todayDow || d.dayOfWeek === -1
  );
  const selectedDrafts = visibleDrafts.filter((d) => d.selected);
  const vagueSelectedCount = selectedDrafts.filter((d) => d.isVague).length;
  const canSeal = selectedDrafts.length > 0 && vagueSelectedCount === 0 && !sealing;

  const handleImagePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setParseError(null);
    try {
      const compressed = await compressImageToMax1024(file);
      setCompressedImage(compressed);
      setImagePreview(compressed.base64);
    } catch (err) {
      setParseError(err instanceof Error ? err.message : "Không thể xử lý ảnh.");
    }
  };

  const handleFilePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setParseError(null);
    setFileName(file.name);
    try {
      if (file.type === "text/plain" || file.name.toLowerCase().endsWith(".txt")) {
        const textContent = await file.text();
        setFilePayload({ text: textContent });
      } else {
        const b64 = await readFileAsBase64(file);
        setFilePayload({
          fileBase64: b64,
          fileMimeType: file.type || "application/pdf",
        });
      }
    } catch {
      setParseError("Không đọc được file. Hãy thử file PDF hoặc TXT.");
    }
  };

  const handleAnalyzeSchedule = async () => {
    setParsing(true);
    setParseError(null);
    try {
      const payload: Record<string, string | undefined> = {
        apiKey: geminiApiKey || undefined,
        userEmail: userEmail || undefined,
        userId: userId || undefined,
      };

      if (inputTab === "image") {
        if (!compressedImage) {
          setParseError("Vui lòng chọn hoặc chụp ảnh thời khóa biểu.");
          setParsing(false);
          return;
        }
        payload.imageBase64 = compressedImage.base64;
        payload.imageMimeType = compressedImage.mimeType;
      } else if (inputTab === "file") {
        if (!filePayload) {
          setParseError("Vui lòng chọn file PDF hoặc TXT.");
          setParsing(false);
          return;
        }
        if (filePayload.text) payload.text = filePayload.text;
        if (filePayload.fileBase64) {
          payload.fileBase64 = filePayload.fileBase64;
          payload.fileMimeType = filePayload.fileMimeType;
        }
      } else {
        if (!pastedText.trim()) {
          setParseError("Vui lòng dán lịch trình từ Zalo hoặc Ghi chú.");
          setParsing(false);
          return;
        }
        payload.text = pastedText.trim();
      }

      const res = await fetch("/api/v1/parse-schedule", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || "Không phân tích được lịch trình.");
      }
      const tasks: ParsedScheduleTask[] = Array.isArray(data.tasks) ? data.tasks : [];
      if (tasks.length === 0) {
        throw new Error("AI không tìm thấy đầu việc nào trong nội dung này.");
      }

      const items = toDraftItems(tasks);
      setDrafts(items);
      const hasToday = items.some(
        (d) => d.dayOfWeek === todayDow || d.dayOfWeek === -1
      );
      setShowWholeWeek(!hasToday);
      setPhase("draft");
    } catch (err) {
      setParseError(
        err instanceof Error ? err.message : "Lỗi khi quét lịch trình."
      );
    } finally {
      setParsing(false);
    }
  };

  const resolveVagueTask = (id: string, concreteOutput: string) => {
    const clean = concreteOutput.trim();
    if (!clean) return;
    setDrafts((prev) =>
      prev.map((d) =>
        d.id === id
          ? {
              ...d,
              title: d.title.includes(clean) ? d.title : `${d.title}: ${clean}`,
              resolvedCriterion: clean,
              isVague: false,
              customCriterionDraft: "",
            }
          : d
      )
    );
  };

  const handleAutoSplitCheckpoints = (id: string) => {
    setDrafts((prev) =>
      prev.map((d) =>
        d.id === id
          ? {
              ...d,
              suggestedCheckpoints: buildAutoCheckpoints(
                d.title,
                d.startTime,
                Math.max(90, d.durationMinutes)
              ),
              showCheckpointsEditor: true,
            }
          : d
      )
    );
  };

  const finalizeBatchSeal = async () => {
    if (!canSeal || sealedRef.current) return;
    sealedRef.current = true;
    setSealing(true);

    const now = Date.now();
    const todayVN = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Ho_Chi_Minh",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());

    const sealedList: Commitment[] = selectedDrafts.map((d, idx) => {
      const rewardMins = globalReward === "all_done" ? 30 : d.rewardMinutes;
      const rewardLabel =
        globalReward === "all_done" ? "Mở toàn bộ" : `+${rewardMins}p`;
      const rubric: GradingRubric = {
        category: d.suggestedCategory,
        quantity: 1,
        unit: d.resolvedCriterion || "mục tiêu",
        deadline: d.endTime || "21:00",
        qualityCriteria: d.resolvedCriterion ? [d.resolvedCriterion] : [],
        minAiScore: 7.0,
        requireBeforeAfter: false,
        autoFailLate: false,
        checkpoints: d.suggestedCheckpoints,
        verificationMethod: d.suggestedMethod,
      };

      return {
        id: `pact-${now}-${idx}`,
        title: d.title.trim(),
        taskCategory: mapCategoryToTaskCategory(d.suggestedCategory),
        verifierType: mapMethodToVerifier(d.suggestedMethod),
        verificationMethod:
          d.suggestedMethod === "oral_quiz"
            ? "Kiểm tra miệng AI (3 câu • 30s/câu)"
            : d.suggestedMethod === "focus_camera"
            ? "Phòng Focus (Camera)"
            : "Chụp ảnh trực tiếp",
        targetCriteria: d.resolvedCriterion
          ? `${d.resolvedCriterion} • Hạn ${d.endTime}`
          : `Hoàn thành "${d.title}" trước ${d.endTime}`,
        antiCheatChallenge: `Kiểm duyệt đúng tiêu chí trước ${d.endTime} (#${Math.floor(
          1000 + Math.random() * 9000
        )})`,
        approvalMode: "AI_AUTO",
        minPassScore: 7.0,
        rewardMinutes: rewardMins,
        rewardLabel,
        rewardType: globalReward === "all_done" ? "unlock_all" : "app_time",
        lockedAt: now,
        ironSealed: true,
        status: "PENDING",
        assignedBy: "Tự cam kết (Solo)",
        dueDate: `Hôm nay ${d.endTime}`,
        calendarEventId: d.calendarEventId,
        scheduledStart:
          d.scheduledStart || `${todayVN}T${d.startTime || "08:00"}:00+07:00`,
        scheduledEnd:
          d.scheduledEnd || `${todayVN}T${d.endTime || "21:00"}:00+07:00`,
        durationMinutes: d.durationMinutes,
        rubric,
      };
    });

    try {
      await onSealBatch(sealedList);
      onClose();
    } catch {
      sealedRef.current = false;
      setSealing(false);
    }
  };

  const startHoldSeal = () => {
    if (!canSeal || sealedRef.current) return;
    holdStartRef.current = Date.now();
    setHoldProgress(4);
    if (holdTimerRef.current) clearInterval(holdTimerRef.current);
    holdTimerRef.current = setInterval(() => {
      const pct = Math.min(
        100,
        Math.round(((Date.now() - holdStartRef.current) / 2000) * 100)
      );
      setHoldProgress(pct);
      if (pct >= 100) {
        if (holdTimerRef.current) clearInterval(holdTimerRef.current);
        void finalizeBatchSeal();
      }
    }, 35);
  };

  const cancelHoldSeal = () => {
    if (holdTimerRef.current) {
      clearInterval(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    if (!sealedRef.current) setHoldProgress(0);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/50 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-2xl max-h-[90dvh] rounded-t-3xl sm:rounded-3xl bg-[#FFFBF5] dark:bg-[#24201C] border border-white/80 dark:border-white/15 shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="px-5 py-4 border-b border-black/8 dark:border-white/10 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-[#E5A93C]" />
            <h3 className="text-base sm:text-lg font-black text-[#3E2723] dark:text-[#F5EFE6]">
              {phase === "input"
                ? "Quét ảnh / File Thời khóa biểu bằng AI"
                : "Phòng Nháp Lịch (Chốt tiêu chí)"}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="p-1.5 rounded-xl hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* PHASE 1: 3-MODE INPUT */}
        {phase === "input" && (
          <div className="p-5 space-y-4 overflow-y-auto">
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: "image" as const, label: "Ảnh chụp / TKB", icon: ImageIcon },
                { id: "file" as const, label: "File PDF / TXT", icon: FileText },
                { id: "text" as const, label: "Dán chữ Zalo", icon: Type },
              ].map((tab) => {
                const Icon = tab.icon;
                const active = inputTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setInputTab(tab.id);
                      setParseError(null);
                    }}
                    className={`p-3 rounded-2xl border-2 flex flex-col items-center gap-1.5 text-xs font-extrabold cursor-pointer transition-all ${
                      active
                        ? "bg-[#E5A93C]/22 border-[#E5A93C]"
                        : "bg-white/70 dark:bg-white/8 border-black/10 dark:border-white/12"
                    }`}
                  >
                    <Icon className="w-4 h-4 text-[#8D5434] dark:text-[#E5A93C]" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {inputTab === "image" && (
              <label className="block p-6 rounded-2xl border-2 border-dashed border-[#E5A93C]/70 bg-white/70 dark:bg-white/5 text-center space-y-2 cursor-pointer">
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleImagePick}
                  className="hidden"
                />
                {imagePreview ? (
                  <img
                    src={imagePreview}
                    alt="Xem trước thời khóa biểu"
                    className="max-h-52 mx-auto rounded-xl object-contain"
                  />
                ) : (
                  <>
                    <Camera className="w-8 h-8 mx-auto text-[#E5A93C]" />
                    <p className="text-sm font-black">
                      Chạm để chọn ảnh chụp màn hình hoặc giấy lịch
                    </p>
                    <p className="text-[11px] font-bold opacity-70">
                      Tự động nén ≤ 1024px tại máy — không lưu lên máy chủ
                    </p>
                  </>
                )}
              </label>
            )}

            {inputTab === "file" && (
              <label className="block p-6 rounded-2xl border-2 border-dashed border-[#E5A93C]/70 bg-white/70 dark:bg-white/5 text-center space-y-2 cursor-pointer">
                <input
                  type="file"
                  accept=".pdf,.txt,application/pdf,text/plain"
                  onChange={handleFilePick}
                  className="hidden"
                />
                <Upload className="w-8 h-8 mx-auto text-[#E5A93C]" />
                <p className="text-sm font-black">
                  {fileName ? `Đã chọn: ${fileName}` : "Chạm để tải File PDF hoặc TXT"}
                </p>
              </label>
            )}

            {inputTab === "text" && (
              <div className="space-y-2">
                <textarea
                  rows={5}
                  value={pastedText}
                  onChange={(e) => setPastedText(e.target.value)}
                  placeholder={"Dán lịch trình từ Zalo / Ghi chú vào đây...\nVD:\n14:00 - 18:00 Học IELTS\n19:00 - 20:00 Giải 15 câu Toán hình\n20:30 - 21:00 Chạy bộ 3km"}
                  className="w-full rounded-2xl border-2 border-black/12 dark:border-white/15 bg-white/85 dark:bg-black/25 p-3.5 text-sm font-semibold"
                />
              </div>
            )}

            {parseError && (
              <p className="text-xs font-bold text-[#B9525B] dark:text-[#F29AA2] bg-[#D9777F]/15 px-3.5 py-2 rounded-xl">
                {parseError}
              </p>
            )}

            <button
              type="button"
              disabled={parsing}
              onClick={handleAnalyzeSchedule}
              className="btn-3d btn-3d-gold w-full py-3 text-sm sm:text-base"
            >
              {parsing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>AI đang tách lịch & kiểm tra tiêu chí...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>Phân tích vào Phòng Nháp</span>
                </>
              )}
            </button>
          </div>
        )}

        {/* PHASE 2: DRAFT REVIEW ROOM + YELLOW LIGHT GATE */}
        {phase === "draft" && (
          <>
            <div className="p-4 sm:p-5 space-y-3.5 overflow-y-auto flex-1">
              {/* Filter bar: Today (UTC+7) vs Whole Week + Global Reward */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-black text-[#3E2723] dark:text-[#F5EFE6]">
                    {showWholeWeek
                      ? `Cả tuần (${visibleDrafts.length} việc)`
                      : `${formatDayOfWeekVN(todayDow)} (${visibleDrafts.length} việc)`}
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowWholeWeek((v) => !v)}
                    className="px-2.5 py-1 rounded-full text-[11px] font-extrabold bg-black/6 dark:bg-white/10 cursor-pointer"
                  >
                    {showWholeWeek ? "Chỉ xem hôm nay" : "Hiện cả tuần"}
                  </button>
                </div>

                {/* Quick Global Reward Selector */}
                <div className="flex items-center gap-1.5">
                  <Gift className="w-3.5 h-3.5 text-[#E5A93C]" />
                  <button
                    type="button"
                    onClick={() => setGlobalReward("all_done")}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold border cursor-pointer ${
                      globalReward === "all_done"
                        ? "bg-[#E5A93C] text-[#3E2723] border-[#c0861f]"
                        : "bg-white/70 dark:bg-white/10 border-black/10"
                    }`}
                  >
                    Xong hết mở tất cả
                  </button>
                  <button
                    type="button"
                    onClick={() => setGlobalReward("per_task_15")}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold border cursor-pointer ${
                      globalReward === "per_task_15"
                        ? "bg-[#E5A93C] text-[#3E2723] border-[#c0861f]"
                        : "bg-white/70 dark:bg-white/10 border-black/10"
                    }`}
                  >
                    +15p mỗi việc
                  </button>
                </div>
              </div>

              {/* Draft Task List */}
              <div className="space-y-2.5">
                {visibleDrafts.map((item) => (
                  <div
                    key={item.id}
                    className={`p-3.5 rounded-2xl border-2 space-y-2.5 transition-all ${
                      !item.selected
                        ? "opacity-55 bg-white/40 dark:bg-white/5 border-black/8 dark:border-white/10"
                        : item.isVague
                        ? "bg-amber-50/90 dark:bg-amber-500/12 border-amber-400"
                        : "bg-white/85 dark:bg-white/8 border-emerald-500/50"
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      {/* Select Checkbox */}
                      <button
                        type="button"
                        onClick={() =>
                          setDrafts((prev) =>
                            prev.map((d) =>
                              d.id === item.id ? { ...d, selected: !d.selected } : d
                            )
                          )
                        }
                        className={`mt-0.5 w-5 h-5 rounded-md border-2 flex items-center justify-center shrink-0 cursor-pointer ${
                          item.selected
                            ? "bg-[#3E2723] border-[#3E2723] text-white dark:bg-[#E5A93C] dark:border-[#E5A93C] dark:text-[#3E2723]"
                            : "border-black/25 dark:border-white/25"
                        }`}
                      >
                        {item.selected && <Check className="w-3.5 h-3.5" />}
                      </button>

                      {/* Editable Title + Time + Status Light */}
                      <div className="flex-1 min-w-0 space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-[#8D5434] dark:text-[#E5A93C]">
                            <Clock className="w-3 h-3" />
                            {item.startTime} - {item.endTime} ({item.durationMinutes}p)
                          </span>
                          {item.selected && (
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black ${
                                item.isVague
                                  ? "bg-amber-300/60 text-amber-950 dark:bg-amber-400/25 dark:text-amber-200"
                                  : "bg-emerald-500/20 text-emerald-800 dark:text-emerald-200"
                              }`}
                            >
                              <span
                                className={`w-1.5 h-1.5 rounded-full ${
                                  item.isVague ? "bg-amber-600" : "bg-emerald-500"
                                }`}
                              />
                              {item.isVague ? "Thiếu tiêu chí rõ ràng" : "Sẵn sàng"}
                            </span>
                          )}
                        </div>

                        <input
                          type="text"
                          value={item.title}
                          onChange={(e) =>
                            setDrafts((prev) =>
                              prev.map((d) =>
                                d.id === item.id ? { ...d, title: e.target.value } : d
                              )
                            )
                          }
                          className="w-full bg-transparent text-sm font-black text-[#3E2723] dark:text-[#F5EFE6] focus:outline-none border-b border-transparent focus:border-[#E5A93C]"
                        />
                      </div>

                      {/* Remove Draft Row (allowed ONLY inside Draft Room before sealing!) */}
                      <button
                        type="button"
                        onClick={() =>
                          setDrafts((prev) => prev.filter((d) => d.id !== item.id))
                        }
                        aria-label="Xóa khỏi nháp"
                        className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-500/10 cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    {/* YELLOW LIGHT GATE: 3 Quick Suggestion Chips + Custom Quantify Input */}
                    {item.selected && item.isVague && (
                      <div className="pl-7 space-y-2 pt-1">
                        <div className="flex flex-wrap gap-1.5">
                          {item.suggestedQuantities.map((chip) => (
                            <button
                              key={chip}
                              type="button"
                              onClick={() => resolveVagueTask(item.id, chip)}
                              className="px-2.5 py-1 rounded-full text-[11px] font-extrabold bg-[#E5A93C]/25 hover:bg-[#E5A93C]/45 border border-[#E5A93C] text-[#3E2723] dark:text-[#FCE29F] cursor-pointer"
                            >
                              + {chip}
                            </button>
                          ))}
                        </div>
                        <div className="flex gap-1.5">
                          <input
                            type="text"
                            value={item.customCriterionDraft}
                            onChange={(e) =>
                              setDrafts((prev) =>
                                prev.map((d) =>
                                  d.id === item.id
                                    ? { ...d, customCriterionDraft: e.target.value }
                                    : d
                                )
                              )
                            }
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                resolveVagueTask(item.id, item.customCriterionDraft);
                              }
                            }}
                            placeholder="Hoặc gõ định lượng cụ thể (VD: Xong 20 câu)..."
                            className="flex-1 rounded-xl border border-amber-400/70 bg-white/90 dark:bg-black/25 px-3 py-1.5 text-xs font-bold"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              resolveVagueTask(item.id, item.customCriterionDraft)
                            }
                            className="px-3 py-1.5 rounded-xl bg-[#3E2723] text-white dark:bg-[#E5A93C] dark:text-[#3E2723] text-xs font-black cursor-pointer"
                          >
                            Chốt
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Auto Split Checkpoints for tasks > 60 min */}
                    {item.selected && item.durationMinutes > 60 && (
                      <div className="pl-7 pt-0.5 space-y-1.5">
                        <button
                          type="button"
                          onClick={() => handleAutoSplitCheckpoints(item.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-extrabold bg-black/5 dark:bg-white/10 hover:bg-[#E5A93C]/25 cursor-pointer"
                        >
                          <Flag className="w-3 h-3 text-[#D9777F]" />
                          <span>
                            {item.suggestedCheckpoints.length > 0
                              ? `Đã chia ${item.suggestedCheckpoints.length} chặng (Chia lại)`
                              : "Tự động chia chặng"}
                          </span>
                        </button>
                        {item.showCheckpointsEditor &&
                          item.suggestedCheckpoints.length > 0 && (
                            <div className="space-y-1">
                              {item.suggestedCheckpoints.map((cp) => (
                                <p
                                  key={cp.id}
                                  className="text-[11px] font-bold text-[#6D4C41] dark:text-[#D2C5B8]"
                                >
                                  • <strong>{cp.time}</strong> — {cp.deliverable}
                                </p>
                              ))}
                            </div>
                          )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Sticky Bottom Batch Seal Footer */}
            <div className="p-4 sm:p-5 border-t border-black/8 dark:border-white/10 space-y-2.5 shrink-0 bg-[#FFFBF5] dark:bg-[#24201C]">
              {vagueSelectedCount > 0 && (
                <div className="flex items-center gap-2 text-xs font-extrabold text-amber-800 dark:text-amber-300 bg-amber-100/80 dark:bg-amber-500/15 px-3 py-2 rounded-xl">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>
                    Còn {vagueSelectedCount} việc Đèn Vàng chưa chốt tiêu chí — chạm 1 chip gợi ý ở trên để mở khóa nút Niêm phong.
                  </span>
                </div>
              )}

              <button
                type="button"
                disabled={!canSeal}
                onPointerDown={startHoldSeal}
                onPointerUp={cancelHoldSeal}
                onPointerLeave={cancelHoldSeal}
                onPointerCancel={cancelHoldSeal}
                className={`relative w-full py-3.5 rounded-2xl overflow-hidden font-black text-sm sm:text-base shadow-lg select-none touch-none transition-opacity ${
                  canSeal
                    ? "bg-[#3E2723] text-[#FFFBF5] cursor-pointer"
                    : "bg-black/20 dark:bg-white/15 text-black/45 dark:text-white/40 cursor-not-allowed"
                }`}
              >
                <span
                  className="absolute inset-y-0 left-0 bg-gradient-to-r from-[#D9777F] to-[#E5A93C] transition-all duration-75"
                  style={{ width: `${holdProgress}%` }}
                />
                <span className="relative z-10 inline-flex items-center gap-2">
                  {sealing ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin" />
                      <span>Đang niêm phong {selectedDrafts.length} giao ước...</span>
                    </>
                  ) : (
                    <>
                      <Lock className="w-4 h-4" />
                      <span>
                        {holdProgress > 0
                          ? `Đang khóa cứng... ${holdProgress}%`
                          : `Giữ 2 giây để Niêm phong ${selectedDrafts.length} giao ước`}
                      </span>
                    </>
                  )}
                </span>
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
