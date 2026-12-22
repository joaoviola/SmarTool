import { createServerFn } from "@tanstack/react-start";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

import { EMPTY_SETTINGS, workspaceSettingsSchema, type WorkspaceSettings } from "./workspace";

/**
 * Reading and writing one account's white-label settings. The row is created on the first save,
 * so an account that never opened this page costs nothing.
 */

export const getWorkspaceSettings = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<WorkspaceSettings> => {
    const { data: row, error } = await context.supabase
      .from("workspace_settings")
      .select("brand_name,logo_url,accent")
      .maybeSingle();
    if (error) {
      console.error("getWorkspaceSettings failed", error);
      throw new Error("Could not load the settings");
    }
    if (!row) return EMPTY_SETTINGS;
    return { brandName: row.brand_name, logoUrl: row.logo_url, accent: row.accent };
  });

export const saveWorkspaceSettings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => workspaceSettingsSchema.parse(data))
  .handler(async ({ data, context }): Promise<WorkspaceSettings> => {
    const { error } = await context.supabase.from("workspace_settings").upsert(
      {
        user_id: context.userId,
        brand_name: data.brandName,
        logo_url: data.logoUrl,
        accent: data.accent,
      },
      { onConflict: "user_id" },
    );
    if (error) {
      console.error("saveWorkspaceSettings failed", error);
      throw new Error("Could not save the settings");
    }
    return data;
  });
