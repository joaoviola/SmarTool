// Turns what the user pastes (a link or an embed code) into a safe player description.
const HOSTS = [
  [
    "youtube",
    /(?:youtube(?:-nocookie)?\.com\/(?:watch\?(?:[^#]*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([\w-]{11})/,
    (id) => `https://www.youtube-nocookie.com/embed/${id}?rel=0&playsinline=1`,
  ],
  [
    "vimeo",
    /vimeo\.com\/(?:video\/)?(\d{6,12})(?:(?:\/|\?h=)([0-9a-f]{6,}))?/,
    (id, h) => `https://player.vimeo.com/video/${id}${h ? "?h=" + h : ""}`,
  ],
  [
    "wistia",
    /wistia\.(?:com|net)\/(?:medias|embed\/iframe)\/(\w{8,12})/,
    (id) => `https://fast.wistia.net/embed/iframe/${id}`,
  ],
];
const EMBED =
  /(^|\.)(youtube\.com|youtube-nocookie\.com|vimeo\.com|wistia\.(net|com)|loom\.com|pandavideo\.com(\.br)?|mediadelivery\.net|converteai\.net|cloudflarestream\.com|videodelivery\.net)$/;

// ownHosts: the hosts of the app's own VSL player, for example ['app.example.com'].
export function parseVideo(input, { ownHosts = [] } = {}) {
  const text = String(input || "")
    .trim()
    .replace(/&amp;/g, "&");
  for (const [provider, re, make] of HOSTS) {
    const m = text.match(re);
    if (m) return { provider, kind: "embed", src: make(m[1], m[2]) };
  }
  const raw = (text.match(/<iframe[^>]*\ssrc=["']([^"']+)/i) || [])[1] || text;
  let u;
  try {
    u = new URL(raw.replace(/^\/\//, "https://"));
  } catch {
    return null;
  }
  if (
    u.protocol !== "https:" &&
    !(u.protocol === "http:" && ["localhost", "127.0.0.1"].includes(u.hostname))
  )
    return null;
  if (/\.(mp4|webm|m4v)$/i.test(u.pathname)) return { provider: "file", kind: "file", src: u.href };
  if (ownHosts.includes(u.host))
    return { provider: "own", kind: "embed", src: u.href, origin: u.origin };
  return EMBED.test(u.hostname) ? { provider: "embed", kind: "embed", src: u.href } : null;
}
