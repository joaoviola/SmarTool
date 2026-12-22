// Full import copies text, images and brand, so the site itself has to say yes.
// The site's owner does this ONCE. After that, anyone pastes a link and nothing else is asked.
//   /.well-known/page-studio.txt      allow-all                 every page of the site
//                                     allow-all /afiliados/     only pages under that path (one rule per line)
//   <meta name="page-studio" content="allow-all">               only the page that carries it
//   DNS TXT at _page-studio.<host>    allow-all                 every page of the site
// Instead of allow-all, a private code (permissionCode) limits the permission to one account.
import { createHmac } from 'node:crypto';
import { resolveTxt } from 'node:dns/promises';
import { safeFetch, assertPublicUrl } from './safe-url.js';

/** Optional: for owners who prefer to authorise a single account. Keep `secret` on the server. */
export const permissionCode = (secret, accountId, host) =>
  'ps-' + createHmac('sha256', secret).update(`${accountId}|${host.toLowerCase()}`).digest('hex').slice(0, 32);

function ruleAllows(line, path, code) {
  const [word, scope = '/'] = line.trim().split(/\s+/);
  if (word !== 'allow-all' && !(code && word === code)) return false;
  const dir = scope.replace(/\/+$/, '');
  return scope.startsWith('/') && (path === dir || path.startsWith(dir + '/'));
}

/** Automatic and silent: call it as soon as a link is pasted. */
export async function verifyPermission(pageUrl, code, opts = {}) {
  const url = await assertPublicUrl(pageUrl, opts), yes = (text) => text.split(/\r?\n/).some((l) => ruleAllows(l, url.pathname, code));
  const tries = {
    file: async () => {
      const r = await safeFetch(new URL('/.well-known/page-studio.txt', url), { ...opts, maxBytes: 8192 });
      return new URL(r.url).host === url.host && !/html/.test(r.type) && yes(r.body.toString());
    },
    meta: async () => {
      const r = await safeFetch(url, { ...opts, maxBytes: 5e6 });
      if (new URL(r.url).host !== url.host) return false;
      const head = r.body.toString().split(/<body[\s>]/i)[0];
      return (head.match(/<meta\b[^>]*>/gi) || []).some((t) => /name=["']?page-studio["'\s>]/i.test(t) && yes((t.match(/content=["']?([\w-]+)/i) || [])[1] || ''));
    },
    dns: async () => (await (opts.resolveTxt || resolveTxt)('_page-studio.' + url.hostname)).some((r) => yes(r.join(''))),
  };
  for (const [method, run] of Object.entries(tries)) {
    try { if (await run()) return { ok: true, method, host: url.host, at: new Date().toISOString() }; } catch { /* next method */ }
  }
  return { ok: false, host: url.host };
}
