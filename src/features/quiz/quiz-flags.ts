import { registerArt } from "./core/shared/art.js";

/**
 * As bandeiras de todos os países, na biblioteca de ilustrações.
 *
 * A regra que o dono escreveu: sempre que um modelo ou um bloco nomear um país, tem de o
 * representar com a bandeira certa — nunca com um emoji genérico, que muda de desenho em
 * cada sistema e não aparece de todo em muitos Androids.
 *
 * Os desenhos são os do **flag-icons** (MIT), copiados para `public/flags/` e servidos como
 * ficheiros. Não entram no pacote: 257 bandeiras são 1,6 MB, e carregar isso para mostrar
 * uma seria pagar tudo para usar nada. Cada desenho aqui é uma moldura com um `<image>` que
 * aponta para a sua — o navegador só pede a que aparece no ecrã.
 *
 * Os nomes vêm do `Intl.DisplayNames` do próprio navegador, em português e em inglês. Uma
 * tabela com 514 nomes escritos à mão seria uma tabela para envelhecer; esta não envelhece
 * e acerta nos acentos.
 *
 * Isto usa o único ponto de extensão acrescentado ao núcleo (`registerArt` em
 * `core/shared/art.js`). O resto — a lista, as imagens, os nomes — vive aqui.
 */

/**
 * Os países, com os que mais interessam ao dono à cabeça e os restantes por ordem
 * alfabética em português. Quem vende em Angola não devia ter de procurar por Angola.
 */
const COUNTRIES = [
  "ao",
  "pt",
  "br",
  "cv",
  "mz",
  "gw",
  "st",
  "tl",
  "gq",
  "cd",
  "cg",
  "za",
  "na",
  "zm",
  "es",
  "fr",
  "gb",
  "us",
  "af",
  "al",
  "de",
  "ad",
  "ai",
  "aq",
  "ag",
  "sa",
  "dz",
  "ar",
  "am",
  "aw",
  "au",
  "at",
  "az",
  "bs",
  "bd",
  "bb",
  "bh",
  "be",
  "bz",
  "bj",
  "bm",
  "by",
  "bo",
  "ba",
  "bw",
  "bn",
  "bg",
  "bf",
  "bi",
  "bt",
  "cm",
  "kh",
  "ca",
  "qa",
  "kz",
  "td",
  "cl",
  "cn",
  "cy",
  "va",
  "co",
  "km",
  "kp",
  "kr",
  "ci",
  "cr",
  "hr",
  "cu",
  "cw",
  "dg",
  "dk",
  "dj",
  "dm",
  "eg",
  "sv",
  "ae",
  "ec",
  "er",
  "sk",
  "si",
  "sz",
  "ee",
  "et",
  "fj",
  "ph",
  "fi",
  "ga",
  "gm",
  "gh",
  "ge",
  "gi",
  "gd",
  "gr",
  "gl",
  "gp",
  "gu",
  "gt",
  "gg",
  "gy",
  "gf",
  "gn",
  "ht",
  "hn",
  "hk",
  "hu",
  "ye",
  "bv",
  "cx",
  "cp",
  "im",
  "nf",
  "ax",
  "ic",
  "ky",
  "cc",
  "ck",
  "fo",
  "gs",
  "hm",
  "fk",
  "mp",
  "mh",
  "um",
  "pn",
  "sb",
  "tc",
  "vi",
  "vg",
  "in",
  "id",
  "ir",
  "iq",
  "ie",
  "is",
  "il",
  "it",
  "jm",
  "jp",
  "je",
  "jo",
  "xk",
  "kw",
  "la",
  "ls",
  "lv",
  "lb",
  "lr",
  "ly",
  "li",
  "lt",
  "lu",
  "mo",
  "mk",
  "mg",
  "my",
  "mw",
  "mv",
  "ml",
  "mt",
  "ma",
  "mq",
  "mu",
  "mr",
  "yt",
  "mx",
  "mm",
  "fm",
  "md",
  "mc",
  "mn",
  "me",
  "ms",
  "un",
  "nr",
  "np",
  "ni",
  "ne",
  "ng",
  "nu",
  "no",
  "nc",
  "nz",
  "om",
  "nl",
  "bq",
  "pw",
  "pa",
  "pg",
  "pk",
  "py",
  "pc",
  "pe",
  "pf",
  "pl",
  "pr",
  "ke",
  "kg",
  "ki",
  "cf",
  "do",
  "re",
  "ro",
  "rw",
  "ru",
  "eh",
  "ws",
  "as",
  "sm",
  "sh",
  "lc",
  "bl",
  "kn",
  "mf",
  "pm",
  "vc",
  "sc",
  "sn",
  "sl",
  "rs",
  "sg",
  "sx",
  "sy",
  "so",
  "lk",
  "sd",
  "ss",
  "se",
  "ch",
  "sr",
  "sj",
  "tj",
  "th",
  "tw",
  "tz",
  "cz",
  "io",
  "tf",
  "ps",
  "tg",
  "tk",
  "to",
  "tt",
  "tn",
  "tm",
  "tr",
  "tv",
  "ua",
  "ug",
  "eu",
  "uy",
  "uz",
  "vu",
  "ve",
  "vn",
  "wf",
  "xx",
  "zw",
];

/**
 * A moldura de cada bandeira dentro dos 200×200 que o núcleo desenha.
 *
 * 4:3 centrado, com um contorno de um fio: muitas bandeiras têm branco na borda — Japão,
 * Polónia, Finlândia — e sem contorno desapareceriam dentro do cartão branco.
 */
const frame = (code: string) =>
  `<rect x="10" y="32" width="180" height="136" rx="6" fill="#fff"/>` +
  `<image href="/flags/${code}.svg" x="10" y="32" width="180" height="136" ` +
  `preserveAspectRatio="xMidYMid slice" clip-path="inset(0 round 6px)"/>` +
  `<rect x="10" y="32" width="180" height="136" rx="6" fill="none" stroke="#00000022"/>`;

const label = (code: string, lang: string) => {
  try {
    return new Intl.DisplayNames([lang], { type: "region" }).of(code.toUpperCase()) ?? code;
  } catch {
    return code.toUpperCase();
  }
};

let done = false;

/**
 * Põe as bandeiras na biblioteca. Corre uma vez, antes de o núcleo desenhar seja o que for.
 *
 * Idempotente de propósito: a aba do construtor e a página publicada podem viver no mesmo
 * separador e as duas chamam isto.
 */
export function registerFlags(): void {
  if (done) return;
  done = true;
  const drawings: Record<string, () => string> = {};
  const names: Record<string, { pt: string; en: string }> = {};
  for (const code of COUNTRIES) {
    drawings["flag-" + code] = () => frame(code);
    names["flag-" + code] = { pt: label(code, "pt"), en: label(code, "en") };
  }
  registerArt("flags", drawings, names);
}
