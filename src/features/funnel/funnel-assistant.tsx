import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import {
  ArrowRight,
  Loader2,
  MessageSquarePlus,
  Mic,
  MicOff,
  Send,
  Trash2,
  TriangleAlert,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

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
import { Textarea } from "@/components/ui/textarea";
import { useI18n } from "@/lib/i18n/language-context";
import type { TranslationKey } from "@/lib/i18n/translations";
import { useDictation } from "@/lib/use-dictation";
import { cn } from "@/lib/utils";

import { formatMoney, formatPeople, type Locale } from "./core/index.js";
import { askFunnelAssistant } from "./funnel-ai.functions";
import type { GoalMetric } from "./funnel-ai";
import { MAX_CHATS_PAGE, MAX_CHAT_MESSAGE_LENGTH, type ChatMessage } from "./funnel-chats";
import { deleteFunnelChat } from "./funnel-chats.functions";
import {
  FUNNEL_CHATS_KEY,
  funnelChatOptions,
  funnelChatsListOptions,
} from "./funnel-chats.queries";
import { FUNNELS_KEY } from "./funnels.queries";

/**
 * The assistant tab: a conversation on the left, the thread on the right. Each answer saves a
 * funnel as a draft and the conversation itself, so leaving the page loses nothing.
 */

const ERRORS: Record<string, TranslationKey> = {
  "ai-no-key": "funnel.aiErrorNoKey",
  "ai-bad-key": "funnel.aiErrorBadKey",
  "ai-no-credit": "funnel.aiErrorNoCredit",
  "ai-rate-limit": "funnel.aiErrorRateLimit",
  "ai-offline": "funnel.aiErrorOffline",
  "ai-refused": "funnel.aiErrorRefused",
  "ai-too-long": "funnel.aiErrorTooLong",
  "ai-invalid": "funnel.aiErrorInvalid",
  "ai-empty": "funnel.aiErrorInvalid",
  "chat-save-failed": "funnel.assistantErrorChat",
  "chat-read-failed": "funnel.assistantErrorChat",
};

const METRIC_LABELS: Record<GoalMetric, TranslationKey> = {
  sales: "funnel.metricSales",
  leads: "funnel.metricLeads",
  revenue: "funnel.metricRevenue",
  profit: "funnel.metricProfit",
};

function errorKey(error: unknown): TranslationKey {
  const message = error instanceof Error ? error.message : "";
  for (const [code, key] of Object.entries(ERRORS)) {
    if (message.includes(code)) return key;
  }
  return "funnel.aiErrorFailed";
}

export function FunnelAssistant({ currency, locale }: { currency: string; locale: Locale }) {
  const { t } = useI18n();
  const queryClient = useQueryClient();

  const [chatId, setChatId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [text, setText] = useState("");
  const [failure, setFailure] = useState<TranslationKey | null>(null);
  const [pendingDelete, setPendingDelete] = useState<string | null>(null);
  const thread = useRef<HTMLDivElement | null>(null);

  const chats = useQuery(funnelChatsListOptions(MAX_CHATS_PAGE));

  // pt-BR rather than pt-PT on purpose: Chrome's European Portuguese model transcribes
  // noticeably worse, and the two are close enough that pt-BR reads Angolan speech better.
  const dictation = useDictation(locale === "pt" ? "pt-BR" : "en-US", (said) => {
    setText((current) => (current ? `${current} ${said}` : said).slice(0, MAX_CHAT_MESSAGE_LENGTH));
  });

  const ask = useMutation({
    mutationFn: (question: string) =>
      askFunnelAssistant({ data: { chatId, message: question, currency, locale } }),
    onSuccess: (result) => {
      setChatId(result.chatId);
      setMessages(result.messages);
      void queryClient.invalidateQueries({ queryKey: FUNNEL_CHATS_KEY });
      void queryClient.invalidateQueries({ queryKey: FUNNELS_KEY });
      toast.success(t("funnel.funnelCreated"));
    },
    onError: (error) => setFailure(errorKey(error)),
  });

  const remove = useMutation({
    mutationFn: (id: string) => deleteFunnelChat({ data: { id } }),
    onSuccess: (_result, id) => {
      if (id === chatId) {
        setChatId(null);
        setMessages([]);
      }
      void queryClient.invalidateQueries({ queryKey: FUNNEL_CHATS_KEY });
    },
    onError: () => toast.error(t("funnel.assistantErrorChat")),
  });

  useEffect(() => {
    const node = thread.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [messages, ask.isPending]);

  const openChat = async (id: string) => {
    setFailure(null);
    setChatId(id);
    try {
      const detail = await queryClient.fetchQuery(funnelChatOptions(id));
      setMessages(detail.messages);
    } catch {
      toast.error(t("funnel.assistantErrorChat"));
    }
  };

  const startNew = () => {
    dictation.stop();
    setChatId(null);
    setMessages([]);
    setFailure(null);
    setText("");
  };

  const send = () => {
    const question = text.trim();
    if (!question || ask.isPending) return;
    dictation.stop();
    setFailure(null);
    // Shown straight away; the saved copy arrives with the answer.
    setMessages((past) => [
      ...past,
      { role: "user", text: question, at: new Date().toISOString() },
    ]);
    setText("");
    ask.mutate(question);
  };

  return (
    <div className="grid gap-4 lg:grid-cols-[16rem_1fr]">
      <aside className="flex flex-col gap-2">
        <Button type="button" variant="outline" className="justify-start" onClick={startNew}>
          <MessageSquarePlus aria-hidden="true" />
          {t("funnel.newChat")}
        </Button>
        <p className="px-1 text-xs font-bold tracking-wide text-muted-foreground uppercase">
          {t("funnel.chatHistory")}
        </p>
        <div className="flex max-h-72 flex-col gap-1 overflow-y-auto lg:max-h-[32rem]">
          {chats.data?.chats.length === 0 && (
            <p className="px-1 text-sm text-muted-foreground">{t("funnel.noChats")}</p>
          )}
          {chats.data?.chats.map((chat) => (
            <div
              key={chat.id}
              className={cn(
                "group flex items-center gap-1 rounded-lg px-2 py-1.5 hover:bg-accent",
                chat.id === chatId && "bg-accent",
              )}
            >
              <button
                type="button"
                className="min-w-0 flex-1 text-left"
                onClick={() => void openChat(chat.id)}
              >
                <span className="block truncate text-sm font-semibold">{chat.title}</span>
                <span className="block truncate text-xs text-muted-foreground">{chat.preview}</span>
              </button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-7 shrink-0 opacity-0 group-hover:opacity-100 focus-visible:opacity-100"
                aria-label={t("funnel.deleteChat")}
                title={t("funnel.deleteChat")}
                onClick={() => setPendingDelete(chat.id)}
              >
                <Trash2 className="size-3.5" aria-hidden="true" />
              </Button>
            </div>
          ))}
        </div>
      </aside>

      <section className="flex min-h-[28rem] flex-col gap-3 rounded-xl border border-border p-3">
        <div ref={thread} className="flex flex-1 flex-col gap-4 overflow-y-auto">
          {messages.length === 0 && !ask.isPending && (
            <div className="m-auto max-w-md text-center">
              <h3 className="text-lg font-extrabold">{t("funnel.assistantTitle")}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{t("funnel.assistantIntro")}</p>
              <p className="mt-3 text-xs text-muted-foreground">{t("funnel.assistantEmpty")}</p>
            </div>
          )}

          {messages.map((message, index) =>
            message.role === "user" ? (
              <p
                key={index}
                className="ml-auto max-w-[85%] rounded-xl bg-primary px-3 py-2 text-sm whitespace-pre-wrap text-primary-foreground"
              >
                {message.text}
              </p>
            ) : (
              <AnswerCard key={index} message={message} currency={currency} locale={locale} />
            ),
          )}

          {ask.isPending && (
            <p className="mr-auto inline-flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              {t("funnel.assistantWorking")}
            </p>
          )}
        </div>

        {failure && (
          <p
            role="alert"
            className="inline-flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive"
          >
            <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            {t(failure)}
          </p>
        )}

        {dictation.denied && (
          <p role="alert" className="text-sm text-destructive">
            {t("funnel.dictateDenied")}
          </p>
        )}

        {dictation.listening && (
          <p className="inline-flex items-center gap-2 text-sm text-muted-foreground">
            <span
              className="size-2 shrink-0 animate-pulse rounded-full bg-destructive"
              aria-hidden="true"
            />
            {/* The words appear here as they are spoken; only settled phrases reach the box. */}
            {dictation.interim || t("funnel.dictateListening")}
          </p>
        )}

        <div className="flex items-end gap-2">
          <Textarea
            value={text}
            rows={3}
            maxLength={MAX_CHAT_MESSAGE_LENGTH}
            aria-label={t("funnel.assistantTitle")}
            placeholder={
              dictation.listening ? t("funnel.dictateListening") : t("funnel.assistantPlaceholder")
            }
            onChange={(event) => setText(event.target.value)}
            onKeyDown={(event) => {
              // Enter sends, Shift+Enter breaks the line — the usual chat behaviour.
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                send();
              }
            }}
          />
          <div className="flex flex-col gap-2">
            {dictation.supported && (
              <Button
                type="button"
                size="icon"
                variant={dictation.listening ? "default" : "outline"}
                aria-pressed={dictation.listening}
                aria-label={t(dictation.listening ? "funnel.dictateStop" : "funnel.dictate")}
                title={t(dictation.listening ? "funnel.dictateStop" : "funnel.dictate")}
                onClick={dictation.toggle}
              >
                {dictation.listening ? <MicOff aria-hidden="true" /> : <Mic aria-hidden="true" />}
              </Button>
            )}
            <Button
              type="button"
              size="icon"
              aria-label={t("funnel.assistantSend")}
              title={t("funnel.assistantSend")}
              disabled={ask.isPending || text.trim().length === 0}
              onClick={send}
            >
              {ask.isPending ? (
                <Loader2 className="animate-spin" aria-hidden="true" />
              ) : (
                <Send aria-hidden="true" />
              )}
            </Button>
          </div>
        </div>
      </section>

      <AlertDialog open={pendingDelete !== null} onOpenChange={() => setPendingDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("funnel.deleteChat")}</AlertDialogTitle>
            <AlertDialogDescription>{t("funnel.deleteChatConfirm")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("funnel.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (pendingDelete) remove.mutate(pendingDelete);
                setPendingDelete(null);
              }}
            >
              {t("funnel.deleteChat")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

/** One answer: the reading of the problem, the target with its arithmetic, the moves, the risks. */
function AnswerCard({
  message,
  currency,
  locale,
}: {
  message: Extract<ChatMessage, { role: "assistant" }>;
  currency: string;
  locale: Locale;
}) {
  const { t } = useI18n();
  const { answer } = message;
  const { goal } = answer;
  const money = (value: number) => formatMoney(value, currency, locale);
  const people = (value: number) => formatPeople(value, locale);
  const targetText =
    goal.metric === "revenue" || goal.metric === "profit"
      ? `${money(goal.target)} ${t(METRIC_LABELS[goal.metric])}`
      : `${people(goal.target)} ${t(METRIC_LABELS[goal.metric])}`;

  return (
    <article className="mr-auto w-full max-w-[95%] space-y-4 rounded-xl border border-border bg-card p-4">
      {answer.summary && <p className="text-sm">{answer.summary}</p>}

      {answer.diagnosis && (
        <div>
          <h4 className="text-xs font-bold tracking-wide text-muted-foreground uppercase">
            {t("funnel.diagnosisTitle")}
          </h4>
          <p className="mt-1 text-sm">{answer.diagnosis}</p>
        </div>
      )}

      <div className="rounded-lg bg-muted/60 p-3">
        <h4 className="text-xs font-bold tracking-wide text-muted-foreground uppercase">
          {t("funnel.goalHeading")}
        </h4>
        <p className="mt-1 text-base font-extrabold">
          {targetText} · {goal.horizonDays} {t("funnel.goalHorizon")}
        </p>
        {goal.reasoning && <p className="mt-1 text-sm text-muted-foreground">{goal.reasoning}</p>}

        <p className="mt-3 text-xs font-bold tracking-wide text-muted-foreground uppercase">
          {t("funnel.goalNeeds")}
        </p>
        <dl className="mt-1 grid grid-cols-2 gap-x-4 gap-y-1 text-sm sm:grid-cols-3">
          <Figure label={t("funnel.visitors")} value={people(goal.visitors)} />
          <Figure label={t("funnel.leads")} value={people(goal.leads)} />
          <Figure label={t("funnel.sales")} value={people(goal.sales)} />
          <Figure label={t("funnel.revenue")} value={money(goal.revenue)} />
          <Figure label={t("funnel.cost")} value={money(goal.cost)} />
          <Figure label={t("funnel.profit")} value={money(goal.profit)} />
        </dl>
        {!goal.reachable && (
          <p className="mt-2 text-sm font-semibold text-destructive">
            {t("funnel.goalUnreachable")}
          </p>
        )}
      </div>

      {answer.moves.length > 0 && (
        <div>
          <h4 className="text-xs font-bold tracking-wide text-muted-foreground uppercase">
            {t("funnel.movesTitle")}
          </h4>
          <ol className="mt-2 space-y-3">
            {answer.moves.map((move, index) => (
              <li key={index} className="border-l-2 border-primary/40 pl-3">
                <p className="text-sm font-bold">
                  {index + 1}. {move.title}
                </p>
                {move.why && (
                  <p className="text-sm text-muted-foreground">
                    <span className="font-semibold">{t("funnel.moveWhy")}:</span> {move.why}
                  </p>
                )}
                {move.how && (
                  <p className="text-sm">
                    <span className="font-semibold">{t("funnel.moveHow")}:</span> {move.how}
                  </p>
                )}
              </li>
            ))}
          </ol>
        </div>
      )}

      {answer.risks.length > 0 && (
        <div>
          <h4 className="text-xs font-bold tracking-wide text-muted-foreground uppercase">
            {t("funnel.risksTitle")}
          </h4>
          <ul className="mt-1 list-disc space-y-1 pl-5 text-sm">
            {answer.risks.map((risk, index) => (
              <li key={index}>{risk}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3 border-t border-border pt-3">
        <p className="flex-1 text-xs text-muted-foreground">{t("funnel.aiEstimates")}</p>
        {message.funnelId && (
          <Button asChild size="sm">
            <Link to="/funil/$funnelId" params={{ funnelId: message.funnelId }}>
              {t("funnel.openFunnel")}
              <ArrowRight aria-hidden="true" />
            </Link>
          </Button>
        )}
      </div>
    </article>
  );
}

function Figure({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="font-bold">{value}</dd>
    </div>
  );
}
