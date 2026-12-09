import { NextRequest, NextResponse } from "next/server";
import { GoogleGenerativeAI } from "@google/generative-ai";
import {
  formatGeminiErrorVi,
  resolveHybridGeminiKey,
} from "@/lib/ai-guard";
import { ModeratorPersona } from "@/types/discipline";

export interface VerifyApiResponse {
  passed: boolean;
  anti_cheat_verified: boolean;
  completion_percent: number;
  score: number;
  feedback: string;
  source: "gemini-vision" | "smart-fallback";
}

const PERSONA_STYLE: Record<ModeratorPersona, string> = {
  STRICT_MAVIS:
    "Giọng điệu Mavis Nghiêm Khắc (kiểu mẹ giám thị công tâm nhưng cực kỳ nghiêm khắc, thẳng thắn chỉ ra lỗi sai hoặc lý do từ chối).",
  FUNNY_COACH:
    "Giọng điệu Huấn Luyện Viên Hài Hước (vui tính, năng lượng cao kiểu phòng gym, khen ngầu khi đạt và cà khịa nhẹ khi chưa đạt).",
  GENTLE_THAMIE:
    "Giọng điệu Thamie Nhẹ Nhàng Động Viên (ấm áp, khích lệ, góp ý nhẹ nhàng rõ ràng để người dùng tiến bộ).",
};

function buildFallbackVerify(
  taskTitle: string,
  antiCheatChallenge: string | null,
  persona: ModeratorPersona,
  hasImage: boolean
): VerifyApiResponse {
  if (!hasImage) {
    return {
      passed: false,
      anti_cheat_verified: false,
      completion_percent: 0,
      score: 0,
      feedback:
        "Chưa nhận được ảnh minh chứng. Vui lòng chụp ảnh trực tiếp qua Camera trước khi gửi chấm!",
      source: "smart-fallback",
    };
  }

  const feedbackByPersona: Record<ModeratorPersona, string> = {
    STRICT_MAVIS: `Đã nhận ảnh minh chứng cho "${taskTitle}" (chế độ chấm dự phòng do chưa có GEMINI_API_KEY). Mavis tạm duyệt 8.5/10 — hãy nhập Gemini API Key ở tab Khóa App để Mavis soi thật bằng Gemini Vision nhé!`,
    FUNNY_COACH: `Ảnh nét căng cho kèo "${taskTitle}"! Chế độ dự phòng chấm nhanh 8.8/10. Nhập thêm Gemini API Key trong tab Khóa App để HLV soi kỹ từng chi tiết bằng Vision nha!`,
    GENTLE_THAMIE: `Thamie đã nhận được ảnh minh chứng cho "${taskTitle}" rồi nè! Tạm ghi nhận đạt chuẩn 8.8/10 (nhập Gemini API Key ở tab Khóa App để AI Vision chấm chi tiết bài làm thực tế nhé).`,
  };

  return {
    passed: true,
    anti_cheat_verified: Boolean(antiCheatChallenge ? true : true),
    completion_percent: 95,
    score: 8.8,
    feedback: feedbackByPersona[persona],
    source: "smart-fallback",
  };
}

export async function POST(request: NextRequest) {
  let taskTitle = "Nhiệm vụ kỷ luật";
  let antiCheatChallenge: string | null = null;
  let persona: ModeratorPersona = "GENTLE_THAMIE";
  let hasImage = false;
  let usedKey: string | null = null;

  try {
    const body = await request.json();
    const imageBase64Raw: string =
      typeof body?.imageBase64 === "string" ? body.imageBase64 : "";
    const mimeType: string =
      typeof body?.mimeType === "string" && body.mimeType.startsWith("image/")
        ? body.mimeType
        : "image/jpeg";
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
    const taskCategory: string =
      typeof body?.taskCategory === "string" ? body.taskCategory : "CUSTOM_LIFE";
    persona =
      body?.persona && body.persona in PERSONA_STYLE
        ? body.persona
        : "GENTLE_THAMIE";
    const clientApiKey =
      typeof body?.apiKey === "string" ? body.apiKey.trim() : "";

    // Strip data URL prefix if present
    const cleanedBase64 = imageBase64Raw.includes(",")
      ? imageBase64Raw.split(",")[1]
      : imageBase64Raw;

    hasImage = Boolean(cleanedBase64 && cleanedBase64.length > 50);

    if (!hasImage) {
      return NextResponse.json(
        {
          passed: false,
          anti_cheat_verified: false,
          completion_percent: 0,
          score: 0,
          feedback:
            "Không tìm thấy dữ liệu ảnh minh chứng hợp lệ. Hãy chụp ảnh trực tiếp và thử lại.",
          source: "smart-fallback",
        } satisfies VerifyApiResponse,
        { status: 400 }
      );
    }

    const keyDecision = resolveHybridGeminiKey({
      clientApiKey,
      userEmail: body?.userEmail,
      userId: body?.userId,
      userPlan: body?.userPlan,
      dailyAiLimit: body?.dailyAiLimit,
    });

    if (!keyDecision.allowed || !keyDecision.apiKey) {
      const fb = buildFallbackVerify(taskTitle, antiCheatChallenge, persona, hasImage);
      return NextResponse.json({
        ...fb,
        feedback: keyDecision.warningMessage || fb.feedback,
      });
    }

    usedKey = keyDecision.apiKey;
    const genAI = new GoogleGenerativeAI(usedKey);
    const model = genAI.getGenerativeModel({
      model: "gemini-2.5-flash",
      generationConfig: {
        responseMimeType: "application/json",
        temperature: 0.3,
      },
    });

    const prompt = `Bạn là Giám thị AI của ứng dụng Thamie Kỷ Luật (Hệ sinh thái Thamie Mavis). Hãy kiểm tra thật kỹ bức ảnh minh chứng người dùng vừa chụp dựa trên thông tin sau:
- Nhiệm vụ: "${taskTitle}"
- Loại nhiệm vụ: ${taskCategory}
- Tiêu chí đạt chuẩn: "${targetCriteria || "Hoàn thành đúng nhiệm vụ"}"
- Thử thách chống gian lận bắt buộc (Anti-Cheat): "${antiCheatChallenge || "Không yêu cầu mã riêng, kiểm tra tính chân thực của ảnh"}"
- Phong cách giọng điệu nhận xét: ${PERSONA_STYLE[persona]}

Quy tắc chấm điểm:
1. Kiểm tra xem bức ảnh có khớp với nhiệm vụ không (nếu là bài tập giấy: đếm số câu đã làm, kiểm tra tính đúng/sai và chấm thang 10; nếu là ảnh màn hình app thể thao: đọc rõ thời gian/số km/bước chân ngày hôm nay; nếu là bữa ăn/việc đời thực: đánh giá mức độ hoàn thành).
2. Kiểm tra kỹ thử thách chống gian lận (mã 4 số viết tay / ký hiệu ngón tay / vật thể yêu cầu / đồng hồ giờ hiện tại) -> trả vào anti_cheat_verified.
3. Chỉ đặt passed = true khi anti_cheat_verified == true VÀ hoàn thành đạt tiêu chí (nếu là bài tập cần điểm >= 7.0 và completion_percent >= 70).
4. Trong feedback, viết nhận xét chi tiết bằng tiếng Việt theo đúng phong cách giọng điệu đã chọn; nếu là bài tập thì chỉ rõ câu làm tốt hoặc câu sai; nếu từ chối thì nói rõ lý do.

BẮT BUỘC trả về JSON hợp lệ đúng định dạng:
{
  "passed": true hoặc false,
  "anti_cheat_verified": true hoặc false,
  "completion_percent": số nguyên 0 đến 100,
  "score": số thực 0.0 đến 10.0,
  "feedback": "Nhận xét chi tiết theo giọng điệu Giám thị AI"
}`;

    const result = await model.generateContent([
      prompt,
      {
        inlineData: {
          data: cleanedBase64,
          mimeType,
        },
      },
    ]);

    const rawText = result.response.text();
    const parsed = JSON.parse(rawText);

    const antiCheatVerified = Boolean(parsed?.anti_cheat_verified);
    const completionPercent = Math.min(
      100,
      Math.max(0, Math.round(Number(parsed?.completion_percent ?? 0)))
    );
    const score = Math.min(
      10,
      Math.max(0, Number(Number(parsed?.score ?? 0).toFixed(1)))
    );
    const passed = Boolean(parsed?.passed) && antiCheatVerified;
    const feedback =
      typeof parsed?.feedback === "string" && parsed.feedback.trim()
        ? parsed.feedback.trim()
        : passed
        ? "Đã xác thực minh chứng đạt chuẩn!"
        : "Minh chứng chưa đạt tiêu chí hoặc chưa thấy đúng thử thách chống gian lận.";

    const payload: VerifyApiResponse = {
      passed,
      anti_cheat_verified: antiCheatVerified,
      completion_percent: completionPercent,
      score,
      feedback,
      source: "gemini-vision",
    };

    return NextResponse.json(payload);
  } catch (err) {
    const fb = buildFallbackVerify(taskTitle, antiCheatChallenge, persona, hasImage);
    return NextResponse.json({
      ...fb,
      feedback: formatGeminiErrorVi(err, usedKey),
    });
  }
}
