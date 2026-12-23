// A small PDF writer for order documents, so people can save or share a real file, also on phones that cannot print.
// Uses the reader's built-in Helvetica. Accents used in Western European languages work.
const W =
  "278 278 355 556 556 889 667 191 333 333 389 584 278 333 278 278 556 556 556 556 556 556 556 556 556 556 278 278 584 584 584 556 1015 667 667 722 722 667 611 778 722 278 500 667 556 833 722 778 667 778 722 667 611 722 667 944 667 667 611 278 278 278 469 556 333 556 556 500 556 556 278 556 556 222 222 500 222 833 556 556 556 556 333 500 278 556 500 722 500 500 500 334 260 334 584"
    .split(" ")
    .map(Number);
const WB =
  "278 333 474 556 556 889 722 238 333 333 389 584 278 333 278 278 556 556 556 556 556 556 556 556 556 556 333 333 584 584 584 611 975 722 722 722 722 667 611 778 722 278 556 722 611 833 722 778 667 778 722 667 611 722 667 944 667 667 611 333 278 333 584 556 333 556 611 556 611 556 333 611 611 278 278 556 278 889 611 611 611 611 389 556 333 611 556 778 556 556 500 389 280 389 584"
    .split(" ")
    .map(Number);
const SPECIAL = {
  "€": 128,
  "…": 133,
  "‘": 145,
  "’": 146,
  "“": 147,
  "”": 148,
  "•": 149,
  "–": 150,
  "—": 151,
};
const plain = (s) =>
  [
    ...String(s ?? "")
      .normalize("NFC")
      .replace(/−/g, "-")
      .replace(/[\u00a0\u202f]/g, " "),
  ]
    .map((c) => {
      const n = c.codePointAt(0);
      return SPECIAL[c]
        ? String.fromCharCode(SPECIAL[c])
        : (n >= 32 && n < 127) || (n >= 160 && n < 256)
          ? c
          : n < 32
            ? " "
            : c.normalize("NFD")[0].codePointAt(0) < 127
              ? c.normalize("NFD")[0]
              : "";
    })
    .join("");
const width = (s, size, bold) =>
  ([...s].reduce((a, c) => {
    const n = (c.normalize("NFD")[0] || c).charCodeAt(0) - 32;
    return a + ((bold ? WB : W)[n] ?? 556);
  }, 0) *
    size) /
  1000;
const lit = (s) => "(" + s.replace(/[\\()]/g, "\\$&") + ")";
const rgb = (hex) =>
  [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255).toFixed(3)).join(" ");

// doc: { title, number, right: [lines], seller: [lines], columns: [{ title, lines }], head: [..], rows: [[..]], sums: [[label, value, big]], note, sign: [a, b], footer: [lines], color }
// logo: { bytes: Uint8Array of a JPEG, w, h } or null
export function makePdf(doc, logo = null) {
  const PW = 595,
    PH = 842,
    M = 45,
    R = PW - M,
    pages = [],
    links = [];
  let ops, y;
  const page = () => {
    ops = [];
    pages.push(ops);
    y = PH - M;
  };
  const need = (h) => {
    if (y - h < M + 20) page();
  };
  const text = (s, x, size = 10, { bold, right, color = "#14161c", center } = {}) => {
    s = plain(s);
    const w = width(s, size, bold);
    ops.push(
      `${rgb(color)} rg BT /F${bold ? 2 : 1} ${size} Tf ${(right ? x - w : center ? x - w / 2 : x).toFixed(2)} ${y.toFixed(2)} Td ${lit(s)} Tj ET`,
    );
  };
  const wrap = (s, max, size, bold) =>
    String(s ?? "")
      .split("\n")
      .flatMap((part) => {
        const out = [];
        let line = "";
        for (let word of plain(part).split(" ")) {
          while (width(word, size, bold) > max) {
            let n = word.length;
            while (n > 1 && width(word.slice(0, n), size, bold) > max) n--;
            if (line) {
              out.push(line);
              line = "";
            }
            out.push(word.slice(0, n));
            word = word.slice(n);
          }
          const next = line ? line + " " + word : word;
          if (width(next, size, bold) > max) {
            out.push(line);
            line = word;
          } else line = next;
        }
        out.push(line);
        return out;
      });
  const rule = (color = "#d9deea", w = 0.8, x1 = M, x2 = R) =>
    ops.push(`${rgb(color)} RG ${w} w ${x1} ${y.toFixed(2)} m ${x2} ${y.toFixed(2)} l S`);
  const para = (lines, x, max, size = 10, o = {}) => {
    for (const l of lines.flatMap((s) => wrap(s, max, size, o.bold))) {
      text(l, x, size, o);
      y -= size * 1.4;
    }
  };
  page();
  const top = y;
  let low;
  if (logo) {
    const k = Math.min(150 / logo.w, 48 / logo.h, 1),
      w = logo.w * k,
      h = logo.h * k;
    ops.push(`q ${w.toFixed(1)} 0 0 ${h.toFixed(1)} ${M} ${(y - h + 8).toFixed(1)} cm /L Do Q`);
    y -= h + 8;
  } else y -= 6;
  para(doc.seller.slice(0, 1), M, 270, 13, { bold: true });
  para(doc.seller.slice(1), M, 270, 9.5, { color: "#444b5c" });
  low = y;
  y = top - 10;
  text(doc.title, R, 20, { bold: true, right: true });
  y -= 20;
  text(doc.number, R, 12, { bold: true, right: true });
  y -= 15;
  for (const l of doc.right) {
    text(l, R, 9.5, { right: true, color: "#444b5c" });
    y -= 13;
  }
  y = Math.min(y, low) - 2;
  rule(doc.color, 3);
  y -= 26;
  if (doc.state) {
    ops.push(`${rgb("#fff4d6")} rg ${M} ${(y - 9).toFixed(1)} ${R - M} 25 re f`);
    text(doc.state, M + 10, 10.5, { bold: true });
    y -= 34;
  }
  const start = y;
  low = y;
  doc.columns.forEach((c, i) => {
    const x = M + i * 262;
    y = start;
    text(c.title, x, 9.5, { bold: true, color: "#5b6275" });
    y -= 15;
    para(c.lines, x, 243, 10);
    low = Math.min(low, y);
  });
  y = low - 14;
  const priced = doc.head.length > 2,
    cols = priced ? [M + 4, R - 210, R - 110, R - 4] : [M + 4, R - 4],
    nameW = (priced ? R - 250 : R - 60) - M,
    header = () => {
      doc.head.forEach((s, i) =>
        text(s, cols[i], 9.5, { bold: true, right: i > 0, color: "#5b6275" }),
      );
      y -= 8;
      rule("#14161c", 1.2);
      y -= 15;
    };
  header();
  for (const row of doc.rows) {
    const [name, ...rest] = row,
      a = wrap(name[0], nameW, 10.5, true),
      b = name[1] ? wrap(name[1], nameW, 9) : [],
      h = a.length * 14 + b.length * 12 + 10;
    if (y - h < M + 20) {
      page();
      header();
    }
    rest.forEach((s, i) => text(s, cols[i + 1], 10.5, { right: true }));
    for (const l of a) {
      text(l, cols[0], 10.5, { bold: true });
      y -= 14;
    }
    for (const l of b) {
      text(l, cols[0], 9, { color: "#5b6275" });
      y -= 12;
    }
    y += 4;
    rule();
    y -= 16;
  }
  need(doc.sums.length * 20 + 20);
  for (const [label, value, big] of doc.sums) {
    if (big) {
      y += 6;
      rule(doc.color, 2, R - 240, R);
      y -= 20;
    }
    text(label, R - 236, big ? 13 : 10, { bold: big });
    text(value, R - 4, big ? 15 : 10, { right: true, bold: big });
    y -= 18;
  }
  if (doc.note) {
    y -= 12;
    const l = wrap(doc.note, R - M - 24, 10);
    need(Math.min(300, l.length * 14 + 20));
    const h = l.length * 14 + 16;
    if (y - h > M)
      ops.push(`${rgb("#f3f5fa")} rg ${M} ${(y - h + 16).toFixed(1)} ${R - M} ${h} re f`);
    for (const s of l) {
      need(16);
      text(s, M + 12, 10);
      y -= 14;
    }
    y -= 10;
  }
  if (doc.sign) {
    need(90);
    y -= 56;
    rule("#14161c", 0.8, M, M + 220);
    rule("#14161c", 0.8, R - 220, R);
    y -= 14;
    text(doc.sign[0], M + 110, 9.5, { center: true });
    text(doc.sign[1], R - 110, 9.5, { center: true });
    y -= 16;
  }
  if (doc.link) {
    need(60);
    y -= 34;
    const w = width(plain(doc.link[0]), 12, true) + 36;
    ops.push(`${rgb("#0b6b3a")} rg ${M} ${(y - 12).toFixed(1)} ${w.toFixed(1)} 34 re f`);
    text(doc.link[0], M + 18, 12, { bold: true, color: "#ffffff" });
    links.push({ page: pages.length - 1, rect: [M, y - 12, M + w, y + 22], url: doc.link[1] });
    y -= 24;
  }
  y -= 10;
  for (const l of doc.footer.flatMap((s) => wrap(s, R - M, 8.5))) {
    need(12);
    text(l, M, 8.5, { color: "#5b6275" });
    y -= 12;
  }

  const objs = [],
    add = (s) => objs.push(s),
    n = pages.length,
    first = 5 + (logo ? 1 : 0);
  add("<</Type/Catalog/Pages 2 0 R>>");
  add(`<</Type/Pages/Count ${n}/Kids[${pages.map((_, i) => `${first + i * 2} 0 R`).join(" ")}]>>`);
  for (const f of ["Helvetica", "Helvetica-Bold"])
    add(`<</Type/Font/Subtype/Type1/BaseFont/${f}/Encoding/WinAnsiEncoding>>`);
  if (logo)
    add(
      `<</Type/XObject/Subtype/Image/Width ${logo.w}/Height ${logo.h}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${logo.bytes.length}>>\nstream\n${Array.from(logo.bytes, (b) => String.fromCharCode(b)).join("")}\nendstream`,
    );
  pages.forEach((p, i) => {
    if (n > 1)
      p.push(`${rgb("#5b6275")} rg BT /F1 8.5 Tf ${R - 24} 28 Td ${lit(`${i + 1} / ${n}`)} Tj ET`);
    const s = p.join("\n");
    add(
      `<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${PW} ${PH}]/Resources<</Font<</F1 3 0 R/F2 4 0 R>>${logo ? "/XObject<</L 5 0 R>>" : ""}>>/Contents ${first + i * 2 + 1} 0 R${
        links.some((q) => q.page === i)
          ? `/Annots[${links
              .filter((q) => q.page === i)
              .map(
                (q) =>
                  `<</Type/Annot/Subtype/Link/Border[0 0 0]/Rect[${q.rect.map((v) => v.toFixed(1)).join(" ")}]/A<</S/URI/URI${lit(q.url)}>>>>`,
              )
              .join("")}]`
          : ""
      }>>`,
    );
    add(`<</Length ${s.length}>>\nstream\n${s}\nendstream`);
  });
  let out = "%PDF-1.4\n%\u00e2\u00e3\u00cf\u00d3\n";
  const at = objs.map((o, i) => {
      const p = out.length;
      out += `${i + 1} 0 obj\n${o}\nendobj\n`;
      return p;
    }),
    xref = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${at.map((p) => String(p).padStart(10, "0") + " 00000 n \n").join("")}trailer\n<</Size ${objs.length + 1}/Root 1 0 R>>\nstartxref\n${xref}\n%%EOF`;
  return Uint8Array.from(out, (c) => c.charCodeAt(0));
}
