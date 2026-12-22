// The importer makes the server open addresses typed by users. Without this guard, someone could
// point it at the server's own network or cloud metadata (SSRF).
import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';

function privateV4(ip) {
  const [a, b] = ip.split('.').map(Number);
  return a === 0 || a === 10 || a === 127 || a >= 224 || (a === 100 && b >= 64 && b < 128) || (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b < 32) || (a === 192 && (b === 168 || b === 0)) || (a === 198 && (b === 18 || b === 19));
}
export function isPrivateAddress(ip) {
  if (isIP(ip) === 4) return privateV4(ip);
  const v6 = ip.toLowerCase();
  // Only global unicast (2000::/3) is public; tunnelled and mapped forms are refused too.
  return !/^[23]/.test(v6) || v6.startsWith('2002:') || v6.startsWith('2001:0:') || v6.startsWith('2001::') || v6.startsWith('64:ff9b:');
}
export class ImportError extends Error { constructor(code, detail = '') { super(`${code}${detail ? ': ' + detail : ''}`); this.code = code; } }

/** Returns a URL or throws. allowHosts is for automated tests only. */
export async function assertPublicUrl(input, { allowHosts = [] } = {}) {
  let url;
  try { url = new URL(input); } catch { throw new ImportError('invalid-url'); }
  if (!/^https?:$/.test(url.protocol) || url.username || url.password) throw new ImportError('invalid-url');
  if (allowHosts.includes(url.host)) return url;
  if (url.port && !['80', '443'].includes(url.port)) throw new ImportError('blocked-address');
  const host = url.hostname.replace(/^\[|\]$/g, '');
  let found;
  try { found = isIP(host) ? [{ address: host }] : await lookup(host, { all: true }); } catch { throw new ImportError('host-not-found'); }
  if (!found.length || found.some((a) => isPrivateAddress(a.address))) throw new ImportError('blocked-address');
  return url;
}

/** fetch that checks every redirect hop and caps the size. */
export async function safeFetch(input, { allowHosts, maxBytes = 25e6, timeout = 20000, headers } = {}) {
  let target = String(input);
  for (let hop = 0; hop < 6; hop++) {
    const url = await assertPublicUrl(target, { allowHosts });
    const res = await fetch(url, { redirect: 'manual', headers, signal: AbortSignal.timeout(timeout) });
    if (res.status >= 300 && res.status < 400 && res.headers.get('location')) { target = new URL(res.headers.get('location'), url).href; continue; }
    if (!res.ok) throw new ImportError('http-' + res.status);
    const chunks = []; let size = 0;
    for await (const c of res.body || []) { size += c.length; if (size > maxBytes) throw new ImportError('too-large'); chunks.push(c); }
    return { url: url.href, type: (res.headers.get('content-type') || '').split(';')[0].trim(), body: Buffer.concat(chunks) };
  }
  throw new ImportError('too-many-redirects');
}
