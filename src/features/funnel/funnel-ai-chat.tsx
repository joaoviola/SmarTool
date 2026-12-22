import { useMutation } from "@tanstack/react-query";
import { Loader2, Send, Sparkles, TriangleAlert } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { useI18n } from "@/lib/i18n/language-context";
import type { TranslationKey } from "@/lib/i18n/translations";

import type { FunnelDoc, Locale } from "./core/index.js";
import { draftFunnelWithAi } from "./funnel-ai.functions";

/**
 * Describe a funnel in plain words, read the proposal, then accept or ask for a change.
 * Nothing touches the canvas until "apply" is pressed, and applying is one undo step.
 */

const MAX_DESCRIPTION = 2000;
/** The server accepts twelve turns; leaving room means the oldest ones drop instead of erroring. */
const MAX_TURNS = 12;

type Entry =
  | { role: "user"; text: string }
  | { role: "assistant"; raw: string; summary: string; doc: FunnelDoc };

const ERRORS: Record<string, TranslationKey> = {
  "ai-no-key": "funnel.aiErrorNoKey",
  "ai-bad-key": "funnel.aiErrorBadKey",
  "ai-rate-limit": "funnel.aiErrorRateLimit",
  "ai-no-credit": "funnel.aiErrorNoCredit",
  "ai-offline": "funnel.aiErrorOffline",
  "ai-refused": "funnel.aiErrorRefused",
  "ai-too-long": "funnel.aiErrorTooLong",
  "ai-invalid": "funnel.aiErrorInvalid",
  "ai-empty": "funnel.aiErrorInvalid",
};

/** The server throws short codes; anything else is reported as a plain failure. */
function errorKey(error: unknown): TranslationKey {
  const message = error instanceof Error ? error.message : "";
  for (const [code, key] of Object.entries(ERRORS)) {
    if (message.includes(code)) return key;
  }
  return "funnel.aiErrorFailed";
}

export function FunnelAiChat({
  currency,
  locale,
  onApply,
}: {
  currency: string;
  locale: Locale;
  onApply: (doc: FunnelDoc) => void;
}) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [text, setText] = useState("");
  const [failure, setFailure] = useState<TranslationKey | null>(null);
  const transcript = useRef<HTMLDivElement | null>(null);

  const draft = useMutation({
    mutationFn: (next: Entry[]) =>
      draftFunnelWithAi({
        data: {
          currency,
          locale,
          turns: next
            .slice(-MAX_TURNS)
            .map((entry) =>
              entry.role === "user"
                ? { role: "user" as const, text: entry.text }
                : { role: "assistant" as const, text: entry.raw },
            ),
        },
      }),
    onSuccess: (result) => {
      setEntries((past) => [
        ...past,
        { role: "assistant", raw: result.raw, summary: result.answer.summary, doc: result.doc },
      ]);
    },
    onError: (error) => setFailure(errorKey(error)),
  });

  // Keep the newest message in view as the conversation grows.
  useEffect(() => {
    const node = transcript.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [entries, draft.isPending]);

  const send = () => {
    const described = text.trim();
    if (!described || draft.isPending) return;
    const next: Entry[] = [...entries, { role: "user", text: described }];
    setEntries(next);
    setText("");
    setFailure(null);
    draft.mutate(next);
  };

  const proposal = entries.at(-1);
  const latest = proposal?.role === "assistant" ? proposal : null;

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setFailure(null);
      }}
    >
      <DialogTrigger asChild>
        <Button type="button" variant="outline" size="sm">
          <Sparkles aria-hidden="true" />
          {t("funnel.ai")}
        </Button>
      </DialogTrigger>
      <DialogContent
        className="flex max-h-[85vh] flex-col gap-4 sm:max-w-xl"
        // A stray click on the backdrop must not throw away a conversation that is under way;
        // the X and Escape still close it.
        onInteractOutside={(event) => event.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle>{t("funnel.aiTitle")}</DialogTitle>
          <DialogDescription>{t("funnel.aiIntro")}</DialogDescription>
        </DialogHeader>

        <div
          ref={transcript}
          className="flex min-h-32 flex-1 flex-col gap-3 overflow-y-auto rounded-lg border border-border bg-muted/40 p-3"
        >
          {entries.length === 0 && !draft.isPending && (
            <p className="m-auto max-w-sm text-center text-sm text-muted-foreground">
              {t("funnel.aiPlaceholder")}
            </p>
          )}

          {entries.map((entry, index) =>
            entry.role === "user" ? (
              <p
                key={index}
                className="ml-auto max-w-[85%] rounded-lg bg-primary px-3 py-2 text-sm text-primary-foreground"
              >
                {entry.text}
              </p>
            ) : (
              <div
                key={index}
                className="mr-auto max-w-[90%] rounded-lg border border-border bg-background p-3"
              >
                <p className="text-sm">{entry.summary}</p>
                <p className="mt-2 text-xs font-semibold text-muted-foreground">
                  {t("funnel.aiProposal")}: {entry.doc.nodes.length} {t("funnel.aiSteps")},{" "}
                  {entry.doc.edges.length} {t("funnel.aiArrows")}
                </p>
              </div>
            ),
          )}

          {draft.isPending && (
            <p className="mr-auto inline-flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              {t("funnel.aiWorking")}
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

        {latest && (
          <div className="flex flex-wrap items-center gap-2 rounded-lg border border-border p-3">
            <p className="flex-1 text-xs text-muted-foreground">
              {t("funnel.aiEstimates")} {t("funnel.aiReplaceWarning")}
            </p>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setEntries([]);
                setFailure(null);
              }}
            >
              {t("funnel.aiDiscard")}
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={() => {
                onApply(latest.doc);
                setOpen(false);
                setEntries([]);
              }}
            >
              {t("funnel.aiApply")}
            </Button>
          </div>
        )}

        <div className="flex items-end gap-2">
          <Textarea
            value={text}
            maxLength={MAX_DESCRIPTION}
            rows={3}
            aria-label={t("funnel.aiTitle")}
            placeholder={latest ? t("funnel.aiRefine") : t("funnel.aiPlaceholder")}
            onChange={(event) => setText(event.target.value)}
            onKeyDown={(event) => {
              // Enter sends, Shift+Enter breaks the line — the usual chat behaviour.
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                send();
              }
            }}
          />
          <Button
            type="button"
            size="icon"
            aria-label={t("funnel.aiSend")}
            title={t("funnel.aiSend")}
            disabled={draft.isPending || text.trim().length === 0}
            onClick={send}
          >
            {draft.isPending ? (
              <Loader2 className="animate-spin" aria-hidden="true" />
            ) : (
              <Send aria-hidden="true" />
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
