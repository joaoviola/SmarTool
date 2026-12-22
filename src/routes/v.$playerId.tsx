import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useEffect } from "react";

import type { PageTracking } from "@/features/page-studio/pages";
import { VslStage } from "@/features/vsl/vsl-stage";
import type { VslSettings } from "@/features/vsl/vsl";
import { vslPublicOptions } from "@/features/vsl/vsl.queries";

/**
 * The published VSL, open to anyone: this is the address the owner shares or embeds.
 *
 * It is a real page rather than a sandboxed frame, because YouTube refuses to play inside a
 * sandbox — the document has no origin there and the embed checks it.
 */
export const Route = createFileRoute("/v/$playerId")({
  loader: async ({ context, params }) => {
    return context.queryClient.ensureQueryData(vslPublicOptions(params.playerId));
  },
  /**
   * What WhatsApp, Facebook and Google read before anyone opens the page. A link pasted into a
   * chat is a shop window: without these it arrives as a bare address and nobody clicks it.
   */
  head: ({ loaderData }) => {
    if (!loaderData) return {};
    const title = loaderData.seo.title || loaderData.settings.headline || loaderData.title;
    const description = loaderData.seo.description || loaderData.settings.subhead;
    const image = loaderData.seo.image;
    const tags = [
      { title },
      { name: "description", content: description },
      { property: "og:type", content: "video.other" },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { name: "twitter:card", content: image ? "summary_large_image" : "summary" },
      { name: "twitter:title", content: title },
      { name: "twitter:description", content: description },
      // Off the air there is nothing to find, and a dead page must not be indexed.
      { name: "robots", content: loaderData.active ? "index,follow" : "noindex,nofollow" },
    ];
    if (image) {
      tags.push({ property: "og:image", content: image });
      tags.push({ name: "twitter:image", content: image });
    }
    return { meta: tags.filter((tag) => Object.values(tag).every(Boolean)) };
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

/**
 * What stands where the page was, once the owner switches it off.
 *
 * Not a dead end and not a way back to a home page the visitor never wanted: they came here for
 * one thing, and the only useful offer left is a way to ask the owner about it. The offer's own
 * name goes in the message, because by the time they are writing it they no longer remember
 * which page sent them.
 */
function OfflineVsl({ title, settings }: { title: string; settings: VslSettings }) {
  const label = settings.offlineLabel || "Falar comigo agora";
  const href =
    settings.offlineButton === "whatsapp" && settings.offlineWhatsapp
      ? `https://wa.me/${settings.offlineWhatsapp}?text=${encodeURIComponent(
          `Olá! Vim pela página "${title}" e gostava de saber mais.`,
        )}`
      : settings.offlineButton === "link" && settings.offlineUrl
        ? settings.offlineUrl
        : "";

  return (
    <div
      className="flex min-h-screen w-full items-center justify-center px-6"
      style={{ background: settings.background }}
    >
      <div className="w-full max-w-md text-center text-white">
        <h1
          className="text-[clamp(1.3rem,4.5vw,1.9rem)] leading-tight font-extrabold"
          style={{ color: settings.headlineColour }}
        >
          Página não encontrada
        </h1>
        <p
          className="mt-4 leading-relaxed whitespace-pre-line opacity-80"
          style={{ color: settings.subheadColour }}
        >
          {settings.offlineText ||
            "Esta oferta já não está disponível neste endereço. Se chegou aqui por um anúncio, fale comigo e eu digo-lhe o que há agora."}
        </p>
        {href && (
          <a
            href={href}
            rel="noopener"
            target="_blank"
            className="mt-7 inline-block rounded-[10px] px-8 py-4 text-[17px] font-extrabold text-white"
            style={{ background: settings.urgentColour }}
          >
            {label}
          </a>
        )}
        {settings.footerText && (
          <p
            className="mt-10 text-xs font-semibold opacity-50"
            style={{ color: settings.footerColour }}
          >
            {settings.footerText.replace("{ano}", String(new Date().getFullYear()))}
          </p>
        )}
      </div>
    </div>
  );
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

  if (!data.active) return <OfflineVsl title={data.title} settings={data.settings} />;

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
