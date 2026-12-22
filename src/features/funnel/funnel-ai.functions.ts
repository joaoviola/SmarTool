import { notFound } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Json } from "@/integrations/supabase/types";

import { validateFunnel } from "./core/index.js";
import type { FunnelDoc } from "./core/index.js";
import {
  MAX_TOKENS,
  MODEL,
  OUTPUT_SCHEMA,
  buildDoc,
  inputSchema,
  planForGoal,
  systemPrompt,
} from "./funnel-ai";
import type { AssistantAnswer, Draft } from "./funnel-ai";
import {
  MAX_CHAT_CONTEXT_TURNS,
  MAX_CHAT_MESSAGE_LENGTH,
  MAX_CHAT_TITLE_LENGTH,
  assistantMessage,
  parseStoredMessages,
  userMessage,
  type ChatMessage,
} from "./funnel-chats";

/**
 * Funnel drafting with Claude. Three rules hold this file together:
 *   1. The key lives only in ANTHROPIC_API_KEY, read here, on the server. It never has a VITE_
 *      prefix and never reaches the browser.
 *   2. The model may only name elements that exist in the catalog, and the document it produces
 *      goes through `validateFunnel` before this function returns it.
 *   3. A failure (missing key, no credit, bad output) comes back as a short code the editor turns
 *      into a sentence, never as a broken canvas.
 */

type Turn = { role: "user" | "assistant"; text: string };

/** One request to Claude, with every failure reduced to a code the interface can translate. */
async function askClaude(
  turns: Turn[],
  currency: string,
  locale: "pt" | "en",
): Promise<{ draft: Draft; raw: string }> {
  const apiKey = process.env["ANTHROPIC_API_KEY"];
  if (!apiKey) throw new Error("ai-no-key");

  // Imported here, not at the top of the file, so the SDK is never part of a client bundle.
  const { default: Anthropic } = await import("@anthropic-ai/sdk");
  const client = new Anthropic({ apiKey });

  let response;
  try {
    response = await client.messages.create({
      model: MODEL,
      max_tokens: MAX_TOKENS,
      thinking: { type: "adaptive" },
      // The catalog is the same on every request, so it is worth caching; the conversation
      // that follows it is what changes.
      system: [
        {
          type: "text",
          text: systemPrompt(locale, currency),
          cache_control: { type: "ephemeral" },
        },
      ],
      output_config: { format: { type: "json_schema", schema: OUTPUT_SCHEMA } },
      messages: turns.map((turn) => ({ role: turn.role, content: turn.text })),
    });
  } catch (error) {
    if (error instanceof Anthropic.AuthenticationError) throw new Error("ai-bad-key");
    if (error instanceof Anthropic.RateLimitError) throw new Error("ai-rate-limit");
    if (error instanceof Anthropic.APIConnectionError) throw new Error("ai-offline");
    // An empty balance arrives as a 400, not as a billing-specific class.
    if (
      error instanceof Anthropic.APIError &&
      typeof error.message === "string" &&
      error.message.includes("credit balance")
    ) {
      throw new Error("ai-no-credit");
    }
    console.error("Claude request failed", error);
    throw new Error("ai-failed");
  }

  if (response.stop_reason === "refusal") throw new Error("ai-refused");
  if (response.stop_reason === "max_tokens") throw new Error("ai-too-long");

  const raw = response.content
    .filter((block) => block.type === "text")
    .map((block) => block.text)
    .join("");

  let draft: Draft;
  try {
    draft = JSON.parse(raw) as Draft;
  } catch {
    console.error("Claude returned text that is not JSON");
    throw new Error("ai-failed");
  }
  if (!Array.isArray(draft.nodes) || draft.nodes.length === 0) throw new Error("ai-empty");
  return { draft, raw };
}

/** Draft into document plus the numbers behind the goal, or a code if the document is unusable. */
function readDraft(
  draft: Draft,
  currency: string,
  locale: "pt" | "en",
): { doc: FunnelDoc; answer: AssistantAnswer } {
  const doc = buildDoc(draft, currency, locale);
  const errors = validateFunnel(doc);
  if (errors.length > 0) {
    console.error("Claude produced an invalid funnel", errors);
    throw new Error("ai-invalid");
  }
  const goal = draft.goal ?? { metric: "sales", target: 0, horizonDays: 30, reasoning: "" };
  return {
    doc,
    answer: {
      title: (draft.name || "").trim(),
      summary: (draft.summary || "").trim(),
      diagnosis: (draft.diagnosis || "").trim(),
      moves: Array.isArray(draft.moves) ? draft.moves : [],
      risks: Array.isArray(draft.risks) ? draft.risks : [],
      goal: planForGoal(doc, goal),
    },
  };
}

/**
 * The editor's pop-up: propose a document for the funnel already open. Nothing is written here —
 * the editor decides whether the proposal reaches the canvas.
 */
export const draftFunnelWithAi = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => inputSchema.parse(data))
  .handler(async ({ data }): Promise<{ doc: FunnelDoc; answer: AssistantAnswer; raw: string }> => {
    const { draft, raw } = await askClaude(data.turns, data.currency, data.locale);
    const { doc, answer } = readDraft(draft, data.currency, data.locale);
    return { doc, answer, raw };
  });

const askInput = z.object({
  chatId: z.uuid().nullable(),
  message: z.string().trim().min(1).max(MAX_CHAT_MESSAGE_LENGTH),
  currency: z.string().trim().min(1).max(8),
  locale: z.enum(["pt", "en"]),
});

/**
 * The assistant tab: one message in, a saved funnel and a saved conversation out. The funnel is
 * created as a draft so nothing is published without the owner looking at it first.
 */
export const askFunnelAssistant = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => askInput.parse(data))
  .handler(
    async ({
      data,
      context,
    }): Promise<{
      chatId: string;
      title: string;
      funnelId: string;
      messages: ChatMessage[];
    }> => {
      // An existing thread gives the model what was already agreed; a new one starts clean.
      let history: ChatMessage[] = [];
      let chatTitle = "";
      if (data.chatId) {
        const { data: row, error } = await context.supabase
          .from("funnel_chats")
          .select("id,title,messages")
          .eq("id", data.chatId)
          .maybeSingle();
        if (error) {
          console.error("askFunnelAssistant could not read the chat", error);
          throw new Error("chat-read-failed");
        }
        if (!row) throw notFound();
        history = parseStoredMessages(row.messages);
        chatTitle = row.title;
      }

      const turns: Turn[] = [
        ...history
          .slice(-MAX_CHAT_CONTEXT_TURNS)
          .map((message) =>
            message.role === "user"
              ? { role: "user" as const, text: message.text }
              : { role: "assistant" as const, text: message.raw },
          )
          // A thread written before an answer carried its raw JSON has nothing to replay.
          .filter((turn) => turn.text.trim().length > 0),
        { role: "user", text: data.message },
      ];

      const { draft, raw } = await askClaude(turns, data.currency, data.locale);
      const { doc, answer } = readDraft(draft, data.currency, data.locale);

      const funnelTitle = (answer.title || data.message).slice(0, 120).trim() || "Funil";
      const { data: funnelRow, error: funnelError } = await context.supabase
        .from("funnels")
        .insert({
          user_id: context.userId,
          title: funnelTitle,
          status: "draft",
          content: doc as unknown as NonNullable<Json>,
        })
        .select("id")
        .single();
      if (funnelError) {
        console.error("askFunnelAssistant could not save the funnel", funnelError);
        throw new Error("funnel-save-failed");
      }

      const messages: ChatMessage[] = [
        ...history,
        userMessage(data.message),
        assistantMessage(answer, funnelRow.id, funnelTitle, raw),
      ];
      const storedMessages = messages as unknown as NonNullable<Json>;
      const title = (chatTitle || funnelTitle).slice(0, MAX_CHAT_TITLE_LENGTH);

      if (data.chatId) {
        const { error } = await context.supabase
          .from("funnel_chats")
          .update({ messages: storedMessages, funnel_id: funnelRow.id, title })
          .eq("id", data.chatId);
        if (error) {
          console.error("askFunnelAssistant could not save the chat", error);
          throw new Error("chat-save-failed");
        }
        return { chatId: data.chatId, title, funnelId: funnelRow.id, messages };
      }

      const { data: chatRow, error } = await context.supabase
        .from("funnel_chats")
        .insert({
          user_id: context.userId,
          title,
          messages: storedMessages,
          funnel_id: funnelRow.id,
        })
        .select("id")
        .single();
      if (error) {
        console.error("askFunnelAssistant could not start the chat", error);
        throw new Error("chat-save-failed");
      }
      return { chatId: chatRow.id, title, funnelId: funnelRow.id, messages };
    },
  );
