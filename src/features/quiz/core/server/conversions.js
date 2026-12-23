// Conversions APIs of Meta and TikTok, called from the server after the visitor accepted cookies.
// Tokens come from getToken(funnelId, channel, pixelId). They are never part of a quiz and never reach a browser.
import { createHash, createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { validTrackingId } from "../shared/schema.js";

const sha = (s) => createHash("sha256").update(s).digest("hex"),
  drop = (o) =>
    Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== ""));
const post = (body, headers = {}) => ({
  method: "POST",
  headers: { "content-type": "application/json", ...headers },
  body: JSON.stringify(body),
  signal: AbortSignal.timeout(8000),
});
const metaUrl = (id, env) =>
    `https://graph.facebook.com/${env.META_API_VERSION || "v26.0"}/${id}/events`,
  TIKTOK = "https://business-api.tiktok.com/open_api/v1.3/event/track/";

// Events the owner chose in this quiz, with the value they typed. The browser cannot add others or change the value.
export function allowedEvents(funnel) {
  const m = new Map([["PageView", {}]]);
  for (const b of funnel.steps.flatMap((s) => s.blocks))
    if (b.type === "button" && b.props.event) m.set(b.props.event, {});
  for (const e of funnel.settings.events || [])
    m.set(
      e.event,
      Number(e.value) > 0
        ? { value: Number(e.value), currency: /^[A-Z]{3}$/.test(e.currency) ? e.currency : "USD" }
        : {},
    );
  return m;
}

// Hashed e-mail and phone, only when the owner turned "matchContacts" on.
export function hashedContact(funnel, fields = {}) {
  if (!funnel.settings.matchContacts) return {};
  const kinds = funnel.steps
      .flatMap((s) => s.blocks)
      .filter((b) => b.type === "form")
      .flatMap((b) => b.props.fields),
    pick = (kind) => fields[kinds.find((f) => f.kind === kind && fields[f.name])?.name];
  const email = String(pick("email") || "")
      .trim()
      .toLowerCase(),
    phone = String(pick("phone") || "")
      .replace(/\D/g, "")
      .replace(/^00/, "");
  return {
    email: email.includes("@") ? sha(email) : undefined,
    phone: phone.length >= 9 ? phone : undefined,
  };
}

// hit: { name, eventId, at, url, fbp, fbc, ttp, ttclid }, person: { ip, userAgent, vid, fields }
export async function sendConversion({
  funnel,
  order,
  hit,
  person,
  getToken,
  env = process.env,
  send = fetch,
  testCode,
  only,
}) {
  let value = allowedEvents(funnel).get(hit.name);
  if (!value) return [];
  if (
    order &&
    !value.value &&
    (funnel.settings.events || []).some((r) => r.when === "order" && r.event === hit.name)
  )
    value = {
      value: order.total,
      currency: /^[A-Z]{3}$/.test(funnel.shop?.iso) ? funnel.shop.iso : "USD",
    };
  const contact = hashedContact(funnel, person.fields),
    time = Math.floor(hit.at / 1000),
    jobs = [];
  const each = (channel, fn) => {
    for (const { id } of funnel.settings.tracking[channel] || [])
      if (validTrackingId(channel, id) && (!only || only === `${channel}:${id}`))
        jobs.push(
          getToken(funnel.id, channel, id)
            .then(async (token) => (token ? { channel, id, ...(await fn(id, token)) } : null))
            .catch((e) => ({
              channel,
              id,
              ok: false,
              message: e.name === "TimeoutError" ? "timeout" : "network",
            })),
        );
  };
  each("meta", async (id, token) => {
    const r = await send(
      metaUrl(id, env),
      post({
        access_token: token,
        ...(testCode ? { test_event_code: testCode } : {}),
        data: [
          drop({
            event_name: hit.name,
            event_time: time,
            event_id: hit.eventId,
            action_source: "website",
            event_source_url: hit.url,
            custom_data: value.value ? value : undefined,
            user_data: drop({
              client_ip_address: person.ip,
              client_user_agent: person.userAgent,
              fbp: hit.fbp,
              fbc: hit.fbc,
              external_id: person.vid ? sha(person.vid) : undefined,
              em: contact.email && [contact.email],
              ph: contact.phone && [sha(contact.phone)],
            }),
          }),
        ],
      }),
    );
    const j = await r.json().catch(() => ({}));
    return {
      ok: r.ok,
      message: r.ok
        ? ""
        : String(j.error?.message || r.status)
            .replaceAll(token, "•")
            .slice(0, 300),
    };
  });
  each("tiktok", async (id, token) => {
    const r = await send(
      TIKTOK,
      post(
        {
          event_source: "web",
          event_source_id: id,
          ...(testCode ? { test_event_code: testCode } : {}),
          data: [
            {
              event: hit.name === "PageView" ? "Pageview" : hit.name,
              event_time: time,
              event_id: hit.eventId,
              page: { url: hit.url },
              properties: value.value ? value : {},
              user: drop({
                ip: person.ip,
                user_agent: person.userAgent,
                ttp: hit.ttp,
                ttclid: hit.ttclid,
                external_id: person.vid ? sha(person.vid) : undefined,
                email: contact.email,
                phone: contact.phone && sha("+" + contact.phone),
              }),
            },
          ],
        },
        { "Access-Token": token },
      ),
    );
    const j = await r.json().catch(() => ({})),
      ok = r.ok && j.code === 0;
    return {
      ok,
      message: ok
        ? ""
        : String(j.message || r.status)
            .replaceAll(token, "•")
            .slice(0, 300),
    };
  });
  return (await Promise.all(jobs)).filter(Boolean);
}

// The "send a test event" button. testCode comes from the platform's test page and is not stored.
export const sendTest = ({ funnel, channel, id, testCode, person, url, ...rest }) =>
  sendConversion({
    funnel,
    only: `${channel}:${id}`,
    testCode,
    person,
    hit: {
      name: "PageView",
      eventId: "test" + randomBytes(8).toString("hex"),
      at: Date.now(),
      url,
    },
    ...rest,
  }).then((l) => l[0] || { ok: false, message: "no-token" });

// Tokens at rest. key: 32 bytes in base64, from an environment variable, not from the database.
export function seal(text, key) {
  const iv = randomBytes(12),
    c = createCipheriv("aes-256-gcm", Buffer.from(key, "base64"), iv),
    d = Buffer.concat([c.update(text, "utf8"), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), d]).toString("base64");
}
export function open(box, key) {
  const b = Buffer.from(box, "base64"),
    d = createDecipheriv("aes-256-gcm", Buffer.from(key, "base64"), b.subarray(0, 12));
  d.setAuthTag(b.subarray(12, 28));
  return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString("utf8");
}
