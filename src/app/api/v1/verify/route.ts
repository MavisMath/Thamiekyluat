import { NextRequest, NextResponse } from "next/server";
import { GoogleGenerativeAI } from "@google/generative-ai";
import {
  formatGeminiErrorVi,
  resolveHybridGeminiKey,
} from "@/lib/ai-guard";
import type { GradingRubric, ModeratorPersona } from "@/types/discipline";

export interface RubricChecklistItem {
  criterion: string;
  met: boolean;
  note: string;
}

export interface VerifyApiResponse {
  passed: boolean;
  anti_cheat_verified: boolean;
  completion_percent: number;
  score: number;
  feedback: string;
  checklist?: RubricChecklistItem[];
  verdictShort?: string;
  source: "gemini-vision" | "smart-fallback";
}

const PERSONA_STYLE: Record<ModeratorPersona, string> = {
  STRICT_MAVIS:
    "Giọng điệu Mavis Nghiêm Khắc (công tâm, ngắn gọn, thẳng thắn chỉ ra tiêu chí đạt/chưa đạt).",
  FUNNY_COACH:
    "Giọng điệu Huấn Luyện Viên Hài Hước (năng lượng cao, sắc gọn).",
  GENTLE_THAMIE:
    "Giọng điệu Thamie Nhẹ Nhàng Động Viên (ấm áp, rõ ràng, công tâm).",
};

function checkLateOver10Min(deadlineHHMM?: string): boolean {
  if (!deadlineHHMM || !/^\d{2}:\d{2}$/.test(deadlineHHMM)) return false;
  try {
    const nowVN = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Ho_Chi_Minh",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(new Date());
    const [nh, nm] = nowVN.split(":").map(Number);
    const [dh, dm] = deadlineHHMM.split(":").map(Number);
    if ([nh, nm, dh, dm].some((n) => Number.isNaN(n))) return false;
    return nh * 60 + nm - (dh * 60 + dm) > 10;
  } catch {
    return false;
  }
}

function buildDefaultChecklist(
  passed: boolean,
  rubric?: GradingRubric | null,
  hasBeforeAfter = false,
  lateFailed = false
): RubricChecklistItem[] {
  const list: RubricChecklistItem[] = [];
  if (rubric?.deadline) {
    list.push({
      criterion: `Đúng hạn (${rubric.deadline})`,
      met: !lateFailed,
      note: lateFailed ? "Nộp trễ quá 10 phút (Auto-Fail)" : "Nộp đúng khung giờ",
    });
  }
  if (rubric?.quantity && rubric?.unit) {
    list.push({
      criterion: `Định lượng: ${rubric.quantity} ${rubric.unit}`,
      met: passed,
      note: passed ? "Đủ khối lượng cam kết" : "Chưa đủ khối lượng yêu cầu",
    });
  }
  if (rubric?.qualityCriteria?.length) {
    list.push({
      criterion: `Chất lượng (${rubric.qualityCriteria[0]})`,
      met: passed,
      note: passed ? "Đạt tiêu chuẩn chất lượng" : "Cần bổ sung theo tiêu chí",
    });
  }
  if (rubric?.requireBeforeAfter) {
    list.push({
      criterion: "Đối chiếu Trước & Sau",
      met: hasBeforeAfter && passed,
      note: hasBeforeAfter
        ? passed
          ? "Thấy rõ tiến độ thực tế"
          : "Chưa thấy thay đổi rõ giữa 2 ảnh"
        : "Thiếu ảnh Trước khi làm",
    });
  }
  if (list.length === 0) {
    list.push({
      criterion: "Tiêu chí hoàn thành",
      met: passed,
      note: passed ? "Minh chứng hợp lệ" : "Chưa đạt yêu cầu",
    });
  }
  return list;
}

export async function POST(request: NextRequest) {
  let taskTitle = "Nhiệm vụ kỷ luật";
  let antiCheatChallenge: string | null = null;
  let persona: ModeratorPersona = "GENTLE_THAMIE";
  let usedKey: string | null = null;
  let rubric: GradingRubric | null = null;

  try {
    const body = await request.json();
    const mode: "photo" | "oral_exam" =
      body?.mode === "oral_exam" ? "oral_exam" : "photo";
    taskTitle =
      typeof body?.taskTitle === "string" && body.taskTitle.trim()
        ? body.taskTitle.trim()
        : "Nhiệm vụ kỷ luật";
    const targetCriteria: string =
      typeof body?.targetCriteria === "string" ? body.targetCriteria.trim() : "";
    antiCheatChallenge =
      typeof body?.antiCheatChallenge === "string" &&
      body.antiCheatChallenge.trim()
        ? body.antiCheatChallenge.trim()
        : null;
    rubric = body?.rubric && typeof body.rubric === "object" ? body.rubric : null;
    const checkpointLabel: string =
      typeof body?.checkpointLabel === "string" ? body.checkpointLabel.trim() : "";
    persona =
      body?.persona && body.persona in PERSONA_STYLE
        ? body.persona
        : "GENTLE_THAMIE";
    const clientApiKey =
      typeof body?.apiKey === "string" ? body.apiKey.trim() : "";

    // Enforce Auto-Fail Late (> 10 minutes past deadline)
    const autoFailEnabled = Boolean(
      rubric?.antiCheatConfig?.autoFailLate10m ?? rubric?.autoFailLate
    );
    const lateAutoFail = Boolean(
      autoFailEnabled && checkLateOver10Min(rubric?.deadline)
    );
    if (lateAutoFail) {
      return NextResponse.json({
        passed: false,
        anti_cheat_verified: false,
        completion_percent: 0,
        score: 0,
        feedback: `Đã quá hạn ${rubric?.deadline} hơn 10 phút — kích hoạt luật Auto-Fail.`,
        verdictShort: "Quá hạn > 10 phút (Auto-Fail).",
        checklist: buildDefaultChecklist(false, rubric, true, true),
        source: "smart-fallback",
      } satisfies VerifyApiResponse);
    }

    const keyDecision = resolveHybridGeminiKey({
      clientApiKey,
      userEmail: body?.userEmail,
      userId: body?.userId,
      userPlan: body?.userPlan,
      dailyAiLimit: body?.dailyAiLimit,
    });

    // ---------- MODE 1: ORAL EXAM GRADING ----------
    if (mode === "oral_exam") {
      const oralQA: Array<{ question: string; answer: string }> = Array.isArray(
        body?.oralQA
      )
        ? body.oralQA
        : [];
      if (oralQA.length === 0) {
        return NextResponse.json(
          {
            passed: false,
            anti_cheat_verified: false,
            completion_percent: 0,
            score: 0,
            feedback: "Chưa có câu trả lời vấn đáp.",
            verdictShort: "Chưa có câu trả lời để chấm.",
            checklist: buildDefaultChecklist(false, rubric, false, false),
            source: "smart-fallback",
          } satisfies VerifyApiResponse,
          { status: 400 }
        );
      }

      if (!keyDecision.allowed || !keyDecision.apiKey) {
        const answeredCount = oralQA.filter(
          (qa) => qa.answer.trim().length >= 8
        ).length;
        const passed = answeredCount >= 2;
        const score = Number(((answeredCount / oralQA.length) * 10).toFixed(1));
        return NextResponse.json({
          passed,
          anti_cheat_verified: true,
          completion_percent: Math.round((answeredCount / oralQA.length) * 100),
          score,
          feedback: passed
            ? `Đạt vấn đáp ${answeredCount}/${oralQA.length} câu (chế độ dự phòng).`
            : `Trả lời quá ngắn (${answeredCount}/${oralQA.length} câu đạt).`,
          verdictShort: passed
            ? `Đạt ${answeredCount}/${oralQA.length} câu vấn đáp!`
            : `Chỉ đạt ${answeredCount}/${oralQA.length} câu, cần ôn lại.`,
          checklist: [
            {
              criterion: "Vấn đáp thực chất (≥ 2/3 câu)",
              met: passed,
              note: `Đạt ${answeredCount}/${oralQA.length} câu trả lời`,
            },
          ],
          source: "smart-fallback",
        } satisfies VerifyApiResponse);
      }

      usedKey = keyDecision.apiKey;
      const genAI = new GoogleGenerativeAI(usedKey);
      const model = genAI.getGenerativeModel({
        model: "gemini-2.5-flash",
        generationConfig: {
          responseMimeType: "application/json",
          temperature: 0.25,
        },
      });

      const qaText = oralQA
        .map(
          (item, i) =>
            `Câu ${i + 1}: ${item.question}\nTrả lời: "${item.answer || "(Bỏ trống)"}"`
        )
        .join("\n\n");

      const oralPrompt = `Bạn là Trọng tài AI công tâm chấm bài Kiểm tra miệng (3 câu hỏi, 30s/câu) của Thamie Kỷ Luật.
- Mục tiêu: "${taskTitle}"
${checkpointLabel ? `- Chặng đang chấm: "${checkpointLabel}"` : ""}
- Bảng tiêu chí Rubric: ${JSON.stringify(rubric || { targetCriteria })}
- Giọng điệu: ${PERSONA_STYLE[persona]}

Bài trả lời vấn đáp của người dùng:
${qaText}

QUY TẮC CHẤM:
- Trả lời đúng ý, thể hiện hiểu bài thực chất ít nhất 2/3 câu mới đặt passed = true. Trả lời đối phó, bỏ trống hoặc lạc đề => passed = false.
- Bắt buộc trả về JSON đúng cấu trúc:
{
  "passed": true hoặc false,
  "score": số thực 0.0 đến 10.0,
  "completion_percent": số nguyên 0 đến 100,
  "checklist": [
    { "criterion": "Câu 1: ...", "met": true/false, "note": "nhận xét ngắn dưới 10 từ" },
    { "criterion": "Câu 2: ...", "met": true/false, "note": "nhận xét ngắn dưới 10 từ" },
    { "criterion": "Câu 3: ...", "met": true/false, "note": "nhận xét ngắn dưới 10 từ" }
  ],
  "verdictShort": "1 câu kết luận sắc gọn dưới 15 từ",
  "feedback": "nhận xét ngắn gọn"
}`;

      const result = await model.generateContent(oralPrompt);
      const parsed = JSON.parse(result.response.text());
      const passed = Boolean(parsed?.passed);
      const score = Math.min(10, Math.max(0, Number(Number(parsed?.score ?? 0).toFixed(1))));
      const checklist: RubricChecklistItem[] = Array.isArray(parsed?.checklist)
        ? parsed.checklist.map((c: Partial<RubricChecklistItem>) => ({
            criterion: String(c.criterion || "Tiêu chí"),
            met: Boolean(c.met),
            note: String(c.note || ""),
          }))
        : buildDefaultChecklist(passed, rubric, false, false);

      return NextResponse.json({
        passed,
        anti_cheat_verified: true,
        completion_percent: Math.min(
          100,
          Math.max(0, Math.round(Number(parsed?.completion_percent ?? (passed ? 100 : 40))))
        ),
        score,
        checklist,
        verdictShort:
          String(parsed?.verdictShort || "").trim() ||
          (passed ? "Trả bài miệng đạt chuẩn!" : "Chưa nắm chắc bài, ôn lại 3 phút."),
        feedback: String(parsed?.feedback || parsed?.verdictShort || ""),
        source: "gemini-vision",
      } satisfies VerifyApiResponse);
    }

    // ---------- MODE 2: PHOTO (SINGLE OR BEFORE & AFTER) + RUBRIC ----------
    const imageBase64Raw: string =
      typeof body?.imageBase64 === "string" ? body.imageBase64 : "";
    const mimeType: string =
      typeof body?.mimeType === "string" && body.mimeType.startsWith("image/")
        ? body.mimeType
        : "image/jpeg";
    const beforeImageRaw: string =
      typeof body?.beforeImageBase64 === "string" ? body.beforeImageBase64 : "";
    const beforeMimeType: string =
      typeof body?.beforeMimeType === "string" && body.beforeMimeType.startsWith("image/")
        ? body.beforeMimeType
        : "image/jpeg";

    const cleanedAfter = imageBase64Raw.includes(",")
      ? imageBase64Raw.split(",")[1]
      : imageBase64Raw;
    const cleanedBefore = beforeImageRaw.includes(",")
      ? beforeImageRaw.split(",")[1]
      : beforeImageRaw;

    const hasAfter = Boolean(cleanedAfter && cleanedAfter.length > 50);
    const hasBefore = Boolean(cleanedBefore && cleanedBefore.length > 50);

    if (!hasAfter) {
      return NextResponse.json(
        {
          passed: false,
          anti_cheat_verified: false,
          completion_percent: 0,
          score: 0,
          feedback: "Thiếu ảnh minh chứng hợp lệ.",
          verdictShort: "Chưa có ảnh minh chứng để chấm.",
          checklist: buildDefaultChecklist(false, rubric, hasBefore, false),
          source: "smart-fallback",
        } satisfies VerifyApiResponse,
        { status: 400 }
      );
    }

    if (rubric?.requireBeforeAfter && !hasBefore) {
      return NextResponse.json(
        {
          passed: false,
          anti_cheat_verified: false,
          completion_percent: 0,
          score: 0,
          feedback: "Giao ước yêu cầu đủ cả Ảnh Trước và Ảnh Sau khi làm.",
          verdictShort: "Thiếu Ảnh Trước khi làm để đối chiếu.",
          checklist: buildDefaultChecklist(false, rubric, false, false),
          source: "smart-fallback",
        } satisfies VerifyApiResponse,
        { status: 400 }
      );
    }

    if (!keyDecision.allowed || !keyDecision.apiKey) {
      return NextResponse.json({
        passed: true,
        anti_cheat_verified: true,
        completion_percent: 95,
        score: 8.5,
        feedback:
          keyDecision.warningMessage ||
          "Đã ghi nhận minh chứng ở chế độ dự phòng (8.5/10).",
        verdictShort: "Đạt chuẩn (chế độ dự phòng 8.5/10).",
        checklist: buildDefaultChecklist(true, rubric, hasBefore, false),
        source: "smart-fallback",
      } satisfies VerifyApiResponse);
    }

    usedKey = keyDecision.apiKey;
    const genAI = new GoogleGenerativeAI(usedKey);
    const model = genAI.getGenerativeModel({
      model: "gemini-2.5-flash",
      generationConfig: {
        responseMimeType: "application/json",
        temperature: 0.25,
      },
    });

    const rawEnv =
      body?.executionEnvironment || rubric?.executionEnvironment || "paper_study";
    const normalizedEnv = rawEnv === "offline" ? "paper_study" : rawEnv;
    const targetUrl = body?.targetUrl || rubric?.targetUrl || "";
    const targetAppName = body?.targetAppName || rubric?.targetAppName || "";
    const locationNote = body?.locationNote || rubric?.locationNote || "";
    const antiCheatCfg = body?.antiCheatConfig || rubric?.antiCheatConfig || {};
    const qualityCriteriaList: string[] = Array.isArray(body?.qualityCriteria)
      ? body.qualityCriteria
      : Array.isArray(rubric?.qualityCriteria)
      ? rubric.qualityCriteria
      : [];

    const envContextDesc: Record<string, string> = {
      thamie_ecosystem: `Hệ sinh thái Thamie (${targetAppName || "App Thamie"})`,
      web_url: `Học/làm trên Trang Web (${targetUrl || "Web mục tiêu"}) — TUYỆT ĐỐI KHÔNG yêu cầu viết tay giấy bút.`,
      external_app: `Học/làm trên App ngoài (${targetAppName || "App"}) — chấm theo ảnh chụp màn hình tiến độ/XP/thời gian trên app, KHÔNG yêu cầu viết tay.`,
      paper_study: `Học trên giấy / sách vở${locationNote ? ` (${locationNote})` : ""} — kiểm tra bài làm trên giấy/sách.`,
      physical_activity: `Vận động / Đời thực${locationNote ? ` (${locationNote})` : ""} — chấm theo hoạt động thể chất/không gian thực tế, TUYỆT ĐỐI KHÔNG yêu cầu chữ viết tay.`,
    };

    const prompt = `Bạn là Trọng tài AI công tâm của Thamie Kỷ Luật. Chấm ảnh minh chứng đối chiếu CHẶT CHẼ với ngữ cảnh hoạt động & bảng tiêu chí Rubric đã niêm phong:
- Mục tiêu: "${taskTitle}"
- Môi trường thực hiện: ${envContextDesc[normalizedEnv] || normalizedEnv}
${checkpointLabel ? `- Chặng đang nộp: "${checkpointLabel}"` : ""}
- Tiêu chí tổng quát: "${targetCriteria || "Hoàn thành đúng nhiệm vụ"}"
- Tiêu chuẩn chất lượng bắt buộc: ${qualityCriteriaList.length ? qualityCriteriaList.join("; ") : "Hoàn thành đúng mục tiêu"}
- Cấu hình chống gian lận: ${JSON.stringify(antiCheatCfg)}
- Bảng Rubric chi tiết: ${JSON.stringify(rubric || {})}
- Chống gian lận (Anti-Cheat): "${antiCheatChallenge || "Kiểm tra tính chân thực của ảnh"}"
- Có gửi kèm Ảnh Trước & Ảnh Sau: ${hasBefore ? "CÓ (Ảnh 1 là TRƯỚC khi làm, Ảnh 2 là SAU khi làm — bắt buộc đối chiếu sự thay đổi thực tế!)" : "KHÔNG (Chỉ có 1 ảnh kết quả)"}
- Giọng điệu: ${PERSONA_STYLE[persona]}

BẮT BUỘC trả về JSON đúng cấu trúc:
{
  "passed": true hoặc false,
  "anti_cheat_verified": true hoặc false,
  "completion_percent": số nguyên 0 đến 100,
  "score": số thực 0.0 đến 10.0,
  "checklist": [
    { "criterion": "Định lượng / Khối lượng", "met": true/false, "note": "ngắn gọn < 10 từ" },
    { "criterion": "Chất lượng theo Rubric", "met": true/false, "note": "ngắn gọn < 10 từ" },
    { "criterion": "Chống gian lận / Trước-Sau", "met": true/false, "note": "ngắn gọn < 10 từ" }
  ],
  "verdictShort": "1 câu kết luận sắc gọn dưới 15 từ",
  "feedback": "Nhận xét chi tiết ngắn gọn"
}`;

    const parts: Array<string | { inlineData: { data: string; mimeType: string } }> = [
      prompt,
    ];
    if (hasBefore) {
      parts.push({ inlineData: { data: cleanedBefore, mimeType: beforeMimeType } });
    }
    parts.push({ inlineData: { data: cleanedAfter, mimeType } });

    const result = await model.generateContent(parts);
    const parsed = JSON.parse(result.response.text());

    const antiCheatVerified = Boolean(parsed?.anti_cheat_verified ?? true);
    const completionPercent = Math.min(
      100,
      Math.max(0, Math.round(Number(parsed?.completion_percent ?? 0)))
    );
    const score = Math.min(
      10,
      Math.max(0, Number(Number(parsed?.score ?? 0).toFixed(1)))
    );
    const minReqScore = rubric?.minAiScore ?? 7.0;
    const passed =
      Boolean(parsed?.passed) && antiCheatVerified && score >= minReqScore;

    const checklist: RubricChecklistItem[] =
      Array.isArray(parsed?.checklist) && parsed.checklist.length > 0
        ? parsed.checklist.map((c: Partial<RubricChecklistItem>) => ({
            criterion: String(c.criterion || "Tiêu chí"),
            met: Boolean(c.met),
            note: String(c.note || ""),
          }))
        : buildDefaultChecklist(passed, rubric, hasBefore, false);

    const verdictShort =
      String(parsed?.verdictShort || "").trim() ||
      (passed
        ? `Đạt ${score}/10 — Mở khóa phần thưởng!`
        : "Chưa đạt đủ tiêu chí Rubric, hãy bổ sung.");

    return NextResponse.json({
      passed,
      anti_cheat_verified: antiCheatVerified,
      completion_percent: completionPercent,
      score,
      checklist,
      verdictShort,
      feedback: String(parsed?.feedback || verdictShort),
      source: "gemini-vision",
    } satisfies VerifyApiResponse);
  } catch (err) {
    return NextResponse.json({
      passed: false,
      anti_cheat_verified: false,
      completion_percent: 0,
      score: 0,
      feedback: formatGeminiErrorVi(err, usedKey),
      verdictShort: "Lỗi kết nối AI Trọng tài, hãy thử nộp lại.",
      checklist: buildDefaultChecklist(false, rubric, false, false),
      source: "smart-fallback",
    } satisfies VerifyApiResponse);
  }
}
