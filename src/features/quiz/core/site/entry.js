// The published page: <div id="quiz"></div> + <script type="application/json" id="quiz-data">
import { mountQuiz } from './runtime.js';
import { createPixels } from './pixels.js';
import { parseVideo } from '../shared/video.js';

export function createSender(url, { wait = 1500 } = {}) {
  let queue = [], timer;
  function flush(leaving) {
    clearTimeout(timer); timer = null;
    if (!queue.length) return;
    const events = queue.splice(0, 50), body = JSON.stringify({ events });
    // text/plain keeps the request simple, so it also works from another domain and while the page closes.
    if (leaving && navigator.sendBeacon?.(url, new Blob([body], { type: 'text/plain' }))) return;
    fetch(url, { method: 'POST', body, keepalive: body.length < 60_000, headers: { 'content-type': 'text/plain' } }).then((r) => { if (r.status >= 500) throw 0; }).catch(() => { if (queue.length < 200) queue.unshift(...events); timer ??= setTimeout(flush, 8000); });
  }
  addEventListener('pagehide', () => flush(true));
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(true); });
  return (e) => { queue.push(e); if (e.type === 'lead' || e.type === 'click') flush(true); else timer ??= setTimeout(flush, wait); };
}

export function boot(root = document.getElementById('quiz'), data = JSON.parse(document.getElementById('quiz-data').textContent)) {
  const { funnel, collectUrl, eventsUrl, ownHosts = [] } = data;
  const pixels = createPixels(funnel, { server: eventsUrl ? (name, d, id) => fetch(eventsUrl, { method: 'POST', keepalive: true, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name, id, url: location.origin + location.pathname, ...d, fbp: cookie('_fbp'), fbc: cookie('_fbc'), ttp: cookie('_ttp') }) }).catch(() => {}) : null });
  return mountQuiz(root, funnel, { mode: 'live', pixels, onEvent: collectUrl ? createSender(collectUrl) : null, resolveVideo: (s) => parseVideo(s, { ownHosts }) });
}
const cookie = (n) => document.cookie.match(new RegExp('(?:^|; )' + n + '=([^;]*)'))?.[1];
if (typeof document !== 'undefined' && document.getElementById('quiz-data')) boot();
