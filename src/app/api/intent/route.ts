/**
 * POST /api/intent — 1층: 의도측정 + 객관식 질문 생성
 *
 * 입출력 규격: docs/02-engine.md 2.4절
 * 핵심: 질문만 반환하고 멈춘다. 한 번에 끝까지 생성하지 마라.
 */

import { NextRequest, NextResponse } from "next/server";
import { callLLM, type LLMResult } from "@/lib/llm";
import { INTENT_SYSTEM_PROMPT } from "@/lib/engine/prompts/intent";
import { db } from "@/lib/db";

export interface IntentRequest {
  inputText: string;
  locale?: string;
  sessionId?: string;
}

export interface Question {
  id: string;
  text: string;
  options: string[];
}

export interface IntentResponse {
  sessionId: string;
  intentGuess: string;
  needsQuestions: boolean;
  questions: Question[];
}

export async function POST(req: NextRequest) {
  try {
    const body: IntentRequest = await req.json();
    const { inputText, locale = "ko", sessionId } = body;

    // 입력 검증
    if (!inputText || inputText.trim().length === 0) {
      return NextResponse.json(
        { error: "inputText is required" },
        { status: 400 }
      );
    }

    if (inputText.length > 500) {
      return NextResponse.json(
        { error: "inputText must be 500 characters or less" },
        { status: 400 }
      );
    }

    // 세션 생성 또는 기존 세션 사용
    let sid = sessionId;
    if (!sid) {
      const session = await db.session.create({
        data: {
          inputText: inputText.trim(),
          locale,
          outputLang: locale,
        },
      });
      sid = session.id;
    } else {
      await db.session.update({
        where: { id: sid },
        data: { inputText: inputText.trim() },
      });
    }

    // LLM 1층 호출
    const userPrompt = `유저 입력: "${inputText.trim()}"
언어: ${locale}

위 입력의 의도를 분석하고, 결과물 형태를 확정하기 위한 객관식 질문을 생성해라.`;

    let llmResult: LLMResult;
    try {
      llmResult = await callLLM([
        { role: "assistant", content: INTENT_SYSTEM_PROMPT },
        { role: "user", content: userPrompt },
      ]);
    } catch (llmError) {
      console.error("[Intent] LLM call failed:", llmError);
      return NextResponse.json(
        { error: "AI 서버 연결에 실패했습니다. 잠시 후 다시 시도해주세요." },
        { status: 503 }
      );
    }

    // 응답 파싱
    let parsed: IntentResponse & { questions?: Question[] };
    try {
      // JSON 블록 추출 (마크다운 코드펜스 제거)
      const content = llmResult.content
        .replace(/```json\n?/g, "")
        .replace(/```\n?/g, "")
        .trim();
      parsed = JSON.parse(content);
    } catch (parseError) {
      console.error("[Intent] JSON parse failed:", llmResult.content);
      return NextResponse.json(
        { error: "AI 응답을 처리하는 데 실패했습니다." },
        { status: 500 }
      );
    }

    // 세션 업데이트
    await db.session.update({
      where: { id: sid },
      data: {
        intentGuess: parsed.intentGuess,
        questions: JSON.stringify(parsed.questions || []),
      },
    });

    // 사용량 로깅
    await db.usageLog.create({
      data: {
        sessionId: sid,
        layer: "intent",
        model: llmResult.model,
        inputTokens: llmResult.inputTokens,
        outputTokens: llmResult.outputTokens,
        latencyMs: llmResult.latencyMs,
      },
    });

    const response: IntentResponse = {
      sessionId: sid,
      intentGuess: parsed.intentGuess || "의도를 분석하는 중...",
      needsQuestions: parsed.needsQuestions ?? true,
      questions: (parsed.questions || []).slice(0, 3),
    };

    return NextResponse.json(response);
  } catch (error) {
    console.error("[Intent] Unexpected error:", error);
    return NextResponse.json(
      { error: "서버 오류가 발생했습니다." },
      { status: 500 }
    );
  }
}