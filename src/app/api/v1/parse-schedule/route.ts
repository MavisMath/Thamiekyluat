import { NextRequest, NextResponse } from "next/server";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { formatGeminiErrorVi, resolveHybridGeminiKey } from "@/lib/ai-guard";
import {
  buildAutoCheckpoints,
  detectCategoryFromTitle,
  getVietnamDayOfWeek,
  isTitleVague,
  suggestQuantitiesForTitle,
  type ParsedScheduleTask,
} from "@/lib/schedule-utils";

interface ParseScheduleRequestBody {
  text?: string;
  imageBase64?: string;
  imageMimeType?: string;
  fileBase64?: string;
  fileMimeType?: string;
  apiKey?: string;
  userEmail?: string;
  userId?: string;
}

function parseMinutesDiff(start: string, end: string): number {
  const [sh, sm] = start.split(":").map(Number);
  const [eh, em] = end.split(":").map(Number);
  if ([sh, sm, eh, em].some((n) => Number.isNaN(n))) return 60;
  const diff = eh * 60 + em - (sh * 60 + sm);
  return diff > 0 ? diff : 60;
}

function parseScheduleLocally(text: string): ParsedScheduleTask[] {
  const todayDow = getVietnamDayOfWeek();
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length >= 3);

  const results: ParsedScheduleTask[] = [];
  let currentDow = todayDow;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    // Detect day headers like "Thứ 2", "T3", "Chủ nhật"
    const dowMatch = line.match(/(?:thứ\s*([2-7])|t([2-7])\b|chủ\s*nhật|cn\b)/i);
    if (dowMatch) {
      const digit = dowMatch[1] || dowMatch[2];
      if (digit) {
        currentDow = Number(digit) - 1; // T2 -> 1 ... T7 -> 6
      } else {
        currentDow = 0; // CN
      }
      // If line is ONLY a day header, skip creating a task for it
      if (line.length <= 12) continue;
    }

    const timeMatch = line.match(
      /(\d{1,2})[:h](\d{2})?\s*[-–tođến]+\s*(\d{1,2})[:h](\d{2})?/i
    );
    const startTime = timeMatch
      ? `${String(Number(timeMatch[1])).padStart(2, "0")}:${timeMatch[2] || "00"}`
      : "19:00";
    const endTime = timeMatch
      ? `${String(Number(timeMatch[3])).padStart(2, "0")}:${timeMatch[4] || "00"}`
      : "20:00";

    const cleanedTitle = line
      .replace(/(\d{1,2})[:h](\d{2})?\s*[-–tođến]+\s*(\d{1,2})[:h](\d{2})?/gi, "")
      .replace(/^[-•*:.\s]+/, "")
      .trim();

    if (!cleanedTitle) continue;

    const durationMinutes = parseMinutesDiff(startTime, endTime);
    const vague = isTitleVague(cleanedTitle);
    const category = detectCategoryFromTitle(cleanedTitle);
    const method =
      category === "fitness"
        ? "focus_camera"
        : category === "reading"
        ? "oral_quiz"
        : "live_photo";

    results.push({
      id: `draft-${Date.now()}-${i}`,
      title: cleanedTitle,
      dayOfWeek: currentDow,
      startTime,
      endTime,
      durationMinutes,
      isVague: vague,
      suggestedQuantities: suggestQuantitiesForTitle(cleanedTitle),
      suggestedCategory: category,
      suggestedMethod: method,
      suggestedCheckpoints: buildAutoCheckpoints(
        cleanedTitle,
        startTime,
        durationMinutes
      ),
    });
  }

  return results;
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as ParseScheduleRequestBody;
    const text = (body.text || "").trim();
    const imageBase64 = body.imageBase64 || "";
    const fileBase64 = body.fileBase64 || "";

    if (!text && !imageBase64 && !fileBase64) {
      return NextResponse.json(
        { error: "Vui lòng tải ảnh, file PDF/TXT hoặc dán nội dung lịch trình." },
        { status: 400 }
      );
    }

    const keyResolution = resolveHybridGeminiKey({
      clientApiKey: body.apiKey,
      userEmail: body.userEmail,
      userId: body.userId,
    });

    if (!keyResolution.apiKey) {
      if (text) {
        const tasks = parseScheduleLocally(text);
        return NextResponse.json({
          tasks,
          source: "smart-fallback",
          warning: keyResolution.warningMessage,
        });
      }
      return NextResponse.json(
        {
          error:
            keyResolution.warningMessage ||
            "Cần cấu hình GEMINI_API_KEY để đọc ảnh/PDF thời khóa biểu.",
        },
        { status: 400 }
      );
    }

    const todayDow = getVietnamDayOfWeek();
    const prompt = `Bạn là AI phân tích thời khóa biểu của ứng dụng kỷ luật Thamie Kỷ Luật.
Hãy trích xuất TẤT CẢ các đầu việc / lịch học / lịch tập từ dữ liệu người dùng cung cấp thành JSON thuần (KHÔNG dùng markdown \`\`\`json) theo đúng schema sau:
{
  "tasks": [
    {
      "title": "Tên công việc ngắn gọn bằng tiếng Việt",
      "dayOfWeek": 1,
      "startTime": "14:00",
      "endTime": "18:00",
      "durationMinutes": 240,
      "isVague": true,
      "suggestedQuantities": ["Làm 1 Full Test", "Viết 2 bài Essay", "Học 50 từ + Trả bài miệng"],
      "suggestedCategory": "homework",
      "suggestedMethod": "live_photo",
      "suggestedCheckpoints": [
        { "time": "16:00", "deliverable": "Xong 50% khối lượng" },
        { "time": "18:00", "deliverable": "Hoàn thành 100%" }
      ]
    }
  ]
}

QUY TẮC BẮT BUỘC:
- dayOfWeek: 0=Chủ nhật, 1=Thứ 2, 2=Thứ 3, 3=Thứ 4, 4=Thứ 5, 5=Thứ 6, 6=Thứ 7, -1=Mỗi ngày. Nếu lịch không ghi rõ thứ nào, đặt dayOfWeek = ${todayDow}.
- isVague = true nếu tên việc chung chung, thiếu định lượng đo được (VD: "Học IELTS 4 tiếng", "Ôn bài", "Làm bài tập", "Đọc sách"). Nếu đã có con số đầu ra cụ thể (VD: "Giải 15 câu Toán", "Chạy 5km") thì isVague = false.
- suggestedQuantities: Luôn trả về đúng 3 chip đầu ra cụ thể ngắn gọn (mỗi chip dưới 8 từ) phù hợp với môn/việc đó.
- suggestedCategory: chỉ chọn 1 trong ["homework", "reading", "writing", "fitness"].
- suggestedMethod: chỉ chọn 1 trong ["live_photo", "oral_quiz", "focus_camera", "external_app"].
- suggestedCheckpoints: Nếu durationMinutes > 60 thì chia thành 2–4 chặng hợp lý; ngược lại trả mảng rỗng [].
${text ? `\nNội dung lịch người dùng dán:\n"""\n${text}\n"""` : ""}`;

    const genAI = new GoogleGenerativeAI(keyResolution.apiKey);
    const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });

    const parts: Array<
      string | { inlineData: { data: string; mimeType: string } }
    > = [prompt];

    if (imageBase64) {
      const cleanBase64 = imageBase64.includes(",")
        ? imageBase64.split(",")[1]
        : imageBase64;
      parts.push({
        inlineData: {
          data: cleanBase64,
          mimeType: body.imageMimeType || "image/jpeg",
        },
      });
    } else if (fileBase64) {
      const cleanBase64 = fileBase64.includes(",")
        ? fileBase64.split(",")[1]
        : fileBase64;
      parts.push({
        inlineData: {
          data: cleanBase64,
          mimeType: body.fileMimeType || "application/pdf",
        },
      });
    }

    const result = await model.generateContent(parts);
    const raw = result.response.text().trim();
    const jsonText = raw
      .replace(/^```json\s*/i, "")
      .replace(/^```\s*/i, "")
      .replace(/\s*```$/, "")
      .trim();

    const parsed = JSON.parse(jsonText) as {
      tasks?: Array<Partial<ParsedScheduleTask>>;
    };

    const normalized: ParsedScheduleTask[] = (parsed.tasks || [])
      .filter((t) => t && typeof t.title === "string" && t.title.trim())
      .map((t, idx) => {
        const title = t.title!.trim();
        const startTime = t.startTime || "19:00";
        const endTime = t.endTime || "20:00";
        const durationMinutes =
          typeof t.durationMinutes === "number" && t.durationMinutes > 0
            ? Math.round(t.durationMinutes)
            : parseMinutesDiff(startTime, endTime);
        const vague =
          typeof t.isVague === "boolean" ? t.isVague : isTitleVague(title);
        const category =
          t.suggestedCategory === "homework" ||
          t.suggestedCategory === "reading" ||
          t.suggestedCategory === "writing" ||
          t.suggestedCategory === "fitness"
            ? t.suggestedCategory
            : detectCategoryFromTitle(title);
        const method =
          t.suggestedMethod === "live_photo" ||
          t.suggestedMethod === "oral_quiz" ||
          t.suggestedMethod === "focus_camera" ||
          t.suggestedMethod === "external_app"
            ? t.suggestedMethod
            : "live_photo";
        const checkpoints =
          Array.isArray(t.suggestedCheckpoints) && t.suggestedCheckpoints.length > 0
            ? t.suggestedCheckpoints.map((cp, cIdx) => ({
                id: `cp-${Date.now()}-${idx}-${cIdx}`,
                time: cp.time || endTime,
                deliverable: cp.deliverable || `Chặng ${cIdx + 1}`,
              }))
            : buildAutoCheckpoints(title, startTime, durationMinutes);

        return {
          id: `draft-${Date.now()}-${idx}`,
          title,
          dayOfWeek:
            typeof t.dayOfWeek === "number" ? t.dayOfWeek : todayDow,
          startTime,
          endTime,
          durationMinutes,
          isVague: vague,
          suggestedQuantities:
            Array.isArray(t.suggestedQuantities) && t.suggestedQuantities.length > 0
              ? t.suggestedQuantities.slice(0, 3)
              : suggestQuantitiesForTitle(title),
          suggestedCategory: category,
          suggestedMethod: method,
          suggestedCheckpoints: checkpoints,
        };
      });

    return NextResponse.json({
      tasks: normalized,
      source: "gemini",
    });
  } catch (err) {
    return NextResponse.json(
      { error: formatGeminiErrorVi(err) },
      { status: 500 }
    );
  }
}
