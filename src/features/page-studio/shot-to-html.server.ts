import { readFile } from "node:fs/promises";
import path from "node:path";

/**
 * Screenshot to editable page.
 *
 * The method is the installed `screenshot-to-html` skill's, and the skill is used as the engine
 * rather than copied: its SKILL.md is read from disk at request time and sent as the system
 * prompt, so the file is never modified and an update to it changes this behaviour at once.
 *
 * The loop it describes is the whole point — draft, render, compare against the target, refine —
 * and it runs here on the server: Claude writes the HTML, Chromium renders it, and both pictures
 * go back to Claude for the next pass.
 *
 * Nothing of the original site is fetched or copied. What comes out is new markup that follows
 * the layout in the picture, which is exactly what makes it safe to hand to the editor.
 */

const MODEL = "claude-opus-5";
const MAX_TOKENS = 32_000;
/** Each pass costs a vision call; two refinements is where the gain flattens out. */
const REFINEMENTS = 2;
const DESIGN_WIDTH = 1280;

const SKILL_PATH = path.join(process.cwd(), ".agents", "skills", "screenshot-to-html", "SKILL.md");

/** Used when the skill is not installed beside the app, so the feature still works. */
const FALLBACK_METHOD = [
  "Replicate the RENDERED state, not the computed state. The picture is the ground truth of the",
  "final pixels: infer semantic structure, a small set of design tokens (palette, type scale,",
  "spacing rhythm, radii, shadows) and layout intent (flex/grid). Never absolute-position a soup",
  "of magic numbers. Build at a real breakpoint (1280 for web) with real-world type sizes, and",
  "keep it fluid with clamp(), max-width and percentages.",
].join(" ");

async function skillMethod(): Promise<string> {
  try {
    const text = await readFile(SKILL_PATH, "utf8");
    // Drop the YAML front matter; the body is the method.
    return text.replace(/^---[\s\S]*?---\n/, "").slice(0, 12_000);
  } catch {
    return FALLBACK_METHOD;
  }
}

/** What this app needs on top of the skill: a page its editor can take apart. */
function houseRules(lang: "pt" | "en"): string {
  const language = lang === "pt" ? "Portuguese" : "English";
  return [
    "",
    "## What this page is for",
    "",
    "The page you write goes straight into a visual editor where the owner replaces every text,",
    "picture, link and colour with their own. Write it so that is easy:",
    "",
    "- One self-contained HTML document: a single <style> in the head, no external CSS, no build.",
    "- Semantic sections (header, section, footer) with readable class names. No absolute-position",
    "  soup, because an element that cannot be selected cannot be edited.",
    "- Every colour as a CSS custom property on :root, so one change repaints the page.",
    "- Real <img> elements with a src, never background-image, for anything the owner will replace.",
    "  Use https://placehold.co/WIDTHxHEIGHT for pictures; never hotlink the original site.",
    "- Write the words in " +
      language +
      ". Keep the wording generic and about the layout's purpose",
    "  — this is a skeleton to fill in, so do not transcribe brand names, prices or claims you can",
    "  read in the picture.",
    "- No <script>. The editor strips scripts anyway.",
    "",
    "Answer with the HTML document and nothing else: no explanation, no markdown fence.",
  ].join("\n");
}

/** Strips a markdown fence if the model wrapped the document in one. */
function cleanHtml(text: string): string {
  const fenced = /```(?:html)?\s*([\s\S]*?)```/i.exec(text);
  const body = (fenced?.[1] ?? text).trim();
  const start = body.search(/<!doctype html|<html/i);
  return start > 0 ? body.slice(start) : body;
}

type ImageBlock = {
  type: "image";
  source: { type: "base64"; media_type: "image/png" | "image/jpeg" | "image/webp"; data: string };
};

const image = (mediaType: ImageBlock["source"]["media_type"], data: string): ImageBlock => ({
  type: "image",
  source: { type: "base64", media_type: mediaType, data },
});

/** Renders the draft the way the skill's shot.mjs does, and gives back a PNG of the result. */
async function renderToPng(
  browser: unknown,
  html: string,
): Promise<{ png: string; height: number }> {
  const context = await (
    browser as {
      newContext: (o: unknown) => Promise<{
        newPage: () => Promise<{
          setContent: (h: string, o: unknown) => Promise<void>;
          screenshot: (o: unknown) => Promise<Buffer>;
          evaluate: (f: string) => Promise<number>;
        }>;
        close: () => Promise<void>;
      }>;
    }
  ).newContext({ viewport: { width: DESIGN_WIDTH, height: 900 }, deviceScaleFactor: 1 });
  try {
    const page = await context.newPage();
    await page.setContent(html, { waitUntil: "load", timeout: 30_000 });
    const height = await page.evaluate("document.documentElement.scrollHeight");
    const shot = await page.screenshot({ fullPage: true, type: "png" });
    return { png: Buffer.from(shot).toString("base64"), height };
  } finally {
    await context.close();
  }
}

export type ShotToHtmlInput = {
  imageBase64: string;
  mediaType: ImageBlock["source"]["media_type"];
  lang: "pt" | "en";
  browser: unknown;
};

export async function runScreenshotToHtml(
  input: ShotToHtmlInput,
): Promise<{ html: string; passes: number }> {
  const apiKey = process.env["ANTHROPIC_API_KEY"];
  if (!apiKey) throw new Error("ai-no-key");

  const { default: Anthropic } = await import("@anthropic-ai/sdk");
  const client = new Anthropic({ apiKey });
  const system = (await skillMethod()) + houseRules(input.lang);

  const ask = async (content: unknown[]): Promise<string> => {
    try {
      // Streamed, not awaited whole: a page of this size needs more than the ten minutes the
      // SDK allows a non-streaming request, and it refuses the call outright above ~16k tokens.
      const stream = client.messages.stream({
        model: MODEL,
        max_tokens: MAX_TOKENS,
        thinking: { type: "adaptive" },
        system: [{ type: "text", text: system, cache_control: { type: "ephemeral" } }],
        messages: [{ role: "user", content: content as never }],
      });
      const response = await stream.finalMessage();
      if (response.stop_reason === "refusal") throw new Error("ai-refused");
      return response.content
        .filter((block) => block.type === "text")
        .map((block) => block.text)
        .join("");
    } catch (error) {
      if (error instanceof Anthropic.AuthenticationError) throw new Error("ai-bad-key");
      if (error instanceof Anthropic.RateLimitError) throw new Error("ai-rate-limit");
      if (error instanceof Anthropic.APIConnectionError) throw new Error("ai-offline");
      if (
        error instanceof Anthropic.APIError &&
        typeof error.message === "string" &&
        error.message.includes("credit balance")
      ) {
        throw new Error("ai-no-credit");
      }
      if (error instanceof Error && error.message.startsWith("ai-")) throw error;
      console.error("screenshot-to-html request failed", error);
      throw new Error("ai-failed");
    }
  };

  // Phase 2 — the first draft, from the picture alone.
  let html = cleanHtml(
    await ask([
      image(input.mediaType, input.imageBase64),
      {
        type: "text",
        text: `This is the target. Build the page at a ${DESIGN_WIDTH}px design width.`,
      },
    ]),
  );

  // Phase 3 — the rendered-state loop: render, compare, fix.
  let passes = 1;
  for (let round = 0; round < REFINEMENTS; round += 1) {
    let rendered;
    try {
      rendered = await renderToPng(input.browser, html);
    } catch {
      // A draft that will not render is still worth handing over; the editor can open it.
      break;
    }
    const next = cleanHtml(
      await ask([
        image(input.mediaType, input.imageBase64),
        { type: "text", text: "Target, above. Your current render, below." },
        image("image/png", rendered.png),
        {
          type: "text",
          text: [
            "Compare the two. List nothing — fix it.",
            "Work on the differences that a person would notice first: layout and spacing before",
            "colour, colour before type, type before detail.",
            "Answer with the whole corrected HTML document and nothing else.",
          ].join(" "),
        },
      ]),
    );
    if (next.length < 200) break;
    html = next;
    passes += 1;
  }

  return { html, passes };
}

/**
 * Captures a public page with the server's own Chromium: the link goes in, a full-page picture
 * comes out. The owner never sees this browser — it exists so that pasting a link and dropping a
 * screenshot end up at the same place.
 *
 * The address is checked by the page core's own guard first, so a link pointing at a private
 * network or a login page is refused before Chromium opens anything.
 */
export async function captureUrl(
  browser: unknown,
  url: string,
): Promise<{ base64: string; title: string }> {
  const { assertPublicUrl } = await import("./core/server/safe-url.js");
  await assertPublicUrl(url, {});

  const context = await (
    browser as {
      newContext: (o: unknown) => Promise<{
        newPage: () => Promise<{
          goto: (u: string, o: unknown) => Promise<unknown>;
          title: () => Promise<string>;
          evaluate: (f: string) => Promise<unknown>;
          waitForTimeout: (ms: number) => Promise<void>;
          screenshot: (o: unknown) => Promise<Buffer>;
        }>;
        close: () => Promise<void>;
      }>;
    }
  ).newContext({ viewport: { width: DESIGN_WIDTH, height: 900 }, deviceScaleFactor: 1 });
  try {
    const page = await context.newPage();
    try {
      await page.goto(url, { waitUntil: "networkidle", timeout: 45_000 });
    } catch {
      throw new Error("page-did-not-open");
    }
    // Lazy pictures only load once they are scrolled past, and a screenshot of empty boxes
    // teaches the model nothing.
    await page.evaluate(
      "new Promise((done) => { let y = 0; const step = () => { window.scrollBy(0, 900); y += 900; if (y < document.body.scrollHeight && y < 20000) setTimeout(step, 120); else { window.scrollTo(0, 0); setTimeout(done, 400); } }; step(); })",
    );
    await page.waitForTimeout(500);
    const title = await page.title();
    const shot = await page.screenshot({ fullPage: true, type: "png" });
    return { base64: Buffer.from(shot).toString("base64"), title };
  } finally {
    await context.close();
  }
}
