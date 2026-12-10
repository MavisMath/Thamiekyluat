import { NextRequest, NextResponse } from "next/server";
import { GoogleGenerativeAI } from "@google/generative-ai";
import {
  formatGeminiErrorVi,
  resolveHybridGeminiKey,
} from "@/lib/ai-guard";

export interface QuizQuestionItem {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface GenerateQuizResponse {
  questions: QuizQuestionItem[];
  source: "gemini" | "smart-fallback";
  notice?: string;
}

function buildFallbackQuiz(topic: string): GenerateQuizResponse {
  const cleanTopic = topic.trim() || "Nội dung vừa học";
  return {
    source: "smart-fallback",
    questions: [
      {
        question: `Mục tiêu cốt lõi nhất khi bạn vừa học chủ đề "${cleanTopic.slice(0, 60)}" là gì?`,
        options: [
          "Hiểu bản chất kiến thức và áp dụng được vào bài tập / thực tế",
          "Chỉ mở màn hình cho đủ thời gian mà không ghi nhớ gì",
          "Bỏ qua toàn bộ phần ví dụ minh họa",
        ],
        correctIndex: 0,
        explanation: "Học thật giúp bạn nhớ lâu và mở khóa phần thưởng xứng đáng.",
      },
      {
        question: `Để ghi nhớ hiệu quả phần "${cleanTopic.slice(0, 50)}", cách ôn tập nào là tốt nhất sau buổi học?`,
        options: [
          "Đóng vở ngay và không bao giờ xem lại",
          "Tự tóm tắt lại 3 ý chính bằng lời của mình và làm bài kiểm tra nhanh",
          "Chỉ đọc lướt tiêu đề một lần duy nhất",
        ],
        correctIndex: 1,
        explanation: "Chủ động nhớ lại (Active Recall) giúp tăng khả năng ghi nhớ gấp nhiều lần.",
      },
      {
        question: "Trong Thamie Kỷ Luật, điều kiện tối thiểu để vượt qua bài kiểm tra STUDY_QUIZ là gì?",
        options: [
          "Đúng 0/3 câu",
          "Đúng tối thiểu 1/3 câu",
          "Đúng tối thiểu 2/3 câu hỏi hiểu bài",
        ],
        correctIndex: 2,
        explanation: "Bạn cần đạt tối thiểu 2/3 câu đúng để chứng minh đã học thật.",
      },
    ],
  };
}

export async function POST(request: NextRequest) {
  let topic = "";
  let usedKey: string | null = null;
  try {
    const body = await request.json();
    topic = typeof body?.topic === "string" ? body.topic.trim() : "";
    const taskTitle =
      typeof body?.taskTitle === "string" ? body.taskTitle.trim() : "";
    const targetUrl =
      typeof body?.targetUrl === "string" ? body.targetUrl.trim() : "";
    const targetAppName =
      typeof body?.targetAppName === "string" ? body.targetAppName.trim() : "";
    const quantity =
      typeof body?.quantity === "number" ? body.quantity : undefined;
    const unit = typeof body?.unit === "string" ? body.unit.trim() : "";
    const clientApiKey =
      typeof body?.apiKey === "string" ? body.apiKey.trim() : "";

    const combinedTopic = topic || taskTitle || "Kỹ năng tự học hiệu quả";

    const keyDecision = resolveHybridGeminiKey({
      clientApiKey,
      userEmail: body?.userEmail,
      userId: body?.userId,
      userPlan: body?.userPlan,
      dailyAiLimit: body?.dailyAiLimit,
    });

    if (!keyDecision.allowed || !keyDecision.apiKey) {
      return NextResponse.json({
        ...buildFallbackQuiz(combinedTopic),
        notice: keyDecision.warningMessage,
      });
    }

    usedKey = keyDecision.apiKey;
    const genAI = new GoogleGenerativeAI(usedKey);
    const model = genAI.getGenerativeModel({
      model: "gemini-2.5-flash",
      generationConfig: {
        responseMimeType: "application/json",
        temperature: 0.5,
      },
    });

    const extraContext = [
      targetUrl ? `- Trang web mục tiêu: ${targetUrl}` : null,
      targetAppName ? `- Ứng dụng học: ${targetAppName}` : null,
      quantity && unit ? `- Định lượng cam kết: ${quantity} ${unit}` : null,
    ]
      .filter(Boolean)
      .join("\n");

    const prompt = `Bạn là Giám thị AI của Thamie Kỷ Luật. Người dùng vừa hoàn thành nhiệm vụ học tập "${taskTitle || combinedTopic}" với nội dung/chủ đề tóm tắt như sau:
"${combinedTopic}"
${extraContext ? `${extraContext}\n` : ""}
Hãy tạo đúng 3 câu hỏi ngắn, sắc bén bám đúng nội dung trang web/app và định lượng người dùng vừa học (mỗi câu kèm 3 phương án tham khảo) để kiểm tra nhanh xem người dùng có thật sự học và hiểu bài hay không (chống treo máy lấy giờ).
BẮT BUỘC trả về JSON hợp lệ:
{
  "questions": [
    {
      "question": "Câu hỏi 1 bằng tiếng Việt?",
      "options": ["Đáp án A", "Đáp án B", "Đáp án C"],
      "correctIndex": 0,
      "explanation": "Giải thích ngắn gọn 1 câu"
    }
  ]
}`;

    const result = await model.generateContent(prompt);
    const parsed = JSON.parse(result.response.text());

    if (
      Array.isArray(parsed?.questions) &&
      parsed.questions.length >= 3 &&
      parsed.questions.every(
        (q: QuizQuestionItem) =>
          typeof q?.question === "string" &&
          Array.isArray(q?.options) &&
          q.options.length >= 2 &&
          typeof q?.correctIndex === "number"
      )
    ) {
      return NextResponse.json({
        questions: parsed.questions.slice(0, 3),
        source: "gemini",
      } satisfies GenerateQuizResponse);
    }

    return NextResponse.json(buildFallbackQuiz(combinedTopic));
  } catch (err) {
    return NextResponse.json({
      ...buildFallbackQuiz(topic),
      notice: formatGeminiErrorVi(err, usedKey),
    });
  }
}
