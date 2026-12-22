// Server side of the Conversions APIs. Access tokens live only in environment variables:
//   META_CAPI_TOKEN_<pixel id>       one per Meta pixel, as many as needed
//   META_API_VERSION (optional), META_TEST_EVENT_CODE (testing only)
//   TIKTOK_ACCESS_TOKEN_<pixel id>   one per TikTok pixel
//   TIKTOK_TEST_EVENT_CODE (testing only)
import { createHash } from 'node:crypto';
const sha = (s) => createHash('sha256').update(s).digest('hex');
const str = (v, n = 500) => (typeof v === 'string' && v.length <= n ? v : undefined);
const drop = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined));
// Purchase is missing on purpose: a visitor's browser can be made to send anything, so sales
// must come from the payment provider's confirmed webhook.
const EVENTS = new Set(['PageView', 'ViewContent', 'Lead', 'Contact', 'CompleteRegistration', 'InitiateCheckout', 'AddToCart', 'Schedule', 'Subscribe']);

export async function handleEvent({ body, origin, host, ip, userAgent }, env = process.env, send = fetch) {
  let from; try { from = new URL(origin).host; } catch { return { status: 403, json: { error: 'origin' } }; }
  if (from !== host) return { status: 403, json: { error: 'origin' } };
  if (!body || !EVENTS.has(body.name) || !/^[\w-]{8,64}$/.test(body.id || '')) return { status: 400, json: { error: 'event' } };
  let url; try { url = new URL(body.url); if (url.host !== host) throw 0; } catch { return { status: 400, json: { error: 'url' } }; }
  const email = str(body.user?.email, 200)?.trim().toLowerCase(), digits = str(body.user?.phone, 40)?.replace(/\D/g, '').replace(/^00/, '');
  const em = email?.includes('@') ? sha(email) : undefined, hasPhone = digits?.length >= 9;
  const money = Number(body.value) > 0 && /^[A-Z]{3}$/.test(body.currency || '') ? { value: Number(body.value), currency: body.currency } : {};
  const time = Math.floor(Date.now() / 1000), jobs = {};
  const tokens = (name) => Object.entries(env).map(([k, v]) => [k.match(new RegExp(`^${name}_([A-Z0-9]{8,30})$`))?.[1], v]).filter(([id, v]) => id && v);
  for (const [pixel, token] of tokens('META_CAPI_TOKEN')) jobs['meta:' + pixel] = send(`https://graph.facebook.com/${env.META_API_VERSION || 'v26.0'}/${pixel}/events`, post({
    data: [drop({ event_name: body.name, event_time: time, event_id: body.id, action_source: 'website', event_source_url: url.href, custom_data: money.value ? money : undefined,
      user_data: drop({ client_ip_address: ip || undefined, client_user_agent: userAgent || undefined, fbp: str(body.fbp, 100), fbc: str(body.fbc, 600), em: em && [em], ph: hasPhone ? [sha(digits)] : undefined }) })],
    access_token: token, ...(env.META_TEST_EVENT_CODE ? { test_event_code: env.META_TEST_EVENT_CODE } : {}) })).then((r) => r.ok, () => false);
  for (const [pixel, token] of tokens('TIKTOK_ACCESS_TOKEN')) jobs['tiktok:' + pixel] = send('https://business-api.tiktok.com/open_api/v1.3/event/track/', post({
    event_source: 'web', event_source_id: pixel, ...(env.TIKTOK_TEST_EVENT_CODE ? { test_event_code: env.TIKTOK_TEST_EVENT_CODE } : {}),
    data: [{ event: body.name === 'PageView' ? 'Pageview' : body.name, event_time: time, event_id: body.id, user: drop({ ip: ip || undefined, user_agent: userAgent || undefined, ttp: str(body.ttp, 100), ttclid: str(body.ttclid, 600), email: em, phone: hasPhone ? sha('+' + digits) : undefined }), properties: money, page: { url: url.href } }],
  }, { 'Access-Token': token })).then(async (r) => r.ok && (await r.json()).code === 0).catch(() => false);
  const result = Object.fromEntries(await Promise.all(Object.entries(jobs).map(async ([k, p]) => [k, await p])));
  return { status: Object.values(result).includes(false) ? 502 : 200, json: result };
}
const post = (b, headers = {}) => ({ method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(b), signal: AbortSignal.timeout(8000) });
