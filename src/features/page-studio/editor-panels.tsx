import { ChevronRight, GripVertical, ImageIcon, Layers, Link2, Palette, Video } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useI18n } from "@/lib/i18n/language-context";
import type { TranslationKey } from "@/lib/i18n/translations";
import { cn } from "@/lib/utils";

import type { EditorLayer, PageEditor } from "./core/client/editor.js";

/**
 * The left column of the editor: everything on the page, grouped, always a click away.
 *
 * These lists come from the page itself (`layers`, `images`, `links`, `videos`, `colours`), so
 * nothing has to be hunted for by clicking around the canvas — which is the difference between
 * an editor and a preview.
 */

export function Section({
  icon,
  title,
  count,
  children,
  open,
  onToggle,
}: {
  icon: ReactNode;
  title: string;
  count?: number;
  children: ReactNode;
  open: boolean;
  onToggle: () => void;
}) {
  return (
    <section className="border-b border-border">
      <button
        type="button"
        aria-expanded={open}
        onClick={onToggle}
        className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-sm font-bold hover:bg-accent"
      >
        <ChevronRight
          className={cn("size-4 shrink-0 transition-transform", open && "rotate-90")}
          aria-hidden="true"
        />
        {icon}
        <span className="flex-1 truncate">{title}</span>
        {count !== undefined && <span className="text-xs text-muted-foreground">{count}</span>}
      </button>
      {open && <div className="px-3 pb-3">{children}</div>}
    </section>
  );
}

function flatten(layers: EditorLayer[], depth = 0): { layer: EditorLayer; depth: number }[] {
  return layers.flatMap((layer) => [{ layer, depth }, ...flatten(layer.children ?? [], depth + 1)]);
}

export function EditorPanels({
  editor,
  selectedId,
  onChanged,
}: {
  editor: PageEditor | null;
  selectedId: string | null;
  onChanged: () => void;
}) {
  const { t } = useI18n();
  const [open, setOpen] = useState<string>("layers");
  // Held in a ref as well as in state: the ref is what the drop reads, because a state
  // update from dragstart is not guaranteed to have landed by the time drop runs.
  const dragged = useRef<string | null>(null);
  const [dragging, setDragging] = useState<string | null>(null);
  const toggle = (name: string) => setOpen((current) => (current === name ? "" : name));

  if (!editor) return null;

  const layers = flatten(editor.layers(3));
  const images = editor.images();
  const links = editor.links();
  const videos = editor.videos();
  const colours = editor.colours().slice(0, 14);

  const pick = (id: string) => {
    const element = editor.byId(id);
    if (element) editor.select(element);
  };

  /**
   * Drops one element where another sits, at any depth.
   *
   * `move` only swaps direct siblings, which in a tree this shallow almost never matched what
   * was being dragged. This lifts the element's own markup out and puts it back beside the
   * target instead, so a heading can cross into another section.
   */
  const moveBefore = (dragId: string, overId: string, below: boolean) => {
    const dragged = editor.byId(dragId);
    const target = editor.byId(overId);
    if (!dragged || !target || dragged === target || dragged.contains(target)) return;

    const html = editor.getElementHtml(dragged);
    editor.select(dragged);
    editor.remove();

    const landing = editor.byId(overId);
    if (!landing) return;
    const landingHtml = editor.getElementHtml(landing);
    editor.select(landing);
    editor.setElementHtml(below ? landingHtml + html : html + landingHtml, landing);
    onChanged();
  };

  const label = (key: TranslationKey) => t(key);

  return (
    <div className="min-h-0 overflow-y-auto">
      <Section
        icon={<Layers className="size-4" aria-hidden="true" />}
        title={label("studio.layers")}
        count={layers.length}
        open={open === "layers"}
        onToggle={() => toggle("layers")}
      >
        <p className="mb-2 text-xs text-muted-foreground">{label("studio.dragHint")}</p>
        <ul className="grid gap-0.5">
          {layers.map(({ layer, depth }) => (
            <li
              key={layer.id}
              draggable
              onDragStart={(event) => {
                dragged.current = layer.id;
                setDragging(layer.id);
                event.dataTransfer.effectAllowed = "move";
              }}
              onDragEnd={() => {
                dragged.current = null;
                setDragging(null);
              }}
              onDragOver={(event) => event.preventDefault()}
              onDrop={(event) => {
                event.preventDefault();
                const from = dragged.current;
                if (!from || from === layer.id) return;
                const box = event.currentTarget.getBoundingClientRect();
                moveBefore(from, layer.id, event.clientY > box.top + box.height / 2);
                dragged.current = null;
                setDragging(null);
              }}
              style={{ paddingLeft: `${depth * 12}px` }}
              className={cn(
                "flex items-center gap-1 rounded hover:bg-accent",
                layer.id === selectedId && "bg-accent",
                dragging === layer.id && "opacity-50",
              )}
            >
              <GripVertical
                className="size-3 shrink-0 cursor-grab text-muted-foreground"
                aria-hidden="true"
              />
              <button
                type="button"
                onClick={() => pick(layer.id)}
                className={cn(
                  "min-w-0 flex-1 truncate py-1 pr-2 text-left text-xs",
                  layer.id === selectedId && "font-bold",
                )}
              >
                {layer.text || layer.kind || layer.tag}
              </button>
            </li>
          ))}
        </ul>
      </Section>

      <Section
        icon={<ImageIcon className="size-4" aria-hidden="true" />}
        title={label("studio.images")}
        count={images.length}
        open={open === "images"}
        onToggle={() => toggle("images")}
      >
        <ul className="grid grid-cols-3 gap-2">
          {images.map((picture, index) => (
            <li key={`${picture.id}-${index}`}>
              <button
                type="button"
                onClick={() => pick(picture.id)}
                className="block w-full overflow-hidden rounded border border-border hover:border-primary"
                title={picture.alt || picture.url}
              >
                <img src={picture.url} alt="" className="h-14 w-full object-cover" />
              </button>
            </li>
          ))}
          {images.length === 0 && (
            <li className="col-span-3 text-xs text-muted-foreground">{label("studio.noneHere")}</li>
          )}
        </ul>
      </Section>

      <Section
        icon={<Link2 className="size-4" aria-hidden="true" />}
        title={label("studio.links")}
        count={links.length}
        open={open === "links"}
        onToggle={() => toggle("links")}
      >
        <ul className="grid gap-2">
          {links.map((link, index) => (
            <li key={`${link.id}-${index}`} className="grid gap-1">
              <button
                type="button"
                onClick={() => pick(link.id)}
                className="truncate text-left text-xs font-semibold hover:underline"
              >
                {link.text || link.url || label("studio.noneHere")}
              </button>
              <Input
                className="h-8 text-xs"
                defaultValue={link.url}
                placeholder="https://..."
                onBlur={(event) => {
                  const element = editor.byId(link.id);
                  if (!element) return;
                  editor.setLink(event.target.value, {}, element);
                  onChanged();
                }}
              />
            </li>
          ))}
          {links.length === 0 && (
            <li className="text-xs text-muted-foreground">{label("studio.noneHere")}</li>
          )}
        </ul>
      </Section>

      <Section
        icon={<Video className="size-4" aria-hidden="true" />}
        title={label("studio.videos")}
        count={videos.length}
        open={open === "videos"}
        onToggle={() => toggle("videos")}
      >
        <ul className="grid gap-2">
          {videos.map((video, index) => (
            <li key={`${video.id}-${index}`} className="grid gap-1">
              <button
                type="button"
                onClick={() => pick(video.id)}
                className="truncate text-left text-xs font-semibold hover:underline"
              >
                {video.provider || label("studio.videos")}
                {video.protected ? ` · ${label("studio.videoProtected")}` : ""}
              </button>
              <Input
                className="h-8 text-xs"
                defaultValue={video.src}
                placeholder="https://youtu.be/..."
                onBlur={(event) => {
                  const element = editor.byId(video.id);
                  if (!element) return;
                  editor.replaceVideo(event.target.value, element);
                  onChanged();
                }}
              />
            </li>
          ))}
          {videos.length === 0 && (
            <li className="text-xs text-muted-foreground">{label("studio.noneHere")}</li>
          )}
        </ul>
      </Section>

      <Section
        icon={<Palette className="size-4" aria-hidden="true" />}
        title={label("studio.pageColours")}
        count={colours.length}
        open={open === "colours"}
        onToggle={() => toggle("colours")}
      >
        <p className="mb-2 text-xs text-muted-foreground">{label("studio.pageColoursHint")}</p>
        <ul className="grid gap-1.5">
          {colours.map((entry) => (
            <li key={entry.colour} className="flex items-center gap-2">
              <span
                className="size-5 shrink-0 rounded border border-border"
                style={{ background: entry.colour }}
                aria-hidden="true"
              />
              <code className="flex-1 truncate text-[11px]">{entry.colour}</code>
              <input
                type="color"
                aria-label={entry.colour}
                className="size-6 cursor-pointer rounded border border-border bg-transparent p-0.5"
                onChange={(event) => {
                  editor.replaceColour(entry.colour, event.target.value);
                  onChanged();
                }}
              />
            </li>
          ))}
        </ul>
      </Section>

      <Section
        icon={<Layers className="size-4" aria-hidden="true" />}
        title={label("studio.addSection")}
        open={open === "blocks"}
        onToggle={() => toggle("blocks")}
      >
        <div className="grid grid-cols-2 gap-2">
          {["hero", "features", "testimonials", "faq", "pricing", "cta"].map((kind) => (
            <Button
              key={kind}
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                editor.insertBlock(kind);
                onChanged();
              }}
            >
              {kind}
            </Button>
          ))}
        </div>
      </Section>
    </div>
  );
}
