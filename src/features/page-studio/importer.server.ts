/**
 * The import engine: one Chromium, reused, with a short queue in front of it.
 *
 * Everything here runs on the server only. The permission check inside `importLink` decides
 * whether a link becomes an exact copy or a recreation; it is never bypassed from the outside,
 * and `allowHosts` is never passed, so a site's own declaration is the only way to allow a copy.
 *
 * The method is the one the owner asked for: bring the page in, then **compare the result with
 * the original** and report how alike they are, so a weak copy is visible instead of silent.
 */

import { MAX_ASSET_BYTES, type PageAsset } from "./pages";

type Browser = { close: () => Promise<void>; isConnected?: () => boolean };

/** One browser for the whole process; starting Chromium costs seconds, so it is not per request. */
let browserPromise: Promise<Browser> | null = null;

/** The same Chromium the imports use; the screenshot loop renders its drafts in it. */
export async function getSharedBrowser(): Promise<Browser> {
  return getBrowser();
}

async function getBrowser(): Promise<Browser> {
  if (!browserPromise) {
    browserPromise = (async () => {
      const { chromium } = await import("playwright");
      return chromium.launch({ args: ["--disable-dev-shm-usage"] }) as unknown as Browser;
    })();
    // A failed launch must not be remembered, or every later import fails with it.
    browserPromise.catch(() => {
      browserPromise = null;
    });
  }
  const browser = await browserPromise;
  if (browser.isConnected && !browser.isConnected()) {
    browserPromise = null;
    return getBrowser();
  }
  return browser;
}

/** At most two imports at a time: Chromium is heavy and the host has other work to do. */
const MAX_AT_ONCE = 2;
const IMPORT_TIMEOUT_MS = 90_000;
let running = 0;
const waiting: (() => void)[] = [];

async function takeSlot(): Promise<() => void> {
  if (running >= MAX_AT_ONCE) {
    await new Promise<void>((resolve) => waiting.push(resolve));
  }
  running += 1;
  let freed = false;
  return () => {
    if (freed) return;
    freed = true;
    running -= 1;
    waiting.shift()?.();
  };
}

export type ImportOutcome = {
  mode: "verified" | "files" | "recreated";
  name: string;
  html: string;
  assets: PageAsset[];
  url: string;
  permission: unknown;
  fidelity: { score: number; differences: unknown[] } | null;
  notes: string[];
  missingImages: number;
  locked: number;
};

/** Pictures and fonts come back as bytes; the row stores them as base64, up to a budget. */
function packAssets(assets: Map<string, { type: string; body: Uint8Array | string }>): {
  packed: PageAsset[];
  dropped: number;
} {
  const packed: PageAsset[] = [];
  let total = 0;
  let dropped = 0;
  for (const [path, file] of assets) {
    const bytes =
      typeof file.body === "string" ? Buffer.from(file.body, "utf8") : Buffer.from(file.body);
    if (total + bytes.byteLength > MAX_ASSET_BYTES) {
      dropped += 1;
      continue;
    }
    total += bytes.byteLength;
    packed.push({
      path,
      type: file.type || "application/octet-stream",
      size: bytes.byteLength,
      body: bytes.toString("base64"),
    });
  }
  return { packed, dropped };
}

/** A readable title for the list, taken from the page itself and falling back to the host. */
function titleOf(html: string, url: string): string {
  const match = /<title[^>]*>([^<]{1,160})<\/title>/i.exec(html);
  const title = match?.[1]?.trim();
  if (title) return title;
  try {
    return new URL(url).hostname;
  } catch {
    return "Página";
  }
}

export type ImportRequest = {
  url: string;
  brief?: string;
  lang: "pt" | "en";
  /** Writes the texts of a recreated page. Left out when there is no brief or no key. */
  complete?: (prompt: string) => Promise<string>;
};

export async function runImport(request: ImportRequest): Promise<ImportOutcome> {
  const release = await takeSlot();
  try {
    const browser = await getBrowser();
    const core = await import("./core/server/importer.js");

    const work = core.importLink(request.url, {
      browser,
      lang: request.lang,
      ...(request.brief ? { brief: request.brief } : {}),
      ...(request.complete ? { complete: request.complete } : {}),
    }) as Promise<Record<string, unknown>>;

    // A page that never settles must not hold the slot for ever.
    const result = (await Promise.race([
      work,
      new Promise((_resolve, reject) =>
        setTimeout(() => reject(new Error("import-timeout")), IMPORT_TIMEOUT_MS),
      ),
    ])) as Record<string, unknown>;

    const html = typeof result["html"] === "string" ? result["html"] : "";
    const rawAssets = result["assets"];
    const { packed, dropped } = packAssets(
      rawAssets instanceof Map
        ? (rawAssets as Map<string, { type: string; body: Uint8Array | string }>)
        : new Map(),
    );

    const source = (result["source"] ?? {}) as Record<string, unknown>;
    const mode =
      source["mode"] === "verified" || source["mode"] === "files" ? source["mode"] : "recreated";
    const fidelity = (result["fidelity"] ?? null) as ImportOutcome["fidelity"];
    const report = (result["report"] ?? {}) as Record<string, unknown>;

    const notes: string[] = [];
    if (dropped > 0) notes.push(`assets-dropped:${dropped}`);
    const missing = result["missing"];
    const missingImages = Array.isArray(missing) ? missing.length : 0;
    const locked = typeof report["locked"] === "number" ? report["locked"] : 0;

    return {
      mode,
      name: titleOf(html, request.url),
      html,
      assets: packed,
      url: request.url,
      permission: source["permission"] ?? null,
      fidelity,
      notes,
      missingImages,
      locked,
    };
  } finally {
    release();
  }
}

/**
 * "Tenho os ficheiros": a page the owner holds — saved from the browser, or a ZIP of a site they
 * have the rights to. Nothing is fetched online, and the result is the real markup, the real
 * styles and the real pictures, so every editor control works on the page as it actually is.
 */
export async function runFileImport(input: {
  fileName: string;
  bytes: Buffer;
  lang: "pt" | "en";
}): Promise<ImportOutcome> {
  const release = await takeSlot();
  try {
    const files = new Map<string, { type: string; body: Uint8Array | string }>();

    if (/\.zip$/i.test(input.fileName)) {
      const { unzipSync } = await import("fflate");
      const entries = unzipSync(input.bytes);
      for (const [path, body] of Object.entries(entries)) {
        if (path.endsWith("/") || path.includes("..")) continue;
        files.set(path, { type: typeFor(path), body: Buffer.from(body) });
      }
    } else {
      files.set("index.html", { type: "text/html", body: input.bytes });
    }
    if (files.size === 0) throw new Error("no-html-file");

    const browser = await getBrowser();
    const core = await import("./core/server/importer.js");
    const result = (await Promise.race([
      core.importFiles(files, {
        browser,
        lang: input.lang,
        declaration: { ownsRights: true },
      }),
      new Promise((_resolve, reject) =>
        setTimeout(() => reject(new Error("import-timeout")), IMPORT_TIMEOUT_MS),
      ),
    ])) as Record<string, unknown>;

    const html = typeof result["html"] === "string" ? result["html"] : "";
    const rawAssets = result["assets"];
    const { packed, dropped } = packAssets(
      rawAssets instanceof Map
        ? (rawAssets as Map<string, { type: string; body: Uint8Array | string }>)
        : new Map(),
    );
    const report = (result["report"] ?? {}) as Record<string, unknown>;
    const missing = result["missing"];

    return {
      mode: "files",
      name: titleOf(html, input.fileName),
      html,
      assets: packed,
      url: "",
      permission: null,
      fidelity: (result["fidelity"] ?? null) as ImportOutcome["fidelity"],
      notes: dropped > 0 ? [`assets-dropped:${dropped}`] : [],
      missingImages: Array.isArray(missing) ? missing.length : 0,
      locked: typeof report["locked"] === "number" ? report["locked"] : 0,
    };
  } finally {
    release();
  }
}

/** The browser needs the right type to render a stylesheet or a picture from a saved folder. */
function typeFor(path: string): string {
  const ext = path.split(".").pop()?.toLowerCase() ?? "";
  const types: Record<string, string> = {
    html: "text/html",
    htm: "text/html",
    css: "text/css",
    js: "text/javascript",
    png: "image/png",
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    gif: "image/gif",
    webp: "image/webp",
    avif: "image/avif",
    svg: "image/svg+xml",
    woff: "font/woff",
    woff2: "font/woff2",
    ttf: "font/ttf",
    ico: "image/x-icon",
  };
  return types[ext] ?? "application/octet-stream";
}
