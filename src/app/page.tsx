"use client";

import { useState, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import {
  Sparkles,
  Copy,
  Check,
  ArrowLeft,
  RefreshCw,
  Wand2,
  Lightbulb,
  Loader2,
  Sun,
  Moon,
} from "lucide-react";
import { useTheme } from "next-themes";

import { usePromptForge } from "@/lib/store";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";

/* ─── Animation Variants ─── */
const fadeUp = {
  initial: { opacity: 0, y: 20 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -12 },
  transition: { duration: 0.35, ease: [0.22, 1, 0.36, 1] },
};

const staggerContainer = {
  animate: { transition: { staggerChildren: 0.07 } },
};

const scaleIn = {
  initial: { opacity: 0, scale: 0.95 },
  animate: { opacity: 1, scale: 1 },
  transition: { duration: 0.25, ease: "easeOut" },
};

/* ─── Sub-step components ─── */

function IdleStep() {
  const { inputText, setInputText, setStep } = usePromptForge();
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      const trimmed = inputText.trim();
      if (!trimmed) {
        toast.error("내용을 입력해주세요");
        return;
      }
      setSubmitting(true);
      setStep("loading_intent");
      try {
        const res = await fetch("/api/intent", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ inputText: trimmed }),
        });
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          throw new Error(err.error || "의도 분석에 실패했습니다");
        }
        const data = await res.json();
        usePromptForge.getState().submitIntent({
          sessionId: data.sessionId,
          intentGuess: data.intentGuess,
          needsQuestions: data.needsQuestions,
          questions: data.questions,
        });
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "오류가 발생했습니다");
        setStep("idle");
      } finally {
        setSubmitting(false);
      }
    },
    [inputText, setStep],
  );

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        handleSubmit(e);
      }
    },
    [handleSubmit],
  );

  return (
    <motion.div
      key="idle"
      {...fadeUp}
      className="flex flex-1 flex-col items-center justify-center"
    >
      {/* Hero */}
      <div className="mb-10 text-center">
        <motion.div
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.5, delay: 0.1 }}
          className="mb-4 inline-flex items-center justify-center rounded-xl p-3"
          style={{ background: "var(--accent-tint)" }}
        >
          <Wand2 className="h-7 w-7" style={{ color: "var(--accent)" }} />
        </motion.div>
        <h1 className="text-2xl font-semibold text-foreground md:text-3xl">
          PromptForge
        </h1>
        <p className="mt-2 text-base text-muted-foreground md:text-lg">
          한 줄이면 완성되는 실전 프롬프트
        </p>
      </div>

      {/* Input Card */}
      <Card className="w-full max-w-2xl shadow-card">
        <CardContent className="p-5 md:p-6">
          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <Textarea
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="만들고 싶은 것을 한두 줄로 알려주세요 (예: 만두 메뉴 이미지)"
              rows={3}
              className="min-h-[100px] resize-none border-border bg-surface text-foreground placeholder:text-faint text-sm md:text-base rounded-md focus-visible:ring-coral"
              autoFocus
            />
            <Button
              type="submit"
              disabled={!inputText.trim() || submitting}
              className="bg-gradient-to-br from-[var(--accent-grad-a)] to-[var(--accent-grad-b)] text-white rounded-pill h-12 text-sm font-semibold shadow-card disabled:opacity-50 hover:opacity-90 transition-opacity cursor-pointer"
            >
              {submitting ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="mr-2 h-4 w-4" />
              )}
              프롬프트 만들기
            </Button>
          </form>
        </CardContent>
      </Card>

      <p className="mt-4 text-xs text-faint">
        Enter를 누르면 바로 시작됩니다
      </p>
    </motion.div>
  );
}

function LoadingIntentStep() {
  const { inputText } = usePromptForge();

  return (
    <motion.div
      key="loading_intent"
      {...fadeUp}
      className="flex flex-1 flex-col items-center justify-center gap-6"
    >
      <Card className="w-full max-w-2xl shadow-card">
        <CardContent className="p-5 md:p-6">
          <div className="flex items-start gap-3">
            <Skeleton className="mt-1 h-5 w-5 shrink-0 rounded-full" />
            <p className="text-sm text-foreground leading-relaxed">
              {inputText}
            </p>
          </div>
        </CardContent>
      </Card>

      <motion.div
        animate={{ opacity: [0.4, 1, 0.4] }}
        transition={{ duration: 1.5, repeat: Infinity, ease: "easeInOut" }}
        className="flex flex-col items-center gap-3"
      >
        <Loader2
          className="h-8 w-8 animate-spin"
          style={{ color: "var(--accent)" }}
        />
        <p className="text-sm text-muted-foreground">
          의도를 분석하고 있어요...
        </p>
      </motion.div>
    </motion.div>
  );
}

function AnsweringStep() {
  const {
    intentGuess,
    questions,
    selectedAnswers,
    customInputs,
    selectAnswer,
    setCustomInput,
    setStep,
    sessionId,
    reset,
  } = usePromptForge();
  const [submitting, setSubmitting] = useState(false);

  const allAnswered = questions.every((q) => selectedAnswers[q.id]);

  const buildAnswers = useCallback((): Record<string, string> => {
    const answers: Record<string, string> = {};
    for (const q of questions) {
      const selected = selectedAnswers[q.id];
      if (!selected) continue;
      // Check if "기타" / "직접 입력" option
      if (selected.includes("기타") || selected.includes("직접 입력")) {
        const custom = customInputs[q.id]?.trim();
        answers[q.id] = custom || "";
      } else {
        answers[q.id] = selected;
      }
    }
    return answers;
  }, [questions, selectedAnswers, customInputs]);

  const handleSubmit = useCallback(async () => {
    if (!allAnswered) return;
    setSubmitting(true);
    setStep("loading_generate");
    try {
      const answers = buildAnswers();
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId, answers }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "프롬프트 생성에 실패했습니다");
      }
      const data = await res.json();
      usePromptForge.getState().submitResult({
        finalPrompt: data.finalPrompt,
        assumptions: data.assumptions ?? [],
        editHint: data.editHint ?? "",
      });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "오류가 발생했습니다");
      setStep("answering");
    } finally {
      setSubmitting(false);
    }
  }, [allAnswered, buildAnswers, sessionId, setStep]);

  return (
    <motion.div
      key="answering"
      {...fadeUp}
      className="flex flex-1 flex-col items-center"
    >
      <div className="w-full max-w-2xl">
        {/* Intent Guess Banner */}
        <motion.div {...scaleIn} className="mb-6">
          <div className="mb-2 flex items-center gap-2">
            <Lightbulb
              className="h-4 w-4"
              style={{ color: "var(--accent)" }}
            />
            <h2 className="text-base font-semibold text-foreground">
              이렇게 이해했어요
            </h2>
          </div>
          <Card className="shadow-card border-coral-tint bg-coral-tint/40">
            <CardContent className="p-4">
              <p className="text-sm text-foreground leading-relaxed">
                {intentGuess}
              </p>
            </CardContent>
          </Card>
        </motion.div>

        {/* Questions */}
        <motion.div
          variants={staggerContainer}
          initial="initial"
          animate="animate"
          className="flex flex-col gap-6"
        >
          {questions.map((question, qi) => {
            const selected = selectedAnswers[question.id];
            const isOther =
              selected &&
              (selected.includes("기타") || selected.includes("직접 입력"));
            const isLastOption = (opt: string) =>
              opt.includes("기타") || opt.includes("직접 입력");

            return (
              <motion.div
                key={question.id}
                variants={fadeUp}
                className="flex flex-col gap-3"
              >
                <div className="flex items-center gap-2">
                  <Badge
                    variant="secondary"
                    className="rounded-pill text-xs px-2.5 py-0.5 font-medium"
                  >
                    Q{qi + 1}
                  </Badge>
                  <h3 className="text-sm font-semibold text-foreground">
                    {question.text}
                  </h3>
                </div>

                <div className="flex flex-wrap gap-2">
                  {question.options.map((option) => {
                    const isActive = selected === option;
                    return (
                      <motion.button
                        key={option}
                        type="button"
                        whileHover={{ scale: 1.03 }}
                        whileTap={{ scale: 0.97 }}
                        onClick={() => selectAnswer(question.id, option)}
                        className={`rounded-pill px-4 py-2.5 text-sm font-medium transition-colors cursor-pointer border ${
                          isActive
                            ? "border-transparent text-white bg-gradient-to-br from-[var(--accent-grad-a)] to-[var(--accent-grad-b)]"
                            : "bg-surface border-border text-foreground hover:border-coral hover:text-coral"
                        }`}
                      >
                        {option}
                      </motion.button>
                    );
                  })}
                </div>

                {/* Custom input for "기타" */}
                <AnimatePresence>
                  {isOther && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.25 }}
                      className="overflow-hidden"
                    >
                      <Textarea
                        value={customInputs[question.id] ?? ""}
                        onChange={(e) =>
                          setCustomInput(question.id, e.target.value)
                        }
                        placeholder="직접 입력해주세요"
                        rows={2}
                        className="mt-1 resize-none rounded-md border-border bg-surface text-foreground placeholder:text-faint text-sm focus-visible:ring-coral"
                        autoFocus
                      />
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            );
          })}
        </motion.div>

        {/* Actions */}
        <div className="mt-8 flex items-center justify-between gap-3">
          <Button
            variant="ghost"
            onClick={reset}
            className="text-muted-foreground hover:text-foreground cursor-pointer gap-1.5 text-sm shrink-0"
          >
            <ArrowLeft className="h-4 w-4" />
            다시 입력
          </Button>
          <Button
            disabled={!allAnswered || submitting}
            onClick={handleSubmit}
            className="bg-gradient-to-br from-[var(--accent-grad-a)] to-[var(--accent-grad-b)] text-white rounded-pill h-11 px-6 text-sm font-semibold shadow-card disabled:opacity-50 hover:opacity-90 transition-opacity cursor-pointer"
          >
            {submitting ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="mr-2 h-4 w-4" />
            )}
            프롬프트 생성하기
          </Button>
        </div>
      </div>
    </motion.div>
  );
}

function LoadingGenerateStep() {
  return (
    <motion.div
      key="loading_generate"
      {...fadeUp}
      className="flex flex-1 flex-col items-center justify-center gap-6"
    >
      <motion.div
        animate={{ opacity: [0.4, 1, 0.4] }}
        transition={{ duration: 1.5, repeat: Infinity, ease: "easeInOut" }}
        className="flex flex-col items-center gap-3"
      >
        <div
          className="flex h-16 w-16 items-center justify-center rounded-2xl"
          style={{ background: "var(--accent-tint)" }}
        >
          <Wand2
            className="h-8 w-8 animate-pulse"
            style={{ color: "var(--accent)" }}
          />
        </div>
        <p className="text-sm text-muted-foreground">
          전문가 프롬프트를 생성하고 있어요...
        </p>
      </motion.div>

      {/* Skeleton preview */}
      <div className="w-full max-w-2xl space-y-3 px-1">
        <Skeleton className="h-4 w-full rounded-sm" />
        <Skeleton className="h-4 w-5/6 rounded-sm" />
        <Skeleton className="h-4 w-4/6 rounded-sm" />
        <Skeleton className="h-4 w-full rounded-sm" />
        <Skeleton className="h-4 w-3/5 rounded-sm" />
      </div>
    </motion.div>
  );
}

function ResultStep() {
  const { finalPrompt, assumptions, editHint, reset } = usePromptForge();
  const [copied, setCopied] = useState(false);

  const handleCopy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(finalPrompt);
      setCopied(true);
      toast.success("클립보드에 복사되었습니다");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("복사에 실패했습니다");
    }
  }, [finalPrompt]);

  return (
    <motion.div
      key="result"
      {...fadeUp}
      className="flex flex-1 flex-col items-center"
    >
      <div className="w-full max-w-2xl">
        {/* Header */}
        <motion.div {...scaleIn} className="mb-6 flex items-center gap-3">
          <div
            className="flex h-10 w-10 items-center justify-center rounded-xl"
            style={{ background: "var(--accent-tint)" }}
          >
            <Sparkles
              className="h-5 w-5"
              style={{ color: "var(--accent)" }}
            />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-foreground">
              생성된 프롬프트
            </h2>
            <p className="text-xs text-muted-foreground">
              바로 복사해서 사용할 수 있어요
            </p>
          </div>
        </motion.div>

        {/* Prompt Block */}
        <motion.div {...scaleIn} transition={{ delay: 0.05 }}>
          <Card className="shadow-card overflow-hidden">
            <CardHeader className="flex flex-row items-center justify-between border-b border-border px-5 py-3">
              <CardTitle className="text-xs font-medium text-muted-foreground">
                Prompt
              </CardTitle>
              <Button
                variant="ghost"
                size="sm"
                onClick={handleCopy}
                className="h-8 gap-1.5 text-xs text-muted-foreground hover:text-foreground cursor-pointer rounded-pill px-3"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-brand-green" />
                    복사됨
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    복사
                  </>
                )}
              </Button>
            </CardHeader>
            <CardContent className="p-5 md:p-6">
              <pre className="whitespace-pre-wrap break-words text-sm leading-relaxed text-foreground font-sans">
                {finalPrompt}
              </pre>
            </CardContent>
          </Card>
        </motion.div>

        {/* Assumptions */}
        <AnimatePresence>
          {assumptions.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.15 }}
              className="mt-5"
            >
              <Card className="border-coral-tint shadow-card">
                <CardHeader className="pb-2 pt-4 px-5">
                  <CardTitle className="text-sm font-semibold text-foreground flex items-center gap-2">
                    <Wand2
                      className="h-4 w-4"
                      style={{ color: "var(--accent)" }}
                    />
                    자동 설정된 항목
                  </CardTitle>
                </CardHeader>
                <CardContent className="px-5 pb-4">
                  <ul className="flex flex-col gap-1.5">
                    {assumptions.map((a, i) => (
                      <li
                        key={i}
                        className="text-sm text-muted-foreground leading-relaxed flex items-start gap-2"
                      >
                        <span
                          className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full"
                          style={{ background: "var(--accent)" }}
                        />
                        {a}
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Edit Hint */}
        <AnimatePresence>
          {editHint && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.25 }}
              className="mt-4"
            >
              <Card className="bg-surface shadow-card">
                <CardContent className="p-4 flex items-start gap-3">
                  <Lightbulb
                    className="mt-0.5 h-4 w-4 shrink-0"
                    style={{ color: "var(--accent)" }}
                  />
                  <div>
                    <p className="text-sm font-semibold text-foreground mb-1">
                      개선 팁
                    </p>
                    <p className="text-sm text-muted-foreground leading-relaxed">
                      {editHint}
                    </p>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          )}
        </AnimatePresence>

        {/* New Prompt Button */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.35 }}
          className="mt-8 flex justify-center"
        >
          <Button
            onClick={reset}
            variant="outline"
            className="rounded-pill h-11 px-6 text-sm font-medium border-border text-foreground hover:border-coral hover:text-coral cursor-pointer gap-2"
          >
            <RefreshCw className="h-4 w-4" />
            새로 만들기
          </Button>
        </motion.div>
      </div>
    </motion.div>
  );
}

/* ─── Theme Toggle ─── */

function ThemeToggle() {
  const { theme, setTheme, resolvedTheme } = useTheme();

  const cycle = () => {
    if (resolvedTheme === "dark") setTheme("light");
    else setTheme("dark");
  };

  return (
    <Button
      variant="ghost"
      size="icon"
      onClick={cycle}
      className="h-9 w-9 rounded-pill text-muted-foreground hover:text-foreground hover:bg-surface-2 cursor-pointer"
      aria-label="테마 전환"
    >
      {resolvedTheme === "dark" ? (
        <Moon className="h-4 w-4" />
      ) : (
        <Sun className="h-4 w-4" />
      )}
    </Button>
  );
}

/* ─── Main Page ─── */

export default function HomePage() {
  const { step } = usePromptForge();

  return (
    <div className="min-h-screen flex flex-col bg-background">
      {/* Header */}
      <header className="flex items-center justify-end px-5 py-3 md:px-8">
        <ThemeToggle />
      </header>

      <main className="flex flex-1 flex-col items-center px-5 py-4 md:px-8 md:py-8">
        <AnimatePresence mode="wait">
          {step === "idle" && <IdleStep />}
          {step === "loading_intent" && <LoadingIntentStep />}
          {step === "answering" && <AnsweringStep />}
          {step === "loading_generate" && <LoadingGenerateStep />}
          {step === "result" && <ResultStep />}
        </AnimatePresence>
      </main>

      <footer className="mt-auto py-5 text-center text-xs text-faint">
        &copy; 2025 PromptForge
      </footer>
    </div>
  );
}