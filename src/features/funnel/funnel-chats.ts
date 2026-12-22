import { z } from "zod";

import { GOAL_METRICS } from "./funnel-ai";
import type { AssistantAnswer } from "./funnel-ai";

/**
 * A conversation with the funnel assistant, as it is stored and as the page reads it.
 * The turns live in one JSON column, so anything that was written by an older version of the
 * app has to survive being read by this one: every field is parsed, and a message that cannot
 * be understood is dropped rather than allowed to break the thread.
 */

export const MAX_CHAT_TITLE_LENGTH = 160;
export const MAX_CHATS_PAGE = 60;
export const MAX_CHAT_MESSAGE_LENGTH = 4000;
/** How many earlier turns travel back to the model. Older ones stay on screen but not in context. */
export const MAX_CHAT_CONTEXT_TURNS = 10;

const moveSchema = z.object({
  title: z.string().default(""),
  why: z.string().default(""),
  how: z.string().default(""),
});

const goalSchema = z.object({
  metric: z.enum(GOAL_METRICS).catch("sales"),
  target: z.number().catch(0),
  horizonDays: z.number().catch(30),
  reasoning: z.string().default(""),
  reachable: z.boolean().catch(false),
  visitors: z.number().catch(0),
  leads: z.number().catch(0),
  sales: z.number().catch(0),
  revenue: z.number().catch(0),
  cost: z.number().catch(0),
  profit: z.number().catch(0),
});

const answerSchema = z.object({
  title: z.string().default(""),
  summary: z.string().default(""),
  diagnosis: z.string().default(""),
  moves: z.array(moveSchema).default([]),
  risks: z.array(z.string()).default([]),
  goal: goalSchema,
});

const messageSchema = z.discriminatedUnion("role", [
  z.object({
    role: z.literal("user"),
    text: z.string(),
    at: z.string(),
  }),
  z.object({
    role: z.literal("assistant"),
    at: z.string(),
    answer: answerSchema,
    funnelId: z.string().nullable().catch(null),
    funnelTitle: z.string().default(""),
    /** The model's own JSON, replayed when the conversation continues. */
    raw: z.string().default(""),
  }),
]);

export type ChatMessage = z.infer<typeof messageSchema>;
export type StoredAnswer = z.infer<typeof answerSchema>;

export type FunnelChatSummary = {
  id: string;
  title: string;
  updatedAt: string;
  funnelId: string | null;
  /** First line of the opening question, for the list. */
  preview: string;
};

export type FunnelChatDetail = FunnelChatSummary & { messages: ChatMessage[] };

/** Stored JSON in, usable turns out. A damaged entry is skipped, never thrown. */
export function parseStoredMessages(value: unknown): ChatMessage[] {
  if (!Array.isArray(value)) return [];
  const messages: ChatMessage[] = [];
  for (const entry of value) {
    const parsed = messageSchema.safeParse(entry);
    if (parsed.success) messages.push(parsed.data);
  }
  return messages;
}

export function previewOf(messages: ChatMessage[]): string {
  const first = messages.find((message) => message.role === "user");
  return first ? first.text.replace(/\s+/g, " ").slice(0, 160) : "";
}

export function userMessage(text: string): ChatMessage {
  return { role: "user", text, at: new Date().toISOString() };
}

export function assistantMessage(
  answer: AssistantAnswer,
  funnelId: string | null,
  funnelTitle: string,
  raw: string,
): ChatMessage {
  return { role: "assistant", at: new Date().toISOString(), answer, funnelId, funnelTitle, raw };
}
