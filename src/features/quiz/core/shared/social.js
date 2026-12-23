// Social links. The pictures are plain signs drawn for this tool (a camera, a note, a play arrow), not the networks' logos,
// which belong to each company. The owner can upload the official icon from the network's brand page in the "badge" field.
const g = (d, more = "") => `<path d="${d}" ${more}/>`;
export const NETWORKS = {
  instagram: {
    name: "Instagram",
    color: "#c13584",
    url: (h) => `https://www.instagram.com/${h.replace(/^@/, "")}`,
    sign:
      '<rect x="4" y="7" width="16" height="12" rx="3"/><circle cx="12" cy="13" r="3"/>' +
      g("M9 7l1-2h4l1 2"),
  },
  whatsapp: {
    name: "WhatsApp",
    color: "#12833f",
    url: (h) => `https://wa.me/${h.replace(/\D/g, "")}`,
    sign:
      g("M4 5h16v11h-9l-5 4v-4H4z") +
      g("M8 10.500h.1M12 10.500h.1M16 10.500h.1", 'stroke-width="2.600"'),
  },
  facebook: {
    name: "Facebook",
    color: "#1f5fbf",
    url: (h) => `https://www.facebook.com/${h.replace(/^@/, "")}`,
    sign:
      '<circle cx="9" cy="9" r="3"/><circle cx="16.500" cy="10" r="2.200"/>' +
      g(
        "M3.500 19c0-3.500 2.400-5.500 5.500-5.500s5.500 2 5.500 5.500M16 14.500c2.700 0 4.500 1.600 4.500 4.500",
      ),
  },
  tiktok: {
    name: "TikTok",
    color: "#14161c",
    url: (h) => `https://www.tiktok.com/@${h.replace(/^@/, "")}`,
    sign:
      '<circle cx="8" cy="17" r="2.500"/><circle cx="17" cy="15" r="2.500"/>' +
      g("M10.500 17V6l9-2v11"),
  },
  youtube: {
    name: "YouTube",
    color: "#c4261d",
    url: (h) => `https://www.youtube.com/@${h.replace(/^@/, "")}`,
    sign:
      '<rect x="3.500" y="4.500" width="17" height="11" rx="2"/>' +
      g("m10.500 7.700 4 2.300-4 2.300zM8 19.500h8"),
  },
  telegram: {
    name: "Telegram",
    color: "#1d7fb8",
    url: (h) => `https://t.me/${h.replace(/^@/, "")}`,
    sign: '<rect x="3.500" y="6" width="17" height="12" rx="2"/>' + g("m4 7.500 8 6 8-6"),
  },
  linkedin: {
    name: "LinkedIn",
    color: "#1f5a96",
    url: (h) => `https://www.linkedin.com/in/${h.replace(/^@/, "")}`,
    sign: '<rect x="4" y="8" width="16" height="11" rx="2"/>' + g("M9 8V5.500h6V8M4 13h16"),
  },
  x: {
    name: "X",
    color: "#20242e",
    url: (h) => `https://x.com/${h.replace(/^@/, "")}`,
    sign: g("M5 7h14M5 12h14M5 17h8"),
  },
  pinterest: {
    name: "Pinterest",
    color: "#b3202c",
    url: (h) => `https://www.pinterest.com/${h.replace(/^@/, "")}`,
    sign: g("M9 4h6l-1 6 3 3H7l3-3zM12 13v7"),
  },
  site: {
    name: "Site",
    color: "#475069",
    url: (h) => (/^https?:/i.test(h) ? h : "https://" + h),
    sign:
      '<circle cx="12" cy="12" r="8.500"/>' +
      g("M3.500 12h17M12 3.500c5 5 5 12 0 17M12 3.500c-5 5-5 12 0 17"),
  },
  email: {
    name: "E-mail",
    color: "#475069",
    url: (h) => `mailto:${h}`,
    sign: '<rect x="3.500" y="6" width="17" height="12" rx="2"/>' + g("m4 7.500 8 6 8-6"),
  },
};
export const networkSign = (id, size = 24) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.900" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${(NETWORKS[id] || NETWORKS.site).sign}</svg>`;
// Accepts a full link, @name or a phone number. Returns a safe address, or '' when it cannot be one.
export function socialUrl(network, value) {
  const v = String(value || "").trim(),
    n = NETWORKS[network];
  if (!v || !n) return "";
  if (network === "email") return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? "mailto:" + v : "";
  if (network === "whatsapp" && /^[+\d\s().-]+$/.test(v))
    return v.replace(/\D/g, "").length >= 8 ? n.url(v) : "";
  if (/^[a-z][a-z0-9+.-]*:/i.test(v) || /^[\w-]+(\.[\w-]+)+\//.test(v) || network === "site") {
    try {
      const u = new URL(
        /^https?:/i.test(v) ? v : /^[a-z][a-z0-9+.-]*:/i.test(v) ? "x:" : "https://" + v,
      );
      return ["https:", "http:"].includes(u.protocol) && u.hostname.includes(".") ? u.href : "";
    } catch {
      return "";
    }
  }
  return /^@?[\w.\-+]{2,60}$/.test(v) ? n.url(v) : "";
}
