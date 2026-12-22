import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

import { memberSchema, MIN_PASSWORD, type Member, type Role } from "./members";

/**
 * Creating and changing accounts needs the service role, which never leaves the server. Every
 * one of these checks that the caller is an admin first, and reads that from the database
 * rather than from anything the browser sent — a claim in a request is not a permission.
 */
async function requireAdmin(userId: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin
    .from("members")
    .select("role")
    .eq("user_id", userId)
    .maybeSingle();
  if (data?.role !== "admin") throw new Error("not-admin");
  return supabaseAdmin;
}

/** What the signed-in person is allowed to do, for the app's own navigation. */
export const getMyMembership = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<{ role: Role; active: boolean }> => {
    const { data } = await context.supabase
      .from("members")
      .select("role,active")
      .eq("user_id", context.userId)
      .maybeSingle();
    return {
      role: data?.role === "admin" ? "admin" : "member",
      active: data?.active ?? true,
    };
  });

export const listMembers = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<{ members: Member[] }> => {
    const admin = await requireAdmin(context.userId);
    const { data: rows, error } = await admin
      .from("members")
      .select("*")
      .order("created_at", { ascending: true });
    if (error) {
      console.error("listMembers failed", error);
      throw new Error("Could not load the members");
    }

    // One count per table, then matched up here: three small queries beat a join that has to
    // be kept in step with every new feature that gets a limit.
    const owners = (rows ?? []).map((row) => row.user_id);
    const tally = async (table: "funnels" | "studio_pages" | "vsl_players") => {
      const { data } = await admin.from(table).select("user_id").in("user_id", owners);
      const counts = new Map<string, number>();
      for (const row of data ?? []) counts.set(row.user_id, (counts.get(row.user_id) ?? 0) + 1);
      return counts;
    };
    const [funnels, pages, vsls] = await Promise.all([
      tally("funnels"),
      tally("studio_pages"),
      tally("vsl_players"),
    ]);

    return {
      members: (rows ?? []).map((row) => ({
        userId: row.user_id,
        email: row.email,
        name: row.name ?? "",
        role: row.role === "admin" ? "admin" : "member",
        maxFunnels: row.max_funnels ?? 0,
        maxPages: row.max_pages ?? 0,
        maxVsls: row.max_vsls ?? 0,
        active: row.active ?? true,
        createdAt: row.created_at,
        counts: {
          funnels: funnels.get(row.user_id) ?? 0,
          pages: pages.get(row.user_id) ?? 0,
          vsls: vsls.get(row.user_id) ?? 0,
        },
      })),
    };
  });

export const createMember = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) =>
    z
      .object({
        email: z.email(),
        password: z.string().min(MIN_PASSWORD).max(200),
        member: memberSchema,
      })
      .parse(data),
  )
  .handler(async ({ data, context }): Promise<{ ok: true }> => {
    const admin = await requireAdmin(context.userId);
    // Confirmed on creation: the admin handed the password over in person, so there is no
    // inbox to wait on and no confirmation link to go missing.
    const { data: created, error } = await admin.auth.admin.createUser({
      email: data.email,
      password: data.password,
      email_confirm: true,
    });
    if (error || !created.user) {
      console.error("createMember failed", error);
      throw new Error(
        error?.message.toLowerCase().includes("already") ? "email-taken" : "create-failed",
      );
    }

    // The trigger already made the row; this fills in what the admin chose for it.
    const { error: saved } = await admin
      .from("members")
      .update({
        email: data.email,
        name: data.member.name,
        role: data.member.role,
        max_funnels: data.member.maxFunnels,
        max_pages: data.member.maxPages,
        max_vsls: data.member.maxVsls,
        active: data.member.active,
      })
      .eq("user_id", created.user.id);
    if (saved) {
      console.error("createMember settings failed", saved);
      throw new Error("create-failed");
    }
    return { ok: true };
  });

export const saveMember = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ userId: z.uuid(), member: memberSchema }).parse(data))
  .handler(async ({ data, context }): Promise<{ ok: true }> => {
    const admin = await requireAdmin(context.userId);
    // An admin who demotes or suspends themselves locks everyone out of the only door.
    if (data.userId === context.userId && (data.member.role !== "admin" || !data.member.active)) {
      throw new Error("last-admin");
    }
    const { error } = await admin
      .from("members")
      .update({
        name: data.member.name,
        role: data.member.role,
        max_funnels: data.member.maxFunnels,
        max_pages: data.member.maxPages,
        max_vsls: data.member.maxVsls,
        active: data.member.active,
      })
      .eq("user_id", data.userId);
    if (error) {
      console.error("saveMember failed", error);
      throw new Error("Could not save the member");
    }
    return { ok: true };
  });

export const setMemberPassword = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) =>
    z.object({ userId: z.uuid(), password: z.string().min(MIN_PASSWORD).max(200) }).parse(data),
  )
  .handler(async ({ data, context }): Promise<{ ok: true }> => {
    const admin = await requireAdmin(context.userId);
    const { error } = await admin.auth.admin.updateUserById(data.userId, {
      password: data.password,
    });
    if (error) {
      console.error("setMemberPassword failed", error);
      throw new Error("Could not change the password");
    }
    return { ok: true };
  });

export const removeMember = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ userId: z.uuid() }).parse(data))
  .handler(async ({ data, context }): Promise<{ ok: true }> => {
    const admin = await requireAdmin(context.userId);
    if (data.userId === context.userId) throw new Error("last-admin");
    const { error } = await admin.auth.admin.deleteUser(data.userId);
    if (error) {
      console.error("removeMember failed", error);
      throw new Error("Could not remove the member");
    }
    return { ok: true };
  });
