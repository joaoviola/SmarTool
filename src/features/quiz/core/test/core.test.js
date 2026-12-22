import test from "node:test";
import assert from "node:assert/strict";
import {
  newState,
  computeVars,
  resolveNext,
  goTo,
  goBack,
  calculate,
  testRule,
  interpolate,
  problems,
  buildUrl,
} from "../shared/engine.js";
import { applyMark, marksAt, stripMarks } from "../shared/format.js";
import { cartOf, linePrice, findCoupon, makeOrder, shopWords } from "../shared/shop.js";
import { orderDoc, orderPdfData, orderText, customerLink } from "../shared/document.js";
import { makePdf } from "../shared/pdf.js";
import { socialUrl } from "../shared/social.js";
import {
  newFunnel,
  newStep,
  newBlock,
  preflight,
  CATALOG,
  migrate,
  variables,
} from "../shared/schema.js";
import {
  edges,
  progress,
  removeStep,
  duplicateStep,
  reachable,
  autoLayout,
  setTarget,
  ports,
} from "../shared/flow.js";
import {
  summarize,
  leadsFrom,
  toCsv,
  sessionsFrom,
  withFollowUp,
  ordersFrom,
  ordersCsv,
} from "../shared/analytics.js";
import { translator, pickLanguage, DICTIONARIES } from "../shared/i18n.js";
import { fromTemplate, TEMPLATES, sampleEvents } from "../shared/templates.js";
import { parseVideo } from "../shared/video.js";
import { buildPage, publicFunnel } from "../shared/publish.js";
import { randomBytes } from "node:crypto";
import { sendTest, seal, open } from "../server/conversions.js";
import { ART_GROUPS, artSvg, isArt } from "../shared/art.js";
import {
  createCollector,
  memoryStore,
  cleanEvent,
  assertPublic,
  isPrivate,
} from "../server/collect.js";

const t = translator("pt");
const answer = (f, s, stepIndex, optionIndex) => {
  const b = f.steps[stepIndex].blocks.find((x) => x.type === "choice");
  const id = b.props.options[optionIndex].id;
  return {
    s: { ...s, answers: { ...s.answers, [b.id]: b.props.multiple ? [id] : id } },
    at: { blockId: b.id, optionId: id },
  };
};

test("formulas: order, functions and no code execution", () => {
  assert.equal(calculate("2 + 3 * 4"), 14);
  assert.equal(
    calculate("round(weight / (height ^ 2), 1)", { weight: "70", height: "1,75" }),
    22.9,
  );
  assert.equal(calculate("if(score >= 20, 100, 0)", { score: 20 }), 100);
  assert.equal(calculate("-(2 - 5)"), 3);
  assert.equal(calculate("10 / 0"), 0);
  for (const bad of ["process.exit()", "constructor(1)", "2 +", "a b", "alert`1`", "__proto__()"])
    assert.throws(() => calculate(bad));
});

test("rules compare numbers as numbers and texts without case", () => {
  assert.ok(
    testRule({ match: "all", when: [{ var: "score", op: "gt", value: "9" }] }, { score: 10 }),
  );
  assert.ok(
    testRule(
      {
        match: "any",
        when: [
          { var: "a", op: "eq", value: "x" },
          { var: "b", op: "contains", value: "LUA" },
        ],
      },
      { b: "Luanda" },
    ),
  );
  assert.ok(
    !testRule({ match: "all", when: [{ var: "score", op: "gte", value: "" }] }, { score: 5 }),
  );
  assert.ok(testRule(null, {}));
});

test("fallback words and unknown variables", () => {
  assert.equal(interpolate("Hi {{name|friend}}{{nothing}}!", { name: "" }), "Hi friend!");
  assert.equal(interpolate("{{constructor}}", {}), "");
});

test("every template is complete, reachable and has no dead end", () => {
  for (const lang of ["pt", "en"])
    for (const { id } of TEMPLATES) {
      const f = fromTemplate(id, translator(lang));
      assert.equal(reachable(f).size, f.steps.length, id);
      const errors = preflight(f).filter(
        (x) =>
          x.level === "error" &&
          !["bad-link", "media-missing", "social-link", "shop-phone"].includes(x.code),
      );
      assert.deepEqual(errors, [], id); // numbers and links are for the user to fill in
    }
});

test("answers branch, and an abandoned branch leaves no points", () => {
  const f = fromTemplate("diagnosis", t);
  let s = goTo(newState(f), f.steps[1].id);
  let r = answer(f, s, 1, 3);
  assert.equal(resolveNext(f, r.s, r.at).id, f.steps[2].id);
  r = answer(f, s, 1, 0);
  assert.equal(resolveNext(f, r.s, r.at).id, f.steps[3].id);
  s = goTo(r.s, f.steps[3].id);
  r = answer(f, s, 3, 1);
  s = r.s;
  assert.equal(computeVars(f, s).score, 20);
  assert.equal(computeVars(f, s).profile, f.profiles[1].name);
  assert.equal(computeVars(f, goBack(s)).score, 0);
});

test("order of destinations: button, answer, rule, default, next in list", () => {
  const f = newFunnel(t, "x"),
    step = (id) => ({ type: "step", id });
  f.steps.push(
    ...["a", "b", "c", "d"].map((n) =>
      Object.assign(newStep(t, n, [newBlock("button", t)]), { id: n }),
    ),
  );
  const first = f.steps[0],
    q = newBlock("choice", t),
    button = first.blocks[1];
  first.blocks.unshift(q);
  const s = { ...newState(f), answers: { [q.id]: q.props.options[0].id } },
    go = () => resolveNext(f, s, { blockId: button.id }).id;
  assert.equal(go(), "a");
  first.next = step("b");
  assert.equal(go(), "b");
  first.routes = [
    { id: "r", rule: { when: [{ var: "score", op: "eq", value: "0" }] }, target: step("c") },
  ];
  assert.equal(go(), "c");
  q.props.options[0].target = step("d");
  assert.equal(go(), "d");
  button.props.target = step("a");
  assert.equal(go(), "a");
  removeStep(f, "a");
  assert.equal(button.props.target, null);
  assert.equal(go(), "d");
});

test("progress grows on every path, ends at 1 and survives loops", () => {
  const f = fromTemplate("diagnosis", t);
  for (const path of [
    [0, 1, 2, 3, 4, 5, 6, 7],
    [0, 1, 3, 4, 5, 6, 7],
  ]) {
    let s = newState(f),
      last = 0;
    for (const i of path) {
      s = goTo(s, f.steps[i].id);
      const p = progress(f, s);
      assert.ok(p > last && p <= 1);
      last = p;
    }
    assert.equal(last, 1);
  }
  setTarget(f, f.steps[6].id, "next", { type: "step", id: f.steps[1].id });
  assert.ok(progress(f, newState(f)) < 1);
  autoLayout(f);
  assert.ok(f.steps.every((x) => Number.isFinite(x.x) && Number.isFinite(x.y)));
});

test("map: ports, copy with new ids, last step stays", () => {
  const f = fromTemplate("recommend", t),
    copy = duplicateStep(f, f.steps[0].id),
    ids = f.steps.flatMap((s) => [
      s.id,
      ...s.blocks.map((b) => b.id),
      ...s.blocks.flatMap((b) => (b.type === "choice" ? b.props.options.map((o) => o.id) : [])),
    ]);
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(ports(copy).length, 3);
  assert.ok(edges(f).length > 4);
  const one = newFunnel(t, "x");
  assert.equal(removeStep(one, one.steps[0].id), false);
});

test("required answers and form checks", () => {
  const f = fromTemplate("diagnosis", t);
  let s = goTo(newState(f), f.steps[6].id);
  assert.deepEqual(
    problems(f, s).map((p) => p.code),
    ["required", "required", "consent"],
  );
  s = { ...s, fields: { name: "Ana", phone: "12", consent: true } };
  assert.deepEqual(
    problems(f, s).map((p) => p.code),
    ["phone"],
  );
  s.fields.phone = "+244 923 000 000";
  assert.deepEqual(problems(f, s), []);
});

test("links: dangerous ones refused, campaign kept, contact only where asked", () => {
  assert.equal(buildUrl({ type: "url", url: "javascript:alert(1)" }, {}), null);
  assert.equal(buildUrl({ type: "url", url: "data:text/html,x" }, {}), null);
  assert.equal(
    buildUrl(
      { type: "url", url: "pay.example.com/x?a=1", sidParam: "sck" },
      { email: "a@b.co" },
      { sid: "s1", pass: { utm_source: "fb" } },
    ),
    "https://pay.example.com/x?a=1&utm_source=fb&sck=s1",
  );
  assert.equal(
    buildUrl(
      { type: "whatsapp", phone: "+244 923 000 000", message: "Olá {{name}} & cia" },
      { name: "Zé" },
    ),
    "https://wa.me/244923000000?text=Ol%C3%A1%20Z%C3%A9%20%26%20cia",
  );
});

test("videos: known players, own VSL player, nothing else", () => {
  assert.match(parseVideo("https://youtu.be/dQw4w9WgXcQ").src, /nocookie/);
  assert.equal(
    parseVideo("https://app.example.com/v/12", { ownHosts: ["app.example.com"] }).provider,
    "own",
  );
  assert.equal(parseVideo("https://evil.example.com/v/12"), null);
  assert.equal(parseVideo("javascript:1"), null);
});

test("languages have the same keys and every component is translated", () => {
  const keys = Object.keys(DICTIONARIES.pt).sort();
  for (const d of Object.values(DICTIONARIES)) assert.deepEqual(Object.keys(d).sort(), keys);
  const need = (k) => assert.ok(k in DICTIONARIES.pt, k);
  for (const [type, d] of Object.entries(CATALOG)) {
    need("b." + type);
    const visit = (f) => {
      need("f." + f.key);
      if (f.kind === "select" && !["event", "network"].includes(f.key))
        f.values.filter((v) => !/\d\/\d/.test(v)).forEach((v) => need("o." + v));
      f.item?.forEach(visit);
    };
    d.fields.forEach(visit);
  }
  assert.equal(pickLanguage("pt-AO"), "pt");
  assert.equal(pickLanguage("en_US"), "en");
  assert.equal(translator("es", { es: { "a.undo": "Deshacer" } })("a.undo"), "Deshacer");
});

test("numbers: repeated events count once, one row per contact", () => {
  const f = fromTemplate("diagnosis", t),
    ev = sampleEvents(f, 200),
    r = summarize(f, [...ev, ...ev.slice(0, 300)]);
  assert.equal(r.visits, 200);
  assert.ok(r.started <= r.visits && r.leads <= r.started && r.completed <= r.leads);
  assert.ok(r.steps[0].share === 1 && r.steps.every((s) => s.dropped <= s.views));
  const lead = ev.find((e) => e.type === "lead"),
    again = { ...lead, id: "again1", sid: "other-1", at: lead.at + 9 };
  assert.equal(leadsFrom(f, [...ev, again]).length, leadsFrom(f, ev).length);
  assert.equal(sessionsFrom(ev).length, 200);
});

test("CSV: visitors cannot plant spreadsheet formulas", () => {
  const csv = toCsv([
    {
      at: 0,
      fields: { name: '=HYPERLINK("x")', phone: "+244 923" },
      score: 1,
      profile: "",
      source: "",
      campaign: "",
      device: "",
      answers: [],
    },
  ]);
  assert.match(csv, /"'=HYPERLINK\(""x""\)"/);
  assert.match(csv, /"\+244 923"/);
});

test("published page: no webhook address, no way out of the script tag", () => {
  const f = fromTemplate("diagnosis", t);
  f.settings.webhooks = [{ url: "https://hook.example.com/secret", when: "lead" }];
  f.name = "</script><script>x";
  f.settings.title = "";
  const html = buildPage(f, { runtimeUrl: "/quiz.js" });
  assert.ok(!html.includes("hook.example.com"));
  assert.equal(html.match(/<script/g).length, 2);
  assert.equal(publicFunnel(f).settings.webhooks, undefined);
});

test("collector: cleans, deduplicates, signs the webhook and recomputes the score", async () => {
  const f = fromTemplate("diagnosis", t);
  f.slug = "demo";
  f.settings.webhooks = [{ url: "https://hook.example.com/x", when: "lead" }];
  const store = memoryStore([f]),
    sent = [],
    jobs = [],
    b = f.steps[3].blocks[0];
  const c = createCollector({
    store,
    secret: "k",
    defer: (p) => jobs.push(p),
    resolve: async () => [{ address: "93.184.216.34" }],
    send: async (u, q) => {
      sent.push(q);
      return { status: 200 };
    },
  });
  const base = { sid: "session1", vid: "visitor1", at: Date.now() },
    events = [
      {
        ...base,
        id: "event-1",
        type: "step",
        stepId: f.steps[3].id,
        data: { history: [f.steps[0].id, f.steps[3].id] },
      },
      {
        ...base,
        id: "event-2",
        type: "answer",
        blockId: b.id,
        data: { value: b.props.options[1].id },
      },
      { ...base, id: "event-3", type: "answer", blockId: b.id, data: { value: "invented" } },
      {
        ...base,
        id: "event-4",
        type: "lead",
        data: { score: 9999, fields: { name: "Ana", phone: "+244923000000", role: "admin" } },
      },
      { ...base, id: "event-5", type: "hack" },
    ];
  const body = JSON.stringify({ events });
  assert.equal((await c.handle({ slug: "demo", body })).status, 204);
  await c.handle({ slug: "demo", body });
  await Promise.all(jobs);
  assert.equal(store.all(f.id).length, 3);
  assert.equal(sent.length, 1);
  const p = JSON.parse(sent[0].body);
  assert.equal(p.score, 20);
  assert.deepEqual(p.contact, { name: "Ana", phone: "+244923000000" });
  assert.match(sent[0].headers["x-quiz-signature"], /^sha256=[0-9a-f]{64}$/);
  assert.equal((await c.handle({ slug: "nope", body })).status, 404);
  assert.equal((await c.handle({ slug: "demo", body: "x".repeat(70_000) })).status, 413);
  assert.equal((await c.handle({ slug: "demo", body: "{" })).status, 400);
  assert.equal(cleanEvent(f, null), null);
});

test("conversions APIs: hidden token, one id on both sides, only chosen events, contact only if allowed", async () => {
  const f = fromTemplate("diagnosis", t),
    calls = [];
  f.slug = "c";
  f.settings.tracking.meta = [{ id: "123456789012345" }];
  f.settings.tracking.tiktok = [{ id: "C4ABCDEFGHIJKLMNOPQR" }];
  f.settings.events[0].value = "5";
  f.settings.events[0].currency = "EUR";
  const store = memoryStore([f]),
    jobs = [],
    c = createCollector({
      store,
      secret: "k",
      defer: (p) => jobs.push(p),
      getToken: async (_f, ch) => "tok-" + ch,
      env: {},
      send: async (u, q) => {
        calls.push({ u, q, b: JSON.parse(q.body) });
        return { ok: true, status: 200, json: async () => ({ code: 0 }) };
      },
    });
  const go = async (n, name) => {
    await c.handle({
      slug: "c",
      ip: "1.2.3.4",
      userAgent: "UA",
      body: JSON.stringify({
        events: [
          {
            id: "lead-ev" + n,
            sid: "session9",
            vid: "visitor9",
            type: "lead",
            at: Date.now(),
            data: { fields: { name: "Ana", phone: "+244 923 000 000" } },
          },
          {
            id: "conv-ev" + n,
            sid: "session9",
            vid: "visitor9",
            type: "conversion",
            at: Date.now(),
            data: {
              name,
              eventId: "event-id-1",
              url: "https://q.example.com/q/c?email=a@b.co",
              value: 9999,
              fbp: "fb.1.2.3",
            },
          },
        ],
      }),
    });
    await Promise.all(jobs);
  };
  await go(1, "Lead");
  assert.equal(calls.length, 2);
  const m = calls.find((x) => /graph\.facebook/.test(x.u)).b,
    k = calls.find((x) => /tiktok/.test(x.u));
  assert.deepEqual(m.data[0].custom_data, { value: 5, currency: "EUR" });
  assert.equal(m.data[0].event_id, "event-id-1");
  assert.equal(m.data[0].event_source_url, "https://q.example.com/q/c");
  assert.equal(m.data[0].user_data.ph, undefined);
  assert.equal(m.data[0].user_data.client_ip_address, "1.2.3.4");
  assert.equal(k.q.headers["Access-Token"], "tok-tiktok");
  assert.equal(k.b.data[0].event_id, "event-id-1");
  assert.ok(!JSON.stringify(store.all(f.id)).match(/1\.2\.3\.4|fb\.1/));
  assert.ok(!JSON.stringify(f).includes("tok-"));
  f.settings.matchContacts = true;
  await go(2, "Lead");
  assert.match(
    calls.at(-2).b.data[0].user_data.ph?.[0] || calls.at(-1).b.data[0].user_data.ph[0],
    /^[0-9a-f]{64}$/,
  );
  const n = calls.length;
  await go(3, "Purchase");
  await go(4, "Invented");
  assert.equal(calls.length, n);
  const r = await sendTest({
    funnel: f,
    channel: "meta",
    id: "123456789012345",
    testCode: "TEST1",
    person: {},
    url: "https://x.example.com",
    getToken: async () => "secret-token-value",
    env: {},
    send: async () => ({
      ok: false,
      status: 400,
      json: async () => ({ error: { message: "bad secret-token-value" } }),
    }),
  });
  assert.equal(r.ok, false);
  assert.ok(!r.message.includes("secret-token-value"));
});

test("tokens are sealed, and a changed box does not open", () => {
  const key = randomBytes(32).toString("base64"),
    box = seal("my-token", key);
  assert.ok(!box.includes("my-token"));
  assert.equal(open(box, key), "my-token");
  const b = Buffer.from(box, "base64");
  b[30] ^= 1;
  assert.throws(() => open(b.toString("base64"), key));
});

test("a quiz from the first version still opens and is not changed twice", () => {
  const f = fromTemplate("diagnosis", t);
  f.schemaVersion = 1;
  delete f.settings.events;
  delete f.settings.matchContacts;
  f.settings.tracking = { meta: [{ id: "123456789012345" }], ga4: [], gtm: [], tiktok: [] };
  for (const b of f.steps.flatMap((s) => s.blocks))
    if (b.type === "loading") {
      delete b.props.style;
      delete b.props.check;
    }
  migrate(f);
  assert.equal(f.settings.events[0].event, "Lead");
  assert.equal(f.settings.tracking.meta.length, 1);
  assert.deepEqual(f.settings.tracking.googleAds, []);
  const once = JSON.stringify(f);
  assert.equal(JSON.stringify(migrate(f)), once);
  assert.deepEqual(
    preflight(f).filter((x) => ["event", "tracking-id"].includes(x.code)),
    [],
  );
});

test("illustrations: all draw, unknown names give nothing, every template picture exists", () => {
  const ids = Object.values(ART_GROUPS).flat();
  assert.ok(ids.length > 90);
  for (const id of ids) {
    const s = artSvg(`art:${id}:6`);
    assert.match(s, /^<svg/);
    assert.ok(!/NaN|undefined/.test(s), id);
  }
  for (const bad of ["art:nope", "art:constructor", 'art:house"><script>', "https://x/a.png", ""])
    assert.equal(artSvg(bad), "");
  for (const lang of ["pt", "en"])
    for (const { id } of TEMPLATES)
      for (const m of JSON.stringify(fromTemplate(id, translator(lang))).matchAll(/"(art:[^"]*)"/g))
        assert.ok(isArt(m[1]), id + " " + m[1]);
});

test("template texts use only variables that exist", () => {
  for (const { id } of TEMPLATES) {
    const f = fromTemplate(id, t),
      known = variables(f);
    for (const m of JSON.stringify(f).matchAll(/\{\{([^}|]+)/g))
      assert.ok(known.includes(m[1]), `${id}: ${m[1]}`);
    assert.ok(sampleEvents(f, 60).some((e) => e.type === "complete") || f.steps.length === 1, id);
  }
});

test("contacts: follow-up is joined, removed ones disappear", () => {
  const f = fromTemplate("diagnosis", t),
    l = leadsFrom(f, sampleEvents(f, 80)),
    r = withFollowUp(l, {
      [l[0].key]: { status: "won", note: "ok" },
      [l[1].key]: { removed: true },
    });
  assert.equal(r.length, l.length - 1);
  assert.equal(r[0].status, "won");
  assert.equal(r[1].status, "new");
  assert.match(toCsv(r), /"won";"ok"/);
});

test("highlighting: bold, letter colour and fill, changed, combined and removed", () => {
  const T = "Vende mais hoje",
    at = (s, w) => [s.indexOf(w), s.indexOf(w) + w.length];
  let r = applyMark(T, 6, 10, "fill", "#ffd93b");
  assert.equal(r.text, "Vende ==#ffd93b:mais== hoje");
  assert.equal(r.text.slice(r.start, r.end), "mais");
  r = applyMark(r.text, r.start, r.end, "fill", "#a8efc0");
  assert.equal(r.text, "Vende ==#a8efc0:mais== hoje");
  r = applyMark(r.text, r.start, r.end, "color", "#cc2b2b");
  r = applyMark(r.text, r.start, r.end, "bold");
  assert.equal(stripMarks(r.text), T);
  assert.deepEqual(marksAt(r.text, r.start, r.end), {
    bold: true,
    color: "#cc2b2b",
    fill: "#a8efc0",
  });
  assert.equal(applyMark(r.text, r.start, r.end, "clear").text, T);
  r = applyMark(r.text, r.start, r.end, "fill", "");
  assert.deepEqual(marksAt(r.text, r.start, r.end), { bold: true, color: "#cc2b2b" });
  assert.equal(applyMark(T, 8, 8, "bold").text, "Vende **mais** hoje");
  assert.equal(applyMark("**a b**", 2, 5, "bold").text, "a b");
  assert.equal(applyMark("a\nb", 0, 3, "fill", "brand").text, "==brand:a==\n==brand:b==");
  const cut = "um ==#ffd93b:dois três== quatro";
  r = applyMark(cut, cut.indexOf("três"), cut.length, "bold");
  assert.equal(stripMarks(r.text), "um dois três quatro");
  assert.equal(applyMark("", 0, 0, "bold").text, "");
  assert.equal(
    applyMark(cut, ...at(cut, "um ==#ffd93b:dois três=="), "fill", "#bcd6ff").text,
    "==#bcd6ff:um dois três== quatro",
  );
});
test("highlighting never reaches results, messages or the CSV", () => {
  const f = fromTemplate("diagnosis", t),
    b = f.steps[3].blocks[0];
  b.props.question = "==#ffd93b:Qual?==";
  b.props.options[0].label = "**Quase** [[#cc2b2b:ninguém]]";
  const s = { ...goTo(newState(f), f.steps[3].id), answers: { [b.id]: b.props.options[0].id } };
  assert.equal(computeVars(f, s).pain, "Quase ninguém");
  assert.ok(
    !JSON.stringify([
      leadsFrom(f, sampleEvents(f, 80)).map((l) => l.answers),
      summarize(f, []).steps,
    ]).match(/\*\*|==|#cc2b2b/),
  );
});
// Fills every catalogue of a selling template and walks to the end.
const shopping = (id, pick, zone = 0) => {
  const f = fromTemplate(id, t),
    s = {
      ...newState(f),
      history: f.steps.map((x) => x.id),
      fields: { name: "Ana", phone: "+244923111222", address: "Rua 1" },
    };
  for (const b of f.steps.flatMap((x) => x.blocks)) {
    if (b.type === "catalog")
      s.answers[b.id] = Object.fromEntries(
        b.props.items
          .slice(0, 1)
          .map((i) => [
            i.id,
            { q: pick, a: i.values1.split(",")[0]?.trim(), b: i.values2.split(",")[0]?.trim() },
          ]),
      );
    if (b.type === "delivery") s.answers[b.id] = b.props.items[zone].id;
  }
  return { f, s };
};
test("shop: quantity prices, area fee, coupon, minimum and free delivery", () => {
  const { f, s } = shopping("cod", 2, 1);
  let c = cartOf(f, s);
  assert.deepEqual(
    [c.subtotal, c.saved, c.fee, c.total, c.zone.label],
    [27000, 9000, 2000, 29000, "Zona 2"],
  );
  assert.equal(
    linePrice(
      {
        price: 15000,
        tiers: [
          { q: 2, price: 27000 },
          { q: 3, price: 36000 },
        ],
      },
      4,
    ),
    48000,
  );
  assert.equal(linePrice({ price: 100, tiers: [{ q: 0, price: 5 }] }, 1), 100);
  const v = computeVars(f, s);
  assert.equal(v.total, "29.000 Kz");
  assert.equal(v.items, "2x Auscultadores sem fio (Cor Preto)");
  f.shop.coupons = [
    { code: " dez10 ", type: "percent", value: 10 },
    { code: "MIN", type: "fixed", value: 5000, min: 90000 },
    { code: "FRETE", type: "delivery" },
    { code: "VELHO", type: "fixed", value: 1, until: "2020-01-01" },
    { code: "UM", type: "fixed", value: 99e6, limit: 1 },
  ];
  s.coupon = findCoupon(f, "Dez10");
  c = cartOf(f, s);
  assert.deepEqual([c.discount, c.total, c.coupon], [2700, 26300, "DEZ10"]);
  s.coupon = findCoupon(f, "min");
  c = cartOf(f, s);
  assert.deepEqual([c.discount, c.couponShort], [0, 90000]);
  s.coupon = findCoupon(f, "frete");
  assert.equal(cartOf(f, s).total, 27000);
  assert.equal(findCoupon(f, "velho").error, "expired");
  assert.equal(findCoupon(f, "um", { uses: 1 }).error, "used");
  assert.equal(findCoupon(f, "x").error, "unknown");
  assert.equal(findCoupon(f, "").error, "unknown");
  s.coupon = findCoupon(f, "um");
  assert.equal(cartOf(f, s).total, 2000); // never below the delivery fee
  const big = shopping("cod", 5, 0);
  assert.equal(cartOf(big.f, big.s).fee, 0); // free from 50.000
  s.history = s.history.slice(0, 1);
  assert.equal(cartOf(f, s).count, 0); // a step not on the path does not count
});
test("shop: a product with options cannot go on without them", () => {
  const { f, s } = shopping("cod", 1),
    at = f.steps[1];
  s.stepId = at.id;
  assert.deepEqual(problems(f, s), []);
  const b = at.blocks[0],
    id = b.props.items[0].id;
  s.answers[b.id] = { [id]: { q: 1, a: "Roxo" } };
  assert.equal(problems(f, s)[0].code, "variant");
  s.answers[b.id] = {};
  assert.equal(problems(f, s)[0].code, "product");
  s.answers[b.id] = { nada: { q: 1 }, [id]: { q: -3 } };
  assert.equal(problems(f, s)[0].code, "product");
});
test("shop: the server works the order out again and keeps coupon codes private", async () => {
  const { f, s } = shopping("cod", 1, 0);
  f.slug = "loja";
  f.shop.coupons = [{ code: "DEZ", type: "percent", value: 10, limit: 1 }];
  f.settings.events = [{ id: "e1", when: "order", event: "Purchase", value: "" }];
  assert.ok(!buildPage(f, { runtimeUrl: "/q.js" }).includes("DEZ"));
  const store = memoryStore([f]),
    c = createCollector({ store, secret: "x" });
  assert.equal((await c.coupon({ slug: "loja", code: "dez" })).json.value, 10);
  assert.equal((await c.coupon({ slug: "loja", code: "nada" })).json.error, "unknown");
  const send = (n, order) =>
    c.handle({
      slug: "loja",
      body: JSON.stringify({
        events: [
          {
            id: "evento-" + n,
            sid: "sessao-" + n,
            vid: "visita-1",
            type: "order",
            at: Date.now(),
            data: {
              answers: s.answers,
              history: s.history,
              order: { fields: { name: "Ana", admin: "x" }, total: 1, coupon: "dez", ...order },
            },
          },
        ],
      }),
    });
  await send(1, { number: "E-261222-ABCD" });
  await send(2, { number: "E-261222-ABCE" });
  await send(3, { number: "<b>" });
  await send(4, { number: "E-261222-ABCD", fields: { name: "Outro" } });
  const o = ordersFrom(f, store.all(f.id), {
    "E-261222-ABCE": { status: "shipping", invoice: "FT 1" },
  });
  assert.equal(o.length, 2);
  const a = o.find((x) => x.number.endsWith("D")),
    b = o.find((x) => x.number.endsWith("E"));
  assert.deepEqual([a.total, a.discount, a.seen, a.fields], [14500, 1500, 1, { name: "Ana" }]);
  assert.deepEqual([b.total, b.discount, b.status, b.invoice], [16000, 0, "shipping", "FT 1"]); // the coupon had one use only
  await send(5, { number: "E-261222-ABCD" });
  assert.match(ordersCsv(o), /"E-261222-ABCD"/);
  assert.equal(summarize(f, store.all(f.id)).orders, 4);
});
test("shop: papers show the customer, the state and a way to WhatsApp, and escape everything", () => {
  const { f, s } = shopping("cod", 2, 0);
  Object.assign(f.shop, {
    seller: '<Loja> & "Cia"',
    phone: "+244 900 000 000",
    docNote: "Garantia\nde 30 dias",
  });
  s.fields.name = "<img src=x onerror=alert(1)>";
  const o = makeOrder(f, s, "E-261222-ABCD");
  const html = orderDoc(f, o, "proforma", t);
  assert.ok(!html.includes("<img src=x"));
  for (const x of [
    "Cópia do cliente",
    "Pendente, a aguardar a entrega",
    "E-261222-ABCD",
    "Rua 1",
    "28.000 Kz",
    "não serve de fatura",
    "https://wa.me/244900000000?text=",
  ])
    assert.ok(html.includes(x), x);
  const link = decodeURIComponent(customerLink(f, o, t));
  assert.match(link, /Pendente, a aguardar a entrega/);
  assert.match(link, /28\.000 Kz/);
  assert.match(link, /Rua 1/);
  assert.ok(!orderDoc(f, o, "slip", t).includes("Cópia do cliente"));
  assert.match(orderText(f, o, t, "shipping"), /vai a caminho/);
  const pdf = Buffer.from(makePdf(orderPdfData(f, o, "proforma", t))).toString("latin1");
  assert.match(pdf, /^%PDF-1\.4/);
  assert.ok(pdf.includes("/URI(https://wa.me/244900000000"));
  const at = Number(pdf.match(/startxref\n(\d+)/)[1]);
  assert.equal(pdf.slice(at, at + 4), "xref");
  for (const [, n] of pdf.slice(at).matchAll(/^(\d{10}) 00000 n/gm))
    assert.match(pdf.slice(Number(n), Number(n) + 12), /^\d+ 0 obj/);
  const g = shopping("packs", 1, 0),
    q = shopWords(g.f, t);
  assert.match(
    orderDoc(g.f, makeOrder(g.f, g.s, "O-261222-ABCD"), "quote", q),
    /Pendente, a aguardar confirmação/,
  );
});
test("shop: checks before publishing, and invented orders for demos", () => {
  const f = fromTemplate("cod", t),
    codes = (x) => preflight(x).map((e) => e.code);
  f.shop.phone = "244900000000";
  assert.ok(!codes(f).some((c) => ["bad-link", "shop-phone"].includes(c)));
  f.steps[1].blocks[0].props.items[0].price = 0;
  f.shop.coupons.push({ code: "", type: "fixed", value: 1 });
  for (const b of f.steps.flatMap((s) => s.blocks)) delete b.props.order;
  for (const c of ["order-button", "product-price", "coupon"]) assert.ok(codes(f).includes(c), c);
  for (const id of ["cod", "store", "swipe", "kit", "food", "packs", "salon", "repair"]) {
    const x = fromTemplate(id, t),
      o = ordersFrom(x, sampleEvents(x, 200));
    assert.ok(o.length > 5, id);
    assert.ok(
      o.every((q) => q.total > 0 && q.lines.length),
      id,
    );
  }
  assert.deepEqual(migrate({ ...f, shop: undefined }).shop.coupons, []);
});
test("social links: names, numbers and links; nothing dangerous", () => {
  assert.equal(
    socialUrl("instagram", "@minha.loja"),
    "https://www.instagram.com/@minha.loja".replace("@", ""),
  );
  assert.equal(socialUrl("whatsapp", "+244 923 000 000"), "https://wa.me/244923000000");
  assert.equal(socialUrl("youtube", "https://youtube.com/@x"), "https://youtube.com/@x");
  assert.equal(socialUrl("facebook", "facebook.com/loja"), "https://facebook.com/loja");
  for (const bad of ["javascript:alert(1)", "data:text/html,x", "", "a b"])
    assert.equal(socialUrl("site", bad), "");
  assert.equal(socialUrl("instagram", "javascript:alert(1)"), "");
  assert.equal(socialUrl("email", "x"), "");
});

test("webhooks cannot reach the internal network", async () => {
  for (const ip of [
    "127.0.0.1",
    "10.1.2.3",
    "169.254.169.254",
    "192.168.0.1",
    "172.20.0.1",
    "::1",
    "fd00::1",
    "fe80::1",
    "::ffff:10.0.0.1",
    "100.64.0.1",
  ])
    assert.ok(isPrivate(ip), ip);
  assert.ok(!isPrivate("93.184.216.34") && !isPrivate("2606:4700::1"));
  for (const u of [
    "http://example.com",
    "https://127.0.0.1/x",
    "https://a:b@example.com",
    "https://example.com:8080",
    "https://[::1]/",
  ])
    await assert.rejects(
      assertPublic(u, async () => [{ address: "93.184.216.34" }]),
      u,
    );
  await assert.rejects(
    assertPublic("https://rebind.example.com", async () => [{ address: "10.0.0.1" }]),
  );
});
