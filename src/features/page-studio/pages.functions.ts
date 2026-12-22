import { notFound } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Json } from "@/integrations/supabase/types";

import {
  MAX_PAGE_NAME,
  parseAssets,
  parseReport,
  parseSource,
  parseTracking,
  trackingSchema,
  type StudioPage,
  type StudioPageSummary,
} from "./pages";

/**
 * Storing and bringing in pages. Every call checks the login through the middleware and every
 * query is scoped by the owner's own row-level security, so a page of someone else is simply
 * not there to be found.
 */

const LIST_COLUMNS = "id,name,source,report,updated_at";
const FULL_COLUMNS = "id,name,html,assets,source,report,tracking,revision,updated_at";

export const listStudioPages = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ limit: z.number().int().min(1).max(200) }).parse(data))
  .handler(async ({ data, context }): Promise<{ pages: StudioPageSummary[] }> => {
    const { data: rows, error } = await context.supabase
      .from("studio_pages")
      .select(LIST_COLUMNS)
      .is("deleted_at", null)
      .order("updated_at", { ascending: false })
      .limit(data.limit);
    if (error) {
      console.error("listStudioPages failed", error);
      throw new Error("Could not load the pages");
    }
    const pages = (rows ?? []).map((row) => {
      const source = parseSource(row.source);
      const report = parseReport(row.report);
      return {
        id: row.id,
        name: row.name,
        mode: source.mode,
        url: source.url,
        fidelity: report.fidelity ? report.fidelity.score : null,
        updatedAt: row.updated_at,
      };
    });
    return { pages };
  });

export const getStudioPage = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ id: z.uuid() }).parse(data))
  .handler(async ({ data, context }): Promise<StudioPage> => {
    const { data: row, error } = await context.supabase
      .from("studio_pages")
      .select(FULL_COLUMNS)
      .eq("id", data.id)
      .is("deleted_at", null)
      .maybeSingle();
    if (error) {
      console.error("getStudioPage failed", error);
      throw new Error("Could not load the page");
    }
    if (!row) throw notFound();
    const source = parseSource(row.source);
    const report = parseReport(row.report);
    return {
      id: row.id,
      name: row.name,
      mode: source.mode,
      url: source.url,
      fidelity: report.fidelity ? report.fidelity.score : null,
      updatedAt: row.updated_at,
      html: row.html,
      assets: parseAssets(row.assets),
      report,
      tracking: parseTracking(row.tracking),
      revision: row.revision,
    };
  });

const importInput = z.object({
  url: z.url().max(2048),
  brief: z.string().trim().max(2000),
  lang: z.enum(["pt", "en"]),
});

/** Short codes the interface turns into a sentence, so a failure is never a stack trace. */
const IMPORT_ERRORS = new Set([
  "login-or-payment-page",
  "blocked-address",
  "invalid-url",
  "host-not-found",
  "too-large",
  "too-many-redirects",
  "page-did-not-open",
  "import-timeout",
  "declaration-required",
  "no-html-file",
]);

export const importStudioPage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => importInput.parse(data))
  .handler(async ({ data, context }): Promise<{ id: string }> => {
    // Imported here so neither Playwright nor the importer is ever bundled for the browser.
    const { runImport } = await import("./importer.server");
    const { completeWithClaude } = await import("./writer.server");

    const complete = completeWithClaude();
    let outcome;
    try {
      outcome = await runImport({
        url: data.url,
        lang: data.lang,
        ...(data.brief ? { brief: data.brief } : {}),
        ...(complete && data.brief ? { complete } : {}),
      });
    } catch (error) {
      const code = error instanceof Error ? error.message : "";
      if (IMPORT_ERRORS.has(code)) throw new Error(`studio-${code}`);
      // An HTTP status from the site itself, e.g. "http-403".
      if (/^http-\d{3}$/.test(code)) throw new Error("studio-site-refused");
      console.error("importStudioPage failed", error);
      throw new Error("studio-failed");
    }

    const { data: row, error } = await context.supabase
      .from("studio_pages")
      .insert({
        user_id: context.userId,
        name: outcome.name.slice(0, MAX_PAGE_NAME),
        html: outcome.html,
        assets: outcome.assets as unknown as NonNullable<Json>,
        source: {
          mode: outcome.mode,
          url: outcome.url,
          permission: outcome.permission,
        } as unknown as NonNullable<Json>,
        report: {
          fidelity: outcome.fidelity,
          notes: outcome.notes,
          missingImages: outcome.missingImages,
          locked: outcome.locked,
        } as unknown as NonNullable<Json>,
      })
      .select("id")
      .single();
    if (error) {
      console.error("importStudioPage could not save", error);
      throw new Error("studio-save-failed");
    }
    return { id: row.id };
  });

export const renameStudioPage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) =>
    z.object({ id: z.uuid(), name: z.string().trim().min(1).max(MAX_PAGE_NAME) }).parse(data),
  )
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("studio_pages")
      .update({ name: data.name })
      .eq("id", data.id);
    if (error) {
      console.error("renameStudioPage failed", error);
      throw new Error("Could not rename the page");
    }
    return { ok: true };
  });

/** Pages go to a bin first; nothing an import spent ninety seconds on disappears on one click. */
export const trashStudioPage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ id: z.uuid() }).parse(data))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("studio_pages")
      .update({ deleted_at: new Date().toISOString() })
      .eq("id", data.id);
    if (error) {
      console.error("trashStudioPage failed", error);
      throw new Error("Could not delete the page");
    }
    return { ok: true };
  });

/**
 * Saves the edited page. `revision` is the copy the editor started from: if the row moved on
 * since, another tab saved first and this write is refused instead of quietly winning.
 */
export const saveStudioPage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) =>
    z
      .object({
        id: z.uuid(),
        html: z.string().max(5_000_000),
        revision: z.number().int().min(1),
      })
      .parse(data),
  )
  .handler(async ({ data, context }): Promise<{ revision: number }> => {
    const { data: row, error } = await context.supabase
      .from("studio_pages")
      .update({ html: data.html, revision: data.revision + 1 })
      .eq("id", data.id)
      .eq("revision", data.revision)
      .select("revision")
      .maybeSingle();
    if (error) {
      console.error("saveStudioPage failed", error);
      throw new Error("studio-save-failed");
    }
    if (!row) throw new Error("studio-out-of-date");
    return { revision: row.revision };
  });

/**
 * "Tenho os ficheiros": a saved page or a ZIP the owner holds. This is the path that returns the
 * real markup, so every editor control works on the page exactly as it is. `ownsRights` is the
 * owner's declaration that they may do this; it is recorded with the page.
 */
export const importStudioFiles = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) =>
    z
      .object({
        fileName: z.string().trim().min(1).max(260),
        // Base64 of the uploaded file. 28 MB of base64 is about 20 MB of file.
        base64: z.string().min(1).max(28_000_000),
        ownsRights: z.literal(true),
        lang: z.enum(["pt", "en"]),
      })
      .parse(data),
  )
  .handler(async ({ data, context }): Promise<{ id: string }> => {
    const { runFileImport } = await import("./importer.server");

    let outcome;
    try {
      outcome = await runFileImport({
        fileName: data.fileName,
        // A Buffer, not a bare Uint8Array: Playwright only serves string or Buffer bodies.
        bytes: Buffer.from(data.base64, "base64"),
        lang: data.lang,
      });
    } catch (error) {
      const code = error instanceof Error ? error.message : "";
      if (IMPORT_ERRORS.has(code)) throw new Error(`studio-${code}`);
      console.error("importStudioFiles failed", error);
      throw new Error("studio-failed");
    }

    const { data: row, error } = await context.supabase
      .from("studio_pages")
      .insert({
        user_id: context.userId,
        name: outcome.name.slice(0, MAX_PAGE_NAME),
        html: outcome.html,
        assets: outcome.assets as unknown as NonNullable<Json>,
        source: {
          mode: "files",
          url: "",
          permission: { ownsRights: true, at: new Date().toISOString() },
        } as unknown as NonNullable<Json>,
        report: {
          fidelity: outcome.fidelity,
          notes: outcome.notes,
          missingImages: outcome.missingImages,
          locked: outcome.locked,
        } as unknown as NonNullable<Json>,
      })
      .select("id")
      .single();
    if (error) {
      console.error("importStudioFiles could not save", error);
      throw new Error("studio-save-failed");
    }
    return { id: row.id };
  });

/**
 * A screenshot becomes an editable page. No markup of the original is fetched or copied: the
 * picture is read and new, semantic HTML is written to match the layout, which is then opened
 * in the editor like any other page.
 */
export const importStudioScreenshot = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) =>
    z
      .object({
        // About 8 MB of picture once decoded; bigger screenshots add cost without adding detail.
        base64: z.string().min(1).max(11_000_000),
        mediaType: z.enum(["image/png", "image/jpeg", "image/webp"]),
        name: z.string().trim().min(1).max(MAX_PAGE_NAME),
        lang: z.enum(["pt", "en"]),
      })
      .parse(data),
  )
  .handler(async ({ data, context }): Promise<{ id: string; passes: number }> => {
    const { getSharedBrowser } = await import("./importer.server");
    const { runScreenshotToHtml } = await import("./shot-to-html.server");

    let result;
    try {
      result = await runScreenshotToHtml({
        imageBase64: data.base64,
        mediaType: data.mediaType,
        lang: data.lang,
        browser: await getSharedBrowser(),
      });
    } catch (error) {
      const code = error instanceof Error ? error.message : "";
      if (code.startsWith("ai-")) throw new Error(code);
      console.error("importStudioScreenshot failed", error);
      throw new Error("studio-failed");
    }

    const { data: row, error } = await context.supabase
      .from("studio_pages")
      .insert({
        user_id: context.userId,
        name: data.name,
        html: result.html,
        assets: [] as unknown as NonNullable<Json>,
        source: { mode: "screenshot", url: "" } as unknown as NonNullable<Json>,
        report: {
          fidelity: null,
          notes: [`passes:${result.passes}`],
          missingImages: 0,
          locked: 0,
        } as unknown as NonNullable<Json>,
      })
      .select("id")
      .single();
    if (error) {
      console.error("importStudioScreenshot could not save", error);
      throw new Error("studio-save-failed");
    }
    return { id: row.id, passes: result.passes };
  });

/**
 * Extract a page. Two ways in, one way out:
 *   - a link: the server's own Chromium opens it and takes a full-page picture;
 *   - a picture the owner drops in.
 * Either way the picture is turned into new, editable HTML by the screenshot-to-html method.
 * No markup, text or image file of the original is ever fetched into the result.
 */
export const extractStudioPage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) =>
    z
      .object({
        url: z.string().trim().max(2048),
        base64: z.string().max(11_000_000),
        mediaType: z.enum(["image/png", "image/jpeg", "image/webp"]),
        name: z.string().trim().max(MAX_PAGE_NAME),
        lang: z.enum(["pt", "en"]),
      })
      .refine((value) => value.url.length > 0 || value.base64.length > 0, {
        message: "need-url-or-image",
      })
      .parse(data),
  )
  .handler(async ({ data, context }): Promise<{ id: string; passes: number }> => {
    const { getSharedBrowser } = await import("./importer.server");
    const { captureUrl, runScreenshotToHtml } = await import("./shot-to-html.server");

    let result;
    let name = data.name;
    let sourceUrl = "";
    try {
      const browser = await getSharedBrowser();
      let base64 = data.base64;
      let mediaType: "image/png" | "image/jpeg" | "image/webp" = data.mediaType;

      if (data.url) {
        const shot = await captureUrl(browser, data.url);
        base64 = shot.base64;
        mediaType = "image/png";
        sourceUrl = data.url;
        if (!name) name = shot.title.slice(0, MAX_PAGE_NAME) || new URL(data.url).hostname;
      }

      result = await runScreenshotToHtml({
        imageBase64: base64,
        mediaType,
        lang: data.lang,
        browser,
      });
    } catch (error) {
      const code = error instanceof Error ? error.message : "";
      if (code.startsWith("ai-")) throw new Error(code);
      if (IMPORT_ERRORS.has(code)) throw new Error(`studio-${code}`);
      console.error("extractStudioPage failed", error);
      throw new Error("studio-failed");
    }

    const { data: row, error } = await context.supabase
      .from("studio_pages")
      .insert({
        user_id: context.userId,
        name: (name || "Página").slice(0, MAX_PAGE_NAME),
        html: result.html,
        assets: [] as unknown as NonNullable<Json>,
        source: { mode: "screenshot", url: sourceUrl } as unknown as NonNullable<Json>,
        report: {
          fidelity: null,
          notes: [`passes:${result.passes}`],
          missingImages: 0,
          locked: 0,
        } as unknown as NonNullable<Json>,
      })
      .select("id")
      .single();
    if (error) {
      console.error("extractStudioPage could not save", error);
      throw new Error("studio-save-failed");
    }
    return { id: row.id, passes: result.passes };
  });

/** The pixels panel. Validated with the core's own `checkTracking` before anything is stored. */
export const saveStudioTracking = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ id: z.uuid(), tracking: trackingSchema }).parse(data))
  .handler(async ({ data, context }): Promise<{ ok: true }> => {
    const { checkTracking } = await import("./core/shared/exporter.js");
    const problems = checkTracking(data.tracking);
    // A Meta access token pasted into the page is the one the core refuses outright.
    if (problems.includes("token-in-page")) throw new Error("studio-token-in-page");
    if (problems.length > 0) throw new Error("studio-bad-pixel");

    const { error } = await context.supabase
      .from("studio_pages")
      .update({ tracking: data.tracking as NonNullable<Json> })
      .eq("id", data.id);
    if (error) {
      console.error("saveStudioTracking failed", error);
      throw new Error("studio-save-failed");
    }
    return { ok: true };
  });
