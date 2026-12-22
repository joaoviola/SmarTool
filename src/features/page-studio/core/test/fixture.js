// An invented sales page full of things that usually break when a page is saved.
import { createServer } from 'node:http';
import { deflateSync, crc32 } from 'node:zlib';
export function png(w, h, [r, g, b]) {
  const raw = Buffer.alloc((w * 3 + 1) * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) raw.set([r, g, b], y * (w * 3 + 1) + 1 + x * 3);
  const chunk = (t, d) => { const b2 = Buffer.concat([Buffer.from(t), d]), o = Buffer.alloc(8 + d.length + 4); o.writeUInt32BE(d.length); b2.copy(o, 4); o.writeUInt32BE(crc32(b2), 8 + d.length); return o; };
  const ih = Buffer.alloc(13); ih.writeUInt32BE(w); ih.writeUInt32BE(h, 4); ih.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ih), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
const html = (code) => `<!doctype html><html lang="pt"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Curso Horta em Casa</title><meta name="page-studio" content="${code}"><meta name="description" content="Aprende a plantar">
<link rel="stylesheet" href="/css/main.css"><link rel="icon" href="/img/icon.png"><style id="injected"></style>
<script>!function(){window.fbq=function(){}}();fbq('init','123456789012345');fbq('track','PageView');</script><noscript><img src="https://www.facebook.com/tr?id=123456789012345"></noscript></head><body>
<header class="hero"><h1>Planta a tua <b>horta</b> em 30 dias</h1><p>Mesmo num apartamento pequeno.</p></header>
<section><h2>Vê a aula</h2><iframe id="yt" width="640" height="360" src="https://www.youtube.com/embed/abcdefghijk"></iframe><div id="vid_999" class="smartplayer" style="width:600px;height:338px"><video id="blobv" style="width:100%;height:100%"></video></div></section>
<section id="late" style="display:none"><a class="btn" href="https://pay.example.com/checkout/1" onclick="fbq('track','InitiateCheckout')">Comprar agora</a></section>
<section class="inject"><h2>Módulos</h2><div class="cards"><div><img data-src="/img/one.png" src="data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==" alt="Um"><h3>Solo</h3></div><div><img loading="lazy" src="/img/two.png?w=1" srcset="/img/two.png?w=1 1x, /img/two-big.png 2x" alt="Dois"><h3>Água</h3></div></div></section>
<div style="height:2500px;background:#eee"></div><section data-aos="fade-up" style="opacity:0"><h2>Garantia de 7 dias</h2><picture><source media="(max-width:600px)" srcset="/img/mobile.png"><img src="/img/wide.png" alt="Larga"></picture></section>
<div class="swiper"><div class="swiper-wrapper" style="display:flex;transform:translate3d(-400px,0,0)"><div class="swiper-slide swiper-slide-duplicate" style="width:400px;flex:none">Clone</div><div class="swiper-slide" style="width:400px;flex:none">Slide A</div><div class="swiper-slide" style="width:400px;flex:none">Slide B</div><div class="swiper-slide" style="width:400px;flex:none">Slide C</div><div class="swiper-slide" style="width:400px;flex:none">Slide D</div></div><div class="swiper-pagination"></div></div><section id="fx" class="rise"><h2>Colheita</h2></section><div id="prog" style="position:fixed;top:0;left:0;width:100%;height:3px;background:red"></div><section><div class="hq"><button aria-expanded="false" aria-controls="h1">Quanto tempo?</button><div id="h1" hidden>Trinta dias certos.</div><button aria-expanded="false" aria-controls="h2">Que espaço?</button><div id="h2" hidden>Um metro quadrado.</div></div></section><section class="faq"><div class="faq-item"><div class="faq-question">Preciso de jardim?</div><div class="faq-answer" style="display:none">Não, basta uma varanda.</div></div></section>
<form action="https://crm.example.com/send" method="post"><input type="hidden" name="list" value="77"><input name="email" type="email"><button>Enviar</button></form>
<a class="btn" href="https://pay.example.com/checkout/1">Quero a minha vaga</a><footer>Horta em Casa</footer>
<style>.anim .rise>*{opacity:0}.anim .rise[data-in]>*{animation:rise .5s both}@keyframes rise{from{opacity:0;translate:0 40px}to{opacity:1;translate:0 0}}</style><script>document.documentElement.classList.add('anim');new IntersectionObserver(x=>x[0].isIntersecting&&x[0].target.setAttribute('data-in','')).observe(document.getElementById('fx'));
addEventListener('scroll',()=>{document.getElementById('prog').style.transform='scaleX('+scrollY/(document.documentElement.scrollHeight-innerHeight)+')';document.body.style.setProperty('--sy',scrollY+'px');document.querySelector('.hero').classList.toggle('past',scrollY>80)});
document.querySelectorAll('.hq button').forEach(b=>b.onclick=()=>{const o=b.getAttribute('aria-expanded')==='true';document.querySelectorAll('.hq button').forEach(c=>{c.setAttribute('aria-expanded','false');document.getElementById(c.getAttribute('aria-controls')).hidden=true});if(!o){b.setAttribute('aria-expanded','true');document.getElementById(b.getAttribute('aria-controls')).hidden=false}});
document.getElementById('injected').sheet.insertRule('.inject{background:rgb(1,99,50);color:#fff}');
document.querySelectorAll('[data-aos]').forEach(e=>new IntersectionObserver(x=>x[0].isIntersecting&&(e.style.opacity=1)).observe(e));
document.querySelectorAll('[data-src]').forEach(e=>new IntersectionObserver(x=>x[0].isIntersecting&&(e.src=e.dataset.src)).observe(e));
document.getElementById('blobv').src=URL.createObjectURL(new MediaSource());</script></body></html>`;
export async function startFixture() {
  const state = { code: 'none', extra: '' };
  const files = { '/css/main.css': ['text/css', '@import "base.css";.hero{background:#114433 url(../img/hero.png) center/cover;color:#fff;padding:90px}.btn{display:inline-block;background:#E2571B;color:#fff;padding:20px}.cards{display:grid;grid-template-columns:1fr 1fr;gap:20px}.cards img{width:100%}'], '/css/base.css': ['text/css', 'body{margin:0;font-family:sans-serif}section,form{padding:40px}h1{font-size:52px}'] };
  for (const [n, c] of [['icon', [1, 2, 3]], ['hero', [20, 90, 60]], ['one', [200, 80, 40]], ['two', [40, 80, 200]], ['two-big', [40, 80, 201]], ['mobile', [9, 9, 9]], ['wide', [120, 20, 120]]]) files[`/img/${n}.png`] = ['image/png', png(300, 160, c)];
  const server = createServer((q, r) => {
    const p = q.url.split('?')[0];
    if (p === '/') { r.setHeader('content-type', 'text/html; charset=utf-8'); return r.end(html(state.code).replace('</body>', state.extra + '</body>')); }
    if (p === '/.well-known/page-studio.txt' && state.rule) { r.setHeader('content-type', 'text/plain'); return r.end(state.rule); }
    const f = files[p]; if (!f) { r.statusCode = 404; return r.end('x'); } r.setHeader('content-type', f[0]); r.end(f[1]);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const host = `127.0.0.1:${server.address().port}`; return { url: `http://${host}/`, host, state, files, html, close: () => { server.closeAllConnections(); server.close(); } };
}
