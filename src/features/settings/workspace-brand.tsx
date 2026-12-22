import { useEffect } from "react";

import { BrandLogo, BrandMark } from "@/components/brand-logo";
import { cn } from "@/lib/utils";

import { readableOn, type WorkspaceSettings } from "./workspace";
import { useWorkspaceSettings } from "./workspace.queries";

/**
 * The white label, applied. Only the signed-in shell uses these: the sign-in screen and shared
 * maps keep SmartMind's own mark, because at that point there is no account to read a brand from.
 */

/** The variables a chosen accent overrides. Everything else keeps the app's own palette. */
const ACCENT_VARIABLES = ["--primary", "--primary-strong", "--ring"] as const;

/**
 * Paints the chosen accent on the document, and takes it off again when the brand is cleared.
 * Written as inline styles on <html> so it always wins over the stylesheet without !important,
 * and so the sign-in screen, which never mounts this, is untouched.
 */
export function WorkspaceAccent() {
  const { accent } = useWorkspaceSettings();

  useEffect(() => {
    const root = document.documentElement;
    if (!accent) {
      for (const name of ACCENT_VARIABLES) root.style.removeProperty(name);
      root.style.removeProperty("--primary-foreground");
      root.style.removeProperty("--gradient-brand");
      return;
    }
    for (const name of ACCENT_VARIABLES) root.style.setProperty(name, accent);
    // Dark text on a pale brand colour, light text on a deep one.
    root.style.setProperty("--primary-foreground", readableOn(accent));
    root.style.setProperty("--gradient-brand", `linear-gradient(135deg, ${accent}, ${accent})`);
  }, [accent]);

  return null;
}

function hasBrand(settings: WorkspaceSettings): boolean {
  return settings.brandName.trim().length > 0 || settings.logoUrl.trim().length > 0;
}

/** The sidebar wordmark: the owner's logo and name when they set one, SmartMind's otherwise. */
export function WorkspaceLogo({ className }: { className?: string | undefined }) {
  const settings = useWorkspaceSettings();
  if (!hasBrand(settings)) return <BrandLogo className={className} />;

  return (
    <span className={cn("inline-flex min-w-0 items-center gap-2.5", className)}>
      {settings.logoUrl ? (
        <img
          src={settings.logoUrl}
          alt=""
          className="size-10 shrink-0 rounded-xl object-contain"
          // A broken link must not leave a torn icon in the sidebar.
          onError={(event) => {
            event.currentTarget.style.display = "none";
          }}
        />
      ) : (
        <BrandMark />
      )}
      <span className="truncate text-xl font-extrabold tracking-[-0.045em] text-foreground">
        {settings.brandName || "SmartMind"}
      </span>
    </span>
  );
}

/** The same brand at icon width, for the collapsed sidebar. */
export function WorkspaceMark({ className }: { className?: string | undefined }) {
  const settings = useWorkspaceSettings();
  if (!settings.logoUrl) return <BrandMark className={className} />;

  return (
    <img
      src={settings.logoUrl}
      alt=""
      className={cn("shrink-0 rounded-xl object-contain", className)}
      onError={(event) => {
        event.currentTarget.style.display = "none";
      }}
    />
  );
}
