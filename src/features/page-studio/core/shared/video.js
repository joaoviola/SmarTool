// Turns what the user pastes (link or embed code) into a safe video description.
const HOSTS = [
  ['youtube', /(?:youtube(?:-nocookie)?\.com\/(?:watch\?(?:[^#]*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([\w-]{11})/, (id) => `https://www.youtube-nocookie.com/embed/${id}?rel=0`],
  ['vimeo', /vimeo\.com\/(?:video\/)?(\d{6,12})(?:(?:\/|\?h=)([0-9a-f]{6,}))?/, (id, h) => `https://player.vimeo.com/video/${id}${h ? '?h=' + h : ''}`],
  ['wistia', /wistia\.(?:com|net)\/(?:medias|embed\/iframe)\/(\w{8,12})/, (id) => `https://fast.wistia.net/embed/iframe/${id}`],
  ['loom', /loom\.com\/(?:share|embed)\/([0-9a-f]{32})/, (id) => `https://www.loom.com/embed/${id}`],
];
const EMBED_HOSTS = /(^|\.)(youtube\.com|youtube-nocookie\.com|vimeo\.com|wistia\.net|wistia\.com|loom\.com|pandavideo\.com(\.br)?|mediadelivery\.net|converteai\.net|cloudflarestream\.com|videodelivery\.net|dailymotion\.com|hotmart\.com)$/;

export function parseVideo(input) {
  const text = String(input || '').trim().replace(/&amp;/g, '&');
  for (const [provider, re, make] of HOSTS) { const m = text.match(re); if (m) return { provider, kind: 'embed', src: make(m[1], m[2]) }; }
  const raw = (text.match(/<iframe[^>]*\ssrc=["']([^"']+)/i) || [])[1] || text;
  if (/^assets\/[\w.-]+\.(mp4|webm)$/i.test(raw)) return { provider: 'file', kind: 'file', src: raw };
  let u; try { u = new URL(raw.replace(/^\/\//, 'https://')); } catch { return null; }
  if (u.protocol !== 'https:') return null;
  if (/\.(mp4|webm)$/i.test(u.pathname)) return { provider: 'file', kind: 'file', src: u.href };
  return EMBED_HOSTS.test(u.hostname) ? { provider: u.hostname.split('.').slice(-2)[0], kind: 'embed', src: u.href } : null;
}
