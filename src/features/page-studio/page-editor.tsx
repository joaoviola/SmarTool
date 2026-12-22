import { useMutation } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import {
  Copy,
  Download,
  Eye,
  Loader2,
  Monitor,
  Redo2,
  Save,
  Smartphone,
  Tablet,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Trash2,
  Undo2,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useI18n } from "@/lib/i18n/language-context";
import { cn } from "@/lib/utils";

import type { EditorElement, PageEditor as PageEditorType } from "./core/client/editor.js";
import type { PageAsset, PageTracking, StudioPage } from "./pages";
import { EditorPanels } from "./editor-panels";
import { TrackingPanel } from "./tracking-panel";
import { saveStudioPage } from "./pages.functions";

/**
 * The editor: the extracted page inside an iframe, and a panel for whatever is clicked.
 *
 * The page keeps its own markup and its own styles — that is the point of extracting it. What
 * this panel does is let the owner put their own words, their own pictures, their own links and
 * their own colours in, element by element, until nothing of the original is left but the shape.
 */

const SAVE_DELAY_MS = 1500;

/** Pictures stored as base64 become data URIs, so the page inside the frame is the real one. */
function withAssets(html: string, assets: PageAsset[]): string {
  let out = html;
  for (const asset of assets) {
    if (!asset.body) continue;
    out = out.split(asset.path).join(`data:${asset.type};base64,${asset.body}`);
  }
  return out;
}

export function PageStudioEditor({ page }: { page: StudioPage }) {
  const { language, t } = useI18n();
  const router = useRouter();
  const frame = useRef<HTMLIFrameElement | null>(null);
  const editor = useRef<PageEditorType | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [selection, setSelection] = useState<EditorElement | null>(null);
  const [colours, setColours] = useState<{ colour: string; uses: number }[]>([]);
  const [ready, setReady] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [tracking, setTracking] = useState<PageTracking>(page.tracking);
  // The demo page the owner sent switches the canvas between the two widths.
  const [device, setDevice] = useState<"desktop" | "tablet" | "phone">("desktop");
  // A redraw counter: the left lists read straight from the page, so they need a nudge.
  const [, setRevision] = useState(0);

  const save = useMutation({
    mutationFn: (html: string) =>
      saveStudioPage({ data: { id: page.id, html, revision: page.revision } }),
    onSuccess: () => setDirty(false),
    onError: () => toast.error(t("studio.saveFailed")),
  });

  const persist = useCallback(() => {
    const instance = editor.current;
    if (!instance) return;
    save.mutate(instance.getHtml());
  }, [save]);

  // Autosave on a short delay after the last change, exactly like the other editors here.
  const touched = useCallback(() => {
    setDirty(true);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(persist, SAVE_DELAY_MS);
  }, [persist]);

  useEffect(() => {
    const node = frame.current;
    if (!node) return;

    let stopped = false;
    const offs: (() => void)[] = [];

    void (async () => {
      const { PageEditor } = await import("./core/client/editor.js");
      if (stopped) return;
      const instance = new PageEditor(node, { locale: language });
      editor.current = instance;

      offs.push(
        instance.on("select", () => setSelection(instance.describe())),
        instance.on("change", () => {
          setSelection(instance.describe());
          touched();
        }),
        instance.on("ready", () => {
          setReady(true);
          setColours(instance.colours().slice(0, 12));
        }),
      );

      await instance.load(withAssets(page.html, page.assets));
    })();

    return () => {
      stopped = true;
      for (const off of offs) off();
      if (timer.current) clearTimeout(timer.current);
      editor.current = null;
    };
    // The editor is built once for a page; re-running it would throw the history away.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page.id]);

  const refresh = () => {
    setRevision((n) => n + 1);
    touched();
  };

  const act = (run: (instance: PageEditorType) => void) => {
    const instance = editor.current;
    if (!instance) return;
    run(instance);
    setSelection(instance.describe());
    touched();
  };

  const exportZip = async () => {
    const instance = editor.current;
    if (!instance) return;
    // The published page carries the skill's own runtime (video, FAQ, forms, pixels) and its
    // conversion functions; both go in as source text, which is what `buildSite` expects.
    const [{ buildSite, zipSite, preflight }, runtime, conversions] = await Promise.all([
      import("./core/shared/exporter.js"),
      import("./core/site/runtime.js?raw"),
      import("./core/site/conversions.mjs?raw"),
    ]);
    const assets = new Map(
      page.assets.map((asset) => [
        asset.path,
        { type: asset.type, body: Uint8Array.from(atob(asset.body), (c) => c.charCodeAt(0)) },
      ]),
    );
    const html = instance.getHtml({ final: true });
    // The core checks what is still unfinished — text left in brackets, pictures not replaced.
    const problems = preflight(html, { tracking });
    const blocking = problems.filter((item) => item.level === "error");
    if (blocking.length > 0) {
      toast.warning(`${t("studio.preflightWarning")} ${blocking.map((i) => i.code).join(", ")}`);
    }
    const site = buildSite({
      html,
      assets,
      tracking,
      files: { runtime: runtime.default, conversions: conversions.default },
      name: page.name,
    });
    const bytes = zipSite(site);
    const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: "application/zip" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `${page.name.replace(/[^\w-]+/g, "-").toLowerCase() || "pagina"}.zip`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex h-screen flex-col bg-background">
      <header className="flex h-14 shrink-0 flex-wrap items-center gap-2 border-b border-border px-3">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => {
            const instance = editor.current;
            if (timer.current) clearTimeout(timer.current);
            const leave = () => void router.navigate({ to: "/paginas" });
            if (!instance || !dirty) return leave();
            save.mutate(instance.getHtml(), { onSettled: leave });
          }}
        >
          <ArrowLeft aria-hidden="true" />
          {dirty ? t("studio.saveAndLeave") : t("studio.leave")}
        </Button>
        <span className="truncate font-extrabold">{page.name}</span>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={t("funnel.undo")}
          title={t("funnel.undo")}
          onClick={() => act((instance) => instance.undo())}
        >
          <Undo2 aria-hidden="true" />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={t("funnel.redo")}
          title={t("funnel.redo")}
          onClick={() => act((instance) => instance.redo())}
        >
          <Redo2 aria-hidden="true" />
        </Button>
        <div className="flex overflow-hidden rounded-lg border border-border" role="group">
          {(
            [
              ["desktop", Monitor, "studio.deviceDesktop"],
              ["tablet", Tablet, "studio.deviceTablet"],
              ["phone", Smartphone, "studio.devicePhone"],
            ] as const
          ).map(([key, Icon, label]) => (
            <button
              key={key}
              type="button"
              aria-pressed={device === key}
              title={t(label)}
              onClick={() => setDevice(key)}
              className={cn("px-2.5 py-1.5", device === key && "bg-secondary")}
            >
              <Icon className="size-4" aria-hidden="true" />
            </button>
          ))}
        </div>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => {
            const instance = editor.current;
            if (!instance) return;
            const page = window.open("", "_blank");
            if (page) page.document.write(instance.getHtml({ final: true }));
          }}
        >
          <Eye aria-hidden="true" />
          {t("studio.visualise")}
        </Button>
        <span className="text-xs font-semibold text-muted-foreground">
          {save.isPending ? t("funnel.saving") : dirty ? t("studio.unsaved") : t("funnel.saved")}
        </span>
        <div className="ml-auto flex gap-2">
          <TrackingPanel pageId={page.id} tracking={tracking} onSaved={setTracking} />
          <Button type="button" variant="outline" size="sm" onClick={persist}>
            <Save aria-hidden="true" />
            {t("studio.save")}
          </Button>
          <Button type="button" size="sm" onClick={() => void exportZip()}>
            <Download aria-hidden="true" />
            {t("studio.exportZip")}
          </Button>
        </div>
      </header>

      <div className="grid min-h-0 flex-1 grid-cols-[16rem_minmax(0,1fr)_20rem]">
        <div className="min-h-0 border-r border-border">
          <EditorPanels
            editor={editor.current}
            selectedId={selection?.id ?? null}
            onChanged={refresh}
          />
        </div>

        <div className="relative min-w-0 bg-muted/40">
          {!ready && (
            <p className="absolute inset-0 flex items-center justify-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              {t("studio.openingEditor")}
            </p>
          )}
          <iframe
            ref={frame}
            title={page.name}
            className={cn(
              "h-full border-0 bg-white transition-all",
              device === "phone" && "mx-auto w-[390px] shadow-lg",
              device === "tablet" && "mx-auto w-[768px] shadow-lg",
              device === "desktop" && "w-full",
            )}
          />
        </div>

        <aside className="min-h-0 overflow-y-auto border-l border-border p-4">
          {!selection ? (
            <p className="text-sm text-muted-foreground">{t("studio.pickElement")}</p>
          ) : (
            <div className="grid gap-4">
              <p className="text-xs font-bold tracking-wide text-muted-foreground uppercase">
                {selection.kind} · {selection.tag}
              </p>

              {selection.text && (
                <div className="grid gap-1.5">
                  <Label htmlFor="ps-text">{t("studio.text")}</Label>
                  <Textarea
                    id="ps-text"
                    rows={3}
                    defaultValue={selection.text}
                    key={`text-${selection.id}`}
                    onBlur={(event) => act((instance) => instance.setText(event.target.value))}
                  />
                </div>
              )}

              {selection.src !== null && (
                <div className="grid gap-1.5">
                  <Label htmlFor="ps-image">{t("studio.image")}</Label>
                  <Input
                    id="ps-image"
                    placeholder="https://..."
                    key={`img-${selection.id}`}
                    defaultValue={selection.src ?? ""}
                    onBlur={(event) => act((instance) => instance.replaceImage(event.target.value))}
                  />
                </div>
              )}

              {selection.href !== null && (
                <div className="grid gap-1.5">
                  <Label htmlFor="ps-link">{t("studio.link")}</Label>
                  <Input
                    id="ps-link"
                    placeholder="https://..."
                    key={`link-${selection.id}`}
                    defaultValue={selection.href ?? ""}
                    onBlur={(event) => act((instance) => instance.setLink(event.target.value))}
                  />
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                <div className="grid gap-1.5">
                  <Label htmlFor="ps-colour">{t("studio.colour")}</Label>
                  <Input
                    id="ps-colour"
                    type="color"
                    className="h-9 p-1"
                    key={`fg-${selection.id}`}
                    onChange={(event) =>
                      act((instance) => instance.setStyle("color", event.target.value))
                    }
                  />
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="ps-bg">{t("studio.background")}</Label>
                  <Input
                    id="ps-bg"
                    type="color"
                    className="h-9 p-1"
                    key={`bg-${selection.id}`}
                    onChange={(event) =>
                      act((instance) => instance.setStyle("background-color", event.target.value))
                    }
                  />
                </div>
              </div>

              <div className="grid gap-1.5">
                <Label>{t("studio.size")}</Label>
                <div className="grid grid-cols-3 gap-2">
                  <Input
                    aria-label={t("studio.width")}
                    placeholder={t("studio.width")}
                    key={`w-${selection.id}`}
                    defaultValue={selection.style["width"] ?? ""}
                    onBlur={(event) =>
                      act((instance) => instance.setStyle("width", event.target.value))
                    }
                  />
                  <Input
                    aria-label={t("studio.fontSize")}
                    placeholder={t("studio.fontSize")}
                    key={`fs-${selection.id}`}
                    defaultValue={selection.style["font-size"] ?? ""}
                    onBlur={(event) =>
                      act((instance) => instance.setStyle("font-size", event.target.value))
                    }
                  />
                  <Input
                    aria-label={t("studio.spacing")}
                    placeholder={t("studio.spacing")}
                    key={`pd-${selection.id}`}
                    defaultValue={selection.style["padding"] ?? ""}
                    onBlur={(event) =>
                      act((instance) => instance.setStyle("padding", event.target.value))
                    }
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => act((instance) => instance.selectParent())}
                >
                  {t("studio.selectParent")}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  aria-label={t("studio.moveUp")}
                  title={t("studio.moveUp")}
                  onClick={() => act((instance) => instance.move(-1))}
                >
                  <ArrowUp aria-hidden="true" />
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  aria-label={t("studio.moveDown")}
                  title={t("studio.moveDown")}
                  onClick={() => act((instance) => instance.move(1))}
                >
                  <ArrowDown aria-hidden="true" />
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => act((instance) => instance.duplicate())}
                >
                  <Copy aria-hidden="true" />
                  {t("studio.duplicate")}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="text-destructive"
                  onClick={() => act((instance) => instance.remove())}
                >
                  <Trash2 aria-hidden="true" />
                  {t("studio.removeElement")}
                </Button>
              </div>
            </div>
          )}

          {colours.length > 0 && (
            <div className="mt-6 border-t border-border pt-4">
              <p className="text-xs font-bold tracking-wide text-muted-foreground uppercase">
                {t("studio.pageColours")}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">{t("studio.pageColoursHint")}</p>
              <ul className="mt-3 grid gap-2">
                {colours.map((entry) => (
                  <li key={entry.colour} className="flex items-center gap-2">
                    <span
                      className="size-6 shrink-0 rounded border border-border"
                      style={{ background: entry.colour }}
                      aria-hidden="true"
                    />
                    <code className="flex-1 truncate text-xs">{entry.colour}</code>
                    <input
                      type="color"
                      aria-label={entry.colour}
                      className="size-7 cursor-pointer rounded border border-border bg-transparent p-0.5"
                      onChange={(event) =>
                        act((instance) => {
                          instance.replaceColour(entry.colour, event.target.value);
                          setColours(instance.colours().slice(0, 12));
                        })
                      }
                    />
                  </li>
                ))}
              </ul>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
