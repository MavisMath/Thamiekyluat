import { NextRequest, NextResponse } from "next/server";
import { GoogleGenerativeAI } from "@google/generative-ai";
import {
  formatGeminiErrorVi,
  resolveHybridGeminiKey,
} from "@/lib/ai-guard";
import { ModeratorPersona } from "@/types/discipline";

export interface LiveCoachResponse {
  is_active: boolean;
  posture_feedback: string;
  source: "gemini-vision" | "smart-fallback";
}

const PERSONA_LIVE_STYLE: Record<ModeratorPersona, string> = {
  STRICT_MAVIS:
    "Giọng điệu Mavis Nghiêm Khắc (kiểu mẹ giám thị nghiêm túc, ngắn gọn, thẳng thắn, ra lệnh rõ ràng).",
  FUNNY_COACH:
    "Giọng điệu Huấn Luyện Viên Hài Hước (năng lượng phòng gym cực cháy, động viên vui nhộn, cà khịa nhẹ).",
  GENTLE_THAMIE:
    "Giọng điệu Thamie Nhẹ Nhàng Động Viên (ấm áp, dịu dàng, truyền cảm hứng tập trung).",
};

function buildFallbackLiveCoach(
  mode: "camera" | "screen",
  persona: ModeratorPersona
): LiveCoachResponse {
  const cameraLines: Record<ModeratorPersona, string[]> = {
    STRICT_MAVIS: [
      "Giữ thẳng lưng lên, tập trung đúng nhịp đi nào!",
      "Nâng cao tay giữ thế chắc vào, không được thả lỏng!",
      "Động tác ổn rồi, giữ đều tốc độ đừng đứng nghỉ!",
    ],
    FUNNY_COACH: [
      "Cháy lên chiến thần ơi! Giữ thẳng lưng, nhịp thở đều nào!",
      "Động tác đẹp đấy! Nâng cao tay thêm chút nữa là 10 điểm!",
      "Đừng bỏ cuộc nhé, sắp mở khóa Két Sắt tới nơi rồi!",
    ],
    GENTLE_THAMIE: [
      "Bạn đang làm rất tốt! Nhớ giữ thẳng lưng và hít thở đều nhé.",
      "Cố lên bạn ơi, giữ tư thế thật vững và đều nhịp nha!",
      "Tuyệt vời lắm, mình tiếp tục duy trì năng lượng này nhé!",
    ],
  };

  const screenLines: Record<ModeratorPersona, string[]> = {
    STRICT_MAVIS: [
      "Đang học tốt đấy, tuyệt đối không mở tab giải trí nhé!",
      "Tập trung làm nốt phần đang dở, Mavis vẫn đang canh màn hình!",
    ],
    FUNNY_COACH: [
      "Màn hình học chuẩn chỉnh! Tiếp tục cày điểm nào chiến thần!",
      "Không thấy Facebook đâu cả, 10 điểm kỷ luật luôn!",
    ],
    GENTLE_THAMIE: [
      "Bạn đang tập trung học rất ngoan! Tiếp tục phát huy nhé.",
      "Thamie thấy bạn đang học chăm chỉ lắm, cố gắng thêm chút nữa nha!",
    ],
  };

  const pool = mode === "screen" ? screenLines[persona] : cameraLines[persona];
  const feedback = pool[Math.floor(Math.random() * pool.length)];

  return {
    is_active: true,
    posture_feedback: feedback,
    source: "smart-fallback",
  };
}

export async function POST(request: NextRequest) {
  let mode: "camera" | "screen" = "camera";
  let persona: ModeratorPersona = "GENTLE_THAMIE";
  let usedKey: string | null = null;

  try {
    const body = await request.json();
    mode = body?.mode === "screen" ? "screen" : "camera";
    persona =
      body?.persona && body.persona in PERSONA_LIVE_STYLE
        ? body.persona
        : "GENTLE_THAMIE";
    const taskTitle =
      typeof body?.taskTitle === "string" && body.taskTitle.trim()
        ? body.taskTitle.trim()
        : "Tập luyện / Học tập kỷ luật";
    const mimeType =
      typeof body?.mimeType === "string" && body.mimeType.startsWith("image/")
        ? body.mimeType
        : "image/jpeg";
    const clientApiKey =
      typeof body?.apiKey === "string" ? body.apiKey.trim() : "";

    const rawFrames: string[] = Array.isArray(body?.frames)
      ? body.frames.filter((f: unknown): f is string => typeof f === "string" && f.length > 50)
      : [];

    if (rawFrames.length === 0) {
      return NextResponse.json(
        {
          is_active: false,
          posture_feedback: "Không nhận được khung hình nào từ camera/màn hình!",
          source: "smart-fallback",
        } satisfies LiveCoachResponse,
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
      return NextResponse.json(buildFallbackLiveCoach(mode, persona));
    }

    usedKey = keyDecision.apiKey;
    const genAI = new GoogleGenerativeAI(usedKey);
    const model = genAI.getGenerativeModel({
      model: "gemini-2.5-flash",
      generationConfig: {
        responseMimeType: "application/json",
        temperature: 0.4,
      },
    });

    const imageParts = rawFrames.slice(0, 2).map((frame) => ({
      inlineData: {
        data: frame.includes(",") ? frame.split(",")[1] : frame,
        mimeType,
      },
    }));

    const prompt =
      mode === "screen"
        ? `Bạn là Giám thị AI của Thamie Kỷ Luật đang giám sát MÀN HÌNH HỌC TẬP của người dùng.
Nhiệm vụ mục tiêu: "${taskTitle}".
Giọng điệu bắt buộc: ${PERSONA_LIVE_STYLE[persona]}

Hãy kiểm tra ảnh chụp màn hình:
1. is_active (true/false): Màn hình có đang học/làm đúng mục tiêu (Thamie Study, MathBoard, tài liệu, bài giảng, code, vở bài tập...) không? Nếu phát hiện mở YouTube giải trí, Facebook, TikTok, Messenger tán gẫu, Game hoặc trang giải trí -> BẮT BUỘC trả về false!
2. posture_feedback (tiếng Việt, NGẮN GỌN DƯỚI 20 TỪ, đúng giọng điệu đã chọn): Khen tập trung nếu true, hoặc nhắc ngay tắt tab giải trí quay lại học nếu false.

BẮT BUỘC trả về JSON hợp lệ:
{
  "is_active": true hoặc false,
  "posture_feedback": "Câu nhận xét ngắn dưới 20 từ"
}`
        : `Bạn là Giám thị AI & Huấn luyện viên trực tiếp của Thamie Kỷ Luật.
Đây là ${imageParts.length} khung hình chụp cách nhau 1.5 giây từ Camera Live để bạn thấy rõ chuyển động thật (không phải ảnh tĩnh).
Nhiệm vụ mục tiêu: "${taskTitle}".
Giọng điệu bắt buộc: ${PERSONA_LIVE_STYLE[persona]}

Hãy phân tích kỹ 2 việc:
1. is_active (true/false): Người dùng có đang thực sự có mặt trong khung hình và thực hiện đúng nhiệm vụ (tập võ, tập thể dục, yoga, hoặc ngồi học bài nghiêm túc) không? Nếu người dùng biến mất khỏi khung hình, ngồi nghỉ bấm điện thoại, nằm dài hoặc không có chuyển động tập luyện khi nhiệm vụ là vận động -> BẮT BUỘC trả về false!
2. posture_feedback (tiếng Việt, NGẮN GỌN DƯỚI 20 TỪ để đọc to qua loa, đúng giọng điệu đã chọn): Khen ngắn hoặc NHẮC SỬA LỖI TƯ THẾ CỤ THỂ (VD: "Nâng cao tay che mặt lên, đòn đá hơi thấp rồi!", "Giữ thẳng lưng nhé!", "Quay lại khung hình tập tiếp nào!").

BẮT BUỘC trả về JSON hợp lệ:
{
  "is_active": true hoặc false,
  "posture_feedback": "Câu nhận xét hoặc sửa tư thế ngắn dưới 20 từ"
}`;

    const result = await model.generateContent([prompt, ...imageParts]);
    const parsed = JSON.parse(result.response.text());

    const isActive = Boolean(parsed?.is_active);
    const feedback =
      typeof parsed?.posture_feedback === "string" &&
      parsed.posture_feedback.trim()
        ? parsed.posture_feedback.trim()
        : isActive
        ? "Đang làm rất tốt, tiếp tục giữ vững phong độ nhé!"
        : "Quay lại khung hình và tiếp tục nhiệm vụ ngay nào!";

    return NextResponse.json({
      is_active: isActive,
      posture_feedback: feedback,
      source: "gemini-vision",
    } satisfies LiveCoachResponse);
  } catch (err) {
    const fb = buildFallbackLiveCoach(mode, persona);
    return NextResponse.json({
      ...fb,
      posture_feedback:
        formatGeminiErrorVi(err, usedKey).length < 90
          ? formatGeminiErrorVi(err, usedKey)
          : fb.posture_feedback,
    });
  }
}
