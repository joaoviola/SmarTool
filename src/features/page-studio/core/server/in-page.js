// Functions serialised into the browser page by Playwright. Keep each one self-contained.

export async function wakeLazyContent() {
  for (const e of document.querySelectorAll('img[loading=lazy],iframe[loading=lazy]')) e.loading = 'eager';
  // Remember what fades in while scrolling, so nothing stays invisible once scripts are gone.
  const dim = (window.__psDim ||= new Map()), look = () => { for (const [e, seen] of dim) if (!seen && +getComputedStyle(e).opacity > 0.9) dim.set(e, true); };
  for (const e of document.body.querySelectorAll('*')) if (!dim.has(e) && +getComputedStyle(e).opacity < 0.1) dim.set(e, false);
  // What the page adds to an element when it comes into view, so the entrance can play again later.
  const first = !window.__psIn, seenIn = (window.__psIn ||= new Map());
  const watch = first && new MutationObserver((list) => { for (const m of list) { const e = m.target; if (/^(IMG|SOURCE|IFRAME|VIDEO|HTML|BODY)$/.test(e.tagName)) continue; const r = e.getBoundingClientRect(); if (r.top > innerHeight * 1.1 || r.bottom < -innerHeight * 0.1) continue; const x = seenIn.get(e) || { c: [], a: {} };
    if (m.attributeName === 'class') { const was = (m.oldValue || '').split(/\s+/); for (const c of e.classList) if (!was.includes(c) && !/lazy|load/i.test(c) && !x.c.includes(c)) x.c.push(c); } else if (/^data-(?!ps|src|lazy|bg)/.test(m.attributeName) && m.oldValue === null && e.hasAttribute(m.attributeName)) x.a[m.attributeName] = e.getAttribute(m.attributeName);
    if (x.c.length || Object.keys(x.a).length) seenIn.set(e, x); } });
  if (watch) watch.observe(document.body, { attributes: true, attributeOldValue: true, subtree: true });
  const step = Math.max(300, innerHeight * 0.7);
  for (let y = 0, i = 0; y < document.documentElement.scrollHeight && i < 80; y += step, i++) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 130)); look(); }
  await new Promise((r) => setTimeout(r, 900)); look(); scrollTo(0, 0); await new Promise((r) => setTimeout(r, 300)); if (watch) watch.disconnect();
  // Images still waiting for their turn, for example inside moving galleries.
  for (const i of document.images) { const l = i.dataset.src || i.dataset.lazySrc || i.dataset.original; if (l && i.naturalWidth < 3) i.src = l; }
  await Promise.race([Promise.all([...document.images].map((i) => i.complete || new Promise((r) => { i.onload = i.onerror = r; }))), new Promise((r) => setTimeout(r, 6000))]);
}

/** Phone-width sizes of players and slides, to tell fixed sizes from fluid ones later. */
export function notePhoneSizes() {
  const m = (window.__psPhone = new Map()); for (const e of document.querySelectorAll('iframe,video,[id^="vid_"],[class*="smartplayer"],[class*="wistia_embed"],wistia-player,vturb-smartplayer,[class*="slide" i],.owl-item')) { const r = e.getBoundingClientRect(); m.set(e, { w: r.width, h: r.height }); }
}

/** Strips moved by JavaScript: measures speed so the published page can move them without the old script. */
export async function noteMotion() {
  const x = (e) => { const t = getComputedStyle(e).transform; return t === 'none' ? null : new DOMMatrixReadOnly(t).e; };
  const c = [...document.body.querySelectorAll('*')].filter((e) => e.children.length > 1 && e.scrollWidth > innerWidth * 0.8 && x(e) !== null && !e.getAnimations().length && !/swiper|slick|owl|splide|glide|embla|keen/.test(e.className));
  const wait = () => new Promise((r) => setTimeout(r, 500)), at = () => [performance.now(), c.map(x)], a = at(); await wait(); const b = at(); await wait(); const d = at();
  c.forEach((e, i) => { const v = ((b[1][i] - a[1][i]) / (b[0] - a[0])) * 1000, w = ((d[1][i] - b[1][i]) / (d[0] - b[0])) * 1000; if (Math.abs(v) > 4 && Math.abs(v - w) < Math.abs(v) * 0.35) e.dataset.psMarquee = Math.round((v + w) / 2); });
}

/** Learns what the page does while scrolling: progress bars, parallax values, headers that change. */
export async function learnScroll() {
  const all = [...document.querySelectorAll('html,body,body *')].filter((e) => !e.closest('svg') && !e.dataset.psMarquee), max = document.documentElement.scrollHeight - innerHeight; if (max < 600) return;
  const read = () => all.map((e) => [[...e.classList], e.getAttribute('style') || '']), go = async (y) => { scrollTo({ top: y, behavior: 'instant' }); await new Promise((r) => setTimeout(r, 450)); return read(); };
  const y1 = Math.round(max * 0.35), y2 = Math.round(max * 0.8), s0 = await go(0), s1 = await go(y1), s2 = await go(y2), s3 = await go(0), num = /-?\d*\.?\d+(?:e-?\d+)?/g;
  all.forEach((e, i) => {
    const c = s1[i][0].filter((x) => s2[i][0].includes(x) && !s0[i][0].includes(x) && !s3[i][0].includes(x)); if (c.length) e.dataset.psScrolled = c.join(' ');
    if (s1[i][1] === s2[i][1]) return; const props = (t) => Object.fromEntries(t.split(';').map((x) => [x.slice(0, x.indexOf(':')).trim(), x.slice(x.indexOf(':') + 1).trim()]).filter((x) => x[0])), [a, b, d] = [s3[i][1], s1[i][1], s2[i][1]].map(props), found = [];
    for (const p in b) { if (b[p] === d[p]) continue; const n1 = b[p].match(num) || [], n2 = (d[p] || '').match(num) || [], n0 = (a[p] || '').match(num) || []; if (n1.length !== n2.length || b[p].replace(num, '#') !== d[p].replace(num, '#')) continue; const diff = n1.map((v, k) => k).filter((k) => n1[k] !== n2[k]); if (diff.length !== 1) continue;
      const k = diff[0], slope = (n2[k] - n1[k]) / (y2 - y1), base = n1[k] - slope * y1; if (n0.length === n1.length && Math.abs(n0[k] - base) > Math.abs(slope * max) * 0.04 + 0.5) continue; let at = 0; const parts = b[p].split(num), pre = n1.slice(0, k).reduce((t, v) => t + v + parts[++at], parts[0]), post = parts[k + 1] + n1.slice(k + 1).reduce((t, v, q) => t + v + parts[k + 2 + q], '');
      const whole = [1, 100, -100].find((w) => Math.abs(slope * max - w) < Math.abs(w) * 0.03); found.push(whole ? { p, pre, post, whole, base } : { p, pre, post, slope, base }); }
    if (found.length) e.dataset.psScroll = JSON.stringify(found);
  });
}

/** Opens and closes each accordion once to learn how the page itself does it (classes, inline styles, hidden). */
export async function learnToggles() {
  const list = [...document.querySelectorAll('button[aria-expanded][aria-controls],[role=button][aria-expanded][aria-controls]')].filter((b) => document.getElementById(b.getAttribute('aria-controls')) && !b.closest('nav,header')).slice(0, 60);
  const parts = (b) => { const p = document.getElementById(b.getAttribute('aria-controls')), l = [b, p]; for (let e = b.parentElement, i = 0; e && e !== document.body && i < 4; e = e.parentElement, i++) { l.push(e); if (e.contains(p)) break; } return l; };
  const read = (e) => [e.getAttribute('class') || '', e.getAttribute('style') || '', e.hasAttribute('hidden')], isOpen = (b) => b.getAttribute('aria-expanded') === 'true', all = new Map();
  for (const b of list) for (const e of parts(b)) all.set(e, [...read(e), e.getAttribute('aria-expanded')]);
  const wait = () => new Promise((r) => setTimeout(r, 420));
  for (const b of list) {
    const p = parts(b), was = isOpen(b), a = p.map(read); b.click(); await wait(); const now = isOpen(b), c = p.map(read); b.click(); await wait();
    if (was !== now) b.dataset.psStates = JSON.stringify(was ? { open: a, shut: c } : { open: c, shut: a });
  }
  if (list.length > 1) { const [a, b] = list; if (!isOpen(a)) { a.click(); await wait(); } if (!isOpen(b)) { b.click(); await wait(); } if (isOpen(b) && !isOpen(a)) for (const x of list) x.dataset.psSingle = ''; }
  for (const [e, [c, s, h, x]] of all) { c ? e.setAttribute('class', c) : e.removeAttribute('class'); s ? e.setAttribute('style', s) : e.removeAttribute('style'); e.toggleAttribute('hidden', h); if (x != null) e.setAttribute('aria-expanded', x); }
  await wait();
}

/** Browser extensions leave their own elements in pages saved with "inspect element". */
export function dropExtensionLeftovers() {
  for (const e of document.querySelectorAll('[src^="chrome-extension:"],[href^="chrome-extension:"],[src^="moz-extension:"],[href^="moz-extension:"],[src*="cloudflareinsights"]')) e.remove();
  for (const e of document.querySelectorAll('*')) { if (/^(DEEPL|GRAMMARLY|LOOM-|LASTPASS|COM-1PASSWORD|VERIFALIA)/.test(e.tagName)) { e.remove(); continue; } for (const a of [...e.attributes]) if (/^(bis_|data-dl-|data-gr-|data-new-gr|data-lt-|cz-shortcut|grammarly)/.test(a.name)) e.removeAttribute(a.name); }
}

/** Pages that collect passwords or cards are never imported. */
export function findSensitiveFields() {
  return !!document.querySelector('input[type=password],input[autocomplete^="cc-"],input[name*="cardnumber" i],input[name*="card_number" i],input[name*="cvv" i],input[name*="cvc" i],iframe[src*="js.stripe.com/v3/elements"],iframe[name^="__privateStripeFrame"]');
}

/** Turns the live page into clean, script-free HTML and a list of what needs attention. */
export function serialisePage() {
  const report = { videos: [], forms: [], links: [], hidden: [], trackers: [], behaviours: [], embeds: [], locked: 0 };
  const abs = (u) => { try { return new URL(u, document.baseURI).href; } catch { return ''; } };
  const label = (e) => (e.innerText || e.textContent || e.getAttribute('aria-label') || e.value || '').replace(/\s+/g, ' ').trim().slice(0, 80);
  let n = 0;
  const uid = (e) => { if (!e.dataset.psId) e.dataset.psId = 'p' + (++n); return e.dataset.psId; };
  const seen = (e) => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 1 && r.height > 1 && s.visibility !== 'hidden' && s.display !== 'none'; };

  // 1. Trackers: list them so the new owner can see that they are gone.
  const code = [...document.scripts].map((s) => s.src + ' ' + s.textContent).join('\n') + [...document.querySelectorAll('noscript')].map((e) => e.textContent).join('\n');
  for (const [name, re] of [['Meta Pixel', /fbq\(\s*['"]init['"]\s*,\s*['"]?(\d{8,20})/g], ['Google Tag Manager', /\b(GTM-[A-Z0-9]{4,10})\b/g], ['Google Analytics / Ads', /\b(G-[A-Z0-9]{6,12}|AW-\d{6,14}|UA-\d+-\d+)\b/g], ['TikTok Pixel', /ttq\.load\(\s*['"]([A-Z0-9]{10,30})/g], ['Hotjar', /hjid\s*[:=]\s*(\d+)/g], ['Clarity', /clarity\.ms\/tag\/(\w+)/g]])
    for (const m of code.matchAll(re)) if (!report.trackers.some((t) => t.id === m[1])) report.trackers.push({ name, id: m[1] });

  // 2. CSS that exists only in memory (CSS-in-JS, constructed sheets) is written back as text.
  for (const s of document.querySelectorAll('style')) {
    // Only rules added by script are written out. Re-printing the whole sheet would lose some shorthands.
    try { const plain = new CSSStyleSheet(); plain.replaceSync(s.textContent); const had = new Map(); for (const r of plain.cssRules) had.set(r.cssText, (had.get(r.cssText) || 0) + 1);
      const added = [...s.sheet.cssRules].filter((r) => { const n = had.get(r.cssText); if (n) { had.set(r.cssText, n - 1); return false; } return r.type !== CSSRule.IMPORT_RULE; }); if (added.length) s.textContent += '\n' + added.map((r) => r.cssText).join('\n'); } catch { /* unreadable */ }
    if (s.sheet?.disabled) s.remove();
  }
  for (const sheet of document.adoptedStyleSheets || []) { const s = document.createElement('style'); s.textContent = [...sheet.cssRules].map((r) => r.cssText).join('\n'); document.head.append(s); }

  // 3. Videos become replaceable slots. Streams are never extracted, only located and measured.
  const hosts = { youtube: /youtube(-nocookie)?\.com|youtu\.be/, vimeo: /vimeo\.com/, wistia: /wistia\.(com|net)/, panda: /pandavideo/, vturb: /converteai\.net|vturb|smartplayer|\bvid_[0-9a-z]+/i, bunny: /mediadelivery\.net/, loom: /loom\.com/, dailymotion: /dailymotion/, brightcove: /brightcove/, jwplayer: /jwplatform|jwplayer/, hotmart: /player\.hotmart/ };
  const provider = (s) => Object.keys(hosts).find((k) => hosts[k].test(s || ''));
  const players = 'iframe,video,wistia-player,vturb-smartplayer,vimeo-video,youtube-video,lite-youtube,lite-vimeo,[class*="wistia_embed"],[id^="vid_"],[id^="panda-"],[class*="smartplayer"],[class*="video-js"],[class*="jwplayer"]';
  // Same box as the original on desktop and phone: fixed stays fixed, fluid stays fluid.
  const boxOf = (e, r, cs) => {
    if (cs.position === 'absolute' || cs.position === 'fixed') return `position:absolute;top:${cs.top};left:${cs.left};width:${e.offsetParent && Math.abs(r.width - e.offsetParent.clientWidth) < 2 ? '100%' : r.width + 'px'};height:${e.offsetParent && Math.abs(r.height - e.offsetParent.clientHeight) < 2 ? '100%' : r.height + 'px'}`;
    const ph = window.__psPhone?.get(e), ps = getComputedStyle(e.parentElement), room = e.parentElement.clientWidth - parseFloat(ps.paddingLeft) - parseFloat(ps.paddingRight), fixed = ph && ph.w && Math.abs(ph.w - r.width) < 1;
    const sameShape = ph && ph.h && Math.abs(ph.w / ph.h - r.width / r.height) < 0.02, w = fixed ? `${r.width}px` : `${Math.min(100, (r.width / room) * 100).toFixed(3)}%`;
    return `display:${cs.display === 'inline' ? 'inline-block' : cs.display};vertical-align:${cs.verticalAlign};box-sizing:border-box;width:${w};${fixed || !sameShape ? `height:${r.height}px` : `aspect-ratio:${(r.width / r.height).toFixed(4)}`};margin:${fixed && cs.marginLeft === cs.marginRight && parseFloat(cs.marginLeft) > 0 ? `${cs.marginTop} auto ${cs.marginBottom}` : cs.margin};border-radius:${cs.borderRadius};overflow:hidden${cs.flex !== '0 1 auto' ? ';flex:' + cs.flex : ''}`;
  };
  // Inside grids and flex rows a percentage means something else, so try and measure.
  const fit = (box, w, h, fluid) => { if (!(w > 2) || box.style.position === 'absolute') return; if (fluid) for (const v of [box.style.width, '100%', 'auto']) { box.style.width = v; if (Math.abs(box.getBoundingClientRect().width - w) < 1.5) break; } if (Math.abs(box.getBoundingClientRect().width - w) >= 1.5) box.style.width = w + 'px'; if (Math.abs(box.getBoundingClientRect().height - h) >= 1.5) { box.style.aspectRatio = ''; box.style.height = h + 'px'; } };
  const makeSlot = (e) => {
    const r = e.getBoundingClientRect(), src = e.getAttribute('src') || e.dataset?.src || e.querySelector?.('source')?.getAttribute('src') || '';
    const inner = e.querySelector?.('iframe,video'), innerSrc = inner?.getAttribute('src') || '';
    const key = [src, innerSrc, e.tagName, e.id, e.className, e.outerHTML.slice(0, 400)].join(' ');
    const kind = provider(key) || (e.tagName === 'VIDEO' && src && !src.startsWith('blob:') ? 'file' : 'custom');
    const v = e.tagName === 'VIDEO' ? e : e.querySelector?.('video');
    const ratio = v?.videoWidth ? v.videoWidth / v.videoHeight : r.height > 40 ? r.width / r.height : 16 / 9;
    const slot = document.createElement('div');
    slot.dataset.psVideo = ''; slot.dataset.psProvider = kind;
    slot.dataset.psOriginal = /^blob:|^$/.test(src || innerSrc) ? '' : abs(src || innerSrc);
    if (v?.poster) slot.dataset.psPoster = abs(v.poster);
    if (e.tagName === 'VIDEO' && e.autoplay && e.muted && e.loop) slot.dataset.psBackground = '';
    const cs = getComputedStyle(e);
    slot.className = e.className && typeof e.className === 'string' && !/wistia|smartplayer|video-js|jwplayer/.test(e.className) ? e.className : '';
    slot.style.cssText = r.width > 2 ? boxOf(e, r, cs) : `width:100%;aspect-ratio:${ratio.toFixed(4)}`; if (e.id) slot.id = e.id;
    const was = r.width, tall = r.height, fluid = !window.__psPhone?.get(e) || Math.abs(window.__psPhone.get(e).w - was) >= 1; e.replaceWith(slot); fit(slot, was, tall, fluid);
    report.videos.push({ id: uid(slot), provider: kind, protected: !slot.dataset.psOriginal, width: Math.round(r.width), height: Math.round(r.height) });
  };
  for (const e of [...document.querySelectorAll(players)]) {
    if (!e.isConnected || e.parentElement?.closest('[data-ps-video]')) continue;
    const r = e.getBoundingClientRect();
    if (e.tagName === 'IFRAME') {
      const src = abs(e.getAttribute('src') || e.dataset.src || '');
      if (provider(src) && (r.width > 120 || !r.width)) makeSlot(e);
      else if (r.width > 60 && r.height > 60) {
        const box = document.createElement('div');
        box.dataset.psEmbed = src; box.style.cssText = boxOf(e, r, getComputedStyle(e)); if (e.className) box.className = e.className; if (e.id) box.id = e.id;
        const ph = window.__psPhone?.get(e); e.replaceWith(box); fit(box, r.width, r.height, !ph || Math.abs(ph.w - r.width) >= 1); report.embeds.push({ id: uid(box), url: src });
      } else e.remove();
    } else if (r.width > 120 || e.tagName === 'VIDEO' || e.tagName.includes('-')) makeSlot(e);
  }

  // 4. Canvas drawings become images; lazy attributes become real ones.
  for (const c of document.querySelectorAll('canvas')) try { const i = new Image(); i.src = c.toDataURL('image/png'); i.className = c.className; i.style.cssText = c.style.cssText; i.width = c.clientWidth; c.replaceWith(i); } catch { /* tainted */ }
  for (const i of document.images) {
    const lazy = i.dataset.src || i.dataset.lazySrc || i.dataset.original || i.dataset.lazy;
    if (lazy && (!i.getAttribute('src') || i.naturalWidth < 3)) i.src = lazy;
    const set = i.dataset.srcset || i.dataset.lazySrcset; if (set && !i.srcset) i.srcset = set;
    for (const a of ['data-src', 'data-srcset', 'data-lazy-src', 'data-lazy-srcset', 'data-original', 'data-lazy', 'loading', 'crossorigin', 'integrity']) i.removeAttribute(a);
  }
  for (const s of document.querySelectorAll('source[data-srcset]')) { s.srcset = s.dataset.srcset; delete s.dataset.srcset; }
  for (const e of document.querySelectorAll('[data-bg],[data-background-image]')) if (getComputedStyle(e).backgroundImage === 'none') { const u = e.dataset.bg || e.dataset.backgroundImage; if (u) e.style.backgroundImage = `url("${abs(u.replace(/^url\(["']?|["']?\)$/g, ''))}")`; }
  let entrances = 0;
  for (const [e, x] of window.__psIn || []) { if (!e.isConnected || e.dataset.psScrolled !== undefined) continue; const c = x.c.filter((k) => e.classList.contains(k)), a = Object.fromEntries(Object.entries(x.a).filter(([k]) => e.hasAttribute(k))); if (c.length || Object.keys(a).length) { e.dataset.psIn = JSON.stringify({ c, a }); entrances++; } }
  if (entrances) report.behaviours.push({ type: 'entrance', count: entrances, rebuilt: true });
  const onScroll = document.querySelectorAll('[data-ps-scroll],[data-ps-scrolled]').length; if (onScroll) report.behaviours.push({ type: 'scroll-effect', count: onScroll, rebuilt: true });
  for (const [e, shown] of window.__psDim || []) if (shown && e.isConnected && +getComputedStyle(e).opacity < 0.9) e.style.cssText += ';opacity:1;transform:none;visibility:visible';
  // Scroll animations would stay invisible for ever without their script.
  for (const e of document.querySelectorAll('[data-aos],.wow,.elementor-invisible,[data-animate],.animate-on-scroll')) {
    e.removeAttribute('data-aos'); e.classList.remove('wow', 'elementor-invisible');
    const s = getComputedStyle(e); if (+s.opacity < 0.1) e.style.opacity = 1; if (s.visibility === 'hidden') e.style.visibility = 'visible';
  }

  // 5. Behaviours the runtime can rebuild.
  const sliders = [['.swiper-wrapper', '.swiper-slide'], ['.slick-track', '.slick-slide'], ['.owl-stage', '.owl-item'], ['.splide__list', '.splide__slide'], ['.glide__slides', '.glide__slide'], ['.embla__container', '.embla__slide'], ['.keen-slider', '.keen-slider__slide']];
  let rebuilt = 0;
  for (const [trackSel, slideSel] of sliders) for (const track of document.querySelectorAll(trackSel)) {
    track.querySelectorAll('.swiper-slide-duplicate,.slick-cloned,.owl-item.cloned,.splide__slide--clone,.glide__slide--clone').forEach((x) => x.remove());
    const slides = [...track.querySelectorAll(slideSel)].filter((x) => x.parentElement === track || x.closest(trackSel) === track); if (slides.length < 2) continue;
    for (const s of slides) { const w = s.getBoundingClientRect().width, ph = window.__psPhone?.get(s), px = ph && Math.abs(ph.w - w) < 1, all = track.parentElement.getBoundingClientRect().width; s.style.cssText += `;flex:0 0 ${px ? w + 'px' : (w && all ? Math.min(100, (w / all) * 100).toFixed(2) : 100) + '%'};width:auto;opacity:1;transform:none;position:relative;left:auto;top:auto;visibility:visible`; s.removeAttribute('aria-hidden'); s.removeAttribute('inert'); s.dataset.psSlide = ''; }
    track.style.cssText += ';display:flex;transform:none;width:100%;overflow-x:auto;scroll-snap-type:x mandatory;transition:none'; track.dataset.psCarousel = ''; uid(track); rebuilt++;
    track.parentElement.querySelectorAll('.swiper-pagination,.slick-dots,.owl-dots,.splide__pagination,.swiper-button-next,.swiper-button-prev,.slick-arrow,.owl-nav,.splide__arrows').forEach((x) => x.remove());
  }
  for (const e of document.querySelectorAll('[data-ps-marquee]')) { uid(e); e.style.transform = ''; e.style.willChange = ''; } const strips = document.querySelectorAll('[data-ps-marquee]').length; if (strips) report.behaviours.push({ type: 'moving-strip', count: strips, rebuilt: true });
  if (rebuilt) report.behaviours.push({ type: 'carousel', count: rebuilt, rebuilt: true });
  const faqs = new Set();
  for (const b of document.querySelectorAll('[aria-controls][aria-expanded]')) { const p = document.getElementById(b.getAttribute('aria-controls')); if (p) { b.dataset.psToggle = p.id; p.dataset.psPanel = ''; faqs.add(p); } }
  for (const b of document.querySelectorAll('[class*="accordion" i] [class*="title" i],[class*="accordion" i] [class*="header" i],[class*="faq" i] [class*="question" i]')) {
    const p = b.nextElementSibling; if (b.dataset.psToggle || !p || b.closest('details') || seen(p)) continue;
    p.id ||= 'ps-panel-' + uid(p); p.dataset.psPanel = ''; b.dataset.psToggle = p.id; faqs.add(p);
  }
  if (faqs.size) report.behaviours.push({ type: 'accordion', count: faqs.size, rebuilt: true });
  for (const [type, sel] of [['countdown', '[class*="countdown" i],[id*="countdown" i]']]) {
    const c = [...document.querySelectorAll(sel)].filter((e) => !e.parentElement.closest(sel)); if (c.length) report.behaviours.push({ type, count: c.length, rebuilt: false, ids: c.map(uid) });
  }

  // 6. Hidden parts, such as a buy button that appears after some minutes of video.
  for (const e of document.body.querySelectorAll('section,div,a,button')) {
    if (getComputedStyle(e).display !== 'none' || faqs.has(e) || [...faqs].some((f) => f.contains(e)) || e.parentElement.closest('[data-ps-hidden]')) continue;
    if (getComputedStyle(e.parentElement).display === 'none' || !e.textContent.trim()) continue;
    e.dataset.psHidden = ''; report.hidden.push({ id: uid(e), text: e.textContent.replace(/\s+/g, ' ').trim().slice(0, 80) });
  }

  // 7. Forms and links: nothing keeps sending people or data to the old destination unnoticed.
  for (const f of document.forms) {
    report.forms.push({ id: uid(f), action: f.action ? abs(f.getAttribute('action') || '') : '', fields: [...f.elements].filter((i) => i.name && i.type !== 'hidden').map((i) => i.name) });
    for (const a of ['action', 'method', 'target']) f.removeAttribute(a);
    for (const i of f.querySelectorAll('input[type=hidden]')) i.remove();
    for (const i of f.querySelectorAll('input,textarea')) if (!/submit|button|radio|checkbox/.test(i.type)) i.removeAttribute('value');
    f.dataset.psForm = '';
  }
  for (const a of document.querySelectorAll('a[href]')) {
    const raw = a.getAttribute('href');
    if (/^\s*javascript:/i.test(raw)) { a.setAttribute('href', '#'); continue; }
    const u = abs(raw), here = location.href.split('#')[0];
    if (u.startsWith(here + '#') || raw === '#') { a.setAttribute('href', new URL(u).hash || '#'); continue; }
    a.setAttribute('href', u); report.links.push({ id: uid(a), url: u, text: label(a) });
  }

  // 8. Remove code and anything that ties the copy to its old address.
  document.querySelectorAll('script,noscript,base,object,embed,applet,link[rel~=preload],link[rel~=modulepreload],link[rel~=prefetch],link[rel~=preconnect],link[rel~=dns-prefetch],link[rel~=manifest],link[rel~=canonical],link[rel~=amphtml],link[rel~=alternate]:not([rel~=stylesheet]),meta[http-equiv],meta[property="og:url"],meta[name*="verification"],meta[name="page-studio"],meta[property^="fb:"]').forEach((e) => e.remove());
  for (const i of [...document.images]) if (/facebook\.com\/tr|google-analytics|doubleclick|analytics\.tiktok|bat\.bing/.test(i.src)) i.remove();
  const clean = (root) => { for (const e of root.querySelectorAll('*')) { for (const a of [...e.attributes]) if (/^on/i.test(a.name) || a.name === 'nonce' || a.name === 'integrity') e.removeAttribute(a.name); if (e.shadowRoot) { report.locked++; clean(e.shadowRoot); } } };
  clean(document);
  for (const c of [document.documentElement, document.body]) if (/hidden|clip/.test(c.style.overflow)) c.style.overflow = '';

  // 9. Absolute addresses, so Node can match them with what was downloaded.
  const set = (s) => s.split(/,\s+(?=\S)/).map((p) => { const [u, ...d] = p.trim().split(/\s+/); return [abs(u), ...d].join(' '); }).join(', ');
  for (const e of document.querySelectorAll('img[src],source[src],input[type=image][src],audio[src],track[src]')) if (!/^(data|blob):/.test(e.getAttribute('src'))) e.setAttribute('src', abs(e.getAttribute('src')));
  for (const e of document.querySelectorAll('[srcset]')) e.setAttribute('srcset', set(e.getAttribute('srcset')));
  for (const e of document.querySelectorAll('link[href]')) e.setAttribute('href', abs(e.getAttribute('href')));
  for (const e of document.querySelectorAll('image[href],use[href]')) if (!/^(#|data:)/.test(e.getAttribute('href'))) e.setAttribute('href', abs(e.getAttribute('href')));
  for (const e of document.querySelectorAll('meta[property="og:image"],meta[name="twitter:image"]')) e.content = abs(e.content);

  const roots = []; const walk = (r) => r.querySelectorAll('*').forEach((e) => { if (e.shadowRoot) { roots.push(e.shadowRoot); walk(e.shadowRoot); } }); walk(document);
  const el = document.documentElement, attrs = [...el.attributes].map((a) => ` ${a.name}="${a.value.replace(/&/g, '&amp;').replace(/"/g, '&quot;')}"`).join('');
  return { html: `<!doctype html>\n<html${attrs}>${el.getHTML ? el.getHTML({ shadowRoots: roots }) : el.innerHTML}</html>`, report, text: document.body.innerText, baseUrl: document.baseURI };
}

/** Layout only: section kinds, order, proportions and counts. No text, image or address leaves the page. */
export function outlineSections() {
  let root = document.body;
  const big = (e) => { const r = e.getBoundingClientRect(); return r.height > 60 && r.width > innerWidth * 0.4 && getComputedStyle(e).position !== 'fixed'; };
  for (let d = 0; d < 12; d++) { const k = [...root.children].filter(big); if (k.length === 1 || (k.length === 2 && k.some((x) => x.tagName === 'FOOTER' || x.tagName === 'HEADER') && k.some((x) => x.tagName === 'MAIN'))) root = k.find((x) => x.tagName === 'MAIN') || k[0]; else break; }
  const tall = (e) => { const r = e.getBoundingClientRect(); return r.height > 24 && r.width > innerWidth * 0.4; };
  const kids = [...root.children].filter((e) => big(e) || (e.matches('nav,header') && tall(e)) || tall(e) && e.textContent.trim()), list = kids.length > 1 ? kids : [root];
  if (!list.some((e) => e.tagName === 'FOOTER')) { const f = document.querySelector('footer'); if (f && big(f) && !root.contains(f)) list.push(f); }
  const video = '[data-ps-video],video,wistia-player,vturb-smartplayer,[class*="wistia_embed"],[id^="vid_"],[class*="smartplayer"],iframe[src*="youtu"],iframe[src*="vimeo"],iframe[src*="panda"],iframe[src*="wistia"],iframe[src*="mediadelivery"]';
  const full = (e) => e.innerText.trim() || e.querySelector('img,' + video);
  return list.filter(full).slice(0, 30).map((e, i) => {
    const t = e.innerText.toLowerCase(), c = (s) => e.querySelectorAll(s).length;
    let columns = 1;
    for (const p of [e, ...e.querySelectorAll('div,ul,ol,section')]) {
      const k = [...p.children].filter((x) => x.getBoundingClientRect().height > 40); if (k.length < 2) continue;
      const top = k[0].getBoundingClientRect().top, row = k.filter((x) => Math.abs(x.getBoundingClientRect().top - top) < 8).length;
      if (row > columns && row <= 6) columns = row;
    }
    const f = { columns, video: c(video) > 0, images: c('img'), buttons: c('a[class*="btn" i],a[class*="button" i],button'), form: e.matches('form') || c('form') > 0, words: t.split(/\s+/).length };
    const clips = [...e.querySelectorAll(video)].filter((v) => !v.parentElement.closest(video)).map((v) => v.getBoundingClientRect()).filter((r) => r.width > 100);
    f.videos = clips.length; f.vertical = clips.length > 0 && clips[0].height > clips[0].width;
    const height = e.getBoundingClientRect().height, numbered = (e.innerText.match(/^\s*0?[1-9][.)]?\s*$/gm) || []).length;
    const h = e.querySelector('h1,h2'), hb = h?.getBoundingClientRect(), moving = [...e.querySelectorAll('*')].filter((x) => { const cs = getComputedStyle(x); return cs.animationIterationCount === 'infinite' && x.scrollWidth > innerWidth && x.children.length; });
    f.rolling = moving.filter((x) => x.querySelectorAll('img').length > 3 && !moving.some((y) => y !== x && x.contains(y))).length;
    f.centered = !!h && getComputedStyle(h).textAlign === 'center'; f.items = c('details,[aria-expanded],article,li') || undefined;
    const cards = [...e.querySelectorAll('article,li,[class*="card" i]')].map((x) => getComputedStyle(x).backgroundColor).filter((x) => !/, 0\)|transparent/.test(x)); f.vivid = new Set(cards).size > 2;
    const numbers = /^\s*0?1[.)]?\s*$/m.test(e.innerText) && /^\s*0?2[.)]?\s*$/m.test(e.innerText);
    const kind = (i === 0 || e.matches('header,nav')) && height < 130 && e.querySelectorAll('a').length ? 'nav' : (height < 130 && f.words < 80 || moving.length && !c('img')) && !c('h1,h2') && f.buttons < 2 && !f.form && !c('details,[aria-expanded],[class*="question" i]') && !e.matches('[class*="faq" i]') && e.tagName !== 'FOOTER' ? 'strip' : (numbered >= 2 || numbers) && !f.form && columns > 1 && !c('[aria-expanded],details') ? 'steps' : f.rolling ? 'gallery' : f.videos > 1 ? 'videos' : e.tagName === 'FOOTER' ? 'footer' : f.form ? 'form' : c('details,[aria-expanded],[class*="faq" i],[class*="accordion" i]') > 1 ? 'faq'
      : /garantia|guarantee|risco zero/.test(t) && f.words < 160 ? 'guarantee' : /(r\$|€|\$|\bkz\b|\baoa\b)\s?\d|\d\s?(kz|€|aoa)\b|\b\d+x de\b/.test(t) ? 'offer'
      : c('blockquote,[class*="testimonial" i],[class*="depoimento" i],[class*="review" i]') ? 'proof' : i < 2 && f.video ? 'videoHero' : f.video ? 'video'
      : i < 2 && c('h1') ? 'hero' : columns >= 2 && f.images >= columns * 2 && f.words < 60 ? 'gallery' : columns >= 2 ? 'benefits' : f.buttons && f.words < 60 ? 'cta' : 'text';
    f.columns = kind === 'steps' || kind === 'benefits' ? Math.max(2, columns) : columns;
    return { kind, ...f };
  });
}

/** The look in numbers: colours, corner sizes and type style. No images, logos or font files. */
export function readDesign() {
  const cv = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const hex = (c) => { cv.clearRect(0, 0, 1, 1); cv.fillStyle = c; cv.fillRect(0, 0, 1, 1); const [r, g, b, a] = cv.getImageData(0, 0, 1, 1).data; return a < 200 ? null : '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join(''); };
  const sat = (h) => { const v = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)); return (Math.max(...v) - Math.min(...v)) / 255; };
  const dist = (a, b) => [1, 3, 5].reduce((t, i) => t + Math.abs(parseInt(a.slice(i, i + 2), 16) - parseInt(b.slice(i, i + 2), 16)), 0);
  const add = (m, k, v) => k && m.set(k, (m.get(k) || 0) + v), best = (m) => [...m].sort((a, b) => b[1] - a[1]).map((x) => x[0]);
  const bg = new Map(), ink = new Map(), acc = new Map(), btnText = new Map(), cardR = [], btnR = [];
  const base = hex(getComputedStyle(document.body).backgroundColor) || hex(getComputedStyle(document.documentElement).backgroundColor) || '#ffffff';
  const page = document.documentElement.scrollHeight * innerWidth; add(bg, base, page * 0.5);
  for (const e of document.body.querySelectorAll('*')) {
    const r = e.getBoundingClientRect(), s = getComputedStyle(e); if (r.width < 8 || r.height < 8) continue;
    const b = hex(s.backgroundColor), area = r.width * r.height, rad = Math.min(parseFloat(s.borderTopLeftRadius) || 0, r.height / 2);
    if (b && area > 4000) add(bg, b, area);
    const own = [...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.data.trim()).join('').length; if (own) add(ink, hex(s.color), own);
    const isButton = e.matches('a,button') && r.height > 28 && r.height < 110 && r.width > 70 && r.width < 620;
    if (isButton && b) { add(acc, b, (0.15 + sat(b)) * Math.sqrt(area)); btnText.set(b, hex(s.color)); btnR.push(rad >= r.height / 2 - 1 ? 999 : rad); }
    else if (area > 40000 && rad > 2 && r.width < innerWidth * 0.95) cardR.push(rad);
  }
  const mid = (a, x) => (a.length ? a.sort((p, q) => p - q)[a.length >> 1] : x), px = (v) => Math.round(Math.min(v, 999)) + 'px';
  const paper = best(bg)[0], head = [...document.querySelectorAll('h1,h2,h3')].map((h) => hex(getComputedStyle(h).color)).find((c) => c && dist(c, paper) > 260), text = head || best(ink).find((c) => dist(c, paper) > 260) || best(ink)[0];
  const accent = best(acc).find((c) => sat(c) > 0.25) || best(ink).find((c) => sat(c) > 0.4) || best(acc)[0];
  const tint = best(bg).find((c) => c !== paper && dist(c, paper) > 6 && dist(c, paper) < 120 && sat(c) < 0.35);
  const h = document.querySelector('h1') || document.querySelector('h2'), out = { paper, ink: text, accent, onAccent: btnText.get(accent), tint, radius: px(mid(cardR, 12)), btnRadius: px(mid(btnR, 12)) };
  if (!tint) { const k = parseInt(paper.slice(1, 3), 16) < 90 ? 14 : -9; out.tint = '#' + [1, 3, 5].map((i) => Math.max(0, Math.min(255, parseInt(paper.slice(i, i + 2), 16) + k)).toString(16).padStart(2, '0')).join(''); }
  const serif = (f) => /(^|[\s,"])serif/i.test(f.replace(/sans-serif/gi, '')) || /playfair|garamond|georgia|times|lora|merriweather|fraunces|newsreader|instrument serif|dm serif|cormorant|bodoni/i.test(f);
  const body = getComputedStyle(document.querySelector('p') || document.body); out.type = { body: serif(body.fontFamily) ? 'serif' : 'sans', head: 'sans', highlight: null };
  if (h) {
    const s = getComputedStyle(h), size = parseFloat(s.fontSize); out.type.head = serif(s.fontFamily) ? 'serif' : 'sans';
    out.headWeight = +s.fontWeight || 700; out.h1 = Math.round(Math.min(88, Math.max(40, size))) + 'px'; out.track = ((parseFloat(s.letterSpacing) || 0) / size).toFixed(3) + 'em';
    const mark = [...document.querySelectorAll('h1 *,h2 *')].find((e) => e.textContent.trim() && (getComputedStyle(e).color !== getComputedStyle(e.closest('h1,h2')).color || getComputedStyle(e).fontStyle === 'italic'));
    if (mark) { const m = getComputedStyle(mark); out.emItalic = m.fontStyle === 'italic'; out.type.highlight = serif(m.fontFamily) ? 'serif' : 'sans'; }
  }
  return out;
}
