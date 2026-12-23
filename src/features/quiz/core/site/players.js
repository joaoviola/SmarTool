// One way to talk to every video: position, end, sound. Real position for files, the app's own VSL player, YouTube and Vimeo.
// Anything else falls back to the time the step has been open.
const libs = {};
const script = (src, wait) =>
  (libs[src] ??= new Promise((ok, no) => {
    wait(ok);
    const s = document.createElement("script");
    s.src = src;
    s.async = true;
    s.onload = () => {
      if (src.includes("vimeo")) window.Vimeo?.Player ? ok(window.Vimeo) : no();
    };
    s.onerror = no;
    document.head.append(s);
    setTimeout(no, 6000);
  }));
const loadYouTube = () =>
  window.YT?.Player
    ? Promise.resolve(window.YT)
    : script("https://www.youtube.com/iframe_api", (ok) => {
        const old = window.onYouTubeIframeAPIReady;
        window.onYouTubeIframeAPIReady = () => {
          old?.();
          ok(window.YT);
        };
      });
const loadVimeo = () =>
  window.Vimeo?.Player
    ? Promise.resolve(window.Vimeo)
    : script("https://player.vimeo.com/api/player.js", () => {});

// on: { time(seconds, percent, ended), unknown() }. Returns { sound() } once it can be used.
export function connectPlayer(video, frame, { time, unknown, alive }) {
  if (video.provider === "youtube")
    return loadYouTube()
      .then(
        (YT) =>
          new Promise((ok) => {
            const p = new YT.Player(frame, {
              events: {
                onReady: () => {
                  const tick = () => {
                    if (!alive()) return;
                    const d = p.getDuration?.() || 0,
                      s = p.getCurrentTime?.() || 0;
                    if (s > 0) time(s, d ? (s / d) * 100 : 0, p.getPlayerState?.() === 0);
                    setTimeout(tick, 500);
                  };
                  tick();
                  ok({
                    sound() {
                      p.unMute();
                      p.setVolume(100);
                      p.seekTo(0, true);
                      p.playVideo();
                    },
                  });
                },
              },
            });
          }),
      )
      .catch(() => {
        unknown();
        return null;
      });
  if (video.provider === "vimeo")
    return loadVimeo()
      .then((V) => {
        const p = new V.Player(frame);
        p.on("timeupdate", (e) => alive() && time(e.seconds, e.percent * 100, false));
        p.on("ended", () => alive() && time(Infinity, 100, true));
        return {
          sound() {
            p.setMuted(false);
            p.setVolume(1);
            p.setCurrentTime(0);
            p.play();
          },
        };
      })
      .catch(() => {
        unknown();
        return null;
      });
  if (video.provider !== "own") unknown();
  return Promise.resolve(null);
}
// Address of the player with "start by itself, without sound" and the switches its library needs.
export function playerUrl(video, { autoplay }) {
  const u = new URL(video.src);
  if (video.provider === "youtube") {
    u.searchParams.set("enablejsapi", "1");
    if (typeof location !== "undefined" && location.origin !== "null")
      u.searchParams.set("origin", location.origin);
    if (autoplay) {
      u.searchParams.set("autoplay", "1");
      u.searchParams.set("mute", "1");
    }
  }
  if (video.provider === "vimeo" && autoplay) {
    u.searchParams.set("autoplay", "1");
    u.searchParams.set("muted", "1");
  }
  return u.href;
}
