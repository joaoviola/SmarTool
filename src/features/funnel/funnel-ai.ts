import { z } from "zod";

import { ELEMENTS, createFunnel, forecast, newId, trafficForGoal } from "./core/index.js";
import type { FunnelDoc, FunnelEdge, FunnelNode, FunnelNote, FunnelStage } from "./core/index.js";

/**
 * Everything the AI assistant needs that does not touch the network: the request shape, the JSON
 * schema Claude must answer with, the prompt, the turn from its answer into a funnel document,
 * and the arithmetic behind the goal. Kept apart from the server function so it can be read and
 * exercised on its own.
 *
 * The division of labour matters: Claude chooses the steps, the arrows and the conversion rates;
 * the numbers shown to the user — how many visitors a goal needs, how many contacts that is —
 * come from this project's own forecast engine running on those rates.
 */

export const MODEL = "claude-opus-5";
/** Enough for the thinking plus a document of ~15 nodes and its strategy. */
export const MAX_TOKENS = 16_000;

// The grid the model works on: it names a column and a row, we turn those into canvas points.
// Columns read left to right as the stages of the funnel; rows separate parallel branches.
const ORIGIN_X = 220;
const ORIGIN_Y = 200;
const COL_GAP = 280;
const ROW_GAP = 230;

const colX = (col: number) => ORIGIN_X + col * COL_GAP;
const rowY = (row: number) => ORIGIN_Y + row * ROW_GAP;

const TYPE_IDS = ELEMENTS.map((element) => element.id);

export const GOAL_METRICS = ["sales", "leads", "revenue", "profit"] as const;
export type GoalMetric = (typeof GOAL_METRICS)[number];

const turnSchema = z.object({
  role: z.enum(["user", "assistant"]),
  text: z.string().trim().min(1).max(20_000),
});

export const inputSchema = z.object({
  turns: z.array(turnSchema).min(1).max(12),
  currency: z.string().trim().min(1).max(8),
  locale: z.enum(["pt", "en"]),
});

/**
 * What we ask Claude to return. Structured outputs accept a narrow slice of JSON Schema: every
 * object needs `additionalProperties: false`, and nothing here may be recursive or carry numeric
 * bounds. Every field is required and a zero or empty string means "leave it unset", which keeps
 * the shape fixed instead of relying on the model to omit keys.
 */
export const OUTPUT_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: [
    "name",
    "summary",
    "diagnosis",
    "goal",
    "moves",
    "risks",
    "nodes",
    "edges",
    "stages",
    "notes",
  ],
  properties: {
    name: {
      type: "string",
      description: "Title for this funnel, specific to the business. Not 'Funnel 1'.",
    },
    summary: {
      type: "string",
      description:
        "Two or three sentences for the person who asked: what this funnel does and why it is shaped this way.",
    },
    diagnosis: {
      type: "string",
      description:
        "What you read as the real problem behind the request, in their own terms. Name the bottleneck you are solving, not a description of the funnel.",
    },
    goal: {
      type: "object",
      additionalProperties: false,
      required: ["metric", "target", "horizonDays", "reasoning"],
      properties: {
        metric: { type: "string", enum: [...GOAL_METRICS] },
        target: { type: "number", description: "The figure to reach in the horizon below." },
        horizonDays: { type: "integer", description: "Days to reach it, usually 30 or 90." },
        reasoning: { type: "string", description: "One sentence on why this target is realistic." },
      },
    },
    moves: {
      type: "array",
      description:
        "Three to six things to actually do, in order. Each one specific enough to start tomorrow.",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["title", "why", "how"],
        properties: {
          title: { type: "string", description: "The action, in a few words." },
          why: {
            type: "string",
            description: "Which number in this funnel it moves, and roughly by how much.",
          },
          how: {
            type: "string",
            description:
              "Concrete execution: the offer, the channel, the copy angle, the budget or the tool. No generic advice.",
          },
        },
      },
    },
    risks: {
      type: "array",
      description: "One to three things most likely to break this plan, each with what to watch.",
      items: { type: "string" },
    },
    nodes: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["ref", "type", "label", "col", "row", "visitors", "cost", "price", "note"],
        properties: {
          ref: { type: "string", description: "Your own short name for this step, e.g. 'ads'." },
          type: { type: "string", enum: TYPE_IDS },
          label: { type: "string", description: "Short label shown on the canvas." },
          col: { type: "integer", description: "Column, 0 on the left." },
          row: { type: "integer", description: "Row, 0 at the top. Use rows for parallel paths." },
          visitors: {
            type: "number",
            description: "People entering per month. Only for traffic sources; 0 everywhere else.",
          },
          cost: { type: "number", description: "Monthly spend on this step, 0 when it is free." },
          price: {
            type: "number",
            description: "Price charged on a purchase step, 0 when nothing is sold here.",
          },
          note: { type: "string", description: "One short remark, or an empty string." },
        },
      },
    },
    edges: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["from", "to", "kind", "rate"],
        properties: {
          from: { type: "string", description: "ref of the step people leave." },
          to: { type: "string", description: "ref of the step they arrive at." },
          kind: {
            type: "string",
            enum: ["flow", "followup", "no", "link"],
            description:
              "flow = the main path, followup = a message chasing them, no = those who refused, link = a line that moves nobody.",
          },
          rate: {
            type: "number",
            description: "Percentage of people who take this path, 0 to 100. Ignored for 'link'.",
          },
        },
      },
    },
    stages: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["label", "fromCol", "toCol"],
        properties: {
          label: { type: "string" },
          fromCol: { type: "integer" },
          toCol: { type: "integer" },
        },
      },
    },
    notes: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["text", "col", "row"],
        properties: {
          text: { type: "string" },
          col: { type: "integer" },
          row: { type: "integer" },
        },
      },
    },
  },
} as const;

export type Draft = {
  name: string;
  summary: string;
  diagnosis: string;
  goal: { metric: GoalMetric; target: number; horizonDays: number; reasoning: string };
  moves: { title: string; why: string; how: string }[];
  risks: string[];
  nodes: {
    ref: string;
    type: string;
    label: string;
    col: number;
    row: number;
    visitors: number;
    cost: number;
    price: number;
    note: string;
  }[];
  edges: { from: string; to: string; kind: FunnelEdge["kind"]; rate: number }[];
  stages: { label: string; fromCol: number; toCol: number }[];
  notes: { text: string; col: number; row: number }[];
};

/** What the funnel has to carry for the goal to be met, worked out from the forecast engine. */
export type GoalPlan = {
  metric: GoalMetric;
  target: number;
  horizonDays: number;
  reasoning: string;
  /** null when the goal cannot be reached by scaling traffic alone. */
  reachable: boolean;
  visitors: number;
  leads: number;
  sales: number;
  revenue: number;
  cost: number;
  profit: number;
};

export type AssistantAnswer = {
  title: string;
  summary: string;
  diagnosis: string;
  moves: { title: string; why: string; how: string }[];
  risks: string[];
  goal: GoalPlan;
};

function catalogForPrompt(locale: "pt" | "en"): string {
  return ELEMENTS.map((element) => `${element.id} = ${element.name[locale]}`).join("\n");
}

export function systemPrompt(locale: "pt" | "en", currency: string): string {
  const language = locale === "pt" ? "Portuguese" : "English";
  return [
    "You are a direct-response marketer who has run funnels for small and mid-sized businesses, and you answer with the funnel itself: the steps, the arrows between them, the rates, and the few moves that actually shift the result.",
    "",
    "How to answer:",
    "- Read for the bottleneck, not the request. Someone asking for 'more traffic' usually has an offer or follow-up problem, and the diagnosis should say so when the description supports it.",
    "- Be specific to what they described: their product, their price, their channel, their market. A plan that would fit any business is a failed answer.",
    "- Moves name the thing to do: the offer to test, the angle of the message, the budget split, the step to cut. Never 'improve your copy' or 'engage your audience'.",
    "- If the description is missing something you need (price, channel, current numbers), assume a sensible value, build the funnel anyway, and say in the summary which assumption to correct.",
    "",
    "Rules for the diagram:",
    "- Every node 'type' must be an id from the catalog below. Never invent one.",
    `- Labels, stage names, notes and all prose are written in ${language}.`,
    "- Start with at least one traffic source and give it a monthly 'visitors' figure. Every other step gets visitors 0 — the forecast derives those from the arrow rates.",
    "- Only a few steps are counted. Put an 'action.lead' after a capture page or a conversation, an 'action.purchase' where the first sale happens and an 'action.extra' for an upsell. Without them the forecast reports zero contacts and zero sales, however many pages the funnel has.",
    "- Each arrow carries the share of people who continue. Keep the rates honest for this market: a cold ad to a landing page converts single digits, an opt-in page 20 to 40, a checkout 1 to 5 of the visitors who reach it.",
    "- The arrows leaving one step must not add up to more than 100.",
    `- Prices and costs are in ${currency}. Put a price only on a step where money is taken.`,
    "- Lay the main path along row 0, one column per step. Put upsells, follow-ups and refusals on rows 1 and 2.",
    "- Between 5 and 15 nodes. Build what was asked for, not a catalogue of everything possible.",
    "- Stages group columns ('Attract', 'Convert', 'Deliver'). Notes explain a decision on the canvas.",
    "- The goal is the figure they should be aiming at in the horizon you choose. The app works out, from your rates, how many visitors and contacts that needs — so the rates have to be ones you would defend.",
    "",
    "Catalog:",
    catalogForPrompt(locale),
  ].join("\n");
}

export function buildDoc(draft: Draft, currency: string, locale: "pt" | "en"): FunnelDoc {
  const base = createFunnel({ name: draft.name.trim() || "Funil", currency, locale });

  // The model talks in refs ('ads'); the document needs real ids, and an arrow pointing at a ref
  // that was never defined is dropped rather than stored as a dangling edge.
  const idByRef = new Map<string, string>();
  const nodes: FunnelNode[] = [];
  for (const node of draft.nodes) {
    if (idByRef.has(node.ref)) continue;
    const id = newId("n");
    idByRef.set(node.ref, id);
    const data: NonNullable<FunnelNode["data"]> = {};
    if (node.visitors > 0) data.visitors = node.visitors;
    if (node.cost > 0) data.cost = node.cost;
    if (node.price > 0) data.price = node.price;
    const note = node.note.trim();
    if (note) data.note = note;
    nodes.push({
      id,
      type: node.type,
      label: node.label.trim(),
      x: colX(node.col),
      y: rowY(node.row),
      ...(Object.keys(data).length > 0 ? { data } : {}),
    });
  }

  const edges: FunnelEdge[] = [];
  for (const edge of draft.edges) {
    const from = idByRef.get(edge.from);
    const to = idByRef.get(edge.to);
    if (!from || !to || from === to) continue;
    edges.push({
      id: newId("e"),
      from,
      to,
      kind: edge.kind,
      rate: edge.kind === "link" ? null : Math.min(100, Math.max(0, edge.rate)),
    });
  }

  const stages: FunnelStage[] = draft.stages
    .filter((stage) => stage.label.trim() && stage.toCol >= stage.fromCol)
    .map((stage) => ({
      id: newId("s"),
      label: stage.label.trim(),
      x: colX(stage.fromCol) - 110,
      w: colX(stage.toCol) - colX(stage.fromCol) + 220,
    }));

  const notes: FunnelNote[] = draft.notes
    .filter((note) => note.text.trim())
    .map((note) => ({
      id: newId("t"),
      text: note.text.trim(),
      x: colX(note.col) - 110,
      y: rowY(note.row) + 90,
      w: 220,
    }));

  return { ...base, nodes, edges, stages, notes };
}

/**
 * How much traffic the goal needs, and what the rest of the funnel looks like at that level.
 * `trafficForGoal` returns the multiplier to apply to today's sources; everything else is the
 * current forecast scaled by it, so the contacts figure is the same arithmetic the canvas shows.
 */
export function planForGoal(
  doc: FunnelDoc,
  goal: { metric: GoalMetric; target: number; horizonDays: number; reasoning: string },
): GoalPlan {
  const now = forecast(doc).summary;
  const needed = goal.target > 0 ? trafficForGoal(doc, goal.metric, goal.target) : null;
  const multiplier = needed ? needed.multiplier : 1;
  const round = (value: number) => Math.round(value * multiplier);

  return {
    metric: goal.metric,
    target: goal.target,
    horizonDays: goal.horizonDays,
    reasoning: goal.reasoning.trim(),
    reachable: needed !== null,
    visitors: needed ? Math.round(needed.visitors) : Math.round(now.visitors),
    leads: round(now.leads),
    sales: round(now.sales),
    revenue: round(now.revenue),
    cost: round(now.cost),
    profit: round(now.profit),
  };
}
