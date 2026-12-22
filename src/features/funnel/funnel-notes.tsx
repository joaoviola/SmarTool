import { NodeResizer, type Node, type NodeProps } from "@xyflow/react";
import { X } from "lucide-react";

import { useI18n } from "@/lib/i18n/language-context";

import type { FunnelNote, FunnelStage } from "./core/index.js";

export interface NoteData extends Record<string, unknown> {
  note: FunnelNote;
  readOnly: boolean;
  onChange: (id: string, text: string) => void;
  onResize: (id: string, w: number) => void;
  onDelete: (id: string) => void;
}

export interface StageData extends Record<string, unknown> {
  stage: FunnelStage;
  readOnly: boolean;
  onChange: (id: string, label: string) => void;
  onResize: (id: string, w: number) => void;
  onDelete: (id: string) => void;
}

export type NoteNode = Node<NoteData, "note">;
export type StageNode = Node<StageData, "stage">;

const DELETE_BUTTON =
  "nodrag nopan absolute -right-2 -top-2 inline-flex size-5 items-center justify-center rounded-full border border-border bg-background text-destructive shadow-sm hover:bg-destructive hover:text-destructive-foreground";

/**
 * Notes are real canvas nodes, not an overlay: that is what makes them draggable, resizable and
 * selectable with everything else, instead of sitting frozen where they were created.
 */
export function NoteView({ data, selected }: NodeProps<NoteNode>) {
  const { t } = useI18n();
  const { note, readOnly, onChange, onResize, onDelete } = data;

  return (
    <div
      className="relative size-full rounded-xl border border-amber-300 bg-amber-50 p-2 shadow-sm"
      style={{ width: note.w || 200 }}
    >
      {!readOnly && (
        <NodeResizer
          isVisible={selected}
          minWidth={140}
          maxWidth={420}
          minHeight={70}
          lineClassName="!border-amber-400"
          handleClassName="!size-2 !border-amber-500 !bg-amber-100"
          onResizeEnd={(_, size) => onResize(note.id, Math.round(size.width))}
        />
      )}
      <textarea
        aria-label={t("funnel.noteText")}
        value={note.text}
        readOnly={readOnly}
        placeholder={t("funnel.notePlaceholder")}
        rows={3}
        onChange={(event) => onChange(note.id, event.target.value)}
        className="nodrag nopan nowheel size-full resize-none bg-transparent text-xs leading-snug text-amber-950 outline-hidden placeholder:text-amber-700/60"
      />
      {!readOnly && (
        <button
          type="button"
          aria-label={t("funnel.deleteNote")}
          title={t("funnel.deleteNote")}
          onClick={() => onDelete(note.id)}
          className={DELETE_BUTTON}
        >
          <X className="size-3" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

/** A band across the top of a phase: "Atrair", "Convencer", "Comprar". */
export function StageView({ data, selected }: NodeProps<StageNode>) {
  const { t } = useI18n();
  const { stage, readOnly, onChange, onResize, onDelete } = data;

  return (
    <div
      className="relative h-14 rounded-xl border-2 border-dashed border-border bg-secondary/50"
      style={{ width: stage.w || 320 }}
    >
      {!readOnly && (
        <NodeResizer
          isVisible={selected}
          minWidth={160}
          maxWidth={1600}
          minHeight={56}
          maxHeight={56}
          onResizeEnd={(_, size) => onResize(stage.id, Math.round(size.width))}
        />
      )}
      <input
        aria-label={t("funnel.stageLabel")}
        value={stage.label}
        readOnly={readOnly}
        onChange={(event) => onChange(stage.id, event.target.value)}
        className="nodrag nopan size-full bg-transparent px-3 text-center text-sm font-extrabold text-foreground outline-hidden"
      />
      {!readOnly && (
        <button
          type="button"
          aria-label={t("funnel.deleteStage")}
          title={t("funnel.deleteStage")}
          onClick={() => onDelete(stage.id)}
          className={DELETE_BUTTON}
        >
          <X className="size-3" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
