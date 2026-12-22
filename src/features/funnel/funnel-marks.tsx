import { ArrowUpRight, Circle, MousePointer2, Slash, Square, Trash2, Type } from "lucide-react";
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";

import { useI18n } from "@/lib/i18n/language-context";
import type { TranslationKey } from "@/lib/i18n/translations";
import { cn } from "@/lib/utils";

import type { FunnelMark, MarkKind } from "./core/index.js";

/** "select" is the normal pointer; the others draw a mark by dragging on empty canvas. */
export type MarkTool = "select" | MarkKind;

const TOOLS: { id: MarkTool; icon: typeof Circle; label: TranslationKey }[] = [
  { id: "select", icon: MousePointer2, label: "funnel.toolSelect" },
  { id: "arrow", icon: ArrowUpRight, label: "funnel.toolArrow" },
  { id: "line", icon: Slash, label: "funnel.toolLine" },
  { id: "circle", icon: Circle, label: "funnel.toolCircle" },
  { id: "rect", icon: Square, label: "funnel.toolRect" },
  { id: "text", icon: Type, label: "funnel.toolText" },
];

export const MARK_COLOUR = "#3f4654";

/** Same palette the funnel itself uses, so a drawing never clashes with the map. */
export const MARK_COLOURS = [
  MARK_COLOUR,
  "#c62a2f",
  "#e8590c",
  "#e0a100",
  "#2f9e44",
  "#0c9aa0",
  "#2f6fed",
  "#7c4ddb",
  "#d6336c",
];

export function MarkToolbar({
  tool,
  onPick,
}: {
  tool: MarkTool;
  onPick: (tool: MarkTool) => void;
}) {
  const { t } = useI18n();
  return (
    <div
      role="toolbar"
      aria-label={t("funnel.tools")}
      className="absolute left-3 top-3 z-10 flex flex-col gap-0.5 rounded-xl border border-border bg-popover p-1 shadow-lg"
    >
      {TOOLS.map(({ id, icon: Icon, label }) => (
        <button
          key={id}
          type="button"
          aria-pressed={tool === id}
          aria-label={t(label)}
          title={t(label)}
          onClick={() => onPick(id)}
          className={cn(
            "inline-flex size-8 items-center justify-center rounded-lg transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring",
            tool === id
              ? "bg-primary text-primary-foreground"
              : "text-foreground hover:bg-accent hover:text-accent-foreground",
          )}
        >
          <Icon className="size-4" aria-hidden="true" />
        </button>
      ))}
    </div>
  );
}

export interface MarkLayerProps {
  marks: FunnelMark[];
  selectedId: string | null;
  readOnly: boolean;
  /** Turns a pointer event into canvas coordinates. */
  toFlow: (event: { clientX: number; clientY: number }) => { x: number; y: number };
  onSelect: (id: string | null) => void;
  onChange: (mark: FunnelMark) => void;
  onDelete: (id: string) => void;
}

type DragState =
  | { id: string; mode: "move"; fromX: number; fromY: number; origin: FunnelMark }
  | { id: string; mode: "start" | "end" };

/**
 * Every free mark: drawn, clicked, dragged, recoloured, deleted. Arrows and lines also get a
 * handle at each end so the direction can be changed after the fact.
 */
export function MarkLayer({
  marks,
  selectedId,
  readOnly,
  toFlow,
  onSelect,
  onChange,
  onDelete,
}: MarkLayerProps) {
  const { t } = useI18n();
  const [drag, setDrag] = useState<DragState | null>(null);

  // The drag must be tracked on the window. The mark layer's <svg> is pointer-events:none so
  // the canvas stays usable, which means its own move/up handlers would never fire; and
  // setPointerCapture routes the events to the captured element, not to the layer.
  const marksRef = useRef(marks);
  marksRef.current = marks;
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    if (!drag) return;
    const move = (event: PointerEvent) => {
      const mark = marksRef.current.find((item) => item.id === drag.id);
      if (!mark) return;
      const point = toFlow(event);
      let next: FunnelMark;
      if (drag.mode === "move") {
        const dx = Math.round(point.x - drag.fromX);
        const dy = Math.round(point.y - drag.fromY);
        next = {
          ...mark,
          x: drag.origin.x + dx,
          y: drag.origin.y + dy,
          x2: drag.origin.x2 + dx,
          y2: drag.origin.y2 + dy,
        };
      } else if (drag.mode === "start") {
        next = { ...mark, x: Math.round(point.x), y: Math.round(point.y) };
      } else {
        next = { ...mark, x2: Math.round(point.x), y2: Math.round(point.y) };
      }
      onChangeRef.current(next);
    };
    const stop = () => setDrag(null);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", stop);
    window.addEventListener("pointercancel", stop);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", stop);
      window.removeEventListener("pointercancel", stop);
    };
  }, [drag, toFlow]);

  const startMove = (event: ReactPointerEvent, mark: FunnelMark) => {
    if (readOnly) return;
    event.stopPropagation();
    event.preventDefault();
    onSelect(mark.id);
    const point = toFlow(event);
    setDrag({ id: mark.id, mode: "move", fromX: point.x, fromY: point.y, origin: mark });
  };

  const startEndpoint = (event: ReactPointerEvent, mark: FunnelMark, mode: "start" | "end") => {
    if (readOnly) return;
    event.stopPropagation();
    event.preventDefault();
    onSelect(mark.id);
    setDrag({ id: mark.id, mode });
  };

  const selected = marks.find((mark) => mark.id === selectedId) ?? null;

  return (
    <>
      <svg
        className="pointer-events-none absolute overflow-visible"
        style={{ width: 1, height: 1 }}
      >
        <defs>
          {MARK_COLOURS.map((colour) => (
            <marker
              key={colour}
              id={`funnel-mark-arrow-${colour.slice(1)}`}
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M0 0 L10 5 L0 10 z" fill={colour} />
            </marker>
          ))}
        </defs>
        <g className={cn(readOnly ? "" : "pointer-events-auto")}>
          {marks.map((mark) => {
            const colour = mark.color ?? MARK_COLOUR;
            const isSelected = selectedId === mark.id;
            const left = Math.min(mark.x, mark.x2);
            const top = Math.min(mark.y, mark.y2);
            const width = Math.abs(mark.x2 - mark.x);
            const height = Math.abs(mark.y2 - mark.y);
            const stroke = isSelected ? 3.5 : 2.5;

            if (mark.kind === "arrow" || mark.kind === "line") {
              return (
                <g key={mark.id}>
                  {/* Fat invisible line: a thin stroke cannot be grabbed with a mouse. */}
                  <line
                    x1={mark.x}
                    y1={mark.y}
                    x2={mark.x2}
                    y2={mark.y2}
                    stroke="transparent"
                    strokeWidth={22}
                    className="cursor-move"
                    onPointerDown={(event) => startMove(event, mark)}
                  />
                  <line
                    x1={mark.x}
                    y1={mark.y}
                    x2={mark.x2}
                    y2={mark.y2}
                    stroke={colour}
                    strokeWidth={stroke}
                    strokeLinecap="round"
                    pointerEvents="none"
                    {...(mark.kind === "arrow"
                      ? { markerEnd: `url(#funnel-mark-arrow-${colour.slice(1)})` }
                      : {})}
                  />
                  {isSelected && !readOnly && (
                    <>
                      <circle
                        cx={mark.x}
                        cy={mark.y}
                        r={6}
                        fill="#fff"
                        stroke={colour}
                        strokeWidth={2}
                        className="cursor-crosshair"
                        onPointerDown={(event) => startEndpoint(event, mark, "start")}
                      />
                      <circle
                        cx={mark.x2}
                        cy={mark.y2}
                        r={6}
                        fill="#fff"
                        stroke={colour}
                        strokeWidth={2}
                        className="cursor-crosshair"
                        onPointerDown={(event) => startEndpoint(event, mark, "end")}
                      />
                    </>
                  )}
                </g>
              );
            }

            if (mark.kind === "text") return null;

            const common = {
              fill: "transparent",
              stroke: colour,
              strokeWidth: stroke,
              className: "cursor-move",
              onPointerDown: (event: ReactPointerEvent) => startMove(event, mark),
            };
            return mark.kind === "circle" ? (
              <ellipse
                key={mark.id}
                cx={left + width / 2}
                cy={top + height / 2}
                rx={Math.max(width / 2, 6)}
                ry={Math.max(height / 2, 6)}
                {...common}
              />
            ) : (
              <rect
                key={mark.id}
                x={left}
                y={top}
                width={Math.max(width, 10)}
                height={Math.max(height, 10)}
                rx={8}
                {...common}
              />
            );
          })}
        </g>
      </svg>

      {/* Text marks are real inputs, so they can simply be typed into. */}
      {marks
        .filter((mark) => mark.kind === "text")
        .map((mark) => (
          <input
            key={mark.id}
            aria-label={t("funnel.markText")}
            value={mark.text ?? ""}
            readOnly={readOnly}
            placeholder={t("funnel.markText")}
            onPointerDown={(event) => {
              onSelect(mark.id);
              event.stopPropagation();
            }}
            onChange={(event) => onChange({ ...mark, text: event.target.value })}
            style={{
              left: Math.min(mark.x, mark.x2),
              top: Math.min(mark.y, mark.y2),
              width: Math.max(Math.abs(mark.x2 - mark.x), 120),
              color: mark.color ?? MARK_COLOUR,
            }}
            className={cn(
              "nodrag nopan nowheel pointer-events-auto absolute select-text rounded-md border bg-transparent px-1 text-[15px] font-bold outline-hidden",
              selectedId === mark.id ? "border-ring bg-background/80" : "border-transparent",
            )}
          />
        ))}

      {/* One small bar for the selected mark: colours and delete. */}
      {selected && !readOnly && (
        <div
          role="toolbar"
          aria-label={t("funnel.markToolbar")}
          style={{
            left: Math.min(selected.x, selected.x2),
            top: Math.min(selected.y, selected.y2) - 44,
          }}
          className="nodrag nopan pointer-events-auto absolute flex items-center gap-1 rounded-xl border border-border bg-popover p-1 shadow-lg"
        >
          {MARK_COLOURS.map((colour) => (
            <button
              key={colour}
              type="button"
              aria-label={colour}
              title={colour}
              aria-pressed={(selected.color ?? MARK_COLOUR) === colour}
              onClick={() => onChange({ ...selected, color: colour })}
              style={{ backgroundColor: colour }}
              className={cn(
                "size-5 rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                (selected.color ?? MARK_COLOUR) === colour && "ring-2 ring-ring ring-offset-1",
              )}
            />
          ))}
          <span className="mx-0.5 h-5 w-px bg-border" />
          <button
            type="button"
            aria-label={t("funnel.deleteMark")}
            title={t("funnel.deleteMark")}
            onClick={() => onDelete(selected.id)}
            className="inline-flex size-6 items-center justify-center rounded-lg text-destructive hover:bg-destructive hover:text-destructive-foreground"
          >
            <Trash2 className="size-3.5" aria-hidden="true" />
          </button>
        </div>
      )}
    </>
  );
}

/** Preview of the mark being dragged out, before it is committed to the document. */
export function MarkShape({ mark }: { mark: FunnelMark }) {
  const colour = mark.color ?? MARK_COLOUR;
  const left = Math.min(mark.x, mark.x2);
  const top = Math.min(mark.y, mark.y2);
  const width = Math.abs(mark.x2 - mark.x);
  const height = Math.abs(mark.y2 - mark.y);

  if (mark.kind === "arrow" || mark.kind === "line") {
    return (
      <line
        x1={mark.x}
        y1={mark.y}
        x2={mark.x2}
        y2={mark.y2}
        stroke={colour}
        strokeWidth={2.5}
        strokeLinecap="round"
        strokeDasharray="6 4"
      />
    );
  }
  if (mark.kind === "text") return null;
  return mark.kind === "circle" ? (
    <ellipse
      cx={left + width / 2}
      cy={top + height / 2}
      rx={Math.max(width / 2, 4)}
      ry={Math.max(height / 2, 4)}
      fill="none"
      stroke={colour}
      strokeWidth={2.5}
      strokeDasharray="6 4"
    />
  ) : (
    <rect
      x={left}
      y={top}
      width={Math.max(width, 8)}
      height={Math.max(height, 8)}
      rx={8}
      fill="none"
      stroke={colour}
      strokeWidth={2.5}
      strokeDasharray="6 4"
    />
  );
}
