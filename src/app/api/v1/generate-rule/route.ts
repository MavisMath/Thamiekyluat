import { NextRequest, NextResponse } from "next/server";
import { GoogleGenerativeAI } from "@google/generative-ai";
import {
  formatGeminiErrorVi,
  resolveHybridGeminiKey,
} from "@/lib/ai-guard";
import {
  GeneratedRuleResponse,
  ModeratorPersona,
  TaskCategory,
  VerifierType,
} from "@/types/discipline";

const VALID_CATEGORIES: TaskCategory[] = [
  "HEALTH_WORKOUT",
  "HOMEWORK_PAPER",
  "WEB_STUDY",
  "SLEEP_HABIT",
  "NUTRITION_HABIT",
  "CUSTOM_LIFE",
];

const VALID_VERIFIERS: VerifierType[] = [
  "HEALTH_SYNC",
  "LIVE_PHOTO",
  "HOMEWORK_GRADE",
  "STUDY_QUIZ",
];

const PERSONA_PROMPT_HINTS: Record<ModeratorPersona, string> = {
  STRICT_MAVIS:
    "Giọng điệu Mavis Nghiêm Khắc (kiểu mẹ giám thị nghiêm túc, ngắn gọn, thẳng thắn, không nhân nhượng).",
  FUNNY_COACH:
    "Giọng điệu Huấn Luyện Viên Hài Hước (vui vẻ, nhiệt huyết kiểu phòng gym, khích lệ pha chút cà khịa duyên dáng).",
  GENTLE_THAMIE:
    "Giọng điệu Thamie Nhẹ Nhàng Động Viên (ấm áp, dịu dàng, truyền cảm hứng tích cực).",
};

function randomFourDigitCode(): string {
  return `#${Math.floor(1000 + Math.random() * 9000)}`;
}

function pickRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

/**
 * Bộ phân tích dự phòng thông minh khi chưa cấu hình GEMINI_API_KEY
 * hoặc khi gọi Gemini API gặp lỗi mạng / giới hạn quota.
 */
function buildSmartFallbackRule(
  title: string,
  rewardMinutes: number,
  persona: ModeratorPersona
): GeneratedRuleResponse {
  const lower = title.toLowerCase();
  const code = randomFourDigitCode();

  let taskCategory: TaskCategory = "CUSTOM_LIFE";
  let verifierType: VerifierType = "LIVE_PHOTO";
  let verificationMethod =
    "Chụp ảnh trực tiếp qua Camera Web/App để Giám thị AI kiểm chứng";
  let targetCriteria = `Hoàn thành trọn vẹn mục tiêu "${title}" với minh chứng rõ ràng, không dùng ảnh cũ.`;
  let antiCheatChallenge = pickRandom([
    "Giơ 2 ngón tay chữ V ngay trong khung hình khi chụp ảnh trực tiếp",
    "Đặt 1 cây bút ngang góc khung hình khi chụp ảnh trực tiếp",
    `Viết tay mã ${code} lên giấy note đặt cạnh kết quả khi chụp`,
  ]);

  if (
    /toán|bài tập|vở|đề|văn|lý|hóa|trang|mathboard|toán 9|viết bài|làm bài/.test(
      lower
    )
  ) {
    taskCategory = "HOMEWORK_PAPER";
    verifierType = "HOMEWORK_GRADE";
    verificationMethod =
      "Chụp ảnh trực tiếp trang vở / bài làm để Gemini Vision đếm câu và chấm điểm thang 10";
    targetCriteria = `Trình bày đầy đủ lời giải cho "${title}", đạt tối thiểu 7.0/10 điểm.`;
    antiCheatChallenge = `Viết tay mã ${code} vào góc trên bên phải tờ giấy bài làm trước khi chụp trực tiếp`;
  } else if (
    /chạy bộ|đi bộ|bước chân|tập gym|thể dục|đạp xe|plank|chống đẩy|yoga|workout|cardio|bơi/.test(
      lower
    )
  ) {
    taskCategory = "HEALTH_WORKOUT";
    verifierType = /chạy|đi bộ|bước|đạp xe/.test(lower)
      ? "HEALTH_SYNC"
      : "LIVE_PHOTO";
    verificationMethod =
      verifierType === "HEALTH_SYNC"
        ? "Đồng bộ dữ liệu từ Apple HealthKit / Health Connect (lọc dữ liệu nhập tay) hoặc chụp ảnh đồng hồ tập luyện"
        : "Chụp ảnh trực tiếp sau buổi tập tại khu vực tập luyện";
    targetCriteria = `Hoàn thành đủ thời lượng/chỉ tiêu vận động trong "${title}" trong ngày hôm nay.`;
    antiCheatChallenge =
      verifierType === "HEALTH_SYNC"
        ? "Xác thực dữ liệu sức khỏe tự động (wasUserEntered == false) hoặc giơ ngón tay cái cạnh màn hình kết quả chạy bộ"
        : pickRandom([
            "Giơ ngón tay cái (like) cạnh thảm tập / chai nước khi chụp ảnh trực tiếp",
            "Giơ 2 ngón tay chữ V cạnh đồng hồ hiển thị giờ hiện tại sau khi tập xong",
          ]);
  } else if (
    /tiếng anh|ielts|từ vựng|thamie study|học online|khóa học|đọc sách|nghiên cứu|study|duolingo/.test(
      lower
    )
  ) {
    taskCategory = "WEB_STUDY";
    verifierType = "STUDY_QUIZ";
    verificationMethod =
      "Chụp ảnh màn hình hoàn thành bài học + vượt qua tối thiểu 2/3 câu hỏi trắc nghiệm hiểu bài (30s/câu)";
    targetCriteria = `Hoàn thành phiên học "${title}" và trả lời đúng tối thiểu 2/3 câu hỏi kiểm tra hiểu bài.`;
    antiCheatChallenge = `Chụp màn hình kết quả học trên ứng dụng có hiển thị đồng hồ hiện tại (mã phiên ${code}) + vượt qua 2/3 câu Quiz`;
  } else if (/ngủ|giấc ngủ|lên giường|tắt đèn|22h|23h|chúc bạn ngủ ngon/.test(lower)) {
    taskCategory = "SLEEP_HABIT";
    verifierType = "LIVE_PHOTO";
    verificationMethod =
      "Chụp ảnh trực tiếp không gian phòng ngủ đã sẵn sàng đi ngủ trước giờ cam kết";
    targetCriteria = `Hoàn thành cam kết "${title}", tắt màn hình giải trí và chuẩn bị nghỉ ngơi đúng giờ.`;
    antiCheatChallenge =
      "Chụp ảnh góc giường ngủ đã tắt đèn chính kèm ký hiệu tay chữ V hoặc màn hình app Chúc Bạn Ngủ Ngon";
  } else if (
    /ăn|uống nước|healthy|kiêng|tinh bột|rau|cơm|bữa tối|bữa sáng|bữa trưa|eat clean|salad/.test(
      lower
    )
  ) {
    taskCategory = "NUTRITION_HABIT";
    verifierType = "LIVE_PHOTO";
    verificationMethod =
      "Chụp ảnh trực tiếp bữa ăn / ly nước bằng Camera (chặn tải ảnh từ Thư viện)";
    targetCriteria = `Thực hiện đúng chế độ dinh dưỡng trong "${title}", ưu tiên thực phẩm lành mạnh.`;
    antiCheatChallenge = pickRandom([
      "Giơ 2 ngón tay chữ V ngay cạnh đĩa thức ăn / ly nước khi chụp ảnh trực tiếp",
      "Đặt chiếc thìa hoặc đũa chéo góc cạnh đĩa thức ăn khi chụp ảnh trực tiếp",
    ]);
  }

  const aiNoteByPersona: Record<ModeratorPersona, string> = {
    STRICT_MAVIS: `Đã chốt luật cho "${title}"! Làm đúng tiêu chí và thử thách chống gian lận rồi nộp cho Mavis kiểm tra.`,
    FUNNY_COACH: `Kèo "${title}" đã lên sóng! Xử gọn đẹp thử thách chống gian lận để rinh ngay +${rewardMinutes} phút giải trí nhé chiến thần!`,
    GENTLE_THAMIE: `Thamie đã tạo luật kiểm duyệt dịu dàng cho "${title}". Chúc bạn tập trung thật tốt để mở khóa +${rewardMinutes} phút thưởng nha!`,
  };

  return {
    task_category: taskCategory,
    verifier_type: verifierType,
    verification_method: verificationMethod,
    target_criteria: targetCriteria,
    anti_cheat_challenge: antiCheatChallenge,
    suggested_reward_minutes: rewardMinutes,
    ai_note: aiNoteByPersona[persona],
    source: "smart-fallback",
  };
}

export async function POST(request: NextRequest) {
  let title = "";
  let rewardMinutes = 25;
  let persona: ModeratorPersona = "GENTLE_THAMIE";
  let usedKey: string | null = null;

  try {
    const body = await request.json();
    title = typeof body?.title === "string" ? body.title.trim() : "";
    rewardMinutes =
      typeof body?.rewardMinutes === "number" && body.rewardMinutes > 0
        ? Math.min(180, Math.max(5, Math.round(body.rewardMinutes)))
        : 25;
    persona =
      body?.persona && body.persona in PERSONA_PROMPT_HINTS
        ? body.persona
        : "GENTLE_THAMIE";
    const clientApiKey =
      typeof body?.apiKey === "string" ? body.apiKey.trim() : "";

    if (!title) {
      return NextResponse.json(
        { error: "Vui lòng nhập nội dung mục tiêu kỷ luật." },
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
      const fb = buildSmartFallbackRule(title, rewardMinutes, persona);
      return NextResponse.json(
        {
          ...fb,
          ai_note: keyDecision.warningMessage || fb.ai_note,
        },
        { status: keyDecision.errorStatus === 429 ? 200 : 200 }
      );
    }

    usedKey = keyDecision.apiKey;
    const genAI = new GoogleGenerativeAI(usedKey);
    const model = genAI.getGenerativeModel({
      model: "gemini-2.5-flash",
      generationConfig: {
        responseMimeType: "application/json",
        temperature: 0.7,
      },
    });

    const randomHintCode = randomFourDigitCode();
    const systemPrompt = `Bạn là Người Kiểm Duyệt Kỷ Luật (Discipline Moderator) của ứng dụng Thamie Kỷ Luật (thuộc Hệ sinh thái Thamie Mavis).
Người dùng vừa nhập một mục tiêu kỷ luật bằng ngôn ngữ tự nhiên: "${title}" (mức thưởng dự kiến: ${rewardMinutes} phút).
Phong cách giọng điệu cần dùng cho ai_note: ${PERSONA_PROMPT_HINTS[persona]}

Hãy phân tích mục tiêu và BẮT BUỘC trả về JSON hợp lệ theo đúng cấu trúc sau (bằng tiếng Việt tự nhiên, rõ ràng):
{
  "task_category": "HEALTH_WORKOUT" | "HOMEWORK_PAPER" | "WEB_STUDY" | "SLEEP_HABIT" | "NUTRITION_HABIT" | "CUSTOM_LIFE",
  "verifier_type": "HEALTH_SYNC" | "LIVE_PHOTO" | "HOMEWORK_GRADE" | "STUDY_QUIZ",
  "verification_method": "Mô tả ngắn 1 câu về cách kiểm chứng phù hợp nhất",
  "target_criteria": "Điều kiện đạt chuẩn ngắn gọn, rõ ràng",
  "anti_cheat_challenge": "Thử thách chống gian lận ngẫu nhiên, cụ thể, dễ làm nhưng không thể lấy ảnh mạng (VD: viết mã ${randomHintCode} lên góc vở, giơ 2 ngón tay chữ V cạnh bữa ăn, hoặc chụp ảnh màn hình hoàn thành bài trên Thamie Study có giờ hiện tại)",
  "suggested_reward_minutes": ${rewardMinutes},
  "ai_note": "1 câu nhắc ngắn gọn theo đúng giọng điệu Giám thị AI đã chọn"
}`;

    const result = await model.generateContent(systemPrompt);
    const rawText = result.response.text();
    const parsed = JSON.parse(rawText);

    const taskCategory: TaskCategory = VALID_CATEGORIES.includes(
      parsed?.task_category
    )
      ? parsed.task_category
      : "CUSTOM_LIFE";

    const verifierType: VerifierType = VALID_VERIFIERS.includes(
      parsed?.verifier_type
    )
      ? parsed.verifier_type
      : "LIVE_PHOTO";

    const responsePayload: GeneratedRuleResponse = {
      task_category: taskCategory,
      verifier_type: verifierType,
      verification_method:
        typeof parsed?.verification_method === "string" &&
        parsed.verification_method.trim()
          ? parsed.verification_method.trim()
          : "Chụp ảnh trực tiếp hoặc nộp minh chứng theo yêu cầu của Giám thị AI",
      target_criteria:
        typeof parsed?.target_criteria === "string" &&
        parsed.target_criteria.trim()
          ? parsed.target_criteria.trim()
          : `Hoàn thành mục tiêu "${title}" đúng tiêu chuẩn.`,
      anti_cheat_challenge:
        typeof parsed?.anti_cheat_challenge === "string" &&
        parsed.anti_cheat_challenge.trim()
          ? parsed.anti_cheat_challenge.trim()
          : `Viết tay mã ${randomHintCode} hoặc giơ 2 ngón tay chữ V khi chụp minh chứng trực tiếp`,
      suggested_reward_minutes:
        typeof parsed?.suggested_reward_minutes === "number" &&
        parsed.suggested_reward_minutes >= 5
          ? Math.round(parsed.suggested_reward_minutes)
          : rewardMinutes,
      ai_note:
        typeof parsed?.ai_note === "string" && parsed.ai_note.trim()
          ? parsed.ai_note.trim()
          : `Đã thiết lập luật kiểm duyệt cho "${title}"!`,
      source: "gemini",
    };

    return NextResponse.json(responsePayload);
  } catch (err) {
    if (!title) {
      return NextResponse.json(
        { error: "Không thể tạo luật kiểm duyệt lúc này." },
        { status: 500 }
      );
    }
    const fb = buildSmartFallbackRule(title, rewardMinutes, persona);
    return NextResponse.json({
      ...fb,
      ai_note: `${formatGeminiErrorVi(err, usedKey)} (Đã tạo luật dự phòng cho "${title}").`,
    });
  }
}
