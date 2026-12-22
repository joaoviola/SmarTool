import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Talks to a YouTube embed over postMessage, without loading YouTube's own script.
 *
 * `enablejsapi=1` makes the frame answer a `listening` handshake with a stream of
 * `infoDelivery` messages carrying the current time, the duration and the state. That is all
 * this player needs, and it keeps the frame itself untouchable: no YouTube code runs on the page
 * and no click can reach their interface.
 */

export type YtState = {
  at: number;
  total: number;
  playing: boolean;
  ready: boolean;
};

type Info = { currentTime?: number; duration?: number; playerState?: number };

export function useYouTube(frame: React.RefObject<HTMLIFrameElement | null>, videoId: string) {
  const [state, setState] = useState<YtState>({ at: 0, total: 0, playing: false, ready: false });
  // The furthest point actually watched, which is what "no skipping ahead" is measured against.
  const watched = useRef(0);

  const send = useCallback(
    (func: string, args: unknown[] = []) => {
      frame.current?.contentWindow?.postMessage(
        JSON.stringify({ event: "command", func, args }),
        "*",
      );
    },
    [frame],
  );

  useEffect(() => {
    watched.current = 0;
    setState({ at: 0, total: 0, playing: false, ready: false });
  }, [videoId]);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (!/youtube(-nocookie)?\.com$/.test(new URL(event.origin).hostname.replace(/^www\./, "")))
        return;
      let payload: { event?: string; info?: Info };
      try {
        payload = JSON.parse(String(event.data)) as typeof payload;
      } catch {
        return;
      }
      if (payload.event === "onReady" || payload.event === "initialDelivery") {
        setState((current) => ({ ...current, ready: true }));
      }
      const info = payload.info;
      if (!info) return;
      setState((current) => {
        const at = typeof info.currentTime === "number" ? info.currentTime : current.at;
        if (at > watched.current) watched.current = at;
        return {
          at,
          total:
            typeof info.duration === "number" && info.duration > 0 ? info.duration : current.total,
          playing:
            info.playerState === 1
              ? true
              : info.playerState === undefined
                ? current.playing
                : false,
          ready: true,
        };
      });
    };

    window.addEventListener("message", onMessage);
    // The frame only starts reporting once it has been asked to.
    const handshake = setInterval(() => {
      frame.current?.contentWindow?.postMessage(
        JSON.stringify({ event: "listening", id: 1, channel: "widget" }),
        "*",
      );
    }, 500);

    return () => {
      window.removeEventListener("message", onMessage);
      clearInterval(handshake);
    };
  }, [frame, videoId]);

  return { state, send, watched };
}

/**
 * YellowVSL's curve: the bar runs ahead of the clock early on, so the first minutes do not feel
 * like nothing is happening. 10% of the video shows as 30%, half shows as three quarters, and
 * the two meet again at the end, so the bar never lies about being finished.
 */
export function smartPercent(fraction: number): number {
  // A burst at the start, then alternating bursts and eases — never a flat stretch, because
  // a bar that appears to stall is a bar the viewer stops believing. It runs well ahead of
  // the real time the whole way, so a long video feels short, and still lands on 100% at the
  // exact second the video ends.
  const points: [number, number][] = [
    [0, 0],
    [0.05, 0.2],
    [0.1, 0.31],
    [0.2, 0.46],
    [0.3, 0.57],
    [0.4, 0.65],
    [0.5, 0.71],
    [0.65, 0.8],
    [0.8, 0.88],
    [0.9, 0.94],
    [1, 1],
  ];
  const at = Math.min(1, Math.max(0, fraction));
  for (let index = 1; index < points.length; index += 1) {
    const [x1, y1] = points[index - 1] as [number, number];
    const [x2, y2] = points[index] as [number, number];
    if (at <= x2) {
      const span = x2 - x1 || 1;
      return (y1 + ((at - x1) / span) * (y2 - y1)) * 100;
    }
  }
  return 100;
}
