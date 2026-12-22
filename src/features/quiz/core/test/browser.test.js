// Real clicks and drags in Chrome. Run "npm run demo" first. CHROME_PATH points to an installed Chrome.
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { chromium } from "playwright";
import { fromTemplate } from "../shared/templates.js";
import { translator } from "../shared/i18n.js";
import { buildPage } from "../shared/publish.js";
import { createCollector, memoryStore } from "../server/collect.js";
import { ordersFrom } from "../shared/analytics.js";
import { newBlock } from "../shared/schema.js";

const gates = {},
  loja = fromTemplate("cod", translator("pt"));
loja.slug = "loja";
loja.shop.phone = "244900000000";
const lojaStore = memoryStore([loja]),
  collector = createCollector({ store: lojaStore, secret: "teste" });
let browser,
  server,
  base,
  page,
  got = [],
  shots = process.env.SHOTS;
const errors = [],
  quiz = fromTemplate("diagnosis", translator("pt"));
quiz.steps.at(-1).blocks.at(-1).props.target.phone = "244923000000";
quiz.settings.tracking.meta = [{ id: "123456789012345" }];
before(async () => {
  server = createServer(async (q, r) => {
    if (q.url === "/collect") {
      let b = "";
      for await (const c of q) b += c;
      got.push(...JSON.parse(b).events);
      r.writeHead(204).end();
      return;
    }
    if (q.url === "/loja/collect" || q.url === "/loja/coupon") {
      let b = "";
      for await (const c of q) b += c;
      const x = q.url.endsWith("coupon")
        ? await collector.coupon({ slug: "loja", code: JSON.parse(b).code })
        : await collector.handle({ slug: "loja", body: b });
      r.writeHead(x.status, { "content-type": "application/json" }).end(
        x.json ? JSON.stringify(x.json) : "",
      );
      return;
    }
    if (q.url === "/q/loja") {
      r.setHeader("content-type", "text/html");
      r.end(
        buildPage(loja, {
          runtimeUrl: "/quiz.js",
          collectUrl: "/loja/collect",
          couponUrl: "/loja/coupon",
        }),
      );
      return;
    }
    if (q.url === "/vsl/1") {
      r.setHeader("content-type", "text/html");
      r.end(
        '<script>let s=0;setInterval(()=>parent.postMessage({type:"vsl:time",seconds:s+=5,percent:s*2,ended:s>=50},"*"),150)</script>',
      );
      return;
    }
    if (q.url === "/clip.webm") {
      r.setHeader("content-type", "video/webm");
      r.end(await readFile("test/clip.webm"));
      return;
    }
    if (q.url.startsWith("/q/gate")) {
      const kind = q.url.split("-")[1],
        f = (gates[kind] ??= fromTemplate("vslquiz", translator("pt"))),
        v = f.steps[0].blocks.find((x) => x.type === "video");
      Object.assign(v.props, {
        src: {
          file: base + "/clip.webm",
          yt: "https://youtu.be/dQw4w9WgXcQ",
          own: base + "/vsl/1",
        }[kind],
        unlock: kind === "file" ? 2 : 20,
      });
      f.id = "gate" + kind;
      r.setHeader("content-type", "text/html");
      r.end(
        buildPage(f, {
          runtimeUrl: "/quiz.js",
          collectUrl: "/collect",
          ownHosts: [new URL(base).host],
        }),
      );
      return;
    }
    if (q.url === "/q/video") {
      const f = fromTemplate("blank", translator("pt")),
        v = newBlock("video", translator("pt"));
      v.props.src = base + "/vsl/1";
      f.steps[0].blocks.unshift(v);
      Object.assign(f.steps[0].blocks.at(-1), { delay: 20, delayFrom: "video" });
      r.setHeader("content-type", "text/html");
      r.end(
        buildPage(f, {
          runtimeUrl: "/quiz.js",
          collectUrl: "/collect",
          ownHosts: [new URL(base).host],
        }),
      );
      return;
    }
    if (q.url.startsWith("/q/")) {
      r.setHeader("content-type", "text/html");
      r.end(buildPage(quiz, { runtimeUrl: "/quiz.js", collectUrl: "/collect" }));
      return;
    }
    try {
      r.setHeader(
        "content-type",
        q.url.endsWith(".js")
          ? "text/javascript"
          : q.url.endsWith(".mp4")
            ? "video/mp4"
            : "text/html",
      );
      r.end(await readFile("demo/" + (q.url === "/" ? "index.html" : q.url.slice(1))));
    } catch {
      r.writeHead(404).end();
    }
  }).listen(0);
  base = "http://127.0.0.1:" + server.address().port;
  browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
});
after(async () => {
  await browser.close();
  server.close();
});
const home = async (w = 1360, height = 860, path = "/") => {
  const c = await browser.newContext({ viewport: { width: w, height } });
  page = await c.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  await page.route(/facebook\.net/, (r) =>
    r.fulfill({ contentType: "text/javascript", body: "window.__fb=1" }),
  );
  await page.route(/wa\.me/, (r) => r.fulfill({ body: "whatsapp" }));
  await page.goto(base + path);
  return page;
};
const open = async (w, height, path) => {
  await home(w, height, path);
  if (!path) {
    await page.locator(".qc").first().getByRole("button", { name: "Editar", exact: true }).click();
    await page.locator(".flow").waitFor();
  }
  return page;
};
const shot = async (n) => {
  if (shots) {
    await page.waitForTimeout(350);
    await page.screenshot({ path: `${shots}/${n}.png` });
  }
};
const drag = async (from, to) => {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x + 12, from.y + 8, { steps: 3 });
  await page.mouse.move(to.x, to.y, { steps: 10 });
  await page.mouse.up();
};
const mid = async (l) => {
  await l.evaluate((e) => {
    if (e.closest(".dock.pl,.side")) e.scrollIntoView({ block: "center" });
  });
  const b = await l.boundingBox();
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
};
const funnel = () => page.evaluate(() => window.__app.builder.getFunnel());

test("flow: connect to empty space, to a step, drop a component, undo", async () => {
  await open();
  await shot("flow");
  await page.getByRole("button", { name: "Ver tudo" }).click();
  let f = await funnel();
  const n = f.steps.length;
  const flow = await page.locator(".flow").boundingBox();
  await drag(await mid(page.locator(".node").nth(3).locator(".pt").first()), {
    x: flow.x + 420,
    y: flow.y + flow.height - 70,
  });
  f = await funnel();
  assert.equal(f.steps.length, n + 1);
  assert.equal(f.steps[3].blocks[0].props.options[0].target.id, f.steps.at(-1).id);
  await drag(await mid(page.locator("[data-type=text]")), await mid(page.locator(".node").last()));
  f = await funnel();
  assert.equal(f.steps.at(-1).blocks[0].type, "text");
  await drag(
    await mid(page.locator(".node").nth(3).locator(".pt").nth(1)),
    await mid(page.locator(".node").nth(6)),
  );
  f = await funnel();
  assert.equal(f.steps[3].blocks[0].props.options[1].target.id, f.steps[6].id);
  for (let i = 0; i < 3; i++) await page.getByRole("button", { name: "Desfazer" }).click();
  assert.equal((await funnel()).steps.length, n);
});

test("phone editor: drag in, reorder, edit text without losing the cursor, delete", async () => {
  await open();
  await page.getByRole("tab", { name: "Construtor" }).click();
  await shot("build");
  await drag(await mid(page.locator("[data-type=image]")), await mid(page.locator(".ed").first()));
  let f = await funnel();
  assert.ok(f.steps[0].blocks.slice(0, 2).some((b) => b.type === "image"));
  await page.locator(".ed").filter({ hasText: "travar" }).click();
  const area = page.locator(".side.r textarea").first();
  await area.fill("");
  await area.pressSequentially("Novo **título**");
  assert.equal(await page.locator(".ed.on strong").textContent(), "título");
  assert.equal(
    (await funnel()).steps[0].blocks.find((b) => b.type === "heading").props.text,
    "Novo **título**",
  );
  await drag(await mid(page.locator(".tools .gr")), await mid(page.locator(".ed").nth(3)));
  f = await funnel();
  assert.ok(f.steps[0].blocks.findIndex((b) => b.type === "heading") >= 2);
  await page.locator(".ed.on").press("Delete");
  assert.ok(!(await funnel()).steps[0].blocks.some((b) => b.type === "heading"));
  await page.locator(".steps .s").nth(1).click();
  await page.locator(".ed").first().click();
  await shot("build-choice");
});

test("the other views open with real numbers, in both languages", async () => {
  await open();
  await page.getByRole("tab", { name: "Resultados" }).click();
  assert.match(await page.locator(".kp").textContent(), /240/);
  await page.locator(".fn summary").nth(1).click();
  await shot("results");
  await page.getByRole("tab", { name: "Contactos" }).click();
  await page.locator("tbody tr").first().click();
  await page.locator("tr.open textarea").fill("Ligar na segunda");
  await page.locator("tbody select").first().selectOption("won");
  await shot("leads");
  await page.waitForTimeout(800);
  assert.match(
    await page.evaluate(() => localStorage.getItem("qf-app")),
    /"status":"won","note"|"note":"Ligar na segunda","status":"won"/,
  );
  await page.getByRole("tab", { name: "Design" }).click();
  await shot("design");
  await page.getByRole("tab", { name: "Definições" }).click();
  await shot("settings");
  await page.selectOption("#lang", "en");
  await page.locator(".qc").first().getByRole("button", { name: "Edit", exact: true }).click();
  await page.getByRole("tab", { name: "Builder" }).click();
  assert.ok(await page.getByText("Components").first().isVisible());
  await page.getByRole("button", { name: "Publish", exact: true }).click();
  assert.ok(await page.getByText("Fix this first").isVisible());
  await shot("publish");
});

test("no sideways overflow and usable on a phone", async () => {
  await open(390, 800);
  for (const v of ["Fluxo", "Construtor", "Design", "Contactos", "Resultados", "Definições"]) {
    await page.getByRole("tab", { name: v }).click();
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), v);
    await shot("m-" + v);
  }
  await page.getByRole("tab", { name: "Construtor" }).click();
  await page.getByRole("button", { name: "Componentes" }).click();
  await page.locator("[data-type=faq]").click();
  assert.ok((await funnel()).steps[0].blocks.some((b) => b.type === "faq"));
});

test("test window plays the quiz and feeds the results", async () => {
  await open();
  await page.getByRole("button", { name: "Testar", exact: true }).click();
  const s = page.locator(".scr");
  await s.getByRole("button", { name: "Começar o diagnóstico" }).click();
  await shot("play-cards");
  await s.getByRole("radio", { name: "Ainda nada" }).click();
  await s.getByText("Boa altura").waitFor();
  await s.getByRole("button", { name: "Continuar" }).click();
  await s.getByRole("radio", { name: /Perguntam/ }).click();
  await s.getByRole("button", { name: "Continuar" }).click({ force: true });
  assert.ok(await s.getByText("Escolhe uma resposta").isVisible());
  await s.getByRole("checkbox", { name: /Anúncios/ }).click();
  await s.getByRole("button", { name: "Continuar" }).click();
  await shot("play-loading");
  await s.locator("[name=name]").fill("<b>Rita</b>", { timeout: 9000 });
  await s.locator("[name=phone]").fill("+244 923 111 222");
  await s.locator("[type=checkbox]").check();
  await s.getByRole("button", { name: "Ver o meu resultado" }).click();
  await s.getByText("Conversas que não fecham").first().waitFor();
  assert.ok(await s.getByText("<b>Rita</b>").first().isVisible());
  await shot("play-result");
  await s.getByRole("button", { name: "Quero o meu plano" }).click();
  assert.match(await s.locator(".qz-toast").textContent(), /número não está correto/);
  await page.keyboard.press("Escape");
  await page.getByRole("tab", { name: "Contactos" }).click();
  await page.getByText("<b>Rita</b>").first().waitFor();
});

test("published page: consent before pixels, events reach the server, WhatsApp opens", async () => {
  await open(390, 800, "/q/x?utm_source=fb&secret=1");
  assert.equal(await page.evaluate(() => window.__fb), undefined);
  await shot("live");
  await page.getByRole("button", { name: "Aceitar" }).click();
  await page.waitForFunction(() => window.__fb === 1);
  await page.getByRole("button", { name: "Começar o diagnóstico" }).click();
  await page.getByRole("radio", { name: "Produtos" }).click();
  await page.getByRole("radio", { name: /Compram uma/ }).click();
  await page.getByRole("checkbox", { name: /Listas/ }).click();
  await page.getByRole("button", { name: "Continuar" }).click();
  await page.locator("[name=name]").fill("Ana", { timeout: 9000 });
  await page.locator("[name=phone]").fill("+244923000000");
  await page.locator("[type=checkbox]").check();
  await page.getByRole("button", { name: "Ver o meu resultado" }).click();
  const calls = await page.evaluate(() => JSON.stringify(window.fbq.queue.map((a) => [...a])));
  assert.match(calls, /"Lead"/);
  assert.ok(!/Ana|24492|repeat/.test(calls));
  await page.waitForTimeout(300);
  const conv = got.filter((e) => e.type === "conversion");
  assert.deepEqual(
    conv.map((e) => e.data.name),
    ["PageView", "Lead"],
  );
  assert.ok(calls.includes(conv[1].data.eventId));
  assert.ok(!JSON.stringify(conv).includes("Ana"));
  await page.getByRole("button", { name: "Quero o meu plano" }).click();
  await page.waitForURL(/wa\.me\/244923000000/);
  await new Promise((r) => setTimeout(r, 500));
  const types = got.map((e) => e.type);
  for (const k of ["view", "start", "step", "answer", "lead", "complete", "click"])
    assert.ok(types.includes(k), k);
  assert.deepEqual(got.find((e) => e.type === "view").data.params, { utm_source: "fb" });
});

test("every component draws in the editor and in the quiz", async () => {
  const { CATALOG } = await import("../shared/schema.js");
  const f = fromTemplate("blank", translator("pt"));
  f.steps[0].blocks = Object.keys(CATALOG).map((k) => newBlock(k, translator("pt")));
  await open(1360, shots ? 6200 : 860);
  await page.evaluate(
    (x) =>
      localStorage.setItem(
        "qf-app",
        JSON.stringify({
          v: 4,
          quizzes: [{ id: x.id, live: false, sample: 0, funnel: x, contacts: {} }],
        }),
      ),
    f,
  );
  await page.reload();
  await page.locator(".qc").getByRole("button", { name: "Editar", exact: true }).click();
  await page.getByRole("tab", { name: "Construtor" }).click();
  assert.equal(await page.locator(".ed").count(), Object.keys(CATALOG).length);
  for (const el of await page.locator(".ed").all()) {
    await el.click({ position: { x: 5, y: 5 } });
    assert.ok(await page.locator(".side.r h2").isVisible());
  }
  if (shots) await page.locator(".phone").screenshot({ path: shots + "/all.png" });
  await page.getByRole("button", { name: "Testar", exact: true }).click();
  assert.ok((await page.locator(".scr .qz-b").count()) > 20);
});
test("loading: lines turn while they work and get the tick only when done", async () => {
  await open();
  await page.evaluate(() => {
    window.__app.builder.test(window.__app.builder.getFunnel().steps[5].id);
  });
  const li = page.locator(".scr .qz-ld li");
  await page.waitForTimeout(900);
  assert.deepEqual(await li.evaluateAll((l) => l.map((x) => x.className)), ["run", "wait", "wait"]);
  assert.ok(
    Number(await page.locator(".scr .run .sp").evaluate((e) => getComputedStyle(e).opacity)) > 0.9,
  );
  await shot("load-1");
  await page.waitForTimeout(1700);
  assert.deepEqual(await li.evaluateAll((l) => l.map((x) => x.className)), ["ok", "run", "wait"]);
  await shot("load-2");
  await page.locator(".scr .qz-ld.done").waitFor({ timeout: 6000 });
  assert.equal(await page.locator(".scr li.ok").count(), 3);
  await page.locator(".scr .qz-f").waitFor({ timeout: 4000 });
});

test("home: numbers per quiz, templates by category, try, use, duplicate, delete", async () => {
  await home();
  await page.locator(".qc").first().waitFor();
  assert.equal(await page.locator(".qc").count(), 6);
  assert.match(await page.locator(".qc").first().textContent(), /240/);
  await shot("home");
  await page.getByRole("button", { name: "Novo quiz" }).click();
  assert.equal(await page.locator(".gc").count(), 32);
  await shot("gallery");
  await page.getByRole("button", { name: /^Loja/ }).click();
  assert.equal(await page.locator(".gc").count(), 9);
  await page
    .locator("[data-t=beauty]")
    .getByRole("button", { name: "Experimentar", exact: true })
    .click();
  await page.locator(".scr").getByRole("button", { name: "Descobrir" }).click();
  await shot("try");
  await page.getByRole("button", { name: "Usar este modelo" }).click();
  await page.locator(".flow").waitFor();
  await page.getByRole("button", { name: "Todos os quizzes" }).click();
  await page.locator(".qc").nth(6).waitFor();
  await page
    .locator(".qc")
    .first()
    .getByRole("button", { name: /Duplicar/ })
    .click();
  await page.locator(".qc").nth(7).waitFor();
  await page
    .locator(".qc")
    .first()
    .getByRole("button", { name: /Apagar/ })
    .click();
  await page.locator(".dlg").getByRole("button", { name: "Apagar" }).click();
  await page.waitForFunction(
    () => document.querySelector("#b").shadowRoot.querySelectorAll(".qc").length === 7,
  );
});

test("library and logo: people, skin tone, PNG kept as it is, over 1 MB refused", async () => {
  await open();
  await page.getByRole("tab", { name: "Construtor" }).click();
  await page.locator(".steps .s").nth(1).click();
  await page.locator(".ed").first().click();
  await page.locator("details.it").first().click();
  await page
    .locator("details.it")
    .first()
    .getByRole("button", { name: /Biblioteca/ })
    .click();
  await page.getByRole("button", { name: "Mulheres" }).click();
  await page.getByRole("button", { name: "Tom de pele 6" }).click();
  await shot("library");
  await page.locator("[data-art=woman-3]").click();
  assert.equal((await funnel()).steps[1].blocks[0].props.options[0].image, "art:woman-3:6");
  await page.getByRole("tab", { name: "Design" }).click();
  const input = page.locator("[data-logo]"),
    png = Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
      "base64",
    );
  await input.setInputFiles({
    name: "big.png",
    mimeType: "image/png",
    buffer: Buffer.concat([png, Buffer.alloc(1024 * 1024)]),
  });
  await page.getByText("mais de 1 MB").waitFor();
  await input.setInputFiles({
    name: "x.png",
    mimeType: "image/png",
    buffer: Buffer.from("<svg onload=alert(1)>"),
  });
  await page.getByText("Usa um ficheiro PNG").waitFor();
  assert.equal((await funnel()).theme.logo, "");
  await input.setInputFiles({ name: "logo.png", mimeType: "image/png", buffer: png });
  await page.locator(".phone .qz-logo").waitFor();
  assert.equal((await funnel()).theme.logo, "data:image/png;base64," + png.toString("base64"));
});

test("pixels, API token and conversion events", async () => {
  await open();
  await page.getByRole("tab", { name: "Definições" }).click();
  const chan = (n) => page.locator(".chan").filter({ has: page.getByRole("heading", { name: n }) });
  await chan("Pixel da Meta").getByRole("button", { name: "Adicionar" }).click();
  await chan("Pixel da Meta").getByRole("textbox").first().fill("123456789012345");
  await chan("Pixel da Meta").locator("[type=password]").fill("EAAB-secret-token-0123456789abcd");
  await chan("Pixel da Meta").getByRole("button", { name: "Guardar" }).click();
  await page.getByText("API ligada ••••abcd").waitFor();
  assert.ok(!JSON.stringify(await funnel()).includes("EAAB"));
  await page.getByRole("combobox", { name: "Evento" }).first().fill("Lead");
  await shot("pixels");
  const ev = page
    .locator("section")
    .filter({ has: page.getByRole("heading", { name: "Eventos de conversão" }) });
  await ev.getByRole("button", { name: "Adicionar" }).click();
  assert.equal((await funnel()).settings.events.length, 2);
  await ev.scrollIntoViewIfNeeded();
  await shot("events");
});

test("the app's own VSL player reveals the button at the chosen second", async () => {
  got = [];
  await open(390, 800, "/q/video");
  const b = page.getByRole("button", { name: "Continuar" });
  assert.ok(!(await b.isVisible()));
  await b.waitFor({ timeout: 5000 });
  await page.waitForTimeout(1800);
  await page.evaluate(() => dispatchEvent(new Event("pagehide")));
  await page.waitForTimeout(200);
  assert.ok(got.some((e) => e.type === "video" && e.data.percent === 100));
});
test("VSL: starts muted, tap to listen, the button waits for its second and is remembered", async () => {
  const go = page && (() => page.getByRole("button", { name: "Quero o meu plano" }));
  await home(390, 900, "/q/gate-file");
  assert.ok(!(await go().isVisible()));
  assert.ok(await page.getByText("O botão aparece durante o vídeo").isVisible());
  assert.equal(await page.locator("video").evaluate((v) => v.muted), true);
  await shot("vsl-1");
  await page.getByRole("button", { name: /Toca para ouvir/ }).click();
  assert.equal(await page.locator("video").evaluate((v) => v.muted), false);
  await page.waitForTimeout(900);
  assert.ok(!(await go().isVisible()));
  await go().waitFor({ timeout: 5000 });
  assert.ok(await page.locator("video").evaluate((v) => v.currentTime >= 1.9));
  await shot("vsl-2");
  await page.reload();
  await go().waitFor({ timeout: 1500 });
  await go().click();
  await page.getByText("Como te chamas?").waitFor();
  await home(390, 900, "/q/gate-own");
  assert.ok(!(await go().isVisible()));
  await go().waitFor({ timeout: 4000 });
});
test("YouTube: real position through its library, and time on the page when the library does not load", async () => {
  const c = await browser.newContext();
  page = await c.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  let mode = "ok";
  await page.route(/youtube-nocookie\.com/, (r) =>
    r.fulfill({ contentType: "text/html", body: "player" }),
  );
  await page.route(/youtube\.com\/iframe_api/, (r) =>
    mode === "ok"
      ? r.fulfill({
          contentType: "text/javascript",
          body: "window.YT={Player:function(f,o){let s=0;this.getDuration=()=>100;this.getCurrentTime=()=>s;this.getPlayerState=()=>1;this.unMute=()=>{window.__un=1};this.setVolume=this.seekTo=this.playVideo=()=>{};setInterval(()=>{s+=12},300);setTimeout(()=>o.events.onReady(),50)}};onYouTubeIframeAPIReady()",
        })
      : r.abort(),
  );
  await page.goto(base + "/q/gate-yt");
  assert.match(await page.locator("iframe").getAttribute("src"), /enablejsapi=1.*mute=1/);
  await page.getByRole("button", { name: /Toca para ouvir/ }).click();
  assert.equal(await page.evaluate(() => window.__un), 1);
  await page.getByRole("button", { name: "Quero o meu plano" }).waitFor({ timeout: 5000 });
  mode = "blocked";
  await page.evaluate(() => localStorage.clear());
  await page.clock.install();
  await page.goto(base + "/q/gate-yt");
  await page.waitForTimeout(300);
  await page.clock.runFor(10_000);
  assert.ok(!(await page.getByRole("button", { name: "Quero o meu plano" }).isVisible()));
  await page.clock.runFor(14_000);
  assert.ok(await page.getByRole("button", { name: "Quero o meu plano" }).isVisible());
});
test("formatting bar: choose words, then bold, letter colour or fill, on a title and on an answer", async () => {
  await open();
  await page.getByRole("tab", { name: "Construtor" }).click();
  await page.locator(".ed").filter({ hasText: "travar" }).click();
  const area = page.locator(".side.r textarea").first(),
    sel = (a, b) =>
      area.evaluate(
        (e, [x, y]) => {
          e.focus();
          e.setSelectionRange(x, y);
        },
        [a, b],
      );
  await area.fill("Vende mais todos os dias");
  await sel(6, 10);
  await page.getByRole("button", { name: "Preencher com cor" }).first().click();
  await page.locator('.fmt-c [data-c="#ffd93b"]').click();
  assert.equal(await page.locator(".ed.on mark").textContent(), "mais");
  assert.match(
    await page.locator(".ed.on mark").evaluate((e) => getComputedStyle(e).backgroundImage),
    /255, 217, 59/,
  );
  await page.locator(".fmt-c input[type=color]").first().fill("#00aa55");
  assert.match(
    await page.locator(".ed.on mark").evaluate((e) => getComputedStyle(e).backgroundImage),
    /0, 170, 85/,
  );
  const all = await area.inputValue(),
    i = all.indexOf("dias");
  await sel(i, i + 4);
  await page.getByRole("button", { name: "Cor da letra" }).first().click();
  await page.locator('.fmt-c [data-c="#cc2b2b"]').click();
  assert.equal(
    await page
      .locator(".ed.on h1 span")
      .last()
      .evaluate((e) => getComputedStyle(e).color),
    "rgb(204, 43, 43)",
  );
  await shot("format");
  await sel(0, 5);
  await page.keyboard.press("Control+b");
  assert.equal(await page.locator(".ed.on strong").textContent(), "Vende");
  await area.press("Control+a");
  await page.getByRole("button", { name: "Limpar formatação" }).first().click();
  assert.equal(await area.inputValue(), "Vende mais todos os dias");
  await page.locator(".steps .s").nth(1).click();
  await page.locator(".ed").first().click();
  await page.locator("details.it").first().click();
  const opt = page.locator("details.it").first().locator("input").first();
  await opt.press("Control+a");
  await page
    .locator("details.it")
    .first()
    .getByRole("button", { name: "Preencher com cor" })
    .click();
  await page.locator("details.it").first().locator("[data-c=brand]").click();
  assert.equal(await page.locator(".ed.on mark").textContent(), "Produtos");
});
test("builder: wheel and mouse pull scroll the phone and both panels on a small screen", async () => {
  await open(1280, 620);
  await page.getByRole("tab", { name: "Construtor" }).click();
  await page.locator(".steps .s").nth(1).click();
  await page.locator(".ed").first().click();
  for (const sel of [".stage", ".build .side:not(.r)", ".side.r"]) {
    const box = await page.locator(sel).boundingBox();
    assert.ok(box.y + box.height <= 621, sel + " stays inside the window");
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.wheel(0, 400);
    await page.waitForTimeout(250);
    assert.ok((await page.locator(sel).evaluate((e) => e.scrollTop)) > 100, sel);
  }
  const st = page.locator(".stage");
  await st.evaluate((e) => {
    e.scrollTop = 0;
  });
  const b = await st.boundingBox(),
    sel = await page.locator(".ed.on").getAttribute("data-id");
  await page.mouse.move(b.x + b.width / 2, b.y + 380);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2, b.y + 180, { steps: 8 });
  await page.mouse.up();
  assert.ok((await st.evaluate((e) => e.scrollTop)) > 150);
  assert.equal(await page.locator(".ed.on").getAttribute("data-id"), sel);
  await page.locator("[data-type=document]").scrollIntoViewIfNeeded();
  assert.ok(await page.locator("[data-type=document]").isVisible());
});
test("shop: choose, coupon, confirm, proforma, and the order shows in its tab", async () => {
  await home();
  await page
    .locator(".qc")
    .filter({ hasText: "pagas na entrega" })
    .getByRole("button", { name: "Editar", exact: true })
    .click();
  await page.locator(".flow").waitFor();
  await page.getByRole("button", { name: "Testar", exact: true }).click();
  const s = page.locator(".scr"),
    go = (n) => s.getByRole("button", { name: n });
  await go("Quero o meu").click();
  await shot("shop-1");
  await go("Continuar").click({ force: true });
  await s.getByText("Escolhe as opções").waitFor();
  await s.getByRole("radio", { name: "Azul" }).click();
  await s.getByRole("radio", { name: /2 unidades/ }).click();
  assert.match(await s.locator(".qz-cart").textContent(), /27\.000 Kz/);
  await shot("shop-2");
  await go("Continuar").click();
  await s.getByRole("radio", { name: /Zona 1/ }).click();
  await s.locator("[name=name]").fill("Rita Exemplo");
  await s.locator("[name=phone]").fill("+244 923 111 222");
  await s.locator("[name=address]").fill("Bairro Azul, rua 3");
  await s.locator("[type=checkbox]").check();
  await go("Calcular a entrega").click();
  await page.waitForTimeout(2300);
  await shot("shop-3");
  await s.locator(".qz-sum").waitFor({ timeout: 9000 });
  await s.locator(".qz-cup input").fill("errado");
  await go("Aplicar").click();
  await s.getByText("Este cupão não existe").waitFor();
  await s.locator(".qz-cup input").fill("bemvindo10");
  await go("Aplicar").click();
  await s.locator(".qz-cup.on").waitFor();
  await page.waitForTimeout(1100);
  assert.match(await s.locator(".qz-tot .big").textContent(), /25\.300 Kz/);
  await shot("shop-4");
  await go("Confirmar encomenda").click();
  await s.getByText("Obrigado, Rita Exemplo!").waitFor();
  await shot("shop-5");
  await go(/Ver e guardar a proforma/).click();
  const frame = s.frameLocator(".qz-doc iframe");
  await frame.getByText("Pendente, a aguardar a entrega").waitFor();
  assert.ok(await frame.getByText("Bairro Azul, rua 3").isVisible());
  assert.ok(await s.locator(".qz-docbar .wa").isVisible());
  await shot("shop-6");
  const dl = page.waitForEvent("download", { timeout: 9000 });
  await s.getByRole("button", { name: "Guardar PDF" }).click();
  const file = await dl;
  assert.match(file.suggestedFilename(), /^Proforma-E-\d{6}-\w{4}\.pdf$/);
  if (shots) await file.saveAs(shots + "/proforma.pdf");
  await s.locator(".qz-docbar .x").click();
  await page.locator(".tst").getByRole("button", { name: "Fechar" }).click();
  await page.getByRole("tab", { name: /Encomendas/ }).click();
  const row = page.locator(".ord tbody tr").filter({ hasText: "Rita Exemplo" });
  await row.waitFor();
  await row.click();
  assert.match(
    await page.locator("tr.open").textContent(),
    /2× Auscultadores sem fio.*Azul.*BEMVINDO10/s,
  );
  await shot("orders");
  assert.match(
    decodeURIComponent(await page.locator("tr.open a.go").getAttribute("href")),
    /244923111222.*25\.300 Kz/s,
  );
  await page.getByRole("button", { name: "Passar para: Confirmada" }).click();
  assert.equal(await page.locator(".ord tbody select").first().inputValue(), "confirmed");
  await page.getByRole("button", { name: "Guia de entrega" }).click();
  await page.frameLocator(".paper iframe").getByText("A receber do cliente").waitFor();
  await shot("slip");
  await page.keyboard.press("Escape");
});
test("shop: swipe with the mouse, options at the end; every selling template opens", async () => {
  await home(1100, 860);
  await page.getByRole("button", { name: "Novo quiz" }).click();
  await page
    .locator("[data-t=swipe]")
    .getByRole("button", { name: "Experimentar", exact: true })
    .click();
  const s = page.locator(".scr");
  await s.getByRole("button", { name: "Ver a coleção" }).click();
  await page.waitForTimeout(400);
  const c = await mid(s.locator(".qz-swipe.top"));
  await page.mouse.move(c.x, c.y);
  await page.mouse.down();
  await page.mouse.move(c.x + 60, c.y, { steps: 4 });
  await shot("swipe");
  await page.mouse.move(c.x + 150, c.y, { steps: 4 });
  await page.mouse.up();
  await s.getByText("2 / 6").waitFor();
  await s.getByRole("button", { name: "Passar" }).click();
  await s.getByText("3 / 6").waitFor();
  assert.match(await s.locator(".qz-cart").textContent(), /1 produto/);
  await s.getByRole("button", { name: "Fechar a minha escolha" }).click({ force: true });
  await s.getByRole("radio", { name: "M", exact: true }).waitFor();
  assert.ok(await s.getByText("Escolhe as opções").isVisible());
  await shot("swipe-end");
  await page.keyboard.press("Escape");
  for (const id of ["cod", "store", "kit", "video", "food", "packs", "salon", "repair"]) {
    await page
      .locator(`[data-t=${id}]`)
      .getByRole("button", { name: "Experimentar", exact: true })
      .click();
    await page.waitForTimeout(400);
    if (shots) await page.locator(".scr").screenshot({ path: `${shots}/t-${id}.png` });
    await page.keyboard.press("Escape");
  }
});
test("published shop: the coupon is checked by the server and the order arrives", async () => {
  await home(390, 800, "/q/loja");
  assert.ok(!(await page.content()).includes("BEMVINDO10"));
  const go = (n) => page.getByRole("button", { name: n });
  await go("Quero o meu").click();
  await page.getByRole("radio", { name: "Preto" }).click();
  await shot("live-shop");
  await go("Continuar").click();
  await page.getByRole("radio", { name: /Zona 2/ }).click();
  await page.locator("[name=name]").fill("Ana");
  await page.locator("[name=phone]").fill("+244923000000");
  await page.locator("[name=address]").fill("Rua 1");
  await page.locator(".qz-c input").check();
  await go("Calcular a entrega").click();
  await page.locator(".qz-cup input").fill("BemVindo10", { timeout: 9000 });
  await page.keyboard.press("Enter");
  await page.locator(".qz-cup.on").waitFor();
  await go("Confirmar encomenda").click();
  await page.getByText("Obrigado, Ana!").waitFor();
  await page.waitForTimeout(400);
  const [o] = ordersFrom(loja, lojaStore.all(loja.id));
  assert.deepEqual(
    [o.total, o.coupon, o.seen, o.fields.address],
    [15500, "BEMVINDO10", undefined, "Rua 1"],
  );
  await go(/Ver e guardar a proforma/).click();
  assert.match(
    decodeURIComponent(await page.locator(".qz-docbar .wa").getAttribute("href")),
    /244900000000.*Pendente, a aguardar a entrega/s,
  );
  await shot("live-doc");
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
});
test("shop settings: coupon and details", async () => {
  await home();
  await page
    .locator(".qc")
    .filter({ hasText: "pagas na entrega" })
    .getByRole("button", { name: "Encomendas", exact: true })
    .click();
  await page.getByRole("button", { name: "Cupões e dados da loja" }).click();
  const sec = page
    .locator("section")
    .filter({ has: page.getByRole("heading", { name: "Cupões" }) });
  await sec.getByRole("button", { name: "Adicionar" }).click();
  await sec.locator("details[open] input").first().fill("NATAL");
  await sec.locator("details[open] select").selectOption("delivery");
  assert.deepEqual(
    (await funnel()).shop.coupons.map((c) => c.code),
    ["BEMVINDO10", "NATAL"],
  );
  assert.equal((await funnel()).shop.coupons[1].type, "delivery");
  await shot("shop-settings");
});
test("no script errors anywhere", () => assert.deepEqual(errors, []));
