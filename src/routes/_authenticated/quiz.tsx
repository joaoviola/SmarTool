import { useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useMemo } from "react";

import { AppShell } from "@/components/app-sidebar";
import { QuizApp } from "@/features/quiz/quiz-app";
import { makeQuizApi } from "@/features/quiz/quiz-api";
import { QUIZ_KEY, quizListOptions } from "@/features/quiz/quiz.queries";
import { useI18n } from "@/lib/i18n/language-context";

/**
 * Funis de Quiz.
 *
 * A aba inteira vem do núcleo da skill: a lista com os números de cada quiz, a galeria dos
 * 32 modelos e o construtor. Esta rota só lhe dá o sítio e a ligação a esta base de dados.
 */
export const Route = createFileRoute("/_authenticated/quiz")({
  loader: async ({ context }) => {
    await context.queryClient.ensureQueryData(quizListOptions());
  },
  component: QuizPage,
});

function QuizPage() {
  const { language } = useI18n();
  const queryClient = useQueryClient();
  const api = useMemo(
    () => makeQuizApi(() => void queryClient.invalidateQueries({ queryKey: QUIZ_KEY })),
    [queryClient],
  );

  return (
    <AppShell>
      <main className="w-full px-2 py-2 sm:px-4 sm:py-3">
        <QuizApp api={api} lang={language === "en" ? "en" : "pt"} theme="light" />
      </main>
    </AppShell>
  );
}
