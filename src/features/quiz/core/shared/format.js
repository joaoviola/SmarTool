// Highlighting inside a text. The toolbar writes these marks and the quiz draws them:
//   **bold**  *italic*  __underline__  ~~struck~~  [[#cc2b2b:coloured letters]]  ==#ffd93b:filled background==
// "brand" can stand in place of a colour and follows the quiz's main colour.
const COLOR = "(?:\\p{L}+|#[0-9a-fA-F]{6}|#[0-9a-fA-F]{3})";
const FIND = {
  bold: () => /\*\*(.+?)\*\*/gsu,
  italic: () => /(?<!\*)\*(?!\*)([^*\n]+)\*(?!\*)/gu,
  underline: () => /__(.+?)__/gsu,
  strike: () => /~~(.+?)~~/gsu,
  color: () => new RegExp(`\\[\\[(?:${COLOR}):([^\\]]+)\\]\\]`, "gu"),
  fill: () => new RegExp(`==(?:${COLOR}:)?(.+?)==`, "gsu"),
};
export const MARK_KINDS = Object.keys(FIND);
const wrap = (kind, color, s) =>
  ({
    bold: `**${s}**`,
    italic: `*${s}*`,
    underline: `__${s}__`,
    strike: `~~${s}~~`,
    color: `[[${color}:${s}]]`,
    fill: `==${color}:${s}==`,
  })[kind];

function ranges(text, kind) {
  return [...text.matchAll(FIND[kind]())].map((m) => {
    const ib = m.index + m[0].length - 2 + (kind === "italic" ? 1 : 0);
    return {
      a: m.index,
      b: m.index + m[0].length,
      ia: ib - m[1].length,
      ib,
      open: m[0].slice(0, m[0].length - m[1].length - (kind === "italic" ? 1 : 2)),
    };
  });
}
export const stripMarks = (text) => {
  let s = String(text ?? "");
  for (let i = 0; i < 3; i++) for (const k of MARK_KINDS) s = s.replace(FIND[k](), "$1");
  return s;
};

// When the selection is exactly a marked piece, look at the words inside it.
function settle(text, start, end) {
  for (let i = 0; i < 6; i++) {
    const r = MARK_KINDS.flatMap((k) => ranges(text, k)).find((x) => x.a === start && x.b === end);
    if (!r) break;
    start = r.ia;
    end = r.ib;
  }
  return { text, start, end };
}

// Which formats are on for this selection: { bold: true, color: '#cc2b2b' ... }
export function marksAt(text, start, end) {
  const on = {};
  ({ start, end } = settle(text, start, end));
  for (const k of MARK_KINDS) {
    const r = ranges(text, k).find((x) => x.a <= start && x.b >= end);
    if (r)
      on[k] =
        k === "color" ? r.open.slice(2, -1) : k === "fill" ? r.open.slice(2, -1) || "brand" : true;
  }
  return on;
}

// kind: one of MARK_KINDS or 'clear'. color: '#rrggbb', 'brand', or '' to take the colour off. Returns the new text and the selection.
export function applyMark(text, start, end, kind, color = "") {
  if (start === end) {
    while (start > 0 && !/[\s*_~=[\]:]/.test(text[start - 1])) start--;
    while (end < text.length && !/[\s*_~=[\]]/.test(text[end])) end++;
  }
  while (start < end && /\s/.test(text[start])) start++;
  while (end > start && /\s/.test(text[end - 1])) end--;
  if (start === end) return { text, start, end };
  for (let again = true; again;) {
    // never cut a mark in half
    again = false;
    for (const k of MARK_KINDS)
      for (const r of ranges(text, k))
        if (
          r.a < end &&
          r.b > start &&
          !(start >= r.ia && end <= r.ib) &&
          !(start <= r.a && end >= r.b)
        ) {
          start = Math.min(start, r.a);
          end = Math.max(end, r.b);
          again = true;
        }
  }
  const colored = kind === "color" || kind === "fill";
  if (kind === "clear") {
    for (const k of MARK_KINDS)
      for (const r of ranges(text, k))
        if (r.a <= start && r.b >= end) {
          start = Math.min(start, r.a);
          end = Math.max(end, r.b);
        }
    const plain = stripMarks(text.slice(start, end));
    return {
      text: text.slice(0, start) + plain + text.slice(end),
      start,
      end: start + plain.length,
    };
  }
  const around = ranges(text, kind).find(
    (r) => (start >= r.ia && end <= r.ib) || (start === r.a && end === r.b),
  );
  if (around) {
    const inner = text.slice(around.ia, around.ib),
      keep =
        colored && color && !around.open.startsWith((kind === "color" ? "[[" : "==") + color + ":"),
      put = keep ? wrap(kind, color, inner) : inner,
      shift = keep ? color.length + 3 : 0;
    return settle(
      text.slice(0, around.a) + put + text.slice(around.b),
      around.a + shift,
      around.a + shift + inner.length,
    );
  }
  if (colored && !color) return { text, start, end };
  const lines = text.slice(start, end).replace(FIND[kind](), "$1").split("\n"),
    put = lines.map((s) => (s.trim() ? wrap(kind, color, s) : s)).join("\n"); // one mark per line, for the line-by-line effect
  const head = lines.length === 1 ? put.indexOf(lines[0], colored ? color.length + 3 : 0) : 0;
  return (({ text: a, start: b, end: c }) => settle(a, b, c))({
    text: text.slice(0, start) + put + text.slice(end),
    start: start + head,
    end: lines.length === 1 ? start + head + lines[0].length : start + put.length,
  });
}
