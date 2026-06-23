/**
 * LLM 호출 래퍼 — z-ai-web-dev-sdk 서버 전용
 * CLAUDE.md 절대규칙 1: LLM 키를 클라이언트 코드에 절대 노출하지 마라
 *
 * 이 파일 외에서 z-ai-web-dev-sdk를 직접 import 금지.
 * 모든 LLM 호출은 이 래퍼를 경유하라 (docs/02-engine.md 2.3절).
 */

import ZAI from "z-ai-web-dev-sdk";

let zaiInstance: Awaited<ReturnType<typeof ZAI.create>> | null = null;

async function getZAI() {
  if (!zaiInstance) {
    zaiInstance = await ZAI.create();
  }
  return zaiInstance;
}

export interface LLMMessage {
  role: "assistant" | "user";
  content: string;
}

export interface LLMResult {
  content: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
  latencyMs: number;
}

/**
 * LLM 호출 공통 함수
 * @param messages - 대화 메시지 배열 (system role은 'assistant'로 전달)
 * @param retries - 재시도 횟수
 */
export async function callLLM(
  messages: LLMMessage[],
  retries = 3
): Promise<LLMResult> {
  let lastError: Error | null = null;

  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const zai = await getZAI();
      const startTime = Date.now();

      const completion = await zai.chat.completions.create({
        messages: messages.map((m) => ({
          role: m.role as "assistant" | "user",
          content: m.content,
        })),
        thinking: { type: "disabled" },
      });

      const latencyMs = Date.now() - startTime;
      const content = completion.choices[0]?.message?.content;

      if (!content || content.trim().length === 0) {
        throw new Error("Empty response from LLM");
      }

      // 토큰 사용량 로깅 (SDK에서 직접 제공 안 하면 추정)
      const inputTokens = Math.ceil(
        messages.reduce((sum, m) => sum + m.content.length, 0) / 4
      );
      const outputTokens = Math.ceil(content.length / 4);

      return {
        content: content.trim(),
        model: "z-ai-default",
        inputTokens,
        outputTokens,
        latencyMs,
      };
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));
      console.error(`[LLM] Attempt ${attempt} failed:`, lastError.message);

      if (attempt < retries) {
        await new Promise((resolve) => setTimeout(resolve, 1000 * attempt));
      }
    }
  }

  throw new Error(
    `LLM call failed after ${retries} attempts: ${lastError?.message}`
  );
}