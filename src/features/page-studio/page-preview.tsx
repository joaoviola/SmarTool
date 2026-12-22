import { useMemo } from "react";

import type { PageAsset } from "./pages";

/**
 * Shows a stored page without ever serving it from this app's own address. The HTML goes into
 * an iframe through `srcdoc`, sandboxed, so nothing it contains can reach the session, the
 * cookies or the rest of the interface.
 *
 * Pictures and fonts live in the row as base64 under `assets/...`; here those references become
 * data URIs, which is what makes the preview look like the real page instead of a broken one.
 */

function withAssets(html: string, assets: PageAsset[]): string {
  if (assets.length === 0) return html;
  let out = html;
  for (const asset of assets) {
    if (!asset.body) continue;
    const uri = `data:${asset.type};base64,${asset.body}`;
    // The core writes every reference as the exact stored path, so a plain replace is enough.
    out = out.split(asset.path).join(uri);
  }
  return out;
}

export function PagePreview({
  html,
  assets,
  title,
  className,
}: {
  html: string;
  assets: PageAsset[];
  title: string;
  className?: string | undefined;
}) {
  const document = useMemo(() => withAssets(html, assets), [html, assets]);

  return (
    <iframe
      title={title}
      srcDoc={document}
      className={className}
      // No scripts, no forms, no same-origin: a preview is for looking at.
      sandbox=""
      loading="lazy"
    />
  );
}
