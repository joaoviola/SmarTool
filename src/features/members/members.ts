import { z } from "zod";

/**
 * Who may use this installation.
 *
 * An admin creates the accounts and says how much of the app each one gets. There is no public
 * sign-up to police and no invitation e-mail to get lost: the admin sets the first password and
 * hands it over, which is the only flow that works when the people being added are colleagues in
 * the same room rather than strangers on the internet.
 */

export const ROLES = ["admin", "member"] as const;
export type Role = (typeof ROLES)[number];

export const MAX_MEMBER_NAME = 80;
/** Supabase will not accept anything shorter, and neither should we. */
export const MIN_PASSWORD = 8;

export const memberSchema = z.object({
  name: z
    .string()
    .trim()
    .catch("")
    .transform((v) => v.slice(0, MAX_MEMBER_NAME)),
  role: z.enum(ROLES).catch("member"),
  /** 0 means no ceiling. Counted against what the member owns, not what exists. */
  maxFunnels: z.coerce
    .number()
    .catch(0)
    .transform((v) => Math.min(10_000, Math.max(0, Math.floor(v)))),
  maxPages: z.coerce
    .number()
    .catch(0)
    .transform((v) => Math.min(10_000, Math.max(0, Math.floor(v)))),
  maxVsls: z.coerce
    .number()
    .catch(0)
    .transform((v) => Math.min(10_000, Math.max(0, Math.floor(v)))),
  active: z.boolean().catch(true),
});

export type MemberInput = z.infer<typeof memberSchema>;

export type Member = MemberInput & {
  userId: string;
  email: string;
  createdAt: string;
  /** What they have made so far, so a limit can be read against something. */
  counts: { funnels: number; pages: number; vsls: number };
};

export const EMPTY_MEMBER: MemberInput = {
  name: "",
  role: "member",
  maxFunnels: 0,
  maxPages: 0,
  maxVsls: 0,
  active: true,
};

/** A password nobody has to invent on the spot, and nobody can guess either. */
export function suggestPassword(): string {
  const alphabet = "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = new Uint32Array(14);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (n) => alphabet[n % alphabet.length]).join("");
}

/** Says whether a limit has been reached, and 0 never has. */
export function overLimit(used: number, limit: number): boolean {
  return limit > 0 && used >= limit;
}
