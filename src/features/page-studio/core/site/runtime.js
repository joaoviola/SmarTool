// Runs on the published page. Settings come from window.PS_CONFIG (config.js). No secrets here, ever.
(() => {
  const C = window.PS_CONFIG || {}, d = document, $ = (s) => [...d.querySelectorAll(s)], pt = !/^en/i.test(d.documentElement.lang);
  const store = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } } };

  // Video slots
  for (const e of $('[data-ps-video]')) {
    const s = e.dataset.psSrc; if (!s) { e.remove(); continue; }
    const file = /\.(mp4|webm)(\?|$)/i.test(s), v = d.createElement(file ? 'video' : 'iframe');
    v.src = s; v.style.cssText = 'width:100%;height:100%;border:0;display:block'; if (e.dataset.psBackground !== undefined) v.style.objectFit = 'cover';
    if (file) { v.playsInline = true; if (e.dataset.psPoster) v.poster = e.dataset.psPoster; if (e.dataset.psBackground !== undefined) { v.autoplay = v.muted = v.loop = true; } else v.controls = true; v.preload = 'metadata'; }
    else { v.allow = 'autoplay; fullscreen; picture-in-picture; encrypted-media'; v.allowFullscreen = true; v.title = pt ? 'Vídeo' : 'Video'; v.referrerPolicy = 'strict-origin-when-cross-origin'; }
    e.append(v);
  }
  for (const e of $('[data-ps-embed]')) if (/^https:/.test(e.dataset.psEmbed)) { const f = d.createElement('iframe'); f.src = e.dataset.psEmbed; f.style.cssText = 'width:100%;height:100%;border:0'; f.loading = 'lazy'; f.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-forms allow-popups'); e.append(f); }

  // Accordions, delayed sections, deadlines
  for (const b of $('[data-ps-toggle]')) {
    const p = d.getElementById(b.dataset.psToggle); if (!p) continue;
    const rule = b.dataset.psStates && JSON.parse(b.dataset.psStates);
    if (rule) { // learned from the original page: same classes, same movement
      const l = [b, p]; for (let e = b.parentElement, i = 0; e && e !== d.body && i < 4; e = e.parentElement, i++) { l.push(e); if (e.contains(p)) break; }
      b.psSet = (open) => { if ((b.getAttribute('aria-expanded') === 'true') === open) return; const to = open ? rule.open : rule.shut, from = open ? rule.shut : rule.open; l.forEach((e, i) => { if (!to[i]) return; const A = from[i][0].split(/\s+/).filter(Boolean), Z = to[i][0].split(/\s+/).filter(Boolean); e.classList.remove(...A.filter((c) => !Z.includes(c))); e.classList.add(...Z.filter((c) => !A.includes(c))); if (from[i][1] !== to[i][1]) e.setAttribute('style', to[i][1]); if (from[i][2] !== to[i][2]) e.hidden = to[i][2]; }); b.setAttribute('aria-expanded', open); };
      b.addEventListener('click', (e) => { e.preventDefault(); const open = b.getAttribute('aria-expanded') !== 'true'; if (open && b.dataset.psSingle !== undefined) $('[data-ps-single]').forEach((o) => o !== b && o.psSet?.(false)); b.psSet(open); }); continue;
    }
    const isOpen = () => getComputedStyle(p).display !== 'none' && p.offsetHeight > 2; let open = isOpen();
    const flip = () => { open = !open; b.setAttribute('aria-expanded', open); p.hidden = !open; p.style.cssText += open ? ';display:block;height:auto;max-height:none;opacity:1;visibility:visible' : ';display:none'; };
    b.setAttribute('aria-expanded', open); b.style.cursor = 'pointer';
    if (!/^(BUTTON|A)$/.test(b.tagName)) { b.tabIndex = 0; b.setAttribute('role', 'button'); b.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); flip(); } }); }
    b.addEventListener('click', (e) => { e.preventDefault(); flip(); });
  }
  for (const t of $('[data-ps-carousel]')) {
    const go = (n) => t.scrollBy({ left: n * t.clientWidth * 0.9, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
    for (const s of t.querySelectorAll('[data-ps-slide]')) s.style.scrollSnapAlign = 'start';
    t.tabIndex = 0; t.setAttribute('role', 'group'); t.setAttribute('aria-roledescription', 'carousel');
    const bar = d.createElement('div'); bar.style.cssText = 'display:flex;gap:10px;justify-content:center;margin-top:14px';
    for (const [n, sign, name] of [[-1, '\u2190', pt ? 'Anterior' : 'Previous'], [1, '\u2192', pt ? 'Seguinte' : 'Next']]) { const b = d.createElement('button'); b.type = 'button'; b.textContent = sign; b.setAttribute('aria-label', name); b.style.cssText = 'width:44px;height:44px;border:1px solid currentColor;border-radius:50%;background:none;color:inherit;font-size:18px;cursor:pointer'; b.onclick = () => go(n); bar.append(b); }
    t.after(bar);
  }
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  // Entrances: back to the state before, then in again when each element is reached
  if (!calm && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((l) => l.forEach((x) => { if (!x.isIntersecting) return; const e = x.target, r = JSON.parse(e.dataset.psIn); io.unobserve(e); e.classList.add(...r.c); for (const k in r.a) e.setAttribute(k, r.a[k]); }), { threshold: 0.08, rootMargin: '0px 0px -5% 0px' });
    for (const e of $('[data-ps-in]')) { const r = JSON.parse(e.dataset.psIn); e.classList.remove(...r.c); for (const k in r.a) e.removeAttribute(k); io.observe(e); }
  }
  // Progress bars, parallax, headers that change after scrolling
  const moved = $('[data-ps-scroll]').map((e) => [e, JSON.parse(e.dataset.psScroll)]), past = [d.documentElement, ...$('[data-ps-scrolled]')].filter((e) => e.dataset.psScrolled);
  if (moved.length || past.length) {
    let due = false; const draw = () => { due = false; const y = scrollY, max = Math.max(1, d.documentElement.scrollHeight - innerHeight); for (const [e, l] of moved) for (const r of l) if (!calm || r.whole) e.style.setProperty(r.p, r.pre + (r.whole ? Math.min(1, y / max) * r.whole + (r.base || 0) : y * r.slope + r.base).toFixed(4) + r.post); for (const e of past) for (const c of e.dataset.psScrolled.split(' ')) e.classList.toggle(c, y > 60); };
    addEventListener('scroll', () => { if (!due) { due = true; requestAnimationFrame(draw); } }, { passive: true }); draw();
  }
  if (!calm) for (const e of $('[data-ps-marquee]')) {
    const v = +e.dataset.psMarquee, gap = parseFloat(getComputedStyle(e).columnGap) || 0, half = (e.scrollWidth + gap) / 2; if (!v || half < 50) continue;
    const f = [{ transform: 'translateX(0)' }, { transform: `translateX(${-half}px)` }], run = e.animate(v < 0 ? f : f.reverse(), { duration: (half / Math.abs(v)) * 1000, iterations: Infinity });
    e.addEventListener('mouseenter', () => run.pause()); e.addEventListener('mouseleave', () => run.play());
  }
  for (const e of $('[data-ps-delay]')) {
    const k = 'ps-shown-' + location.pathname + e.dataset.psDelay, show = () => { e.removeAttribute('data-ps-hidden'); if (getComputedStyle(e).display === 'none') e.style.setProperty('display', 'block', 'important'); store.set(k, 1); };
    store.get(k) ? show() : setTimeout(show, e.dataset.psDelay * 1000);
  }
  const clocks = $('[data-ps-deadline]'), tick = () => { for (const e of clocks) { const s = Math.max(0, (Date.parse(e.dataset.psDeadline) - Date.now()) / 1000 | 0), z = (n) => String(n).padStart(2, '0'); e.textContent = `${s / 86400 | 0}d ${z(s % 86400 / 3600 | 0)}h ${z(s % 3600 / 60 | 0)}m ${z(s % 60)}s`; } };
  if (clocks.length) { tick(); setInterval(tick, 1000); }

  // Tracking. Nothing loads before consent unless the owner set consent to "not-required".
  for (const k of ['meta', 'gtm', 'ga4', 'googleAds', 'tiktok', 'clarity']) C[k] = C[k] || [];
  let live = false; const queue = [];
  const script = (src) => { const s = d.createElement('script'); s.async = true; s.src = src; d.head.append(s); };
  const cookie = (n) => (d.cookie.match('(?:^|; )' + n + '=([^;]*)') || [])[1];
  const GA = { PageView: 'page_view', Lead: 'generate_lead', Contact: 'contact', InitiateCheckout: 'begin_checkout', AddToCart: 'add_to_cart', CompleteRegistration: 'sign_up', ViewContent: 'view_item' };
  const TT = { PageView: 'Pageview', Lead: 'Lead', CompleteRegistration: 'CompleteRegistration' };
  function start() {
    if (live) return; live = true;
    window.dataLayer = window.dataLayer || [];
    if (C.gtm.length) dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' });
    for (const id of C.gtm) script('https://www.googletagmanager.com/gtm.js?id=' + id);
    const google = [...new Set([...C.ga4, ...C.googleAds.map((x) => x.id)])];
    if (google.length) { window.gtag = function () { dataLayer.push(arguments); }; gtag('js', new Date()); for (const id of google) gtag('config', id, { send_page_view: false }); script('https://www.googletagmanager.com/gtag/js?id=' + google[0]); }
    if (C.meta.length) {
      const f = window.fbq = function () { f.callMethod ? f.callMethod.apply(f, arguments) : f.queue.push(arguments); }; window._fbq = f; f.push = f; f.loaded = true; f.version = '2.0'; f.queue = [];
      script('https://connect.facebook.net/en_US/fbevents.js'); for (const id of C.meta) fbq('init', id);
      const click = new URLSearchParams(location.search).get('fbclid'); if (click && !cookie('_fbc')) d.cookie = `_fbc=fb.1.${Date.now()}.${click};path=/;max-age=7776000;SameSite=Lax`;
    }
    if (C.tiktok.length) {
      const t = window.ttq = window.ttq || []; window.TiktokAnalyticsObject = 'ttq'; t.methods = ['page', 'track', 'identify', 'instances', 'debug', 'on', 'off', 'once', 'ready', 'alias', 'group', 'enableCookie', 'disableCookie'];
      t.setAndDefer = (o, m) => { o[m] = function () { o.push([m].concat([].slice.call(arguments))); }; }; t.methods.forEach((m) => t.setAndDefer(t, m));
      const u = 'https://analytics.tiktok.com/i18n/pixel/events.js'; t._i = {}; t._t = {}; t._o = {}; for (const id of C.tiktok) { t._i[id] = []; t._i[id]._u = u; t._t[id] = +new Date(); t._o[id] = {}; script(`${u}?sdkid=${id}&lib=ttq`); }
    }
    for (const id of C.clarity) { window.clarity = window.clarity || function () { (window.clarity.q = window.clarity.q || []).push(arguments); }; script('https://www.clarity.ms/tag/' + id); }
    for (const [id, where] of [['ps-custom-head', d.head], ['ps-custom-body', d.body]]) { const t = d.getElementById(id); if (t) for (const n of [...t.content.childNodes]) { if (n.tagName === 'SCRIPT') { const s = d.createElement('script'); for (const a of n.attributes) s.setAttribute(a.name, a.value); s.textContent = n.textContent; where.append(s); } else where.append(n.cloneNode(true)); } }
    send('PageView'); queue.splice(0).forEach((a) => send(...a));
  }
  function send(name, data = {}, user = {}) {
    if (!live) { if (C.consent !== 'denied') queue.push([name, data, user]); return; }
    const id = (crypto.randomUUID?.() || Date.now() + '-' + Math.random().toString(36).slice(2)), p = data.value ? { value: +data.value, currency: data.currency } : {};
    if (window.fbq) fbq('track', name, p, { eventID: id });
    if (window.ttq && C.tiktok.length) name === 'PageView' ? ttq.page() : ttq.track(TT[name] || name, p, { event_id: id });
    if (window.gtag) { for (const g of C.ga4) gtag('event', GA[name] || name, { ...p, send_to: g, ...(name === 'PageView' ? { page_location: location.href } : {}) }); for (const a of C.googleAds) if (a.label && a.event === name) gtag('event', 'conversion', { ...p, send_to: `${a.id}/${a.label}`, transaction_id: id }); }
    if (C.gtm.length) dataLayer.push({ event: 'ps_' + name, event_id: id, ...p });
    if (C.serverEvents) fetch('/api/events', { method: 'POST', keepalive: true, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name, id, url: location.href.split('#')[0], ...p, fbp: cookie('_fbp'), fbc: cookie('_fbc'), ttp: cookie('_ttp'), ttclid: new URLSearchParams(location.search).get('ttclid') || undefined, user }) }).catch(() => {});
  }
  window.psTrack = send;
  if (C.hasTracking) {
    const choice = store.get('ps-consent');
    if (C.consent === 'not-required' || choice === 'yes') start(); else if (choice === 'no') { C.consent = 'denied'; } else {
      const b = d.createElement('div'); b.setAttribute('role', 'region'); b.setAttribute('aria-label', 'Cookies');
      b.style.cssText = 'position:fixed;z-index:2147483000;left:16px;right:16px;bottom:16px;max-width:560px;margin:auto;padding:18px 20px;background:#fff;color:#1B2A41;border:1px solid #8694a3;border-radius:10px;box-shadow:0 8px 30px #0003;font:15px/1.5 system-ui';
      const p = d.createElement('p'); p.style.margin = '0 0 14px'; p.textContent = pt ? 'Usamos cookies para medir visitas e anúncios. Aceitas?' : 'We use cookies to measure visits and ads. Do you accept?';
      if (/^(https?:|\/|[\w-]+\.html)/.test(C.privacyUrl || '')) { const a = d.createElement('a'); a.href = C.privacyUrl; a.textContent = pt ? 'Privacidade' : 'Privacy'; a.style.cssText = 'color:inherit;margin-left:6px'; p.append(a); }
      b.append(p); for (const [t, v] of [[pt ? 'Aceitar' : 'Accept', 'yes'], [pt ? 'Recusar' : 'Decline', 'no']]) { const x = d.createElement('button'); x.textContent = t; x.style.cssText = 'margin-right:10px;padding:10px 18px;border:1px solid #1B2A41;border-radius:8px;background:#fff;color:#1B2A41;font:inherit;font-weight:600;cursor:pointer'; x.onclick = () => { store.set('ps-consent', v); b.remove(); if (v === 'yes') start(); else { C.consent = 'denied'; queue.length = 0; } }; b.append(x); }
      d.body.append(b);
    }
  }
  const info = (e) => ({ value: e.dataset.psValue, currency: e.dataset.psCurrency });
  d.addEventListener('click', (ev) => { const e = ev.target.closest('[data-ps-event]'); if (e && e.tagName !== 'FORM') send(e.dataset.psEvent, info(e)); });

  // Forms
  for (const f of $('form[data-ps-form]')) f.addEventListener('submit', async (ev) => {
    const mode = f.dataset.psForm, v = Object.fromEntries(new FormData(f)), go = f.dataset.psRedirect, val = (re) => Object.entries(v).find(([k]) => re.test(k))?.[1];
    ev.preventDefault();
    const say = (t, bad) => { let m = f.querySelector('[data-ps-msg]'); if (!m) { m = d.createElement('p'); m.dataset.psMsg = ''; m.setAttribute('role', 'status'); f.append(m); } m.textContent = t; m.style.color = bad ? '#B91C1C' : '#15803D'; };
    const ok = () => { send(f.dataset.psEvent || 'Lead', info(f), { email: val(/mail/i), phone: val(/phone|tel|whats|cel/i) }); if (go) setTimeout(() => { location.href = go; }, 350); else { f.reset(); say(pt ? 'Recebido. Obrigado!' : 'Received. Thank you!'); } };
    if (mode === 'whatsapp') { window.open(`https://wa.me/${f.dataset.psTarget}?text=${encodeURIComponent(Object.entries(v).map(([k, x]) => `${k}: ${x}`).join('\n'))}`, '_blank', 'noopener'); return ok(); }
    if (mode !== 'webhook' && mode !== 'netlify') return say(pt ? 'Este formulário ainda não está ligado.' : 'This form is not connected yet.', true);
    try {
      const r = mode === 'netlify' ? await fetch(location.pathname, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ 'form-name': f.getAttribute('name'), ...v }) }) : await fetch(f.dataset.psTarget, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(v) });
      if (!r.ok) throw 0; ok();
    } catch { say(pt ? 'Não foi possível enviar. Tenta outra vez.' : 'Could not send. Please try again.', true); }
  });
})();
