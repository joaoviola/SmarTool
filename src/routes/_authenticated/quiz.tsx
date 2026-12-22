import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { AppShell } from "@/components/app-sidebar";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { DEFAULT_LEGAL } from "@/features/quiz/quiz";
import { createQuizFunnel, deleteQuizFunnel } from "@/features/quiz/quiz.functions";
import { QUIZ_KEY, quizListOptions } from "@/features/quiz/quiz.queries";
import { useI18n } from "@/lib/i18n/language-context";
import { cn } from "@/lib/utils";

/**
 * Funis de Quiz: perguntas que levam cada pessoa ao sítio certo para ela.
 *
 * A pasta é o que se encontra ao entrar, como nas VSLs — a lista e o editor em sítios
 * separados, para não se apagar nada por engano.
 */
export const Route = createFileRoute("/_authenticated/quiz")({
  loader: async ({ context }) => {
    await context.queryClient.ensureQueryData(quizListOptions());
  },
  component: QuizPage,
});

function QuizPage() {
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const { data } = useSuspenseQuery(quizListOptions());
  const [pendingDelete, setPendingDelete] = useState<string | null>(null);

  const create = useMutation({
    mutationFn: () =>
      createQuizFunnel({
        data: {
          name: t("quiz.untitled"),
          // Todo o quiz nasce com rodapé e política: um quiz pergunta sobre saúde, dinheiro
          // ou crenças, e quem responde tem o direito de saber o que lhes acontece.
          draft: { legal: DEFAULT_LEGAL },
        },
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: QUIZ_KEY });
      toast.success(t("quiz.created"));
    },
    onError: () => toast.error(t("quiz.failed")),
  });

  const remove = useMutation({
    mutationFn: (id: string) => deleteQuizFunnel({ data: { id } }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: QUIZ_KEY });
      setPendingDelete(null);
      toast.success(t("quiz.removed"));
    },
    onError: () => toast.error(t("quiz.failed")),
  });

  return (
    <AppShell>
      <main className="mx-auto w-full max-w-[1680px] px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-4xl font-extrabold tracking-[-0.045em] sm:text-5xl">
              {t("quiz.title")}
            </h1>
            <p className="mt-3 max-w-2xl text-base leading-7 text-muted-foreground">
              {t("quiz.description")}
            </p>
          </div>
          <Button type="button" disabled={create.isPending} onClick={() => create.mutate()}>
            <Plus aria-hidden="true" />
            {t("quiz.new")}
          </Button>
        </div>

        {data.funnels.length === 0 ? (
          <p className="mt-8 text-sm text-muted-foreground">{t("quiz.empty")}</p>
        ) : (
          <ul className="mt-8 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {data.funnels.map((funnel) => (
              <li
                key={funnel.id}
                className="group flex items-center justify-between gap-3 rounded-2xl border border-border p-4 transition-colors hover:border-primary/50"
              >
                <div className="min-w-0 flex-1">
                  <span className="block truncate font-bold">{funnel.name}</span>
                  <span className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                    <span
                      className={cn(
                        "size-1.5 rounded-full",
                        funnel.publishedAt ? "bg-emerald-500" : "bg-muted-foreground/40",
                      )}
                      aria-hidden="true"
                    />
                    {funnel.publishedAt ? t("quiz.published") : t("quiz.draft")}
                  </span>
                </div>
                <button
                  type="button"
                  aria-label={t("quiz.delete")}
                  className="rounded-full p-2 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100"
                  onClick={() => setPendingDelete(funnel.id)}
                >
                  <Trash2 className="size-4" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </main>

      <AlertDialog open={pendingDelete !== null} onOpenChange={() => setPendingDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("quiz.delete")}</AlertDialogTitle>
            <AlertDialogDescription>{t("quiz.deleteConfirm")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("funnel.cancel")}</AlertDialogCancel>
            <AlertDialogAction onClick={() => pendingDelete && remove.mutate(pendingDelete)}>
              {t("quiz.delete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AppShell>
  );
}
