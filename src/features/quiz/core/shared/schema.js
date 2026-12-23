// The component catalogue. The builder draws its palette and property panels from here,
// so a new component needs: an entry here, a renderer in site/runtime.js and its words in shared/i18n.js.
import { uid, isChoice, isQuestion, firstStep } from "./engine.js";
import { needsDefault, reachable, ports } from "./flow.js";
import { calculate } from "./engine.js";
import { NETWORKS, socialUrl } from "./social.js";
import { hasShop, SHOP_VARS } from "./shop.js";
import { DOC_KINDS } from "./document.js";

const opt = (label, more = {}) => ({
  id: uid("o"),
  label,
  value: "",
  emoji: "",
  image: "",
  points: 0,
  profile: "",
  target: null,
  ...more,
});
const F = (key, kind, more = {}) => ({ key, kind, ...more });
const optionFields = [
  F("label", "text", { rich: true }),
  F("emoji", "text"),
  F("image", "image"),
  F("points", "number"),
  F("profile", "profile"),
  F("value", "text"),
  F("target", "target"),
];
const align = F("align", "select", { values: ["left", "center", "right"] });
const tone = F("tone", "select", { values: ["info", "success", "warning", "danger"] });

// Effects stop by themselves for visitors who asked their device for less movement.
export const EFFECTS = ["", "pulse", "beat", "shine", "shake", "bounce", "glow"],
  LOOKS = ["solid", "relief", "gradient", "outline", "soft"],
  TEXT_EFFECTS = ["", "lines", "typing", "marker", "zoom", "party"];
export const product = (name, more = {}) => ({
  id: uid("p"),
  name,
  text: "",
  image: "",
  price: 0,
  old: 0,
  badge: "",
  tiers: [],
  option1: "",
  values1: "",
  option2: "",
  values2: "",
  max: 20,
  ...more,
});
export const SHOP = {
  currency: "Kz",
  iso: "AOA",
  service: false,
  before: false,
  prefix: "E",
  seller: "",
  taxId: "",
  address: "",
  phone: "",
  email: "",
  payment: "",
  docNote: "",
  validDays: 7,
  coupons: [],
};

// make(t) receives the translator, so new blocks start in the language of the app.
export const CATALOG = {
  // questions
  choice: {
    cat: "question",
    make: (t) => ({
      question: t("d.question"),
      help: "",
      name: "",
      multiple: false,
      required: true,
      min: 1,
      max: 0,
      layout: "list",
      marker: true,
      options: [opt(t("d.option") + " 1"), opt(t("d.option") + " 2")],
    }),
    fields: [
      F("question", "textarea", { rich: true }),
      F("help", "text", { rich: true }),
      F("options", "items", { item: optionFields, make: (t) => opt(t("d.option")) }),
      F("multiple", "toggle"),
      F("min", "number", { if: "multiple" }),
      F("max", "number", { if: "multiple" }),
      F("layout", "select", { values: ["list", "grid", "cards"] }),
      F("marker", "toggle"),
      F("required", "toggle"),
      F("name", "var"),
    ],
  },
  videoChoice: {
    cat: "question",
    make: (t) => ({
      question: "",
      src: "",
      vertical: true,
      showAt: 0,
      name: "",
      required: true,
      layout: "list",
      marker: false,
      options: [opt(t("d.yes")), opt(t("d.no"))],
      fallback: null,
    }),
    fields: [
      F("src", "video"),
      F("vertical", "toggle"),
      F("question", "text", { rich: true }),
      F("options", "items", { item: optionFields, make: (t) => opt(t("d.option")) }),
      F("showAt", "number"),
      F("fallback", "target"),
      F("name", "var"),
    ],
  },
  scale: {
    cat: "question",
    make: (t) => ({
      question: t("d.scale"),
      min: 1,
      max: 5,
      style: "numbers",
      low: t("d.low"),
      high: t("d.high"),
      scored: false,
      required: true,
      name: "",
    }),
    fields: [
      F("question", "textarea", { rich: true }),
      F("min", "number"),
      F("max", "number"),
      F("style", "select", { values: ["numbers", "stars"] }),
      F("low", "text"),
      F("high", "text"),
      F("scored", "toggle"),
      F("required", "toggle"),
      F("name", "var"),
    ],
  },
  slider: {
    cat: "question",
    make: (t) => ({
      question: t("d.slider"),
      min: 0,
      max: 100,
      step: 1,
      start: 50,
      unit: "",
      scored: false,
      required: false,
      name: "",
    }),
    fields: [
      F("question", "textarea", { rich: true }),
      F("min", "number"),
      F("max", "number"),
      F("step", "number"),
      F("start", "number"),
      F("unit", "text"),
      F("scored", "toggle"),
      F("name", "var"),
    ],
  },
  form: {
    cat: "question",
    make: (t) => ({
      fields: [
        { id: uid("f"), kind: "text", name: "name", label: t("d.name"), required: true },
        { id: uid("f"), kind: "phone", name: "phone", label: t("d.phone"), required: true },
      ],
      consentText: t("d.consent"),
      consentRequired: true,
    }),
    fields: [
      F("fields", "items", {
        item: [
          F("label", "text"),
          F("kind", "select", { values: ["text", "email", "phone", "number", "date", "textarea"] }),
          F("name", "var"),
          F("required", "toggle"),
        ],
        make: (t) => ({
          id: uid("f"),
          kind: "email",
          name: "email",
          label: t("d.email"),
          required: true,
        }),
      }),
      F("consentText", "textarea", { rich: true }),
      F("consentRequired", "toggle"),
    ],
  },
  // content
  heading: {
    cat: "content",
    make: (t) => ({ text: t("d.heading"), size: "l", align: "center", effect: "" }),
    fields: [
      F("text", "textarea", { rich: true }),
      F("size", "select", { values: ["m", "l", "xl"] }),
      align,
      F("effect", "select", { values: TEXT_EFFECTS }),
    ],
  },
  text: {
    cat: "content",
    make: (t) => ({ text: t("d.text"), size: "m", align: "center", effect: "" }),
    fields: [
      F("text", "textarea", { rich: true, tall: true }),
      F("size", "select", { values: ["s", "m", "l"] }),
      align,
      F("effect", "select", { values: TEXT_EFFECTS }),
    ],
  },
  image: {
    cat: "content",
    make: () => ({ src: "", alt: "", ratio: "auto" }),
    fields: [
      F("src", "image"),
      F("alt", "text"),
      F("ratio", "select", { values: ["auto", "1/1", "4/3", "16/9", "9/16"] }),
    ],
  },
  video: {
    cat: "content",
    make: () => ({
      src: "",
      vertical: false,
      poster: "",
      autoplay: true,
      gate: false,
      unlock: 60,
      remember: true,
      waitText: "",
      autoNext: false,
      hideBar: false,
    }),
    fields: [
      F("src", "video"),
      F("vertical", "toggle"),
      F("autoplay", "toggle"),
      F("gate", "toggle"),
      F("unlock", "time", { if: "gate" }),
      F("waitText", "text", { if: "gate" }),
      F("remember", "toggle", { if: "gate" }),
      F("autoNext", "toggle"),
      F("hideBar", "toggle"),
      F("poster", "image"),
    ],
  },
  audio: {
    cat: "content",
    make: (t) => ({ src: "", title: t("d.audio") }),
    fields: [F("src", "text"), F("title", "text")],
  },
  alert: {
    cat: "content",
    make: (t) => ({ text: t("d.alert"), tone: "info" }),
    fields: [F("text", "textarea", { rich: true }), tone],
  },
  carousel: {
    cat: "content",
    make: (t) => ({
      auto: 4,
      slides: [
        { id: uid("i"), image: "", text: t("d.slide") + " 1" },
        { id: uid("i"), image: "", text: t("d.slide") + " 2" },
      ],
    }),
    fields: [
      F("slides", "items", {
        item: [F("image", "image"), F("text", "text")],
        make: (t) => ({ id: uid("i"), image: "", text: t("d.slide") }),
      }),
      F("auto", "number"),
    ],
  },
  space: {
    cat: "content",
    make: () => ({ height: 24, line: false }),
    fields: [F("height", "number"), F("line", "toggle")],
  },
  // persuasion
  benefits: {
    cat: "offer",
    make: (t) => ({
      icon: "✓",
      items: [1, 2, 3].map((n) => ({ id: uid("i"), text: t("d.benefit") + " " + n })),
    }),
    fields: [
      F("items", "items", {
        item: [F("text", "text", { rich: true })],
        make: (t) => ({ id: uid("i"), text: t("d.benefit") }),
      }),
      F("icon", "text"),
    ],
  },
  testimonials: {
    cat: "offer",
    make: () => ({ items: [{ id: uid("i"), name: "", text: "", photo: "", stars: 5 }] }),
    fields: [
      F("items", "items", {
        item: [F("name", "text"), F("text", "textarea"), F("photo", "image"), F("stars", "number")],
        make: () => ({ id: uid("i"), name: "", text: "", photo: "", stars: 5 }),
      }),
    ],
  },
  beforeAfter: {
    cat: "offer",
    make: (t) => ({ before: "", after: "", labelBefore: t("d.before"), labelAfter: t("d.after") }),
    fields: [
      F("before", "image"),
      F("after", "image"),
      F("labelBefore", "text"),
      F("labelAfter", "text"),
    ],
  },
  price: {
    cat: "offer",
    make: (t) => ({
      ribbon: "",
      title: t("d.product"),
      old: "",
      price: "0,00",
      currency: "Kz",
      note: "",
      highlight: true,
    }),
    fields: [
      F("ribbon", "text"),
      F("title", "text"),
      F("old", "text"),
      F("price", "text"),
      F("currency", "text"),
      F("note", "text"),
      F("highlight", "toggle"),
    ],
  },
  timer: {
    cat: "offer",
    make: (t) => ({
      mode: "visitor",
      minutes: 15,
      until: "",
      text: t("d.timer"),
      expired: t("d.expired"),
    }),
    fields: [
      F("mode", "select", { values: ["visitor", "date"] }),
      F("minutes", "number", { if: ["mode", "visitor"] }),
      F("until", "datetime", { if: ["mode", "date"] }),
      F("text", "text"),
      F("expired", "text"),
    ],
  },
  faq: {
    cat: "offer",
    make: (t) => ({ items: [{ id: uid("i"), q: t("d.q"), a: t("d.a") }] }),
    fields: [
      F("items", "items", {
        item: [F("q", "text"), F("a", "textarea", { rich: true })],
        make: (t) => ({ id: uid("i"), q: t("d.q"), a: t("d.a") }),
      }),
    ],
  },
  // selling
  catalog: {
    cat: "shop",
    make: (t) => ({
      question: "",
      layout: "single",
      required: true,
      items: [product(t("d.product"))],
    }),
    fields: [
      F("question", "text", { rich: true }),
      F("items", "items", {
        item: [
          F("name", "text"),
          F("image", "image"),
          F("text", "textarea", { rich: true }),
          F("price", "number"),
          F("old", "number"),
          F("badge", "text"),
          F("tiers", "items", {
            item: [F("q", "number"), F("price", "number")],
            make: () => ({ id: uid("i"), q: 2, price: 0 }),
          }),
          F("option1", "text"),
          F("values1", "text"),
          F("option2", "text"),
          F("values2", "text"),
          F("max", "number"),
        ],
        make: (t) => product(t("d.product")),
      }),
      F("layout", "select", { values: ["single", "grid", "rows", "swipe"] }),
      F("required", "toggle"),
    ],
  },
  delivery: {
    cat: "shop",
    make: (t) => ({
      question: t("d.where"),
      required: true,
      items: [
        {
          id: uid("z"),
          label: t("d.zone") + " 1",
          fee: 1000,
          days: t("d.days"),
          freeFrom: 0,
          ask: false,
        },
        {
          id: uid("z"),
          label: t("d.zone") + " 2",
          fee: 2000,
          days: t("d.days"),
          freeFrom: 0,
          ask: false,
        },
      ],
    }),
    fields: [
      F("question", "text", { rich: true }),
      F("items", "items", {
        item: [
          F("label", "text"),
          F("fee", "number"),
          F("days", "text"),
          F("freeFrom", "number"),
          F("ask", "toggle"),
        ],
        make: (t) => ({
          id: uid("z"),
          label: t("d.zone"),
          fee: 0,
          days: "",
          freeFrom: 0,
          ask: false,
        }),
      }),
      F("required", "toggle"),
    ],
  },
  coupon: {
    cat: "shop",
    make: (t) => ({ text: t("d.coupon"), autoCode: "" }),
    fields: [F("text", "text", { rich: true }), F("autoCode", "text")],
  },
  summary: {
    cat: "shop",
    make: (t) => ({ title: t("d.summary"), note: t("d.onDelivery"), animate: true }),
    fields: [
      F("title", "text", { rich: true }),
      F("note", "text", { rich: true }),
      F("animate", "toggle"),
    ],
  },
  document: {
    cat: "shop",
    make: (t) => ({ text: t("d.document"), kind: "proforma" }),
    fields: [
      F("text", "text", { rich: true }),
      F("kind", "select", { values: DOC_KINDS.filter((k) => k !== "slip") }),
    ],
  },
  // results
  loading: {
    cat: "result",
    make: (t) => ({
      text: t("d.loading"),
      style: "bar",
      check: "green",
      seconds: 5,
      advance: true,
      items: ["d.load1", "d.load2", "d.load3"].map((k) => ({ id: uid("i"), text: t(k) })),
    }),
    fields: [
      F("text", "text", { rich: true }),
      F("style", "select", { values: ["bar", "ring", "route"] }),
      F("check", "select", { values: ["green", "brand"] }),
      F("seconds", "number"),
      F("advance", "toggle"),
      F("items", "items", {
        item: [F("text", "text", { rich: true })],
        make: (t) => ({ id: uid("i"), text: t("d.loadingItem") }),
      }),
    ],
  },
  chart: {
    cat: "result",
    make: (t) => ({
      style: "curve",
      value: "{{scorePercent}}",
      you: t("d.you"),
      left: t("d.low"),
      right: t("d.high"),
      items: [
        { id: uid("i"), label: "A", value: "40" },
        { id: uid("i"), label: "B", value: "75" },
      ],
    }),
    fields: [
      F("style", "select", { values: ["curve", "bars", "donut"] }),
      F("value", "text", { if: ["style", "curve"] }),
      F("you", "text", { if: ["style", "curve"] }),
      F("left", "text", { if: ["style", "curve"] }),
      F("right", "text", { if: ["style", "curve"] }),
      F("items", "items", {
        if: ["style", "bars", "donut"],
        item: [F("label", "text"), F("value", "text")],
        make: () => ({ id: uid("i"), label: "C", value: "50" }),
      }),
    ],
  },
  level: {
    cat: "result",
    make: (t) => ({
      title: t("d.level"),
      value: "{{scorePercent}}",
      low: t("d.low"),
      high: t("d.high"),
    }),
    fields: [F("title", "text"), F("value", "text"), F("low", "text"), F("high", "text")],
  },
  metrics: {
    cat: "result",
    make: (t) => ({
      items: [
        { id: uid("i"), label: t("d.metric") + " 1", value: "80%" },
        { id: uid("i"), label: t("d.metric") + " 2", value: "3x" },
      ],
    }),
    fields: [
      F("items", "items", {
        item: [F("value", "text"), F("label", "text")],
        make: (t) => ({ id: uid("i"), label: t("d.metric"), value: "50%" }),
      }),
    ],
  },
  // actions
  button: {
    cat: "action",
    make: (t) => ({
      text: t("d.continue"),
      sub: "",
      target: null,
      event: "",
      look: "solid",
      effect: "",
      color: "",
      arrow: false,
      size: "m",
      sticky: false,
      order: false,
    }),
    fields: [
      F("text", "text", { rich: true }),
      F("sub", "text", { rich: true }),
      F("target", "target"),
      F("look", "select", { values: LOOKS }),
      F("effect", "select", { values: EFFECTS }),
      F("color", "color"),
      F("size", "select", { values: ["m", "l"] }),
      F("arrow", "toggle"),
      F("sticky", "toggle"),
      F("order", "toggle"),
      F("event", "event"),
    ],
  },
  social: {
    cat: "action",
    make: () => ({
      title: "",
      style: "color",
      names: true,
      items: [
        { id: uid("i"), network: "instagram", link: "", badge: "" },
        { id: uid("i"), network: "whatsapp", link: "", badge: "" },
      ],
    }),
    fields: [
      F("title", "text"),
      F("items", "items", {
        item: [
          F("network", "select", { values: Object.keys(NETWORKS) }),
          F("link", "text"),
          F("badge", "image"),
        ],
        make: () => ({ id: uid("i"), network: "facebook", link: "", badge: "" }),
      }),
      F("style", "select", { values: ["color", "brand", "outline"] }),
      F("names", "toggle"),
    ],
  },
  code: {
    cat: "action",
    make: () => ({ html: "", height: 200 }),
    fields: [F("html", "code"), F("height", "number")],
  },
};
export const CATEGORIES = ["question", "content", "shop", "offer", "result", "action"];
export const FONTS = {
  system: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
  rounded:
    'ui-rounded, "SF Pro Rounded", "Hiragino Maru Gothic ProN", Quicksand, Nunito, system-ui, sans-serif',
  serif: 'Georgia, "Times New Roman", serif',
};
export const THEME = {
  primary: "#1240e0",
  onPrimary: "#ffffff",
  bg: "#ffffff",
  text: "#0a0d18",
  surface: "#ffffff",
  font: "system",
  radius: 14,
  logo: "",
  logoHeight: 48,
  logoAlign: "center",
  bar: "inside",
  cards: "flat",
  motion: "slide",
  width: 480,
  credit: "",
};
export const STANDARD_VARS = [
  "score",
  "scorePercent",
  "profile",
  "profileText",
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_content",
];

export const newBlock = (type, t) => ({
  id: uid("b"),
  type,
  width: 100,
  delay: 0,
  delayFrom: "step",
  showIf: null,
  props: CATALOG[type].make(t),
});
export const newStep = (t, title, blocks = []) => ({
  id: uid("s"),
  title,
  x: 0,
  y: 0,
  blocks,
  routes: [],
  next: null,
  last: false,
});
// Names understood by Meta and TikTok. Any other name is sent as a custom event.
export const EVENTS = [
  "Lead",
  "Contact",
  "CompleteRegistration",
  "ViewContent",
  "InitiateCheckout",
  "AddToCart",
  "Schedule",
  "Subscribe",
  "SubmitApplication",
  "StartTrial",
];
export const validEvent = (n) =>
  /^[A-Za-z]\w{1,39}$/.test(n || "") && n !== "Purchase" && n !== "PageView";
export const MOMENTS = ["start", "step", "lead", "order", "complete", "click"];
export const CHANNELS = ["meta", "tiktok", "googleAds", "ga4", "gtm", "pinterest"];
const emptyTracking = () => Object.fromEntries(CHANNELS.map((c) => [c, []]));
const defaultEvents = () => [
  { id: uid("e"), when: "lead", stepId: "", event: "Lead", value: "", currency: "" },
];

// Brings a quiz saved by an earlier version up to date. Safe to run on any quiz, any number of times.
export function migrate(f) {
  const s = (f.settings ??= {});
  s.tracking = { ...emptyTracking(), ...(s.tracking || {}) };
  s.webhooks ??= [];
  s.events ??= defaultEvents();
  s.matchContacts ??= false;
  s.consent ??= "ask";
  f.profiles ??= [];
  f.formulas ??= [];
  f.theme = { ...THEME, ...f.theme };
  f.shop = { ...SHOP, ...(f.shop || {}) };
  f.shop.coupons ??= [];
  f.header = { cart: true, ...f.header };
  for (const b of f.steps.flatMap((x) => x.blocks)) {
    if (b.type === "loading") {
      b.props.style ??= "bar";
      b.props.check ??= "green";
    }
    if (b.type === "button") {
      b.props.effect ??= b.props.pulse ? "pulse" : "";
      delete b.props.pulse;
      b.props.look ??= "solid";
      b.props.sub ??= "";
      b.props.color ??= "";
      b.props.size ??= "m";
      b.props.arrow ??= false;
    }
    if (b.type === "video") {
      b.props.autoplay ??= false;
      b.props.gate ??= false;
      b.props.unlock ??= 60;
      b.props.remember ??= true;
      b.props.waitText ??= "";
      b.props.autoNext ??= false;
      b.props.hideBar ??= false;
    }
    if (b.type === "heading" || b.type === "text") b.props.effect ??= "";
  }
  f.schemaVersion = 2;
  return f;
}
export function newFunnel(t, name) {
  const step = newStep(t, t("d.step") + " 1", [newBlock("heading", t), newBlock("button", t)]);
  return {
    schemaVersion: 2,
    id: uid("q"),
    slug: "",
    name,
    locale: t.lang,
    revision: 0,
    startId: step.id,
    theme: { ...THEME },
    shop: { ...SHOP, coupons: [] },
    header: { logo: true, progress: true, back: true, cart: true },
    steps: [step],
    profiles: [],
    formulas: [],
    settings: {
      title: "",
      description: "",
      image: "",
      privacyUrl: "",
      consent: "ask",
      webhooks: [],
      matchContacts: false,
      events: defaultEvents(),
      tracking: emptyTracking(),
    },
  };
}

export function variables(funnel) {
  const names = new Set(STANDARD_VARS);
  for (const b of funnel.steps.flatMap((s) => s.blocks)) {
    if (b.props.name && isQuestion(b)) names.add(b.props.name);
    if (b.type === "form") for (const f of b.props.fields) if (f.name) names.add(f.name);
  }
  for (const f of funnel.formulas) if (f.name) names.add(f.name);
  if (hasShop(funnel)) SHOP_VARS.forEach((v) => names.add(v));
  return [...names];
}

const ID = {
  meta: /^\d{10,20}$/,
  ga4: /^G-[A-Z0-9]{6,14}$/,
  gtm: /^GTM-[A-Z0-9]{4,10}$/,
  tiktok: /^[A-Z0-9]{15,30}$/,
  googleAds: /^AW-\d{8,12}$/,
  pinterest: /^\d{10,20}$/,
};
export const validTrackingId = (channel, id) => !!ID[channel]?.test(String(id || "").trim());

// Run before publishing. Errors block, warnings inform. Each item says where the problem is.
export function preflight(funnel) {
  const out = [],
    add = (level, code, where = {}) => out.push({ level, code, ...where });
  const seen = reachable(funnel),
    names = new Map();
  let hasExit = false;
  for (const s of funnel.steps) {
    const at = { stepId: s.id };
    if (!seen.has(s.id)) add("warning", "step-unreachable", at);
    if (!s.blocks.length) add("error", "step-empty", at);
    const canLeave = s.blocks.some(
      (b) =>
        b.type === "button" ||
        b.type === "delivery" ||
        (isChoice(b) && !b.props.multiple) ||
        (b.type === "loading" && b.props.advance) ||
        (b.type === "video" && b.props.autoNext),
    );
    const isLast = s.last || (!s.next && funnel.steps.at(-1) === s);
    if (!canLeave && !isLast && s.blocks.length) add("error", "step-no-exit", at);
    if (s.blocks.some((b) => b.type === "form") && !s.blocks.some((b) => b.type === "button"))
      add("error", "form-no-button", at);
    for (const p of ports(s))
      if (p.target?.type === "url" || p.target?.type === "whatsapp") {
        const ok =
          p.target.type === "url"
            ? /^(https?:\/\/|mailto:|tel:)?[^\s]+\.[^\s]+|^tel:/i.test(p.target.url || "") &&
              !/^(javascript|data):/i.test(p.target.url)
            : String(p.target.phone || funnel.shop?.phone || "").replace(/\D/g, "").length >= 8;
        if (ok) hasExit = true;
        else add("error", "bad-link", { ...at, blockId: p.blockId });
      }
    for (const b of s.blocks) {
      const w = { ...at, blockId: b.id };
      if (isChoice(b) && !b.props.options.length) add("error", "no-options", w);
      if (
        (b.type === "image" ||
          b.type === "video" ||
          b.type === "videoChoice" ||
          b.type === "audio") &&
        !b.props.src
      )
        add("error", "media-missing", w);
      if (b.type === "image" && b.props.src && !b.props.alt) add("warning", "image-alt", w);
      if (b.type === "testimonials" && b.props.items.some((i) => !i.text || !i.name))
        add("error", "testimonial-empty", w);
      if (
        b.type === "social" &&
        (!b.props.items.length || b.props.items.some((i) => !socialUrl(i.network, i.link)))
      )
        add("error", "social-link", w);
      if (b.type === "video" && b.props.gate && !(Number(b.props.unlock) > 0))
        add("error", "unlock-time", w);
      if (b.type === "form" && !b.props.consentText) add("warning", "form-consent", w);
      if (b.type === "form" && !funnel.settings.privacyUrl) add("warning", "privacy-url", w);
      if (
        b.type === "timer" &&
        b.props.mode === "date" &&
        !(Date.parse(b.props.until) > Date.now())
      )
        add("error", "timer-past", w);
      if (b.props.name && isQuestion(b)) {
        if (names.has(b.props.name)) add("warning", "name-repeated", w);
        names.set(b.props.name, 1);
      }
    }
  }
  if (hasShop(funnel)) {
    const B = funnel.steps.flatMap((s) => s.blocks.map((b) => ({ s, b }))),
      order = B.filter(({ b }) => b.type === "button" && b.props.order),
      codes = new Set();
    if (!order.length) add("error", "order-button");
    if (!B.some(({ b }) => b.type === "form")) add("error", "order-contact");
    if (!B.some(({ b }) => b.type === "delivery")) add("warning", "no-delivery");
    for (const { s, b } of B)
      if (b.type === "catalog") {
        if (!b.props.items.length) add("error", "no-products", { stepId: s.id, blockId: b.id });
        for (const i of b.props.items) {
          if (!(Number(i.price) > 0))
            add("error", "product-price", { stepId: s.id, blockId: b.id });
          if (!i.image) add("warning", "product-image", { stepId: s.id, blockId: b.id });
          if (Number(i.old) && Number(i.old) <= Number(i.price))
            add("warning", "old-price", { stepId: s.id, blockId: b.id });
        }
      }
    for (const c of funnel.shop.coupons) {
      const k = String(c.code || "")
        .trim()
        .toUpperCase();
      if (
        !k ||
        codes.has(k) ||
        (c.type !== "delivery" && !(Number(c.value) > 0)) ||
        (c.type === "percent" && Number(c.value) > 100)
      )
        add("error", "coupon");
      codes.add(k);
    }
    if (!funnel.shop.seller) add("warning", "seller");
    if (
      B.some(({ b }) => b.type === "document") &&
      String(funnel.shop.phone || "").replace(/\D/g, "").length < 8
    )
      add("error", "shop-phone");
  }
  for (const f of funnel.formulas) {
    try {
      calculate(f.formula, {});
    } catch {
      add("error", "formula", { formula: f.name });
    }
  }
  for (const [ch, list] of Object.entries(funnel.settings.tracking))
    for (const p of list)
      if (!validTrackingId(ch, p.id)) add("error", "tracking-id", { channel: ch });
  for (const e of funnel.settings.events || [])
    if (!validEvent(e.event) || (e.when === "step" && !funnel.steps.some((s) => s.id === e.stepId)))
      add("error", "event", {});
  for (const h of funnel.settings.webhooks)
    if (!/^https:\/\/[^\s]+$/.test(h.url || "")) add("error", "webhook-url");
  if (!hasExit) add("warning", "no-offer");
  if (!Object.values(funnel.settings.tracking).some((l) => l.length)) add("warning", "no-tracking");
  return out;
}
export { firstStep, needsDefault };
