// Original 24px line icons, drawn for this tool.
const P = {
  choice:
    '<rect x="3" y="4" width="18" height="7" rx="2.5"/><rect x="3" y="14" width="18" height="6" rx="2.5"/><path d="m6.5 7.5 1.3 1.3 2.4-2.6"/>',
  videoChoice:
    '<rect x="3" y="3" width="18" height="11" rx="2.5"/><path d="m10.5 6.3 3.6 2.2-3.6 2.2z"/><path d="M4 18h6m4 0h6M4 21h6m4 0h6"/>',
  scale: '<path d="M3 17h18"/><path d="M5 17v-3m4.7 3v-5m4.6 5V9m4.7 8V6"/>',
  slider:
    '<path d="M3 12h7m6 0h5"/><circle cx="13" cy="12" r="3"/><path d="M5 18h14" opacity=".45"/>',
  form: '<rect x="3" y="4" width="18" height="6" rx="2"/><rect x="3" y="14" width="18" height="6" rx="2"/><path d="M6.5 6v2m0 8v2"/>',
  heading: '<path d="M6 5v14M18 5v14M6 12h12"/>',
  text: '<path d="M4 6h16M4 11h16M4 16h10"/>',
  image:
    '<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="8.5" cy="9.5" r="1.7"/><path d="m4 17 5-4.5 3.5 3 3.5-3.5 4.5 4"/>',
  video: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m10 9 5 3-5 3z"/>',
  audio: '<path d="M4 10v4m4-7v10m4-13v16m4-13v10m4-7v4"/>',
  alert: '<path d="M12 4 3 19.5h18z"/><path d="M12 10v4.2m0 2.6v.1"/>',
  carousel: '<rect x="7" y="5" width="10" height="14" rx="2.5"/><path d="M3.5 8v8m17-8v8"/>',
  space: '<path d="M4 4h16M4 20h16M12 8v8m-2.5-5.5L12 8l2.5 2.5m-5 3L12 16l2.5-2.5"/>',
  benefits:
    '<path d="m4 7 1.6 1.6L8.5 5.500M4 13l1.6 1.6 2.9-3.100M4 19l1.6 1.600 2.9-3.100M12 7h8m-8 6h8m-8 6h8"/>',
  testimonials: '<path d="M4 5h16v11h-8.500L7 20v-4H4z"/><path d="M8.500 9h7m-7 3.200h4.500"/>',
  beforeAfter:
    '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M12 3v18M8.500 9.800 6.300 12l2.200 2.200m7-4.400 2.200 2.200-2.200 2.200"/>',
  price:
    '<path d="M12.500 3.500H20v7.500l-9 9.500L3.500 13z"/><circle cx="16.200" cy="7.500" r="1.300"/>',
  timer: '<circle cx="12" cy="13.500" r="7.500"/><path d="M12 9.500v4l2.600 1.800M9.500 3h5"/>',
  faq: '<circle cx="12" cy="12" r="9"/><path d="M9.500 9.500a2.500 2.500 0 1 1 3.600 2.300c-.8.400-1.100.900-1.100 1.700m0 3v.100"/>',
  loading: '<path d="M12 3a9 9 0 1 1-8.300 5.500"/><path d="M12 8v4.500h3.500"/>',
  chart:
    '<path d="M4 4v16h16"/><path d="M7.500 15.500c4 0 5-7.500 11-8.500"/><circle cx="18.500" cy="7" r="1.500"/>',
  level:
    '<path d="M4 17a8.500 8.500 0 1 1 16 0"/><path d="m12 15 3.500-5"/><circle cx="12" cy="15.500" r="1.300"/>',
  metrics:
    '<rect x="3" y="4" width="8" height="7" rx="2"/><rect x="13" y="4" width="8" height="7" rx="2"/><rect x="3" y="13.500" width="18" height="6.500" rx="2"/>',
  button:
    '<rect x="3" y="6" width="18" height="9" rx="3.500"/><path d="M8 10.500h5"/><path d="m14.500 12.500 6 2.500-2.700 1.100-1.100 2.700z" fill="currentColor"/>',
  code: '<path d="m8.500 7-5 5 5 5m7-10 5 5-5 5M13.500 5l-3 14"/>',
  catalog: '<path d="M5 8h14l-1 12H6z"/><path d="M9 8V6.500a3 3 0 0 1 6 0V8"/>',
  delivery:
    '<path d="M3 6h11v10H3zM14 9.500h4l3 3.500v3h-7"/><circle cx="7.500" cy="17.500" r="1.800"/><circle cx="17" cy="17.500" r="1.800"/>',
  coupon:
    '<path d="M3 7h18v3.500a1.800 1.800 0 0 0 0 3.500V17H3v-3a1.800 1.800 0 0 0 0-3.500z"/><path d="m9.500 14.500 5-5m-5 .1v.1m5 4.700v.1"/>',
  summary:
    '<path d="M5 3.500h14v17l-2.300-1.500-2.300 1.500L12 19l-2.400 1.500L7.300 19 5 20.500z"/><path d="M8.500 8.500h7m-7 4h7"/>',
  document: '<path d="M6 3h8.500L19 7.500V21H6z"/><path d="M14 3v5h5M9 12.500h6.500M9 16.500h4"/>',
  edit: '<path d="M5 19h3.500L19.500 8 16 4.500 5 15.500z"/><path d="m13.500 7 3.500 3.500"/>',
  back: '<path d="M19 12H5m6-6-6 6 6 6"/>',
  library:
    '<circle cx="9" cy="8" r="3.500"/><path d="M3 20c0-4 2.500-6.500 6-6.500s6 2.500 6 6.500"/><path d="m18 4 .9 2.100L21 7l-2.100.9L18 10l-.9-2.100L15 7l2.100-.9z"/>',
  bulb: '<path d="M9 17.500h6M10 20.500h4M8.500 14.500a6 6 0 1 1 7 0v3h-7z"/>',
  social:
    '<circle cx="6" cy="12" r="2.800"/><circle cx="17.500" cy="6" r="2.800"/><circle cx="17.500" cy="18" r="2.800"/><path d="m8.500 10.700 6.500-3.500m-6.500 6.100 6.500 3.500"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3m-8.500 0 1 13h9l1-13M10 11v5.500m4-5.500v5.500"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2.500"/><path d="M16 8V4H4v12h4"/>',
  up: '<path d="m6 14 6-6 6 6"/>',
  down: '<path d="m6 10 6 6 6-6"/>',
  undo: '<path d="M8 5 4 9l4 4"/><path d="M4 9h10a5.500 5.500 0 0 1 0 11h-4"/>',
  redo: '<path d="m16 5 4 4-4 4"/><path d="M20 9H10a5.500 5.500 0 0 0 0 11h4"/>',
  play: '<path d="m7 4.500 12 7.500-12 7.500z"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  flag: '<path d="M5 21V4h13l-3 4.500 3 4.500H5"/>',
  grip: '<path d="M9 6v.100M15 6v.100M9 12v.100M15 12v.100M9 18v.100M15 18v.100" stroke-width="3"/>',
  minus: '<path d="M5 12h14"/>',
  fit: '<path d="M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5"/>',
  arrange:
    '<rect x="3" y="9" width="6" height="6" rx="1.500"/><rect x="15" y="3" width="6" height="6" rx="1.500"/><rect x="15" y="15" width="6" height="6" rx="1.500"/><path d="M9 12h3m3-6h-1.500A1.500 1.500 0 0 0 12 7.500v9a1.500 1.500 0 0 0 1.500 1.500H15"/>',
};
export const icon = (name, size = 20) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[name] || P.text}</svg>`;
