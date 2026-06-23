/**
 * POST /api/generate — 3층: 전문가 체인 → 최종 프롬프트 생성
 *
 * 입출력 규격: docs/02-engine.md 2.4절
 * 유저 답변이 와야 실행한다 (1층과 분리 원칙).
 */

import { NextRequest, NextResponse } from "next/server";
import { callLLM, type LLMResult } from "@/lib/llm";
import { GENERATE_SYSTEM_PROMPT } from "@/lib/engine/prompts/generate";
import { db } from "@/lib/db";

export interface Answer {
  id: string;
  value: string;
}

export interface GenerateRequest {
  sessionId: string;
  answers: Answer[];
  locale?: string;
  outputLang?: string;
}

export interface GenerateResponse {
  routedModule: string;
  finalPrompt: string;
  assumptions: string[];
  editHint: string;
}

export async function POST(req: NextRequest) {
  try {
    const body: GenerateRequest = await req.json();
    const {
      sessionId,
      answers,
      locale = "ko",
      outputLang = "ko",
    } = body;

    // 입력 검증
    if (!sessionId || !answers || answers.length === 0) {
      return NextResponse.json(
        { error: "sessionId and answers are required" },
        { status: 400 }
      );
    }

    // 세션 조회
    const session = await db.session.findUnique({ where: { id: sessionId } });
    if (!session) {
      return NextResponse.json(
        { error: "Session not found" },
        { status: 404 }
      );
    }

    // 답변을 텍스트로 변환
    const answersText = answers
      .map((a) => `- ${a.value}`)
      .join("\n");

    // 3층 LLM 호출
    const userPrompt = `## 원본 입력
"${session.inputText}"

## 1차 의도 추측
${session.intentGuess || "분석 중"}

## 유저 응답
${answersText}

## 출력 언어
${outputLang}

위 정보를 바탕으로 최적의 이미지 생성 프롬프트를 작성해라.`;

    let llmResult: LLMResult;
    try {
      llmResult = await callLLM([
        { role: "assistant", content: GENERATE_SYSTEM_PROMPT },
        { role: "user", content: userPrompt },
      ]);
    } catch (llmError) {
      console.error("[Generate] LLM call failed:", llmError);
      return NextResponse.json(
        { error: "AI 서버 연결에 실패했습니다. 잠시 후 다시 시도해주세요." },
        { status: 503 }
      );
    }

    // 응답 파싱
    let parsed: GenerateResponse;
    try {
      const content = llmResult.content
        .replace(/```json\n?/g, "")
        .replace(/```\n?/g, "")
        .trim();
      parsed = JSON.parse(content);
    } catch (parseError) {
      console.error("[Generate] JSON parse failed:", llmResult.content);
      // 파싱 실패 시 원본을 그대로 프롬프트로 사용
      parsed = {
        routedModule: "image_prompt",
        finalPrompt: llmResult.content,
        assumptions: [],
        editHint: "",
      };
    }

    // 세션 완료 업데이트
    await db.session.update({
      where: { id: sessionId },
      data: {
        answers: JSON.stringify(answers),
        routedModule: parsed.routedModule || "image_prompt",
        finalPrompt: parsed.finalPrompt,
        assumptions: JSON.stringify(parsed.assumptions || []),
        editHint: parsed.editHint || "",
        outputLang,
        completedAt: new Date(),
      },
    });

    // 사용량 로깅
    await db.usageLog.create({
      data: {
        sessionId,
        layer: "generate",
        model: llmResult.model,
        inputTokens: llmResult.inputTokens,
        outputTokens: llmResult.outputTokens,
        latencyMs: llmResult.latencyMs,
      },
    });

    return NextResponse.json({
      routedModule: parsed.routedModule || "image_prompt",
      finalPrompt: parsed.finalPrompt,
      assumptions: parsed.assumptions || [],
      editHint: parsed.editHint || "",
    });
  } catch (error) {
    console.error("[Generate] Unexpected error:", error);
    return NextResponse.json(
      { error: "서버 오류가 발생했습니다." },
      { status: 500 }
    );
  }
}