// The published page: <div id="quiz"></div> + <script type="application/json" id="quiz-data">
import { mountQuiz } from "./runtime.js";
import { createPixels } from "./pixels.js";
import { parseVideo } from "../shared/video.js";

export function createSender(url, { wait = 1500 } = {}) {
  let queue = [],
    timer;
  function flush(leaving) {
    clearTimeout(timer);
    timer = null;
    if (!queue.length) return;
    const events = queue.splice(0, 50),
      body = JSON.stringify({ events });
    // text/plain keeps the request simple, so it also works from another domain and while the page closes.
    if (leaving && navigator.sendBeacon?.(url, new Blob([body], { type: "text/plain" }))) return;
    fetch(url, {
      method: "POST",
      body,
      keepalive: body.length < 60_000,
      headers: { "content-type": "text/plain" },
    })
      .then((r) => {
        if (r.status >= 500) throw 0;
      })
      .catch(() => {
        if (queue.length < 200) queue.unshift(...events);
        timer ??= setTimeout(flush, 8000);
      });
  }
  addEventListener("pagehide", () => flush(true));
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") flush(true);
  });
  return (e) => {
    queue.push(e);
    if (["lead", "click", "conversion", "order"].includes(e.type)) flush(true);
    else timer ??= setTimeout(flush, wait);
  };
}

export function boot(
  root = document.getElementById("quiz"),
  data = JSON.parse(document.getElementById("quiz-data").textContent),
) {
  const { funnel, collectUrl, couponUrl, ownHosts = [] } = data,
    send = collectUrl ? createSender(collectUrl) : null,
    early = [];
  let quiz = null;
  // The visitor accepted: tell the server too. It adds the tokens and checks that the owner asked for this event.
  const report = (name, eventId) => {
    if (!quiz) {
      early.push([name, eventId]);
      return;
    }
    send?.({
      id: "c" + eventId,
      sid: quiz.sid,
      vid: quiz.vid,
      type: "conversion",
      at: Date.now(),
      data: {
        name,
        eventId,
        url: location.origin + location.pathname,
        fbp: cookie("_fbp"),
        fbc: cookie("_fbc"),
        ttp: cookie("_ttp"),
        ttclid: new URLSearchParams(location.search).get("ttclid") || undefined,
      },
    });
  };
  const pixels = createPixels(funnel, { server: report });
  quiz = mountQuiz(root, funnel, {
    mode: "live",
    pixels,
    onEvent: send,
    checkCoupon: couponUrl
      ? (code) =>
          fetch(couponUrl, {
            method: "POST",
            body: JSON.stringify({ code }),
            headers: { "content-type": "text/plain" },
          }).then((r) => r.json())
      : undefined,
    resolveVideo: (s) => parseVideo(s, { ownHosts }),
  });
  early.splice(0).forEach((a) => report(...a));
  return quiz;
}
const cookie = (n) => document.cookie.match(new RegExp("(?:^|; )" + n + "=([^;]*)"))?.[1];
if (typeof document !== "undefined" && document.getElementById("quiz-data")) boot();
