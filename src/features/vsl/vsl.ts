import { z } from "zod";

/**
 * A VSL player: someone else's video, in the owner's own frame.
 *
 * The point is control over the moment, not over the file. YouTube hosts and serves the video —
 * which is why this costs nothing to run — while the page around it hides YouTube's chrome,
 * holds the call to action back until the pitch has landed, and asks for sound up front,
 * because a muted autoplay is a wasted first ten seconds.
 */

export const MAX_VSL_TITLE = 160;
export const MAX_VSL_LIST = 60;

export const VSL_MODES = ["player", "page"] as const;
export type VslMode = (typeof VSL_MODES)[number];

/** Shape of the video. A Short in a 16:9 frame is what puts black bars down both sides. */
export const VSL_SHAPES = {
  "16:9": 16 / 9,
  "9:16": 9 / 16,
  "4:5": 4 / 5,
  "1:1": 1,
} as const;
export type VslShape = keyof typeof VSL_SHAPES;

export const vslSettingsSchema = z.object({
  /** "player" is the bare video to embed elsewhere; "page" is a finished page of its own. */
  mode: z.enum(VSL_MODES).catch("player"),
  /** Picked by the owner: YouTube does not tell us the shape before the video loads. */
  shape: z.enum(["16:9", "9:16", "4:5", "1:1"]).catch("16:9"),
  /**
   * How far above and below the box the frame is stretched, in tens of pixels. YouTube draws
   * its title, channel, controls and logo at the frame's edges, so pushing those edges a long
   * way out is what hides them — `controls=0` is ignored on a Short. 100 means ±1000px, which
   * is what YellowVSL uses.
   */
  zoom: z.coerce
    .number()
    .catch(168)
    .transform((v) => Math.min(240, Math.max(110, v))),
  border: z.boolean().default(false),
  borderColour: z
    .string()
    .catch("#FFFFFF")
    .transform((v) => (/^#[0-9a-fA-F]{6}$/.test(v) ? v : "#FFFFFF")),
  borderWidth: z.coerce
    .number()
    .catch(3)
    .transform((v) => Math.min(24, Math.max(0, v))),
  /** Before the first tap the video runs blurred underneath, so the frame is never dead. */
  blurBefore: z.boolean().default(true),
  playButton: z.boolean().default(true),
  /** The bar runs ahead of the real time, so the viewer feels further along than they are. */
  smartProgress: z.boolean().default(true),
  /** Seeking ahead is blocked; going back over what was already watched stays allowed. */
  noSkip: z.boolean().default(true),
  /** Offers to carry on where they stopped the next time they open it. */
  resume: z.boolean().default(true),
  /** A panel of our own: pause and speed. No "next video" — this is a pitch, not a playlist. */
  controls: z.boolean().default(true),
  /** The strip the controls and the bar sit on, inside the video. */
  barColour: z
    .string()
    .catch("#000000")
    .transform((v) => (/^#[0-9a-fA-F]{6}$/.test(v) ? v : "#000000")),
  barOpacity: z.coerce
    .number()
    .catch(55)
    .transform((v) => Math.min(100, Math.max(0, v))),
  barBlur: z.boolean().default(true),
  /** Keeps the player inside the screen so the button below it is reachable without scrolling. */
  fitScreen: z.boolean().default(true),
  /** The teaser before the first tap loops only this many seconds, not the whole video. */
  loopSeconds: z.coerce
    .number()
    .catch(8)
    .transform((v) => Math.min(30, Math.max(2, v))),
  /** A word-mark typed here when there is no logo file to point at. */
  logoText: z
    .string()
    .catch("")
    .transform((v) => v.slice(0, 60)),
  headlineColour: z
    .string()
    .catch("#FFFFFF")
    .transform((v) => (/^#[0-9a-fA-F]{6}$/.test(v) ? v : "#FFFFFF")),
  subheadColour: z
    .string()
    .catch("#FFFFFF")
    .transform((v) => (/^#[0-9a-fA-F]{6}$/.test(v) ? v : "#FFFFFF")),
  playColour: z
    .string()
    .catch("#FFFFFF")
    .transform((v) => (/^#[0-9a-fA-F]{6}$/.test(v) ? v : "#FFFFFF")),

  // --- The page around the video, used only when mode is "page" ---
  headline: z
    .string()
    .catch("")
    .transform((v) => v.slice(0, 200)),
  subhead: z
    .string()
    .catch("")
    .transform((v) => v.slice(0, 400)),
  logoUrl: z
    .string()
    .catch("")
    .transform((v) => v.slice(0, 2048)),
  offer: z
    .string()
    .catch("")
    .transform((v) => v.slice(0, 600)),
  /** How long the countdown runs, in seconds from the moment the page opens. 0 hides it. */
  deadline: z.coerce
    .number()
    .catch(0)
    .transform((v) => Math.min(86400, Math.max(0, v))),
  /** Seconds of watching before the countdown appears, on the same clock as the button. */
  deadlineAt: z.coerce
    .number()
    .catch(0)
    .transform((v) => Math.min(86400, Math.max(0, v))),
  deadlineText: z
    .string()
    .catch("")
    .transform((v) => v.slice(0, 120)),
  /** The live-viewers line. The city comes from the visitor's own browser, never from us. */
  watchers: z.boolean().default(false),
  watchersFrom: z.coerce
    .number()
    .catch(40)
    .transform((v) => Math.min(5000, Math.max(2, v))),
  /** The city is what makes the line land, so it gets a colour of its own. */
  cityColour: z
    .string()
    .catch("#22C55E")
    .transform((v) => (/^#[0-9a-fA-F]{6}$/.test(v) ? v : "#22C55E")),
  watchersTo: z.coerce
    .number()
    .catch(90)
    .transform((v) => Math.min(5000, Math.max(2, v))),

  /**
   * What stands in for the page while it is off the air. Not a dead end: the visitor arrived
   * for something, and the only thing worth offering them is a way to ask about it.
   */
  offlineText: z
    .string()
    .catch("")
    .transform((v) => v.slice(0, 400)),
  offlineButton: z.enum(["none", "whatsapp", "link"]).catch("none"),
  offlineLabel: z
    .string()
    .catch("")
    .transform((v) => v.slice(0, 80)),
  /** Digits only, with the country code. */
  offlineWhatsapp: z
    .string()
    .catch("")
    .transform((v) => v.replace(/\D/g, "").slice(0, 20)),
  offlineUrl: z
    .string()
    .catch("")
    .transform((v) => v.slice(0, 2048)),
  /** The line at the foot of the page: brand, product, year, rights. */
  footerText: z
    .string()
    .catch("")
    .transform((v) => v.slice(0, 300)),
  footerColour: z
    .string()
    .catch("#FFFFFF")
    .transform((v) => (/^#[0-9a-fA-F]{6}$/.test(v) ? v : "#FFFFFF")),
  /** A short privacy note, shown as text. No second link to compete with the button. */
  privacyText: z
    .string()
    .catch("")
    .transform((v) => v.slice(0, 1200)),
  /** Words wrapped in *asterisks* in the description take this colour. */
  markColour: z
    .string()
    .catch("#FACC15")
    .transform((v) => (/^#[0-9a-fA-F]{6}$/.test(v) ? v : "#FACC15")),
  /** Asks the visitor to turn the sound on before anything else happens. */
  volumeNotice: z.boolean().default(true),
  noticeText: z
    .string()
    .catch("")
    .transform((v) => v.slice(0, 200)),
  /** The "a carregar" moment that stops people leaving in the first second. */
  fakeLoading: z.boolean().default(true),
  loadingSeconds: z.coerce
    .number()
    .catch(3)
    .transform((v) => Math.min(30, Math.max(0, v))),
  /**
   * How long the video runs, typed by the owner. The frame cannot be asked — a Drive video
   * never answers at all — and the bar must never reach the end before the video does.
   */
  videoSeconds: z.coerce
    .number()
    .catch(0)
    .transform((v) => Math.min(86400, Math.max(0, v))),
  /** A bar of the owner's own, since YouTube's is hidden with the rest of its interface. */
  progress: z.boolean().default(true),
  progressColour: z
    .string()
    .catch("#B4121B")
    .transform((v) => (/^#[0-9a-fA-F]{6}$/.test(v) ? v : "#B4121B")),
  /**
   * The second colour: the countdown and the button take it on as the time runs out, so the
   * page itself gets louder towards the end instead of staying the same all the way through.
   */
  urgentColour: z
    .string()
    .catch("#DC2626")
    .transform((v) => (/^#[0-9a-fA-F]{6}$/.test(v) ? v : "#DC2626")),
  /** Which way the countdown and the button move once the urgency starts. */
  urgentEffect: z.enum(["heartbeat", "breathe", "blink", "shake", "none"]).catch("heartbeat"),
  /** How many seconds from the end the urgency begins. */
  urgentFrom: z.coerce
    .number()
    .catch(60)
    .transform((v) => Math.min(3600, Math.max(0, v))),
  /** Shown over the frame when the video ends, in place of starting it over. */
  endText: z
    .string()
    .catch("")
    .transform((v) => v.slice(0, 200)),
  /** Seconds before the button appears. 0 shows it at once. */
  ctaSeconds: z.coerce
    .number()
    .catch(0)
    .transform((v) => Math.min(86400, Math.max(0, v))),
  ctaText: z
    .string()
    .catch("")
    .transform((v) => v.slice(0, 80)),
  ctaUrl: z
    .string()
    .catch("")
    .transform((v) => v.slice(0, 2048)),
  background: z
    .string()
    .catch("#000000")
    .transform((v) => (/^#[0-9a-fA-F]{6}$/.test(v) ? v : "#000000")),
});

export type VslSettings = z.infer<typeof vslSettingsSchema>;

export const DEFAULT_SETTINGS: VslSettings = {
  mode: "player",
  shape: "16:9",
  zoom: 100,
  border: false,
  borderColour: "#FFFFFF",
  borderWidth: 3,
  blurBefore: true,
  playButton: true,
  smartProgress: true,
  noSkip: true,
  resume: true,
  controls: true,
  barColour: "#000000",
  barOpacity: 55,
  barBlur: true,
  fitScreen: true,
  loopSeconds: 8,
  logoText: "",
  headlineColour: "#FFFFFF",
  subheadColour: "#FFFFFF",
  playColour: "#FFFFFF",
  headline: "",
  subhead: "",
  logoUrl: "",
  offer: "",
  deadline: 0,
  deadlineAt: 0,
  deadlineText: "",
  watchers: false,
  watchersFrom: 40,
  cityColour: "#22C55E",
  watchersTo: 90,
  offlineText: "",
  offlineButton: "none",
  offlineLabel: "",
  offlineWhatsapp: "",
  offlineUrl: "",
  footerColour: "#FFFFFF",
  footerText: "",
  privacyText: "",
  markColour: "#FACC15",
  volumeNotice: true,
  noticeText: "",
  fakeLoading: true,
  loadingSeconds: 3,
  videoSeconds: 0,
  progress: true,
  progressColour: "#B4121B",
  urgentColour: "#DC2626",
  urgentEffect: "heartbeat",
  urgentFrom: 60,
  endText: "",
  ctaSeconds: 0,
  ctaText: "",
  ctaUrl: "",
  background: "#000000",
};

export type VslPlayer = {
  id: string;
  title: string;
  videoId: string;
  settings: VslSettings;
  tracking: import("@/features/page-studio/pages").PageTracking;
  /** Off takes the public link down without losing the player, its settings or its pixels. */
  active: boolean;
  /** The readable address, when the owner has chosen one. */
  slug: string;
  /** What the link looks like when someone pastes it into WhatsApp or Facebook. */
  seo: { title: string; description: string; image: string };
  updatedAt: string;
};

/**
 * A name fit for an address bar: lower case, words joined by hyphens, nothing else. Returning
 * "" means the owner has not chosen one and the uuid stays.
 */
export function cleanSlug(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

export function parseSettings(value: unknown): VslSettings {
  const parsed = vslSettingsSchema.safeParse(value ?? {});
  return parsed.success ? parsed.data : DEFAULT_SETTINGS;
}

/**
 * The YouTube id out of whatever was pasted: a watch link, a share link, an embed, a Short, or
 * the bare id. Anything else gives an empty string, which the form treats as "not a video yet".
 */
export type VideoSource = { kind: "youtube" | "drive"; id: string };

/** A Google Drive share link, or the bare file id. */
export function driveId(input: string): string {
  const text = input.trim();
  const found =
    /drive\.google\.com\/file\/d\/([\w-]{10,})/i.exec(text) ??
    /drive\.google\.com\/open\?id=([\w-]{10,})/i.exec(text) ??
    /[?&]id=([\w-]{10,})/i.exec(text);
  return found?.[1] ?? "";
}

/** Reads whichever of the two the owner pasted. */
export function readVideo(input: string): VideoSource {
  const drive = driveId(input);
  if (drive) return { kind: "drive", id: drive };
  return { kind: "youtube", id: youtubeId(input) };
}

/** Stored as one string so a player keeps working whichever source it came from. */
export function storeVideo(input: string): string {
  const source = readVideo(input);
  if (!source.id) return "";
  return source.kind === "drive" ? `drive:${source.id}` : source.id;
}

export function parseStored(value: string): VideoSource {
  if (value.startsWith("drive:")) return { kind: "drive", id: value.slice(6) };
  return { kind: "youtube", id: value };
}

export function youtubeId(input: string): string {
  const text = input.trim();
  if (/^[\w-]{11}$/.test(text)) return text;
  const patterns = [
    /(?:youtube\.com\/watch\?(?:.*&)?v=)([\w-]{11})/i,
    /(?:youtu\.be\/)([\w-]{11})/i,
    /(?:youtube\.com\/embed\/)([\w-]{11})/i,
    /(?:youtube\.com\/shorts\/)([\w-]{11})/i,
    /(?:youtube\.com\/live\/)([\w-]{11})/i,
  ];
  for (const pattern of patterns) {
    const found = pattern.exec(text);
    if (found?.[1]) return found[1];
  }
  return "";
}
