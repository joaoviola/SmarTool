import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useEffect } from "react";

import type { PageTracking } from "@/features/page-studio/pages";
import { VslStage } from "@/features/vsl/vsl-stage";
import { vslPublicOptions } from "@/features/vsl/vsl.queries";

/**
 * The published VSL, open to anyone: this is the address the owner shares or embeds.
 *
 * It is a real page rather than a sandboxed frame, because YouTube refuses to play inside a
 * sandbox — the document has no origin there and the embed checks it.
 */
export const Route = createFileRoute("/v/$playerId")({
  loader: async ({ context, params }) => {
    await context.queryClient.ensureQueryData(vslPublicOptions(params.playerId));
  },
  component: PublicVsl,
});

/**
 * The click, reported to whoever is listening, under the name each platform expects. The owner
 * picks the event: a button that books a call is not a Purchase, and telling Meta it is teaches
 * the auction to find the wrong people.
 */
function fireConversion(tracking: PageTracking) {
  if (tracking.clickEvent === "none") return;
  const name = tracking.clickEvent;
  const win = window as unknown as {
    fbq?: (...args: unknown[]) => void;
    ttq?: { track: (...args: unknown[]) => void };
    gtag?: (...args: unknown[]) => void;
  };
  if (tracking.meta.some((entry) => entry.id)) win.fbq?.("track", name);
  if (tracking.tiktok.some((entry) => entry.id)) win.ttq?.track(name);
  if (tracking.ga4.some((entry) => entry.id)) win.gtag?.("event", name);
}

/** Loads the owner's pixels once. Only ids travel here; tokens live on their host. */
function usePixels(tracking: PageTracking) {
  useEffect(() => {
    const add = (src: string) => {
      const tag = document.createElement("script");
      tag.async = true;
      tag.src = src;
      document.head.appendChild(tag);
      return tag;
    };
    const added: HTMLScriptElement[] = [];
    const layer = (window as unknown as { dataLayer?: unknown[] }).dataLayer ?? [];
    (window as unknown as { dataLayer: unknown[] }).dataLayer = layer;

    for (const entry of tracking.ga4) {
      if (!entry.id) continue;
      added.push(add(`https://www.googletagmanager.com/gtag/js?id=${entry.id}`));
      layer.push(["js", new Date()]);
      layer.push(["config", entry.id]);
    }
    for (const entry of tracking.gtm) {
      if (!entry.id) continue;
      layer.push({ "gtm.start": Date.now(), event: "gtm.js" });
      added.push(add(`https://www.googletagmanager.com/gtm.js?id=${entry.id}`));
    }
    for (const entry of tracking.meta) {
      if (!entry.id) continue;
      added.push(add(`https://connect.facebook.net/en_US/fbevents.js`));
      const start = document.createElement("script");
      start.textContent = `fbq && fbq('init','${entry.id}') && fbq('track','PageView');`;
      document.head.appendChild(start);
      added.push(start);
    }
    return () => added.forEach((tag) => tag.remove());
  }, [tracking]);
}

function PublicVsl() {
  const { playerId } = Route.useParams();
  const { data } = useSuspenseQuery(vslPublicOptions(playerId));
  usePixels(data.tracking);

  // The page the app paints around its own screens would show through behind the player, so
  // the owner's background is put on the document itself and taken off again on the way out.
  useEffect(() => {
    const previous = document.body.style.background;
    document.body.style.background = data.settings.background;
    return () => {
      document.body.style.background = previous;
    };
  }, [data.settings.background]);

  return (
    <div
      className="flex min-h-screen w-full items-center justify-center"
      style={{ background: data.settings.background }}
    >
      <VslStage
        videoId={data.videoId}
        settings={data.settings}
        storageId={playerId}
        className="min-h-0"
        onCtaClick={() => fireConversion(data.tracking)}
      />
    </div>
  );
}
