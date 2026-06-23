/**
 * PromptForge 플로우 상태 관리 (Zustand)
 *
 * 플로우: idle → loading_intent → answering → loading_generate → result
 */

import { create } from "zustand";

export type FlowStep =
  | "idle"
  | "loading_intent"
  | "answering"
  | "loading_generate"
  | "result";

export interface Question {
  id: string;
  text: string;
  options: string[];
}

export interface Answer {
  id: string;
  value: string;
}

interface PromptForgeState {
  // 플로우
  step: FlowStep;
  setStep: (step: FlowStep) => void;

  // 입력
  inputText: string;
  setInputText: (text: string) => void;

  // 1층 결과
  sessionId: string | null;
  intentGuess: string;
  needsQuestions: boolean;
  questions: Question[];

  // 유저 답변
  selectedAnswers: Record<string, string>;
  customInputs: Record<string, string>;
  selectAnswer: (questionId: string, value: string) => void;
  setCustomInput: (questionId: string, value: string) => void;

  // 3층 결과
  finalPrompt: string;
  assumptions: string[];
  editHint: string;

  // 액션
  submitIntent: (data: {
    sessionId: string;
    intentGuess: string;
    needsQuestions: boolean;
    questions: Question[];
  }) => void;

  submitResult: (data: {
    finalPrompt: string;
    assumptions: string[];
    editHint: string;
  }) => void;

  reset: () => void;
}

const initialState = {
  step: "idle" as FlowStep,
  inputText: "",
  sessionId: null as string | null,
  intentGuess: "",
  needsQuestions: true,
  questions: [] as Question[],
  selectedAnswers: {} as Record<string, string>,
  customInputs: {} as Record<string, string>,
  finalPrompt: "",
  assumptions: [] as string[],
  editHint: "",
};

export const usePromptForge = create<PromptForgeState>((set) => ({
  ...initialState,

  setStep: (step) => set({ step }),

  setInputText: (text) => set({ inputText: text }),

  selectAnswer: (questionId, value) =>
    set((state) => ({
      selectedAnswers: { ...state.selectedAnswers, [questionId]: value },
      customInputs: {
        ...state.customInputs,
        [questionId]: "",
      }, // 직접 입력 클리어
    })),

  setCustomInput: (questionId, value) =>
    set((state) => ({
      customInputs: { ...state.customInputs, [questionId]: value },
    })),

  submitIntent: (data) =>
    set({
      step: "answering",
      sessionId: data.sessionId,
      intentGuess: data.intentGuess,
      needsQuestions: data.needsQuestions,
      questions: data.questions,
    }),

  submitResult: (data) =>
    set({
      step: "result",
      finalPrompt: data.finalPrompt,
      assumptions: data.assumptions,
      editHint: data.editHint,
    }),

  reset: () => set(initialState),
}));