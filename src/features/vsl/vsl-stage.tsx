import { Clock, Eye, Pause, Play, RotateCcw, VolumeX } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import { cn } from "@/lib/utils";

import { smartPercent, useYouTube } from "./use-yt";
import { parseStored, VSL_SHAPES, type VslSettings } from "./vsl";

/**
 * The player itself, as React.
 *
 * It was a generated HTML string inside a sandboxed `srcdoc` iframe before, and YouTube simply
 * refuses to play there: a sandbox gives the document a null origin, and the embed checks it.
 * Rendering on the real page fixes that, and has the side effect that the builder's preview is
 * the live thing rather than a picture of it.
 *
 * YouTube's own interface is removed the same way as before: every switch that draws it is off,
 * and a transparent layer over the frame swallows clicks so nothing reaches it.
 */

/** The time zone's city: the machine's own setting, which a VPN does not touch. */
function zoneCity(): string {
  try {
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone ?? "";
    return (zone.split("/").pop() ?? "").replace(/_/g, " ");
  } catch {
    return "";
  }
}

/**
 * Where the visitor is actually coming from.
 *
 * The time zone alone gets it wrong for anyone behind a VPN — the machine keeps saying Luanda
 * while the traffic arrives from Lisbon — so the connection is asked first and the time zone is
 * only the fallback. The lookup never blocks the page: the zone's city shows immediately and is
 * replaced if the answer differs.
 */
function useVisitorCity(): string {
  const [city, setCity] = useState(zoneCity);

  useEffect(() => {
    const stop = new AbortController();
    void (async () => {
      try {
        const answer = await fetch("https://ipwho.is/?fields=city", { signal: stop.signal });
        const body = (await answer.json()) as { city?: unknown };
        if (typeof body.city === "string" && body.city.trim()) setCity(body.city.trim());
      } catch {
        // The time zone's city stays. A blocked or missing lookup is not worth a broken line.
      }
    })();
    return () => stop.abort();
  }, []);

  return city;
}

/** A word the owner wrapped in *asterisks*, picked out of a line of plain text. */
const URGENT_EFFECT: Record<string, string> = {
  heartbeat: "animate-heartbeat",
  breathe: "animate-breathe",
  blink: "animate-blink-steady",
  shake: "animate-shake",
  none: "",
};

function marked(text: string, colour: string) {
  return text.split(/(\*[^*\n]+\*)/g).map((piece, index) =>
    piece.startsWith("*") && piece.endsWith("*") && piece.length > 2 ? (
      <strong key={index} className="font-extrabold" style={{ color: colour }}>
        {piece.slice(1, -1)}
      </strong>
    ) : (
      piece
    ),
  );
}

/** A hex colour at a given strength, for the strip under the controls. */
function withAlpha(hex: string, percent: number): string {
  const step = Math.round((Math.min(100, Math.max(0, percent)) / 100) * 255);
  return `${hex}${step.toString(16).padStart(2, "0")}`;
}

function useCountdown(seconds: number): { text: string | null; left: number } {
  const [left, setLeft] = useState<number | null>(null);

  useEffect(() => {
    if (!seconds) return setLeft(null);
    // Counted from the moment this visitor opened the page, so the offer closes for each of
    // them in turn rather than all at once on a date that goes stale the day after.
    const end = Date.now() + seconds * 1000;
    const tick = () => setLeft(Math.max(0, end - Date.now()));
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [seconds]);

  if (left === null) return { text: null, left: 0 };
  const pad = (value: number) => String(value).padStart(2, "0");
  const text = [
    pad(Math.floor(left / 3_600_000)),
    pad(Math.floor((left % 3_600_000) / 60_000)),
    pad(Math.floor((left % 60_000) / 1000)),
  ].join(":");
  return { text, left: Math.floor(left / 1000) };
}

function useWatchers(on: boolean, from: number, to: number): number {
  const [count, setCount] = useState(from);

  useEffect(() => {
    if (!on) return;
    const top = Math.max(from + 1, to);
    setCount(from + Math.floor(Math.random() * (top - from)));
    // Drifts by one, the way a real counter would, instead of sitting still.
    const timer = setInterval(
      () =>
        setCount((n) => {
          const step = (Math.random() < 0.5 ? -1 : 1) * (1 + Math.floor(Math.random() * 2));
          return Math.min(top, Math.max(from, n + step));
        }),
      4000 + Math.random() * 4000,
    );
    return () => clearInterval(timer);
  }, [on, from, to]);

  return count;
}

export function VslStage({
  videoId,
  settings,
  storageId,
  className,
  onCtaClick,
}: {
  videoId: string;
  settings: VslSettings;
  storageId?: string | undefined;
  className?: string | undefined;
  /** Fires the owner's chosen conversion. Absent in the builder preview, where nothing counts. */
  onCtaClick?: (() => void) | undefined;
}) {
  const page = settings.mode === "page";
  const frame = useRef<HTMLIFrameElement | null>(null);
  const { state, send, watched } = useYouTube(frame, videoId);
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(0);
  const [muted, setMuted] = useState(true);
  const [resumeAt, setResumeAt] = useState(0);
  const [played, setPlayed] = useState(0);
  const [speed, setSpeed] = useState(1);
  const [paused, setPaused] = useState(false);

  // Earned, not merely showing: `played` only ever moves while actually watching, and it is
  // restored from the last visit, so neither of these is taken back by a reload.
  // Nothing appears until this visitor presses play, in this visit. Restored seconds still
  // count once they do — they do not have to earn the offer twice — but a stored clock alone
  // must never bring the button out over a frame nobody has chosen to watch.
  const started = !muted;
  const showClock = page && settings.deadline > 0 && started && played >= settings.deadlineAt;
  const countdown = useCountdown(showClock ? settings.deadline : 0);
  const clock = countdown.text;
  const watching = useWatchers(
    page && settings.watchers,
    settings.watchersFrom,
    settings.watchersTo,
  );
  const city = useVisitorCity();

  // Every switch that would draw YouTube's own interface is off here. On a Short they are
  // ignored, which is what the crop below is for.
  const source = parseStored(videoId);
  const src = !source.id
    ? ""
    : source.kind === "drive"
      ? // Drive hosts the file and plays it itself; the cover over the frame does the rest.
        `https://drive.google.com/file/d/${source.id}/preview`
      : `https://www.youtube-nocookie.com/embed/${source.id}?autoplay=1&mute=1&controls=0&modestbranding=1&rel=0&iv_load_policy=3&disablekb=1&fs=0&playsinline=1&enablejsapi=1`;

  const ratio = VSL_SHAPES[settings.shape];
  /**
   * The frame, sized so the video covers the box and YouTube's chrome falls outside it.
   *
   * Stretching only downwards works on a wide box and fails on a tall one: YouTube letterboxes
   * its 16:9 picture inside whatever shape the frame is, so a narrow, very tall frame renders a
   * thin strip of video floating in black. The width has to grow first, until the picture is
   * tall enough to cover the box; only then does the extra height push the chrome out of sight.
   */
  const bleed = settings.zoom * 10;
  // How wide the frame must be, as a share of the box, for a 16:9 picture to cover its height.
  // A little over, never under: a border eats into the frame's own width, and a picture that
  // falls two pixels short of the box leaves a black hairline along the edge.
  const overscan = 1.04;
  const widthPercent = Math.max(100, (16 / 9 / ratio) * 100) * overscan;
  // How tall that picture then is, as a share of the box's height.
  const picturePercent = Math.max(100, ratio * (9 / 16) * 100) * overscan;
  const length = settings.videoSeconds > 0 ? settings.videoSeconds : state.total;
  const ended = length > 0 && played >= length;
  // The last stretch, where the countdown and the button take on the second colour and start
  // beating. Without a stated length there is no "almost over" to know about.
  const urgentByClock =
    settings.deadline > 0 && clock !== null && countdown.left <= settings.urgentFrom;
  const urgentByVideo =
    settings.deadline === 0 &&
    length > 0 &&
    !ended &&
    played > 0 &&
    played >= Math.max(0, length - settings.urgentFrom);
  const urgent = urgentByClock || urgentByVideo;

  const hazy = muted || paused || ended;
  const crop = {
    width: `${widthPercent}%`,
    height: `calc(${picturePercent}% + ${bleed * 2}px)`,
    left: "50%",
    top: "50%",
    // Scaled up a touch while blurred, so the blur has picture to feed on at the edges
    // instead of smearing the black beyond them inwards.
    transform: `translate(-50%, -50%)${hazy ? " scale(1.08)" : ""}`,
    filter: hazy ? "blur(14px)" : "none",
    transition: "filter 400ms ease",
  };

  useEffect(() => {
    if (!settings.fakeLoading || muted) return;
    setLoading(true);
    setLoaded(0);
    const start = Date.now();
    const span = Math.max(1, settings.loadingSeconds * 1000);
    const ticker = setInterval(() => {
      setLoaded(Math.min(100, ((Date.now() - start) / span) * 100));
    }, 100);
    const timer = setTimeout(() => {
      clearInterval(ticker);
      setLoaded(100);
      setLoading(false);
    }, span);
    return () => {
      clearInterval(ticker);
      clearTimeout(timer);
    };
  }, [settings.fakeLoading, settings.loadingSeconds, muted, videoId]);

  // Where they stopped last time, offered rather than forced on them.
  useEffect(() => {
    if (!settings.resume || !storageId) return;
    try {
      const saved = Number(window.localStorage.getItem(`smartmind-vsl-at:${storageId}`) ?? 0);
      if (saved > 15) setResumeAt(saved);
    } catch {
      // Private browsing: there is simply nothing to resume.
    }
  }, [settings.resume, storageId]);

  useEffect(() => {
    if (!settings.resume || !storageId || state.at < 5) return;
    try {
      window.localStorage.setItem(`smartmind-vsl-at:${storageId}`, String(Math.floor(state.at)));
    } catch {
      // The player works the same without it.
    }
  }, [settings.resume, storageId, state.at]);

  /**
   * Leaving counts as stopping. Someone who clicks away from an ad and comes back later must be
   * met with "carry on where you left off", not with the pitch from the top — and a browser
   * closed on a phone never runs a normal cleanup, so the write has to happen on the way out.
   */
  useEffect(() => {
    const keep = () => {
      if (!storageId) return;
      try {
        const total = banked.current + (since.current === null ? 0 : Date.now() - since.current);
        const seconds = Math.floor(total / 1000);
        if (seconds > 0) {
          window.localStorage.setItem(`smartmind-vsl-played:${storageId}`, String(seconds));
          window.localStorage.setItem(`smartmind-vsl-at:${storageId}`, String(seconds));
        }
      } catch {
        // The player works the same without it.
      }
    };
    const onHide = () => {
      if (document.visibilityState === "hidden") keep();
    };
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", keep);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", keep);
    };
  }, [storageId]);

  // Before the first tap the frame shows a short loop, not the whole video playing out silently.
  useEffect(() => {
    if (!muted) return;
    const timer = setInterval(() => {
      // Said again every half second, because the frame ignores everything until its own
      // script is listening, and nothing tells us when that happens.
      send("mute");
      send("playVideo");
      if (state.at > settings.loopSeconds) send("seekTo", [0, true]);
    }, 500);
    return () => clearInterval(timer);
  }, [muted, state.at, settings.loopSeconds, send]);

  // Skipping ahead is undone the moment it happens; going back over what was watched is allowed.
  useEffect(() => {
    if (!settings.noSkip || !state.total) return;
    if (state.at > watched.current + 2) send("seekTo", [watched.current, true]);
  }, [settings.noSkip, state.at, state.total, send, watched]);

  /**
   * Repeats a command for a few seconds. The frame only obeys once its own script is listening,
   * and a tap that lands a moment too early used to be swallowed in silence — leaving a video
   * that looked stuck and controls that did nothing. Saying it again costs nothing.
   */
  const insist = (run: () => void) => {
    run();
    let times = 0;
    const timer = setInterval(() => {
      run();
      times += 1;
      if (times >= 12) clearInterval(timer);
    }, 250);
  };

  /**
   * Back to the beginning, by hand. Everything the owner wants to test again goes with it —
   * the clock, the countdown and the button — because testing an offer that only appears once
   * per browser means clearing site data between every try.
   */
  const replay = () => {
    banked.current = 0;
    since.current = Date.now();
    setPlayed(0);
    try {
      if (storageId) {
        window.localStorage.removeItem(`smartmind-vsl-played:${storageId}`);
        window.localStorage.removeItem(`smartmind-vsl-at:${storageId}`);
      }
    } catch {
      // The player works the same without it.
    }
    setResumeAt(0);
    setPaused(false);
    setMuted(true);
    insist(() => {
      send("seekTo", [0, true]);
      send("playVideo");
    });
  };

  const tap = () => {
    if (ended) return;
    if (muted) {
      setMuted(false);
      setPaused(false);
      insist(() => {
        send("unMute");
        send("setVolume", [100]);
        // Sound from the middle of a pitch is no use: it restarts, or picks up where they stopped.
        send("seekTo", [resumeAt || 0, true]);
        send("playVideo");
      });
      return;
    }
    const goingToPause = !paused;
    setPaused(goingToPause);
    send(goingToPause ? "pauseVideo" : "playVideo");
  };

  /**
   * The button's own clock. It starts at the first tap — the moment the pitch actually begins —
   * and stops while paused, so the minute the owner types is the minute of the video they mean.
   * It asks the video nothing: a message the frame never sends can no longer keep the button
   * hidden for ever, and a page left open before playing cannot bring it out early.
   */
  const since = useRef<number | null>(null);
  const banked = useRef(0);

  /**
   * The watched time is kept with the resume point, so a reload does not take the button and
   * the countdown back off the screen. Someone who sat through the pitch has earned the offer;
   * refreshing the page must not make them earn it twice.
   */
  useEffect(() => {
    if (!storageId) return;
    try {
      const saved = window.localStorage.getItem(`smartmind-vsl-played:${storageId}`);
      const seconds = saved === null ? 0 : Number(saved);
      if (Number.isFinite(seconds) && seconds > 0) {
        banked.current = seconds * 1000;
        setPlayed(Math.floor(seconds));
      }
    } catch {
      // The player works the same without it.
    }
  }, [storageId]);

  useEffect(() => {
    if (!storageId || played <= 0) return;
    try {
      window.localStorage.setItem(`smartmind-vsl-played:${storageId}`, String(played));
    } catch {
      // The player works the same without it.
    }
  }, [storageId, played]);
  useEffect(() => {
    if (muted || paused) {
      // Bank what was watched and stop. Paused time is not watching time.
      if (since.current !== null) {
        banked.current += Date.now() - since.current;
        since.current = null;
      }
      return;
    }
    since.current = Date.now();
    // Read against the real clock, four times a second. Counting +1 per tick drifts: a
    // browser throttles a background tab and the typed minute silently becomes a later one.
    const timer = setInterval(() => {
      const total = banked.current + (since.current === null ? 0 : Date.now() - since.current);
      setPlayed(Math.floor(total / 1000));
    }, 250);
    return () => clearInterval(timer);
  }, [muted, paused]);
  const fraction = length > 0 ? Math.min(1, played / length) : 0;
  const percent = settings.smartProgress ? smartPercent(fraction) : fraction * 100;
  const showCta =
    started && Boolean(settings.ctaText && settings.ctaUrl) && played >= settings.ctaSeconds;

  return (
    <div
      className={cn("w-full overflow-auto", className)}
      style={{ background: settings.background }}
    >
      {page && (
        <div className="mx-auto max-w-5xl px-4 pt-12 pb-1 text-center text-white sm:pt-16">
          {settings.logoUrl ? (
            <img src={settings.logoUrl} alt="" className="mx-auto mb-3 max-h-13 object-contain" />
          ) : (
            settings.logoText && (
              <p
                className="mb-3 text-2xl font-black tracking-[-0.03em] uppercase"
                style={{ color: settings.headlineColour }}
              >
                {settings.logoText}
              </p>
            )
          )}
          {settings.headline && (
            <h1
              className="text-[clamp(1.5rem,4vw,2.5rem)] leading-tight font-extrabold tracking-[-0.02em]"
              style={{ color: settings.headlineColour }}
            >
              {settings.headline}
            </h1>
          )}
          {settings.subhead && (
            <p
              className="mx-auto mt-2 max-w-2xl text-[clamp(0.9rem,2vw,1.1rem)] leading-snug whitespace-pre-line opacity-85"
              style={{ color: settings.subheadColour }}
            >
              {marked(settings.subhead, settings.markColour)}
            </p>
          )}
          {settings.watchers && (
            <p className="mx-auto mt-2.5 mb-3 flex w-fit max-w-full items-baseline justify-center gap-1.5 text-[clamp(0.8rem,2.6vw,0.95rem)] font-semibold">
              <Eye
                className="size-[1.1em] shrink-0 translate-y-[0.1em] animate-blink-steady"
                style={{ color: settings.cityColour }}
                aria-hidden="true"
              />
              <span className="text-balance">
                {watching} pessoas também estão a assistir agora
                {city && (
                  <>
                    {" em "}
                    <strong className="font-extrabold" style={{ color: settings.cityColour }}>
                      {city}
                    </strong>
                  </>
                )}
              </span>
            </p>
          )}
        </div>
      )}

      <div
        className="relative mx-auto w-full overflow-hidden bg-black"
        style={{
          aspectRatio: String(ratio),
          maxWidth: ratio < 1 ? "min(100%, 26rem)" : "min(100%, 64rem)",
          ...(settings.fitScreen
            ? {
                maxHeight: page ? "58svh" : "72svh",
                width: "auto",
                minWidth: 0,
                margin: "0 auto",
              }
            : {}),
          // Rounded whether or not there is a border: a bare square frame looks unfinished,
          // and the corners are what make the border read as a frame rather than a stripe.
          borderRadius: "18px",
          ...(settings.border
            ? { border: `${settings.borderWidth}px solid ${settings.borderColour}` }
            : {}),
        }}
      >
        {src && (
          <iframe
            ref={frame}
            src={src}
            title="VSL"
            className="pointer-events-none absolute border-0"
            style={crop}
            allow="autoplay; encrypted-media; picture-in-picture"
          />
        )}
        {/* Always there, end included: anyone can watch it again without the page doing it for them. */}
        <button
          type="button"
          onClick={replay}
          aria-label="repetir do início"
          title="Repetir do início"
          className="absolute top-2 right-2 z-30 rounded-full p-2 text-white/90 shadow-lg backdrop-blur-sm transition-colors hover:text-white"
          style={{ background: withAlpha(settings.barColour, Math.max(45, settings.barOpacity)) }}
        >
          <RotateCcw className="size-4" aria-hidden="true" />
        </button>

        {/* Swallows every click so nothing reaches YouTube's own interface. */}
        <button
          type="button"
          aria-label="play"
          className="absolute inset-0 cursor-pointer bg-transparent"
          onClick={tap}
        />

        {(muted || paused || ended) && (
          <button
            type="button"
            onClick={tap}
            className="absolute top-1/2 left-1/2 flex w-[min(78%,22rem)] -translate-x-1/2 -translate-y-1/2 animate-heartbeat flex-col items-center gap-1 rounded-xl px-6 py-5 text-center font-bold text-white shadow-2xl backdrop-blur-[2px]"
            style={{ background: `${ended ? settings.urgentColour : settings.playColour}D9` }}
          >
            <span className="text-[clamp(0.85rem,2.4vw,1.05rem)] leading-tight">
              {ended
                ? settings.endText || "A sua oportunidade termina agora"
                : paused
                  ? "Continuar onde parou"
                  : resumeAt > 0 && settings.resume
                    ? "Continuar de onde parou"
                    : settings.noticeText || "Seu vídeo já começou"}
            </span>
            {ended ? (
              <Clock
                className={cn(
                  "size-[clamp(2rem,7vw,3rem)] stroke-[1.5]",
                  URGENT_EFFECT[settings.urgentEffect] || "animate-heartbeat",
                )}
                aria-hidden="true"
              />
            ) : paused ? (
              <Play className="size-[clamp(2rem,7vw,3rem)] stroke-[1.5]" aria-hidden="true" />
            ) : (
              <VolumeX className="size-[clamp(2rem,7vw,3rem)] stroke-[1.5]" aria-hidden="true" />
            )}
            <span className="text-[clamp(0.85rem,2.4vw,1.05rem)] leading-tight">
              {ended
                ? "Garanta a sua vaga abaixo"
                : paused
                  ? "Clique para continuar"
                  : "Clique para ouvir"}
            </span>
          </button>
        )}

        {/*
          The bar and the controls live on a strip of their own along the foot of the video, the
          way a real player does, and the strip is the owner's: their colour, their weight of
          glass. Hung below the frame they looked like two separate things.
        */}
        {(settings.progress || settings.controls || loading) && (
          <div
            className={cn(
              "absolute inset-x-0 bottom-0 flex flex-col",
              settings.barBlur && "backdrop-blur-md",
            )}
            style={{
              background: withAlpha(settings.barColour, settings.barOpacity),
              borderBottomLeftRadius: "inherit",
              borderBottomRightRadius: "inherit",
            }}
          >
            {settings.progress && (
              <div className="h-2.5 w-full bg-white/20">
                <span
                  className="block h-full transition-all duration-500"
                  style={{
                    // Empty until they actually start: the teaser loop is not progress.
                    width: muted ? "0%" : `${percent}%`,
                    background: settings.progressColour,
                  }}
                />
              </div>
            )}
            {settings.controls && (
              <div className="flex items-center gap-1 px-2 py-1.5 text-white">
                <button type="button" aria-label="pausa" className="px-2 py-1" onClick={tap}>
                  {paused || muted ? (
                    <Play className="size-5" aria-hidden="true" />
                  ) : (
                    <Pause className="size-5" aria-hidden="true" />
                  )}
                </button>
                {/* A paused pitch is a lost one, so the strip itself asks them back in. */}
                {paused && (
                  <button
                    type="button"
                    onClick={tap}
                    className="truncate px-1 text-xs font-bold opacity-90"
                  >
                    Continuar onde parou
                  </button>
                )}
                {([1, 1.25, 1.5, 2] as const).map((rate) => (
                  <button
                    key={rate}
                    type="button"
                    onClick={() => {
                      setSpeed(rate);
                      insist(() => send("setPlaybackRate", [rate]));
                    }}
                    className={cn(
                      "rounded-full px-2.5 py-1 text-xs font-bold transition-colors",
                      speed === rate ? "bg-white/25" : "opacity-70 hover:opacity-100",
                    )}
                  >
                    {rate}x
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* The clock sits directly over the button it belongs to, not adrift further down. */}
      {clock && (
        <div
          className={cn(
            "mx-auto mt-2 max-w-md px-4 py-0.5 text-center text-white",
            urgent && URGENT_EFFECT[settings.urgentEffect],
          )}
        >
          <p className="flex items-center justify-center gap-1.5 text-xs font-bold tracking-[0.08em] uppercase opacity-75">
            <Clock className="size-[1.1em]" aria-hidden="true" />
            {settings.deadlineText || "A oferta fecha em"}
          </p>
          <p
            className="mt-0.5 text-[clamp(1.7rem,5.5vw,2.5rem)] font-extrabold tabular-nums transition-colors duration-700"
            style={{ color: urgent ? settings.urgentColour : settings.progressColour }}
          >
            {clock}
          </p>
        </div>
      )}

      {showCta && (
        <div className="flex justify-center px-6 pt-2 pb-5">
          <a
            href={settings.ctaUrl}
            rel="noopener"
            onClick={() => onCtaClick?.()}
            className={cn(
              "rounded-[10px] px-8 py-4 text-[17px] font-extrabold text-white transition-colors duration-700",
              urgent && URGENT_EFFECT[settings.urgentEffect],
            )}
            style={{ background: urgent ? settings.urgentColour : settings.progressColour }}
          >
            {settings.ctaText}
          </a>
        </div>
      )}

      {page && (
        <div className="mx-auto max-w-5xl px-4 pb-16 text-white">
          {settings.offer && (
            <p className="mx-auto mt-6 max-w-3xl leading-relaxed whitespace-pre-line opacity-90">
              {marked(settings.offer, settings.markColour)}
            </p>
          )}
          {(settings.footerText || settings.privacyText) && (
            <footer className="mx-auto mt-10 max-w-3xl border-t border-white/10 pt-5 text-center">
              {settings.privacyText && (
                <p
                  className="mx-auto max-w-2xl text-[11px] leading-relaxed whitespace-pre-line opacity-60"
                  style={{ color: settings.footerColour }}
                >
                  {settings.privacyText}
                </p>
              )}
              {settings.footerText && (
                <p
                  className="mt-3 text-xs font-semibold opacity-75"
                  style={{ color: settings.footerColour }}
                >
                  {settings.footerText.replace("{ano}", String(new Date().getFullYear()))}
                </p>
              )}
            </footer>
          )}
        </div>
      )}
    </div>
  );
}
