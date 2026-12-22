// Original flat illustrations: people and objects. Everything is drawn here, so there are no licences to pay and no files to host.
// A picture field stores "art:woman-1" or "art:woman-1:5" (5 = skin tone 1..6). Clothes marked B follow the quiz's main colour.
import { NETWORKS } from "./social.js";
export const SKINS = ["#fbd9bf", "#eebb93", "#d29a6c", "#ab7146", "#7d4b2b", "#57331f"];
const DARK = ["#e8b796", "#d59a6f", "#b67c4e", "#8c5833", "#613820", "#40241a"];
const B = "var(--qz-primary,#1240e0)",
  BD = "color-mix(in srgb,var(--qz-primary,#1240e0) 78%,#000)",
  BG = "color-mix(in srgb,var(--qz-primary,#1240e0) 15%,#fff)";
const K = "#231a19",
  BR = "#4a2c1d",
  CH = "#7b4a2a",
  BL = "#d9a441",
  GR = "#b9bcc4",
  WH = "#f4f4f2",
  RD = "#9c3b22";
const p = (d, fill, more = "") => `<path d="${d}" fill="${fill}" ${more}/>`,
  c = (x, y, r, fill, more = "") => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" ${more}/>`,
  e = (x, y, rx, ry, fill, more = "") =>
    `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}" ${more}/>`;
const r = (x, y, w, h, rx, fill, more = "") =>
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}" ${more}/>`,
  l = (d, stroke, w = 4, more = "") =>
    `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${more}/>`;

// Hair: [behind the head, in front of the forehead]
const HAIR = {
  long: (h) => [
    p(
      "M62 92C56 46 76 26 101 26c27 0 46 21 39 66-3 22 3 44 9 60-14 9-32 8-38 4H89c-9 5-26 4-38-4 7-17 13-39 11-60Z",
      h,
    ),
    p("M71 80c1-22 10-31 25-34 12 13 26 14 33 32 3-27-6-46-29-46S66 52 71 80Z", h),
  ],
  wavy: (h) => [
    p(
      "M58 96c-9-10-4-24 2-30 0-24 18-42 41-42 24 0 41 17 41 42 7 7 10 20 2 30 8 10 7 23 0 30 4 12-3 24-14 25H70c-11-1-18-13-14-25-7-7-7-20 2-30Z",
      h,
    ),
    p("M70 78c-1-20 12-36 34-36-2 14 14 20 26 34 2-26-9-45-30-45S66 52 70 78Z", h),
  ],
  bob: (h) => [
    p("M60 118c-8-40-2-92 41-92s48 52 39 92c-7 8-20 7-24 2H84c-5 5-17 6-24-2Z", h),
    p("M70 78c8-6 18-15 22-26 8 12 22 20 38 24 1-27-9-45-30-45S68 50 70 78Z", h),
  ],
  afro: (h) => [
    [
      [100, 58, 41],
      [68, 62, 22],
      [132, 62, 22],
      [76, 38, 22],
      [124, 38, 22],
      [100, 30, 22],
      [66, 84, 17],
      [134, 84, 17],
    ]
      .map((q) => c(...q, h))
      .join(""),
    p("M71 76c2-16 12-25 29-25s27 9 29 25c1-22-9-37-29-37S70 54 71 76Z", h),
  ],
  puffs: (h) => [
    c(64, 42, 20, h) + c(136, 42, 20, h) + p("M66 86c-4-36 12-52 34-52s38 16 34 52Z", h),
    p("M71 78c2-19 13-27 29-29 16 2 27 10 29 29 2-27-9-42-29-42S69 51 71 78Z", h) +
      l("M100 37v12", "#ffffff55", 2),
  ],
  braids: (h) => [
    p("M62 96c-6-46 14-68 38-68s44 22 38 68l8 66c-4 6-10 6-13 0l-6-50H73l-6 50c-3 6-9 6-13 0Z", h) +
      [54, 62, 138, 146]
        .map((x) =>
          l(`M${x} 104c${x < 100 ? -3 : 3} 20 0 36 0 54`, "#ffffff30", 2, 'stroke-dasharray="5 5"'),
        )
        .join(""),
    p("M71 80c1-20 12-31 29-34 17 3 28 14 29 34 3-29-8-47-29-47S68 51 71 80Z", h) +
      l("M86 38l-6 18M100 34v14m14-10 6 18", "#ffffff35", 2),
  ],
  bun: (h) => [
    c(100, 24, 17, h) + p("M66 88c-4-38 12-54 34-54s38 16 34 54Z", h),
    p("M71 78c3-18 13-26 29-28 16 2 26 10 29 28 2-27-9-43-29-43S69 51 71 78Z", h),
  ],
  pony: (h) => [
    p("M128 44c24 2 30 30 24 56-2 12-14 16-18 8 6-20 0-36-14-44Z", h) +
      p("M67 88c-5-40 12-55 33-55s38 15 33 55Z", h),
    p("M71 78c2-18 16-24 34-34 12 4 22 14 24 34 2-28-9-44-29-44S69 50 71 78Z", h),
  ],
  wrap: (h, k = "#e07a1f") => [
    "",
    p("M66 74c-6-34 12-56 38-56s40 22 31 56c-20-12-48-13-69 0Z", k) +
      p("M106 26c10-18 34-16 34 0 0 12-16 18-28 16Z", k) +
      l("M72 58c18-14 42-14 60-2M78 42c14-10 34-11 48-3M112 28c8-6 18-6 22 0", "#ffffff66", 3),
  ],
  hijab: (_h, k = "#5f7f95") => [
    p("M58 96c-4-46 16-70 42-70s46 24 42 70c4 24 12 42 18 56H40c8-16 16-32 18-56Z", k),
    p(
      "M70 84c0-24 12-36 30-36s30 12 30 36c0 20-6 34-30 40 12 6 34 0 40-20 4-42-10-72-40-72S56 62 60 104c6 20 28 26 40 20-24-6-30-20-30-40Z",
      k,
    ),
  ],
  short: (h) => [
    "",
    p(
      "M69 78c-6-30 8-47 32-47 24 0 36 17 30 47l-4-1c-1-12-5-18-11-22-14 5-28 5-37 1-4 5-6 12-6 21Z",
      h,
    ),
  ],
  quiff: (h) => [
    "",
    p(
      "M69 78c-5-22 0-34 8-38 6-14 34-18 47-6 10 6 12 22 7 44l-4-1c0-10-4-18-9-23-16 4-28 0-36-2-6 6-9 14-9 25Z",
      h,
    ),
  ],
  fade: (h) => [
    "",
    p("M70 72c-3-26 9-39 30-39s33 13 30 39c-3-10-6-15-10-18-13-4-27-4-40 0-4 3-7 8-10 18Z", h) +
      l("M70 74v6m60-6v6", h, 3, 'opacity=".5"'),
  ],
  curls: (h) => [
    "",
    [
      [76, 52, 11],
      [88, 42, 12],
      [102, 38, 12],
      [116, 43, 12],
      [126, 54, 10],
      [72, 64, 7],
      [129, 65, 7],
    ]
      .map((q) => c(...q, h))
      .join(""),
  ],
  locs: (h) => [
    p("M64 96c-6-44 12-66 36-66s42 22 36 66l4 22h-12l-4-16H76l-4 16H60Z", h),
    p("M70 78c0-30 14-44 30-44s30 14 30 44l-6-22-7 12-6-14-7 13-8-13-6 14-7-12-7 12Z", h),
  ],
  balding: (h) => [
    "",
    p("M70 84c-4-12-4-22 1-29 1 8 1 16 2 24Zm60 0c4-12 4-22-1-29-1 8-1 16-2 24Z", h),
  ],
  bald: () => ["", ""],
};
const TOP = {
  tee: (k, s) =>
    p("M84 141c4 11 28 11 32 0l-2-3H86Z", s) + l("M84 141c4 12 28 12 32 0", "#00000022", 3),
  shirt: () =>
    p("M84 139l16 18-14 14-10-28Zm32 0-16 18 14 14 10-28Z", "#ffffff") +
    l("M100 158v42", "#00000022", 2.5) +
    c(100, 172, 1.8, "#0004") +
    c(100, 187, 1.8, "#0004"),
  blazer: () =>
    p("M84 139l16 22 16-22 7 4-14 57H91L77 143Z", "#ffffff") +
    p("M80 141 98 200H72l-6-38 6-6-8-6Zm40 0-18 59h26l6-38-6-6 8-6Z", "#0000002b"),
  tie: (k) => TOP.blazer(k) + p("M96 158h8l3 8-7 34h-0l-7-34Z", B),
  vneck: (k, s) => p("M84 139l16 27 16-27Z", s) + l("M84 139l16 27 16-27", "#0002", 3),
  hoodie: () =>
    p("M78 142c4 18 40 18 44 0l8 4c-6 26-54 26-60 0Z", "#0000002b") +
    l("M91 158v16m18-16v16", "#ffffffcc", 3),
  apron: () =>
    p("M78 142h8l2 20h24l2-20h8v58H70v-34h8Z", "#ffffffe6") + l("M84 180h32", "#0002", 3),
  coat: () =>
    p("M50 200c0-32 14-46 34-61l16 20 16-20c20 15 34 29 34 61h-42l-8-40-8 40Z", "#ffffff") +
    l("M82 142c-4 22 4 30 10 30s10-6 6-14", "#44506b", 3.5) +
    c(98, 158, 4, "#44506b") +
    r(118, 172, 16, 12, 2, "#e8ecf5"),
};
export function person(o, tone) {
  const s = (tone || o.s) - 1,
    skin = SKINS[s],
    dark = DARK[s],
    hc = o.h || K,
    [back, front] = HAIR[o.hair](hc, o.k),
    top = o.t || B,
    line = s > 3 ? "#2a1610" : "#3a2420";
  const face = p("M71 76c0-26 12-36 29-36s29 10 29 36c0 26-13 43-29 43S71 102 71 76Z", skin);
  const beard =
    {
      full:
        p("M72 82c0 24 12 40 28 40s28-16 28-40c-4 10-8 13-12 13-8-4-24-4-32 0-4 0-8-3-12-13Z", hc) +
        e(100, 101, 9, 3.5, "#a8504a"),
      goatee: p(
        "M88 104c2 12 6 17 12 17s10-5 12-17c-4 4-20 4-24 0Zm-2-8c8-5 20-5 28 0-8 2-20 2-28 0Z",
        hc,
      ),
      mustache: p("M84 97c6-7 13-6 16-3 3-3 10-4 16 3-7 2-12 2-16 0-4 2-9 2-16 0Z", hc),
      stubble: p(
        "M72 84c0 23 12 37 28 37s28-14 28-37c-4 9-8 12-12 12-8-4-24-4-32 0-4 0-8-3-12-12Z",
        hc,
        'opacity=".28"',
      ),
    }[o.beard] || "";
  const eyes = o.wink
    ? ""
    : e(88, 80, 3, 3.8, line) +
      e(112, 80, 3, 3.8, line) +
      c(89, 78.6, 1, "#fff") +
      c(113, 78.6, 1, "#fff");
  const lash = o.f ? l("M83 77.5l-2.5-2M117 77.5l2.5-2", line, 1.8) : "";
  const brow = l(
    o.f ? "M82 70c3-3 8-3 11-1M107 69c3-2 8-2 11 1" : "M81 70c4-3 9-3 12-1M107 69c3-2 8-2 12 1",
    o.h === GR || o.h === WH ? "#8c8f98" : s > 3 ? "#1c100c" : hc === BL ? "#a8762a" : K,
    o.f ? 2.6 : 3.6,
  );
  const mouth =
    o.beard === "full"
      ? ""
      : p("M89 98c6 9 16 9 22 0-6 2-16 2-22 0Z", "#fff") +
        l("M89 98c6 9 16 9 22 0", o.f ? "#b3423f" : "#8a3b34", 2.4);
  return (
    back +
    e(72, 82, 5, 8, dark) +
    e(128, 82, 5, 8, dark) +
    p("M88 104h24v32c0 14-24 14-24 0Z", dark) +
    p("M26 200c0-38 24-50 62-61 6 7 18 7 24 0 38 11 62 23 62 61Z", top) +
    p("M88 128c0 20 24 20 24 0v8c4 14-28 14-24 0Z", skin) +
    TOP[o.top || "tee"](top, skin) +
    face +
    (o.f
      ? e(82, 92, 5, 3, "#e0605a", 'opacity=".25"') + e(118, 92, 5, 3, "#e0605a", 'opacity=".25"')
      : "") +
    (o.old ? l("M78 88l-3 2m47-2 3 2M84 62c10-3 22-3 32 0M86 93l-3 6m31-6 3 6", dark, 2) : "") +
    beard +
    mouth +
    eyes +
    lash +
    brow +
    l("M99 82c-2 5-3 8 2 9", dark, 2.4) +
    front +
    (o.f && !["hijab"].includes(o.hair)
      ? c(71, 93, 2.6, "#f2c14e") + c(129, 93, 2.6, "#f2c14e")
      : "") +
    (o.glasses
      ? `<g fill="#ffffff30" stroke="${line}" stroke-width="2.8"><rect x="78" y="72" width="19" height="16" rx="7"/><rect x="103" y="72" width="19" height="16" rx="7"/></g>` +
        l("M97 78c2-2 4-2 6 0", line, 2.8)
      : "") +
    (o.extra || "")
  );
}
const at = (s, x, y, k) => `<g transform="translate(${x} ${y}) scale(${k})">${s}</g>`;
const helmet =
    p("M66 62c0-26 14-40 34-40s34 14 34 40Z", "#f4b400") +
    r(60, 58, 80, 8, 4, "#d99a00") +
    p("M94 20h12v24H94Z", "#ffcf40"),
  toque =
    p("M72 58V44c-14-4-12-26 6-24 4-14 40-14 44 0 18-2 20 20 6 24v14Z", "#fff") +
    l("M72 54h56", "#0002", 3),
  grad =
    p("M100 20 150 40 100 60 50 40Z", "#20263a") +
    p("M76 50v14c10 8 38 8 48 0V50l-24 10Z", "#20263a") +
    l("M146 42v24", "#f4b400", 3) +
    c(146, 68, 4, "#f4b400");
const headset =
  l("M70 78c0-54 60-54 60 0", "#20263a", 5) +
  r(63, 74, 11, 18, 5, "#20263a") +
  r(126, 74, 11, 18, 5, "#20263a") +
  l("M130 92c0 14-12 16-20 16", "#20263a", 3) +
  c(109, 108, 3.5, "#20263a");
const W = (hair, s, more) => ({ f: 1, hair, s, ...more }),
  M = (hair, s, more) => ({ hair, s, ...more });
const PEOPLE = {
  "woman-1": W("long", 2, { h: BR }),
  "woman-2": W("afro", 5, { t: "#f4b400" }),
  "woman-3": W("braids", 5, { top: "vneck" }),
  "woman-4": W("bob", 1, { h: BL, t: "#d9486e" }),
  "woman-5": W("wavy", 3, { h: CH, top: "shirt", t: "#dfe6f7" }),
  "woman-6": W("bun", 4, { t: "#0b7a62", top: "vneck" }),
  "woman-7": W("wrap", 6, { t: "#c0392b", k: "#f0a020" }),
  "woman-8": W("hijab", 3, { t: "#3f5a6d" }),
  "woman-9": W("pony", 1, { h: RD, t: "#0b7a62" }),
  "woman-10": W("puffs", 6, { glasses: 1 }),
  "man-1": M("short", 2, { h: BR }),
  "man-2": M("fade", 5, { beard: "goatee", t: "#f4b400" }),
  "man-3": M("quiff", 1, { h: BL, top: "shirt", t: "#dfe6f7" }),
  "man-4": M("locs", 5, { top: "hoodie" }),
  "man-5": M("curls", 3, { beard: "stubble", t: "#0b7a62" }),
  "man-6": M("bald", 6, { beard: "full", top: "shirt", t: "#c9d4ef" }),
  "man-7": M("short", 1, { h: RD, beard: "full", t: "#3f5a6d" }),
  "man-8": M("afro", 6, { t: "#c0392b" }),
  "man-9": M("short", 4, { glasses: 1, top: "vneck" }),
  "man-10": M("fade", 4, { top: "hoodie", t: "#56607a" }),
  "woman-20": W("pony", 4, { t: "#d9486e" }),
  "woman-30": W("wavy", 4, { h: BR, top: "vneck" }),
  "woman-40": W("bob", 4, { h: K, top: "blazer", t: "#3b4560" }),
  "woman-60": W("bob", 4, { h: GR, old: 1, glasses: 1, t: "#7d5a8c" }),
  "man-20": M("curls", 4, { top: "hoodie" }),
  "man-30": M("fade", 4, { beard: "stubble", t: "#0b7a62" }),
  "man-40": M("short", 4, { beard: "full", top: "shirt", t: "#dfe6f7" }),
  "man-60": M("balding", 4, { h: GR, old: 1, glasses: 1, beard: "mustache", t: "#3f5a6d" }),
  "work-businesswoman": W("bun", 5, { top: "blazer", t: "#2b3350" }),
  "work-businessman": M("fade", 5, { top: "tie", t: "#2b3350" }),
  "work-doctor": W("long", 3, { h: K, top: "coat", t: "#7fb2d9" }),
  "work-nurse": M("short", 5, { top: "vneck", t: "#2a9d8f" }),
  "work-chef": M("short", 2, { h: K, beard: "mustache", top: "shirt", t: "#f1f3f8", extra: toque }),
  "work-builder": M("short", 4, { t: "#f07c22", extra: helmet, top: "vneck" }),
  "work-support": W("wavy", 5, { extra: headset }),
  "work-seller": W("braids", 6, { top: "apron" }),
  "work-student": W("afro", 4, { t: "#20263a", extra: grad }),
  "work-teacher": M("short", 6, { h: K, glasses: 1, top: "shirt", t: "#a8643c" }),
};
const tall = (o, tone) => person(o, tone) + r(26, 198, 148, 110, 0, o.t || B); // for people standing behind others
const kid = (o, tone) => at(person(o, tone), 0, 0, 1),
  duo = (a, b, tone) => at(person(a, tone), -28, 22, 0.9) + at(person(b, tone), 52, 22, 0.9);
const GROUPS = {
  couple: (n) => duo(M("fade", 5, { t: "#2b3350", beard: "stubble" }), W("wavy", 4), n),
  family: (n) =>
    at(tall(M("short", 5, { t: "#2b3350" }), n), -34, 4, 0.86) +
    at(tall(W("braids", 5), n), 62, 4, 0.86) +
    at(person(W("puffs", 5, { t: "#f4b400" }), n), 42, 82, 0.6),
  friends: (n) =>
    at(tall(W("afro", 6, { t: "#f4b400" }), n), 26, 0, 0.74) +
    at(person(M("quiff", 2, { h: BR, t: "#0b7a62" }), n), -34, 44, 0.8) +
    at(person(W("long", 3, { h: K }), n), 74, 44, 0.8),
  boy: (n) => kid(M("curls", 5, { t: "#f4b400" }), n),
  girl: (n) => kid(W("puffs", 4, { t: "#d9486e" }), n),
  baby: (n) => {
    const s = (n || 4) - 1;
    return (
      p("M40 200c0-34 28-50 60-50s60 16 60 50Z", BG) +
      p("M44 200c0-32 26-46 56-46s56 14 56 46Z", B) +
      e(52, 98, 9, 11, DARK[s]) +
      e(148, 98, 9, 11, DARK[s]) +
      c(100, 94, 50, SKINS[s]) +
      l("M96 46c-6 8 2 14 8 8s-2-14-8-10", K, 5) +
      e(82, 96, 4.5, 6, "#2a1a16") +
      e(118, 96, 4.5, 6, "#2a1a16") +
      c(83.5, 93.5, 1.6, "#fff") +
      c(119.5, 93.5, 1.6, "#fff") +
      e(70, 110, 8, 5, "#e0605a", 'opacity=".35"') +
      e(130, 110, 8, 5, "#e0605a", 'opacity=".35"') +
      p("M88 113c6 10 18 10 24 0Z", "#a8403c") +
      l("M78 84c3-2 7-2 9 0m26 0c3-2 7-2 9 0", DARK[s], 3)
    );
  },
};
const Y = "#f4b400",
  YD = "#d99a00",
  N = "#20263a",
  G = "#2a9d6f",
  R = "#e0533d",
  S = "#dfe5f2",
  SD = "#b9c3d9",
  WD = "#b97a45",
  WDD = "#8f5a30",
  SK = "#7fc4ee";
const sh = e(100, 176, 62, 7, "#00000014");
const OBJECTS = {
  house: () =>
    sh +
    r(52, 92, 96, 82, 4, "#fff") +
    p("M38 98 100 42l62 56h-16l-46-40-46 40Z", R) +
    r(88, 126, 26, 48, 3, WD) +
    c(108, 151, 2.5, Y) +
    r(62, 108, 20, 20, 3, SK) +
    r(120, 108, 20, 20, 3, SK) +
    r(126, 52, 14, 26, 2, WDD),
  building: () =>
    sh +
    r(58, 40, 56, 134, 4, B) +
    r(114, 78, 38, 96, 4, BD) +
    [0, 1, 2, 3, 4]
      .map((y) => [68, 82, 96].map((x) => r(x, 52 + y * 20, 9, 11, 1.5, "#ffffffcc")).join(""))
      .join("") +
    [0, 1, 2]
      .map((y) => [122, 136].map((x) => r(x, 92 + y * 20, 8, 11, 1.5, "#ffffff88")).join(""))
      .join("") +
    r(80, 152, 14, 22, 2, Y),
  car: () =>
    sh +
    p(
      "M30 142c0-20 6-26 24-28l16-26c4-7 9-9 18-9h34c9 0 14 4 19 11l16 24c12 2 17 8 17 22v12H30Z",
      B,
    ) +
    p("M78 112 89 92h13v20Zm32-20h12c4 0 7 2 9 5l11 15h-32Z", "#e8f3fc") +
    c(64, 150, 17, N) +
    c(64, 150, 7, S) +
    c(140, 150, 17, N) +
    c(140, 150, 7, S) +
    r(164, 124, 10, 8, 3, Y),
  plane: () =>
    c(100, 100, 66, SK, 'opacity=".35"') +
    p(
      "M32 112c0-6 4-10 12-9l34 4 34-52c4-6 14-5 14 2l-5 54 30 3c14 2 20 7 20 12s-8 9-20 9H54c-14 0-22-12-22-23Z",
      "#fff",
    ) +
    p("M78 107l34-52c4-6 14-5 14 2l-5 54Z", B) +
    p("M44 103 38 78h12l18 28Z", B) +
    [92, 108, 124, 140].map((x) => c(x, 121, 3.5, SK)).join(""),
  suitcase: () =>
    sh +
    l("M80 66V50h40v16", N, 8) +
    r(48, 64, 104, 104, 14, B) +
    r(64, 64, 9, 104, 0, BD) +
    r(127, 64, 9, 104, 0, BD) +
    r(82, 92, 36, 26, 5, "#fff") +
    l("M90 102h20m-20 8h12", SD, 3) +
    c(66, 172, 6, N) +
    c(134, 172, 6, N),
  ship: () =>
    p("M20 160c14-10 26-10 40 0s26 10 40 0 26-10 40 0 26 10 40 0v28H20Z", SK) +
    p("M36 124h132l-16 38H56Z", N) +
    r(56, 92, 26, 32, 2, R) +
    r(84, 92, 26, 32, 2, B) +
    r(112, 92, 26, 32, 2, Y) +
    r(70, 62, 26, 28, 2, G) +
    r(98, 62, 26, 28, 2, R) +
    r(142, 84, 14, 40, 2, "#fff"),
  box: () =>
    sh +
    p("M40 78 100 54l60 24-60 26Z", "#e2b07a") +
    p("M40 78v66l60 28v-68Z", "#cf9558") +
    p("M160 78v66l-60 28v-68Z", WD) +
    p("M66 67l60 26v22l12-6V88L78 62Z", "#f7e6cf"),
  cart: () =>
    sh +
    l("M34 50h18l20 78h72", N, 7) +
    p("M58 66h106l-14 50H70Z", B) +
    l("M84 66l6 50m22-50v50m28-50-6 50", "#ffffff66", 3) +
    c(82, 150, 11, N) +
    c(134, 150, 11, N) +
    c(82, 150, 4, S) +
    c(134, 150, 4, S),
  bag: () =>
    sh +
    p("M52 74h96l10 98H42Z", B) +
    l("M76 88V66c0-34 48-34 48 0v22", N, 6) +
    p(
      "M84 124l12 12 24-26",
      "none",
      'stroke="#fff" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"',
    ),
  gift: () =>
    sh +
    r(48, 92, 104, 80, 5, B) +
    r(40, 72, 120, 28, 5, BD) +
    r(90, 72, 20, 100, 0, Y) +
    p(
      "M100 72C82 40 56 44 62 60c4 10 22 12 38 12Zm0 0c18-32 44-28 38-12-4 10-22 12-38 12Z",
      "none",
      `stroke="${Y}" stroke-width="9" stroke-linejoin="round"`,
    ),
  money: () =>
    sh +
    r(34, 76, 124, 68, 8, "#1f7a53", 'transform="rotate(-8 96 110)"') +
    r(40, 84, 124, 68, 8, G) +
    r(48, 92, 108, 52, 5, "none", 'stroke="#ffffff77" stroke-width="3"') +
    c(102, 118, 17, "#ffffff") +
    l("M102 108v20m6-15c-3-4-12-4-12 1s12 4 12 9-9 5-12 1", G, 3.5),
  coins: () =>
    sh +
    [0, 1, 2, 3].map((i) => e(74, 164 - i * 13, 32, 10, i % 2 ? Y : YD)).join("") +
    e(74, 118, 32, 10, "#ffd257") +
    [0, 1, 2, 3, 4, 5].map((i) => e(130, 164 - i * 13, 32, 10, i % 2 ? Y : YD)).join("") +
    e(130, 92, 32, 10, "#ffd257") +
    c(84, 74, 22, Y) +
    c(84, 74, 15, YD) +
    l("M84 66v16", "#fff", 4),
  wallet: () =>
    sh +
    r(38, 62, 118, 98, 14, WDD) +
    r(50, 48, 88, 40, 6, G) +
    r(38, 76, 124, 86, 14, WD) +
    r(120, 104, 46, 30, 10, WDD) +
    c(136, 119, 6, Y),
  piggy: () =>
    sh +
    r(66, 146, 16, 26, 6, "#d9728f") +
    r(118, 146, 16, 26, 6, "#d9728f") +
    e(98, 116, 58, 44, "#f39bb3") +
    p("M60 84l-6-22 26 10Z", "#d9728f") +
    e(48, 118, 13, 16, "#f7b9ca") +
    c(45, 114, 2.5, "#a84a66") +
    c(45, 123, 2.5, "#a84a66") +
    c(72, 104, 4, N) +
    r(86, 74, 30, 6, 3, "#a84a66") +
    c(102, 52, 16, Y) +
    c(102, 52, 10, YD) +
    l("M156 108c12-2 12 12 4 12", "#f39bb3", 5),
  growth: () =>
    sh +
    r(40, 128, 24, 44, 4, SD) +
    r(72, 106, 24, 66, 4, SK) +
    r(104, 82, 24, 90, 4, B) +
    r(136, 56, 24, 116, 4, BD) +
    l("M38 100 76 76l26 6 50-46", Y, 7) +
    p("M136 30l26-4-6 26Z", Y),
  target: () =>
    c(96, 108, 62, R) +
    c(96, 108, 46, "#fff") +
    c(96, 108, 30, R) +
    c(96, 108, 13, "#fff") +
    l("M96 108l58-60", N, 6) +
    p("M146 56l4-24 14-12 2 14 14 2-12 14Z", Y),
  rocket: () =>
    p("M100 24c30 24 34 66 22 104H78C66 90 70 48 100 24Z", "#fff") +
    p("M100 24c12 10 20 22 24 36H76c4-14 12-26 24-36Z", B) +
    c(100, 80, 13, SK) +
    c(100, 80, 13, "none", `stroke="${N}" stroke-width="5"`) +
    p("M76 98 54 122v24l26-18Zm48 0 22 24v24l-26-18Z", BD) +
    p("M84 132h32c0 20-8 30-16 44-8-14-16-24-16-44Z", Y) +
    p("M92 132h16c0 10-4 16-8 24-4-8-8-14-8-24Z", R),
  phone: () =>
    sh +
    r(62, 28, 76, 146, 14, N) +
    r(68, 40, 64, 116, 5, "#fff") +
    r(76, 52, 48, 34, 5, B) +
    r(76, 94, 48, 8, 4, S) +
    r(76, 108, 32, 8, 4, S) +
    r(76, 126, 48, 18, 9, Y) +
    r(90, 163, 20, 4, 2, "#ffffff88"),
  laptop: () =>
    sh +
    r(48, 52, 104, 76, 8, N) +
    r(55, 59, 90, 62, 3, "#fff") +
    p("M32 132h136l-8 22c-2 6-6 8-12 8H52c-6 0-10-2-12-8Z", SD) +
    r(84, 132, 32, 7, 3, "#8f9bb5") +
    r(64, 70, 32, 40, 3, B) +
    l("M104 74h30m-30 12h30m-30 12h18", SD, 4),
  camera: () =>
    sh +
    p("M74 66l10-18h32l10 18Z", N) +
    r(36, 64, 128, 96, 14, N) +
    r(36, 84, 128, 18, 0, B) +
    c(100, 114, 36, "#fff") +
    c(100, 114, 28, N) +
    c(100, 114, 17, SK) +
    c(92, 106, 6, "#fff") +
    c(148, 76, 5, Y),
  megaphone: () =>
    p("M42 88l74-40v92l-74-32Z", B) +
    p("M116 48c22 10 22 82 0 92Z", BD) +
    r(30, 84, 16, 30, 6, N) +
    p("M56 112l22 9 8 34c1 8-14 10-17 2Z", N) +
    l("M148 70l16-12m-12 36h20m-24 24 16 12", Y, 6),
  chat: () =>
    p(
      "M34 48h92c8 0 12 4 12 12v46c0 8-4 12-12 12H74l-24 22v-22H34c-8 0-12-4-12-12V60c0-8 4-12 12-12Z",
      B,
    ) +
    p(
      "M92 90h74c8 0 12 4 12 12v36c0 8-4 12-12 12h-8v20l-22-20H92c-8 0-12-4-12-12v-36c0-8 4-12 12-12Z",
      "#fff",
      `stroke="${SD}" stroke-width="3"`,
    ) +
    l("M40 70h56m-56 16h30", "#ffffffcc", 6) +
    [108, 129, 150].map((x) => c(x, 120, 5.5, B)).join(""),
  mail: () =>
    sh +
    r(34, 58, 132, 98, 10, "#fff", `stroke="${SD}" stroke-width="3"`) +
    p("M34 66l66 52 66-52v-2c0-4-4-8-10-8H44c-6 0-10 4-10 8Z", B) +
    c(156, 60, 16, R) +
    l("M156 52v15", "#fff", 5),
  calendar: () =>
    sh +
    r(42, 50, 116, 120, 12, "#fff", `stroke="${SD}" stroke-width="3"`) +
    p("M42 84V62c0-8 4-12 12-12h92c8 0 12 4 12 12v22Z", B) +
    l("M70 40v20m60-20v20", N, 8) +
    [0, 1, 2]
      .map((y) =>
        [60, 84, 108, 132]
          .map((x) => r(x, 98 + y * 22, 12, 12, 3, y === 1 && x === 108 ? Y : S))
          .join(""),
      )
      .join(""),
  clock: () =>
    c(100, 100, 66, N) +
    c(100, 100, 55, "#fff") +
    [0, 90, 180, 270]
      .map((a) => l("M100 52v7", SD, 5, `transform="rotate(${a} 100 100)"`))
      .join("") +
    l("M100 66v34l24 16", B, 7) +
    c(100, 100, 6, R),
  shield: () =>
    p("M100 28l58 20c2 58-12 98-58 126C54 146 40 106 42 48Z", B) +
    p("M100 28l58 20c2 58-12 98-58 126Z", BD) +
    l("M74 100l18 18 36-40", "#fff", 11),
  heart: () =>
    p("M100 164C48 126 34 100 38 76c4-28 42-36 62-8 20-28 58-20 62 8 4 24-10 50-62 88Z", R) +
    p(
      "M58 78c4-10 12-14 20-12",
      "none",
      'stroke="#ffffff88" stroke-width="7" stroke-linecap="round"',
    ),
  star: () =>
    p("M100 28l22 46 50 6-37 35 10 50-45-25-45 25 10-50-37-35 50-6Z", Y) +
    p("M100 28l22 46 50 6-37 35 10 50-45-25Z", YD, 'opacity=".45"'),
  trophy: () =>
    sh +
    l("M64 60H40c0 30 12 42 32 42m64-42h24c0 30-12 42-32 42", YD, 8) +
    p("M60 40h80c0 50-14 78-40 78S60 90 60 40Z", Y) +
    r(92, 114, 16, 30, 0, YD) +
    r(70, 142, 60, 28, 5, N) +
    p("M100 56l6 12 13 2-10 9 3 13-12-7-12 7 3-13-10-9 13-2Z", "#fff"),
  bulb: () =>
    p("M100 28c-32 0-50 22-50 48 0 24 18 32 22 56h56c4-24 22-32 22-56 0-26-18-48-50-48Z", Y) +
    p("M100 28c32 0 50 22 50 48 0 24-18 32-22 56h-28Z", YD, 'opacity=".35"') +
    l("M88 130V96l-10-12m34 46V96l10-12m-34 12h24", "#fff", 4) +
    r(74, 136, 52, 12, 6, SD) +
    r(78, 152, 44, 10, 5, "#8f9bb5") +
    r(88, 166, 24, 8, 4, N),
  book: () =>
    sh +
    p("M100 62c-20-14-44-16-66-12v104c22-4 46-2 66 12 20-14 44-16 66-12V50c-22-4-46-2-66 12Z", B) +
    p(
      "M100 66c-18-12-38-14-58-11v90c20-3 40-1 58 11 18-12 38-14 58-11V55c-20-3-40-1-58 11Z",
      "#fff",
    ) +
    l("M100 66v88", SD, 3) +
    l(
      "M54 76c12-1 22 0 34 5m-34 13c12-1 22 0 34 5m-34 13c12-1 22 0 34 5m58-41c-12-1-22 0-34 5m34 13c-12-1-22 0-34 5m34 13c-12-1-22 0-34 5",
      SD,
      3.5,
    ),
  diploma: () =>
    sh +
    r(36, 48, 128, 92, 6, "#fff", `stroke="${Y}" stroke-width="5"`) +
    l("M62 72h76m-62 16h48m-58 14h30", SD, 5) +
    p("M122 128l-6 44 16-10 16 10-6-44Z", R) +
    c(132, 120, 18, Y) +
    c(132, 120, 10, YD),
  key: () =>
    c(72, 82, 34, Y) +
    c(72, 82, 15, "#fff") +
    p("M92 100l12-12 58 58-6 16-14 0-2-12-12-2-2-12-12-2Z", Y) +
    l("M100 100l50 50", YD, 4),
  lock: () =>
    sh +
    l("M70 90V68c0-42 60-42 60 0v22", "#8f9bb5", 12) +
    r(50, 86, 100, 84, 14, B) +
    c(100, 122, 11, "#fff") +
    r(95, 124, 10, 24, 4, "#fff"),
  globe: () =>
    c(100, 100, 64, SK) +
    p(
      "M60 52c18 2 28 10 24 22s-22 8-24 22-16 6-22-4c0-18 8-30 22-40Zm50 2c20 0 36 10 44 28-10 8-20 2-28 10s-2 22-14 22-10-20-20-26 4-34 18-34Zm14 74c14-6 26-4 34-10-6 24-20 36-40 42-4-12-4-28 6-32Z",
      G,
    ) +
    c(100, 100, 64, "none", 'stroke="#ffffff55" stroke-width="5"'),
  pin: () =>
    e(100, 170, 34, 7, "#00000018") +
    p("M100 28c-32 0-52 22-52 50 0 36 34 58 52 92 18-34 52-56 52-92 0-28-20-50-52-50Z", R) +
    c(100, 78, 21, "#fff") +
    c(100, 78, 9, B),
  tools: () =>
    l("M58 58l84 92", "#8f9bb5", 14) +
    p("M40 46c-8 18 2 36 20 36l18-18c0-18-18-28-36-20l14 14-4 12-12 0Z", "#8f9bb5") +
    l("M142 58 84 118", YD, 8) +
    r(48, 116, 52, 22, 9, R, 'transform="rotate(-46 74 127)"') +
    p("M136 52l18-14 10 10-14 18Z", "#8f9bb5"),
  paint: () =>
    sh +
    r(48, 44, 96, 34, 8, B) +
    l("M144 60h16v30H100v18", "#8f9bb5", 6) +
    r(91, 106, 18, 62, 7, WD) +
    p("M52 78h88v8c0 6-6 6-8 0s-10-2-12 6-10 10-14 0-10 0-14-4-10 2-16 0-24 0-24-10Z", BD),
  dumbbell: () =>
    l("M52 134 148 66", "#8f9bb5", 10) +
    [
      [44, 128, 1],
      [62, 116, 0.8],
      [124, 72, 0.8],
      [142, 60, 1],
    ]
      .map(
        ([x, y, k]) =>
          `<rect x="${x - 2}" y="${y - 30 * k + 6}" width="16" height="${60 * k}" rx="7" fill="${k === 1 ? N : B}" transform="rotate(-35 ${x + 6} ${y + 6})"/>`,
      )
      .join(""),
  apple: () =>
    sh +
    p(
      "M100 72c-16-12-50-10-52 28-2 36 24 74 42 70 8-3 12-3 20 0 18 4 44-34 42-70-2-38-36-40-52-28Z",
      R,
    ) +
    p(
      "M66 92c2-8 8-12 14-12",
      "none",
      'stroke="#ffffff88" stroke-width="6" stroke-linecap="round"',
    ) +
    l("M100 72c0-14 4-22 10-28", WDD, 6) +
    p("M108 56c10-18 26-18 36-14-6 16-22 20-36 14Z", G),
  meal: () =>
    c(100, 104, 58, "#fff", `stroke="${SD}" stroke-width="4"`) +
    c(100, 104, 42, "#f3f5fa") +
    p("M74 104c0-18 14-26 28-24-4 22-14 28-28 24Z", G) +
    c(116, 98, 13, R) +
    e(102, 122, 20, 9, Y) +
    l("M28 52v26c0 10 14 10 14 0V52m-7 0v104", "#8f9bb5", 5) +
    l("M170 156V52c-12 8-14 30-10 48h10", "#8f9bb5", 5),
  coffee: () =>
    sh +
    p("M48 84h88v44c0 24-14 38-34 38H82c-20 0-34-14-34-38Z", B) +
    l("M136 94c28-4 28 42-4 40", B, 9) +
    e(92, 84, 44, 9, WDD) +
    l("M76 66c-6-10 6-14 0-26m20 26c-6-10 6-14 0-26m20 26c-6-10 6-14 0-26", SD, 5),
  lipstick: () =>
    sh +
    p("M84 76V52c0-10 32-24 32-10v34Z", R) +
    r(80, 74, 40, 28, 3, Y) +
    r(74, 100, 52, 72, 6, N) +
    r(74, 112, 52, 8, 0, B),
  bottle: () =>
    sh +
    r(82, 34, 36, 24, 5, N) +
    r(90, 56, 20, 14, 0, SD) +
    p("M66 92c0-14 10-22 22-22h24c12 0 22 8 22 22v66c0 8-4 12-12 12H78c-8 0-12-4-12-12Z", B) +
    r(66, 100, 68, 44, 0, "#fff") +
    p("M100 106c-8 10-10 14-10 19a10 10 0 0 0 20 0c0-5-2-9-10-19Z", SK),
  dress: () =>
    p(
      "M78 40l22 14 22-14 8 24-12 22c18 26 30 52 34 78-34 12-70 12-104 0 4-26 16-52 34-78L70 64Z",
      B,
    ) +
    r(78, 84, 44, 8, 3, Y) +
    l("M84 104l-14 56m46-56 14 56M100 104v64", "#ffffff33", 4),
  tshirt: () =>
    p("M74 48 30 72l14 32 18-8v70h76V96l18 8 14-32-44-24c-8 16-44 16-52 0Z", B) +
    l("M74 48c8 18 44 18 52 0", BD, 5) +
    p(
      "M84 112l12 12 22-24",
      "none",
      'stroke="#fff" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"',
    ),
  shoe: () =>
    sh +
    p("M34 84c14 10 26 8 36-6 16 28 40 40 72 44 16 2 26 10 26 26H34Z", B) +
    r(30, 146, 142, 16, 8, "#fff", `stroke="${SD}" stroke-width="3"`) +
    l("M82 98l-12 10m24 0-12 10m26-2-10 10", "#fff", 5) +
    p("M34 84c14 10 26 8 36-6l8 12c-12 20-30 22-44 18Z", BD),
  moon: () =>
    c(100, 100, 66, N) +
    p("M118 54a50 50 0 1 0 32 66 42 42 0 0 1-32-66Z", Y) +
    c(134, 74, 4, "#fff") +
    c(150, 96, 3, "#fff") +
    c(70, 58, 3, "#fff"),
  sun: () =>
    [0, 45, 90, 135, 180, 225, 270, 315]
      .map((a) => l("M100 26v16", YD, 9, `transform="rotate(${a} 100 100)"`))
      .join("") +
    c(100, 100, 42, Y) +
    c(88, 94, 3.5, N) +
    c(112, 94, 3.5, N) +
    l("M86 108c6 9 22 9 28 0", N, 4),
  plant: () =>
    sh +
    p("M62 124h76l-10 46H72Z", "#c96b3c") +
    r(56, 112, 88, 16, 5, "#a9552b") +
    l("M100 112V64", G, 6) +
    p("M100 86c-28 4-42-12-42-34 24-2 42 10 42 34Zm0-14c0-26 16-40 44-38 0 24-18 40-44 38Z", G),
  dog: () =>
    p("M54 74c-20-4-26 26-16 48 10 4 18-4 20-14Zm92 0c20-4 26 26 16 48-10 4-18-4-20-14Z", WDD) +
    p("M56 86c0-28 20-42 44-42s44 14 44 42c0 44-16 72-44 72S56 130 56 86Z", "#d99b5e") +
    e(100, 126, 26, 22, "#fbeedd") +
    e(100, 112, 11, 8, N) +
    e(80, 92, 5.5, 7, N) +
    e(120, 92, 5.5, 7, N) +
    l("M100 120v8m-12 2c4 6 8 6 12 0 4 6 8 6 12 0", N, 3.5) +
    p("M94 136h12c2 16-14 16-12 0Z", R),
  cat: () =>
    p("M54 92 50 38l36 24h28l36-24-4 54c4 42-14 68-46 68s-50-26-46-68Z", "#8a93a8") +
    p("M60 56l18 12-16 10Zm80 0-18 12 16 10Z", "#f4b6c2") +
    e(80, 100, 7, 9, "#fff") +
    e(120, 100, 7, 9, "#fff") +
    e(80, 101, 3.5, 7, N) +
    e(120, 101, 3.5, 7, N) +
    p("M94 116h12l-6 7Z", "#e07a8c") +
    l(
      "M100 123c-2 8-10 8-13 3m13-3c2 8 10 8 13 3M66 116l-24-4m24 12-22 4m90-12 24-4m-24 12 22 4",
      N,
      3,
    ),
  church: () =>
    sh +
    p("M50 116 100 78l50 38v58H50Z", "#fff") +
    p("M40 120 100 74l60 46-6 8-54-41-54 41Z", B) +
    l("M100 24v44m-15-28h30", Y, 8) +
    p("M86 174v-26c0-18 28-18 28 0v26Z", WD) +
    c(100, 112, 9, SK) +
    r(60, 134, 14, 22, 7, SK) +
    r(126, 134, 14, 22, 7, SK),
  bible: () =>
    sh +
    r(52, 36, 98, 136, 8, "#fff") +
    p("M52 46c0-8 4-12 12-12h82c6 0 10 4 10 10v116H62c-6 0-10 4-10 8Z", "#6b2f2a") +
    l("M104 62v58m-19-40h38", Y, 9) +
    p("M52 168c0-6 4-8 10-8h94v14H62c-6 0-10-2-10-6Z", "#e9e0cf"),
  thumbs: () =>
    p(
      "M70 96l26-52c14 0 18 10 15 22l-5 22h38c10 0 14 10 9 17 6 5 6 14-1 18 4 6 2 14-6 17 2 8-3 14-13 14H92c-10 0-14-4-22-8Z",
      Y,
    ) +
    r(40, 92, 30, 66, 6, B) +
    l("M118 122h30m-32 18h28", YD, 3),
  thinking: () =>
    c(100, 104, 58, Y) +
    c(80, 96, 6, N) +
    c(122, 96, 6, N) +
    l("M70 82c4-5 12-6 18-3m26-8c8-3 14-1 18 5", N, 5) +
    l("M84 126c10-6 24-4 32 2", N, 5),
  happy: () =>
    c(100, 100, 62, Y) +
    l("M72 90c4-8 14-8 18 0m20 0c4-8 14-8 18 0", N, 6) +
    p("M68 108h64c-2 24-16 34-32 34s-30-10-32-34Z", N) +
    p("M82 132c8-8 28-8 36 0-10 12-26 12-36 0Z", R),
  neutral: () => c(100, 100, 62, Y) + c(78, 90, 7, N) + c(122, 90, 7, N) + l("M76 124h48", N, 7),
  sad: () =>
    c(100, 100, 62, Y) +
    c(78, 94, 7, N) +
    c(122, 94, 7, N) +
    l("M76 132c10-14 38-14 48 0M66 78l16-6m52 6-16-6", N, 6) +
    p("M134 104c-7 10-9 13-9 17a9 9 0 0 0 18 0c0-4-2-7-9-17Z", SK),
  watch: () =>
    sh +
    r(80, 26, 40, 148, 8, N) +
    c(100, 100, 44, SD) +
    c(100, 100, 36, "#fff") +
    l("M100 76v24l16 10", N, 5) +
    c(100, 100, 4, B) +
    r(143, 95, 8, 11, 3, SD) +
    [
      [100, 70],
      [130, 100],
      [100, 130],
      [70, 100],
    ]
      .map((q) => c(q[0], q[1], 2.5, B))
      .join(""),
  headphones: () =>
    sh +
    l("M50 114c0-84 100-84 100 0", N, 11) +
    l("M56 100c4-60 84-60 88 0", "#ffffff30", 3) +
    r(36, 104, 34, 56, 15, B) +
    r(130, 104, 34, 56, 15, B) +
    r(58, 110, 14, 44, 7, N) +
    r(128, 110, 14, 44, 7, N),
  perfume: () =>
    sh +
    r(84, 30, 32, 28, 5, Y) +
    r(92, 56, 16, 14, 0, YD) +
    r(56, 68, 88, 104, 14, SK) +
    r(64, 104, 72, 60, 9, B, 'opacity=".55"') +
    r(76, 92, 48, 40, 4, "#fff") +
    l("M86 106h28m-22 12h16", N, 3.5) +
    r(64, 78, 7, 50, 3, "#ffffff99"),
  glasses: () =>
    l("M30 90c4-14 14-16 24-14m116 14c-4-14-14-16-24-14", N, 7) +
    r(34, 78, 58, 48, 20, B) +
    r(108, 78, 58, 48, 20, B) +
    r(34, 78, 58, 48, 20, "none", `stroke="${N}" stroke-width="6"`) +
    r(108, 78, 58, 48, 20, "none", `stroke="${N}" stroke-width="6"`) +
    l("M92 94c5-5 11-5 16 0", N, 6) +
    l("M46 96l14-10m60 10 14-10", "#ffffffaa", 5),
  cap: () =>
    sh +
    p("M46 124c-2-56 28-78 58-78 34 0 52 28 50 74-34-14-74-12-108 4Z", B) +
    p("M44 120c36-18 82-18 132 8 2 10-6 14-16 12-38-10-76-10-114-2-6-4-6-12-2-18Z", BD) +
    l("M104 46c-14 20-18 42-18 66M104 46c16 18 24 40 24 64", "#ffffff40", 3) +
    c(104, 45, 5, BD),
  cake: () =>
    sh +
    r(48, 104, 104, 62, 8, "#f6c9a0") +
    r(48, 130, 104, 10, 0, "#fff6e8") +
    p(
      "M48 112c0-16 8-22 20-22h64c12 0 20 6 20 22 0 10-14 10-14 0 0 14-18 14-18 2 0 14-18 14-18 0 0 12-18 12-18-2 0 14-18 14-18 0 0 10-18 10-18 0Z",
      "#ff8fb0",
    ) +
    [76, 100, 124]
      .map((x) => r(x - 3, 62, 6, 28, 2, B) + p(`M${x} 44c6 8 6 14 0 16-6-2-6-8 0-16Z`, Y))
      .join("") +
    r(36, 164, 128, 9, 4, SD),
  burger: () =>
    sh +
    p("M44 92c0-32 28-44 56-44s56 12 56 44Z", "#dd9440") +
    p("M40 108c8-10 16 4 24-2s16 4 24-2 16 4 24-2 16 4 24-2 16 6 24 0v12H40Z", "#4caf50") +
    r(42, 116, 116, 18, 8, "#6b3a20") +
    p("M46 112h108l-18 12-14-8-16 12-16-12Z", Y) +
    p("M44 138h112c0 18-10 26-24 26H68c-14 0-24-8-24-26Z", "#dd9440") +
    [
      [78, 66],
      [100, 60],
      [122, 66],
      [90, 78],
      [112, 78],
    ]
      .map((q) => e(q[0], q[1], 4, 2.5, "#fff3d6"))
      .join(""),
  juice: () =>
    sh +
    l("M112 74 128 30h16", R, 6) +
    p(
      "M62 62h76l-8 106c-1 6-4 8-10 8H80c-6 0-9-2-10-8Z",
      "#ffffffcc",
      `stroke="${SD}" stroke-width="3"`,
    ) +
    p("M66 88h68l-6 76c0 4-3 6-7 6H79c-4 0-7-2-7-6Z", "#ff9f1c") +
    c(140, 66, 22, "#ffb84d") +
    c(140, 66, 16, "#fff3d6") +
    l("M140 52v28m-14-14h28", "#ffb84d", 3) +
    r(76, 98, 8, 40, 4, "#ffffff77"),
  scissors: () =>
    l("M70 128 128 38M130 128 72 38", "#8f9bb5", 11) +
    c(100, 86, 6, N) +
    c(60, 146, 21, "none", `stroke="${B}" stroke-width="12"`) +
    c(140, 146, 21, "none", `stroke="${B}" stroke-width="12"`),
  sofa: () =>
    sh +
    r(48, 64, 104, 66, 16, BD) +
    r(30, 94, 32, 62, 14, B) +
    r(138, 94, 32, 62, 14, B) +
    r(56, 114, 88, 40, 9, B) +
    l("M100 116v36", "#00000022", 3) +
    r(42, 154, 10, 16, 3, WD) +
    r(148, 154, 10, 16, 3, WD),
  truck: () =>
    sh +
    r(24, 62, 98, 80, 8, B) +
    p("M122 86h30l24 28v28h-54Z", BD) +
    p("M132 96h16l14 18h-30Z", "#dff0ff") +
    c(58, 146, 17, N) +
    c(58, 146, 7, S) +
    c(146, 146, 17, N) +
    c(146, 146, 7, S) +
    l("M40 84h52m-52 16h34", "#ffffffaa", 5),
};
const SOCIAL = Object.fromEntries(
  Object.keys(NETWORKS).map((k) => [
    "net-" + k,
    () =>
      r(30, 30, 140, 140, 38, NETWORKS[k].color) +
      `<g transform="translate(52 52) scale(4)" fill="none" stroke="#fff" stroke-width="1.700" stroke-linecap="round" stroke-linejoin="round">${NETWORKS[k].sign}</g>`,
  ]),
);
Object.assign(OBJECTS, SOCIAL);
const PT =
  "casa prédio carro avião mala navio caixa carrinho saco presente dinheiro moedas carteira mealheiro crescimento alvo foguetão telemóvel portátil câmara megafone conversa e-mail calendário relógio escudo coração estrela troféu ideia livro diploma chave cadeado mundo localização ferramentas pintura haltere maçã refeição café batom frasco vestido camisola ténis lua sol planta cão gato igreja bíblia gosto pensativo feliz neutro triste relógio-de-pulso auscultadores perfume óculos boné bolo hambúrguer sumo tesoura sofá carrinha".split(
    " ",
  );
// --- Extension point, added by this host. The only change made to the vendored core. ---
// Lets the app add its own drawings as a new group in the library (it uses it for the
// flags of every country). Everything else about them lives in the app, not here.
// If a newer version of the skill replaces this folder, put these three pieces back:
// EXTRA_NAMES, registerArt, and the first line of artName.
const EXTRA_NAMES = {};
export function registerArt(group, drawings, names = {}) {
  Object.assign(OBJECTS, drawings);
  Object.assign(EXTRA_NAMES, names);
  ART_GROUPS[group] = Object.keys(drawings);
}
// --- end of extension point ---
export const artName = (id, lang) => {
  if (EXTRA_NAMES[id]) return EXTRA_NAMES[id][lang] || EXTRA_NAMES[id].en || id;
  const i = Object.keys(OBJECTS).indexOf(id);
  return NETWORKS[id.slice(4)] && /^net-/.test(id)
    ? NETWORKS[id.slice(4)].name
    : i >= 0 && lang === "pt"
      ? PT[i]
      : id.replace("-", " ");
};
export const ART_GROUPS = {
  women: Object.keys(PEOPLE).filter((k) => /^woman-/.test(k)),
  men: Object.keys(PEOPLE).filter((k) => /^man-/.test(k)),
  work: Object.keys(PEOPLE).filter((k) => /^work-/.test(k)),
  family: Object.keys(GROUPS),
  objects: Object.keys(OBJECTS).filter((k) => !/^net-/.test(k)),
  social: Object.keys(SOCIAL),
};
export const isArt = (v) =>
  /^art:[a-z]+(-[a-z0-9]+)?(:[1-6])?$/.test(v || "") && hasArt(v.split(":")[1]);
const hasArt = (id) =>
  Object.hasOwn(PEOPLE, id) || Object.hasOwn(GROUPS, id) || Object.hasOwn(OBJECTS, id);
export const isPerson = (id) => Object.hasOwn(PEOPLE, id) || Object.hasOwn(GROUPS, id);
// Returns SVG text made only of the drawings above, or '' for an unknown name.
export function artSvg(ref) {
  if (!isArt(ref)) return "";
  const [, id, tone] = ref.split(":"),
    n = Number(tone) || 0,
    body = PEOPLE[id] ? person(PEOPLE[id], n) : GROUPS[id] ? GROUPS[id](n) : OBJECTS[id]();
  return `<svg viewBox="0 0 200 200" preserveAspectRatio="xMidYMax meet" aria-hidden="true">${body}</svg>`;
}
