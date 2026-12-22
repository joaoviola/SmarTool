import "@xyflow/react/dist/style.css";

import {
  Handle,
  Panel,
  Position,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  useViewport,
  type Edge,
  type EdgeProps,
  type Node,
  type NodeProps,
} from "@xyflow/react";
import {
  AlignVerticalJustifyCenter,
  Maximize2,
  Minus,
  Paintbrush,
  Pencil,
  Plus,
  Smile,
  Trash2,
} from "lucide-react";
import {
  createContext,
  memo,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { TopicIcon } from "@/components/mind-map/topic-icon";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useI18n } from "@/lib/i18n/language-context";
import { isTypingTarget } from "@/lib/keyboard";
import type { TranslationKey } from "@/lib/i18n/translations";
import {
  branchPath,
  branchWidth,
  buildScene,
  MAP_COLOR_HEX,
  MAP_FONT_FAMILY,
  type SceneNode,
} from "@/lib/mind-map-layout";
import { ICON_GAP, ICONS_BY_GROUP, type IconGroup, type MapIcon } from "@/lib/mind-map-icons";
import { measureWithCanvas, resetTextMeasurements } from "@/lib/mind-map-measure";
import {
  addChild,
  addSibling,
  childrenOf,
  MAP_COLORS,
  MAX_LABEL_LENGTH,
  MAX_NODES,
  MAX_OFFSET_Y,
  moveNode,
  NODE_SHAPES,
  removeSubtree,
  subtreeIds,
  updateNode,
  type MapColor,
  type MindMapContent,
  type MindMapNode,
  type NodeShape,
} from "@/lib/mind-maps";
import { cn } from "@/lib/utils";

type TopicNode = Node<{ scene: SceneNode }, "topic">;
type BranchEdge = Edge<{ color: string; width: number }, "branch">;

interface Editing {
  id: string;
  draft: string;
  selectAll: boolean;
}

interface CanvasState {
  readOnly: boolean;
  selectedId: string | null;
  dropTargetId: string | null;
  editing: Editing | null;
  canAdd: boolean;
  sourceOf: (id: string) => MindMapNode | undefined;
  setDraft: (draft: string) => void;
  commitEdit: () => void;
  cancelEdit: () => void;
  startEdit: (id: string) => void;
  addChildOf: (id: string) => void;
  addSiblingOf: (id: string) => void;
  setIcon: (id: string, icon: MapIcon | null) => void;
  resetPosition: (id: string) => void;
  remove: (id: string) => void;
  toggleCollapse: (id: string) => void;
  restyle: (
    id: string,
    patch: { shape?: NodeShape; fill?: MapColor | null; line?: MapColor | null },
  ) => void;
}

const CanvasContext = createContext<CanvasState | null>(null);

function useCanvas(): CanvasState {
  const value = useContext(CanvasContext);
  if (!value) throw new Error("Topic rendered outside the canvas");
  return value;
}

const SHAPE_LABELS: Record<NodeShape, TranslationKey> = {
  none: "editor.shapeNone",
  rect: "editor.shapeRect",
  rounded: "editor.shapeRounded",
  pill: "editor.shapePill",
};

const ICON_GROUP_LABELS: Record<IconGroup, TranslationKey> = {
  social: "editor.iconGroupSocial",
  business: "editor.iconGroupBusiness",
  content: "editor.iconGroupContent",
  general: "editor.iconGroupGeneral",
};

const COLOR_LABELS: Record<MapColor, TranslationKey> = {
  red: "editor.colorRed",
  orange: "editor.colorOrange",
  amber: "editor.colorAmber",
  green: "editor.colorGreen",
  teal: "editor.colorTeal",
  blue: "editor.colorBlue",
  violet: "editor.colorViolet",
  pink: "editor.colorPink",
  slate: "editor.colorSlate",
};

const toolButton =
  "inline-flex size-9 items-center justify-center rounded-lg text-foreground transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-40 [&_svg]:size-4";

/** The two round "+" handles on a selected topic: right adds a subtopic, below adds a sibling. */
const addButton =
  "nodrag nopan absolute z-10 inline-flex size-6 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-md transition-transform hover:scale-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-40";

function ColorRow({
  label,
  value,
  noneLabel,
  onPick,
}: {
  label: string;
  value: MapColor | null;
  noneLabel: string;
  onPick: (color: MapColor | null) => void;
}) {
  const { t } = useI18n();
  return (
    <div>
      <p className="mb-2 text-xs font-bold text-muted-foreground">{label}</p>
      <div role="group" aria-label={label} className="flex flex-wrap gap-2">
        <button
          type="button"
          aria-label={noneLabel}
          title={noneLabel}
          aria-pressed={value === null}
          onClick={() => onPick(null)}
          className={cn(
            "relative size-7 overflow-hidden rounded-full border-2 border-border bg-card focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
            value === null && "ring-2 ring-ring ring-offset-2 ring-offset-popover",
          )}
        >
          <span className="absolute left-1/2 top-1/2 h-0.5 w-8 -translate-x-1/2 -translate-y-1/2 -rotate-45 bg-destructive" />
        </button>
        {MAP_COLORS.map((color) => (
          <button
            key={color}
            type="button"
            aria-label={t(COLOR_LABELS[color])}
            title={t(COLOR_LABELS[color])}
            aria-pressed={value === color}
            onClick={() => onPick(color)}
            style={{ backgroundColor: MAP_COLOR_HEX[color] }}
            className={cn(
              "size-7 rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
              value === color && "ring-2 ring-ring ring-offset-2 ring-offset-popover",
            )}
          />
        ))}
      </div>
    </div>
  );
}

function ShapeIcon({ shape }: { shape: NodeShape }) {
  if (shape === "none") return <span className="h-0.5 w-5 rounded-full bg-current" />;
  return (
    <span
      className={cn(
        "h-3.5 w-6 border-2 border-current",
        shape === "rounded" && "rounded-[5px]",
        shape === "pill" && "rounded-full",
      )}
    />
  );
}

function TopicToolbar({ scene }: { scene: SceneNode }) {
  const { t } = useI18n();
  const canvas = useCanvas();
  const source = canvas.sourceOf(scene.id);
  const isRoot = scene.parentId === null;
  if (!source) return null;

  return (
    <div
      role="toolbar"
      aria-label={t("editor.topicToolbar")}
      className="nodrag nopan flex items-center gap-0.5 rounded-xl border border-border bg-popover p-1 text-popover-foreground shadow-lg"
    >
      <Popover>
        <PopoverTrigger asChild>
          <button
            type="button"
            className={toolButton}
            aria-label={t("editor.style")}
            title={t("editor.style")}
          >
            <Paintbrush aria-hidden="true" />
          </button>
        </PopoverTrigger>
        <PopoverContent side="top" align="start" sideOffset={10} className="w-72 space-y-4">
          <div>
            <p className="mb-2 text-xs font-bold text-muted-foreground">{t("editor.shape")}</p>
            <div role="group" aria-label={t("editor.shape")} className="flex gap-1.5">
              {NODE_SHAPES.map((shape) => (
                <button
                  key={shape}
                  type="button"
                  aria-label={t(SHAPE_LABELS[shape])}
                  title={t(SHAPE_LABELS[shape])}
                  aria-pressed={source.shape === shape}
                  onClick={() => canvas.restyle(scene.id, { shape })}
                  className={cn(
                    "inline-flex h-9 w-12 items-center justify-center rounded-lg border border-border text-foreground hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                    source.shape === shape && "border-primary bg-accent text-accent-foreground",
                  )}
                >
                  <ShapeIcon shape={shape} />
                </button>
              ))}
            </div>
          </div>
          <ColorRow
            label={t("editor.fill")}
            noneLabel={t("editor.fillNone")}
            value={source.shape === "none" ? null : source.fill}
            onPick={(fill) => canvas.restyle(scene.id, { fill })}
          />
          {!isRoot && (
            <ColorRow
              label={t("editor.line")}
              noneLabel={t("editor.lineAuto")}
              value={source.line}
              onPick={(line) => canvas.restyle(scene.id, { line })}
            />
          )}
        </PopoverContent>
      </Popover>
      <Popover>
        <PopoverTrigger asChild>
          <button
            type="button"
            className={toolButton}
            aria-label={t("editor.icon")}
            title={t("editor.icon")}
          >
            {source.icon ? (
              <TopicIcon icon={source.icon} className="size-4" />
            ) : (
              <Smile aria-hidden="true" />
            )}
          </button>
        </PopoverTrigger>
        <PopoverContent side="top" align="start" sideOffset={10} className="w-72 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-bold text-muted-foreground">{t("editor.icon")}</p>
            <button
              type="button"
              onClick={() => canvas.setIcon(scene.id, null)}
              aria-pressed={source.icon === null}
              className={cn(
                "rounded-md px-2 py-1 text-xs font-semibold text-muted-foreground hover:bg-accent hover:text-accent-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                source.icon === null && "bg-accent text-accent-foreground",
              )}
            >
              {t("editor.iconNone")}
            </button>
          </div>
          <div className="max-h-64 space-y-3 overflow-y-auto">
            {ICONS_BY_GROUP.map((group) => (
              <div key={group.id}>
                <p className="mb-1.5 text-[11px] font-bold text-muted-foreground">
                  {t(ICON_GROUP_LABELS[group.id])}
                </p>
                <div
                  role="group"
                  aria-label={t(ICON_GROUP_LABELS[group.id])}
                  className="grid grid-cols-8 gap-1"
                >
                  {group.icons.map((icon) => (
                    <button
                      key={icon}
                      type="button"
                      aria-label={icon}
                      title={icon}
                      aria-pressed={source.icon === icon}
                      onClick={() => canvas.setIcon(scene.id, icon)}
                      className={cn(
                        "inline-flex size-8 items-center justify-center rounded-lg text-foreground hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                        source.icon === icon && "bg-accent text-accent-foreground ring-2 ring-ring",
                      )}
                    >
                      <TopicIcon icon={icon} className="size-4" />
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </PopoverContent>
      </Popover>
      {(source.offsetY ?? 0) !== 0 && (
        <button
          type="button"
          className={toolButton}
          aria-label={t("editor.resetPosition")}
          title={t("editor.resetPosition")}
          onClick={() => canvas.resetPosition(scene.id)}
        >
          <AlignVerticalJustifyCenter aria-hidden="true" />
        </button>
      )}
      <button
        type="button"
        className={toolButton}
        aria-label={t("editor.addChild")}
        title={t("editor.addChild")}
        disabled={!canvas.canAdd}
        onClick={() => canvas.addChildOf(scene.id)}
      >
        <Plus aria-hidden="true" />
      </button>
      <button
        type="button"
        className={toolButton}
        aria-label={t("editor.editText")}
        title={t("editor.editText")}
        onClick={() => canvas.startEdit(scene.id)}
      >
        <Pencil aria-hidden="true" />
      </button>
      {!isRoot && (
        <button
          type="button"
          className={cn(toolButton, "hover:bg-destructive hover:text-destructive-foreground")}
          aria-label={t("editor.deleteTopic")}
          title={t("editor.deleteTopic")}
          onClick={() => canvas.remove(scene.id)}
        >
          <Trash2 aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

function TopicView({ data }: NodeProps<TopicNode>) {
  const { t } = useI18n();
  const canvas = useCanvas();
  const { scene } = data;
  const isRoot = scene.parentId === null;
  const selected = canvas.selectedId === scene.id;
  const editing = canvas.editing?.id === scene.id ? canvas.editing : null;
  const cancelled = useRef(false);
  const hasChildren = scene.childCount > 0;
  const boxed = scene.shape !== "none";

  const textStyle = {
    fontFamily: MAP_FONT_FAMILY,
    fontSize: scene.fontSize,
    fontWeight: scene.fontWeight,
    lineHeight: `${scene.lineHeight}px`,
    color: scene.textColor,
    textAlign: isRoot ? ("center" as const) : ("left" as const),
  };

  // The icon is laid out by buildScene, which already widened the topic to fit it.
  const textOffset = scene.icon ? scene.iconSize + ICON_GAP : 0;

  return (
    <div
      data-testid="topic"
      data-topic-id={scene.id}
      className="relative"
      style={{ width: scene.width, height: scene.height }}
      onDoubleClick={() => {
        if (!canvas.readOnly && !editing) canvas.startEdit(scene.id);
      }}
    >
      <Handle
        type="target"
        position={Position.Left}
        isConnectable={false}
        className="pointer-events-none !size-px !min-h-0 !min-w-0 !border-0 !bg-transparent opacity-0"
      />
      <Handle
        type="source"
        position={Position.Right}
        isConnectable={false}
        className="pointer-events-none !size-px !min-h-0 !min-w-0 !border-0 !bg-transparent opacity-0"
      />

      <div
        className="absolute inset-0"
        style={{
          borderRadius: boxed ? scene.radius : 8,
          backgroundColor: scene.fill ?? (boxed ? "#ffffff" : "transparent"),
          border: boxed && !scene.fill ? `2px solid ${scene.color}` : undefined,
          outline:
            canvas.dropTargetId === scene.id
              ? "3px dashed var(--ring)"
              : selected
                ? "2.5px solid var(--ring)"
                : undefined,
          outlineOffset: 3,
        }}
      />

      {editing ? (
        <textarea
          autoFocus
          aria-label={t("editor.topicTextLabel")}
          value={editing.draft}
          maxLength={MAX_LABEL_LENGTH}
          rows={1}
          onChange={(event) => canvas.setDraft(event.target.value.replace(/\n/g, " "))}
          onFocus={(event) => {
            cancelled.current = false;
            if (editing.selectAll) event.target.select();
            else event.target.setSelectionRange(editing.draft.length, editing.draft.length);
          }}
          onBlur={() => {
            if (!cancelled.current) canvas.commitEdit();
          }}
          onKeyDown={(event) => {
            event.stopPropagation();
            if (event.key === "Enter") {
              event.preventDefault();
              canvas.commitEdit();
            } else if (event.key === "Escape") {
              event.preventDefault();
              cancelled.current = true;
              canvas.cancelEdit();
            } else if (event.key === "Tab") {
              event.preventDefault();
              canvas.commitEdit();
              canvas.addChildOf(scene.id);
            }
          }}
          className="nodrag nopan nowheel absolute inset-0 resize-none overflow-hidden border-0 bg-transparent outline-hidden"
          style={{
            ...textStyle,
            padding: `${scene.padY}px ${scene.padX - 1}px`,
            paddingLeft: scene.padX - 1 + textOffset,
            caretColor: scene.textColor,
          }}
        />
      ) : (
        <div
          className="absolute inset-0 select-none"
          style={{
            ...textStyle,
            padding: `${scene.padY}px ${scene.padX}px`,
            paddingLeft: scene.padX + textOffset,
          }}
        >
          {scene.lines.map((line, index) => (
            <div key={index} className="whitespace-pre">
              {line || " "}
            </div>
          ))}
        </div>
      )}

      {scene.icon && (
        <span
          className="pointer-events-none absolute top-1/2 -translate-y-1/2 select-none"
          style={{ left: scene.padX, color: scene.textColor }}
        >
          <TopicIcon icon={scene.icon} size={scene.iconSize} />
        </span>
      )}

      {hasChildren && !editing && (
        <button
          type="button"
          aria-label={t(scene.collapsed ? "editor.expand" : "editor.collapse")}
          title={t(scene.collapsed ? "editor.expand" : "editor.collapse")}
          aria-expanded={!scene.collapsed}
          onClick={(event) => {
            event.stopPropagation();
            canvas.toggleCollapse(scene.id);
          }}
          onDoubleClick={(event) => event.stopPropagation()}
          className={cn(
            "nodrag nopan absolute top-1/2 z-10 inline-flex h-[18px] min-w-[18px] -translate-y-1/2 items-center justify-center rounded-full border-2 bg-white px-1 text-[10px] font-extrabold leading-none transition-opacity focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
            !scene.collapsed &&
              !selected &&
              "opacity-0 hover:opacity-100 focus-visible:opacity-100",
          )}
          style={{ left: scene.width + 5, borderColor: scene.color, color: scene.color }}
        >
          {scene.collapsed ? scene.hiddenCount : <Minus className="size-2.5" aria-hidden="true" />}
        </button>
      )}

      {selected && !canvas.readOnly && !editing && (
        <>
          {/* To the right: go one level deeper. */}
          <button
            type="button"
            aria-label={t("editor.addChild")}
            title={t("editor.addChildHint")}
            disabled={!canvas.canAdd}
            onClick={(event) => {
              event.stopPropagation();
              canvas.addChildOf(scene.id);
            }}
            onDoubleClick={(event) => event.stopPropagation()}
            className={addButton}
            style={{ left: scene.width + (hasChildren ? 30 : 8), top: scene.height / 2 - 12 }}
          >
            <Plus className="size-3.5" strokeWidth={3} aria-hidden="true" />
          </button>

          {/* Below: stay on this level, hanging from the same parent. The root has no siblings. */}
          {!isRoot && (
            <button
              type="button"
              aria-label={t("editor.addSibling")}
              title={t("editor.addSiblingHint")}
              disabled={!canvas.canAdd}
              onClick={(event) => {
                event.stopPropagation();
                canvas.addSiblingOf(scene.id);
              }}
              onDoubleClick={(event) => event.stopPropagation()}
              className={addButton}
              style={{ left: scene.width / 2 - 12, top: scene.height + 8 }}
            >
              <Plus className="size-3.5" strokeWidth={3} aria-hidden="true" />
            </button>
          )}
        </>
      )}
    </div>
  );
}

function BranchView({ sourceX, sourceY, targetX, targetY, data }: EdgeProps<BranchEdge>) {
  return (
    <path
      d={branchPath(sourceX, sourceY, targetX, targetY)}
      fill="none"
      stroke={data?.color ?? "currentColor"}
      strokeWidth={data?.width ?? 3}
      strokeLinecap="round"
    />
  );
}

const nodeTypes = { topic: TopicView };
const edgeTypes = { branch: BranchView };

export interface MindMapCanvasProps {
  content: MindMapContent;
  /** Omitted for a map that is only shown, such as a public link. */
  onChange?: (content: MindMapContent) => void;
}

function Canvas({ content: givenContent, onChange }: MindMapCanvasProps) {
  const { t } = useI18n();
  const readOnly = onChange === undefined;
  // A reader may still fold branches; those folds stay in the page and are never saved.
  const [viewContent, setViewContent] = useState(givenContent);
  const content = readOnly ? viewContent : givenContent;

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editing, setEditing] = useState<Editing | null>(null);
  const [drag, setDrag] = useState<{ id: string; ids: Set<string>; dx: number; dy: number } | null>(
    null,
  );
  const [dropTargetId, setDropTargetId] = useState<string | null>(null);
  const [fontVersion, setFontVersion] = useState(0);
  const { zoomIn, zoomOut, zoomTo, fitView } = useReactFlow<TopicNode, BranchEdge>();
  const { zoom } = useViewport();

  useEffect(() => {
    let active = true;
    const fonts = document.fonts;
    void Promise.all(
      [500, 600, 800].map((weight) => fonts.load(`${weight} 16px ${MAP_FONT_FAMILY}`)),
    )
      .catch(() => undefined)
      .then(() => {
        if (!active) return;
        resetTextMeasurements();
        setFontVersion((version) => version + 1);
      });
    return () => {
      active = false;
    };
  }, []);

  const scene = useMemo(
    () =>
      buildScene(content, measureWithCanvas, {
        draft: editing ? { id: editing.id, label: editing.draft } : null,
      }),
    // fontVersion re-measures once the web font has arrived.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [content, editing, fontVersion],
  );
  const sceneById = useMemo(() => new Map(scene.nodes.map((node) => [node.id, node])), [scene]);

  // A selected or edited topic that no longer exists (undo, delete) is let go.
  useEffect(() => {
    if (selectedId && !content.nodes.some((node) => node.id === selectedId)) setSelectedId(null);
    if (editing && !content.nodes.some((node) => node.id === editing.id)) setEditing(null);
  }, [content, selectedId, editing]);

  const contentRef = useRef(content);
  contentRef.current = content;
  const editingRef = useRef(editing);
  editingRef.current = editing;

  const apply = useCallback(
    (next: MindMapContent) => {
      if (next === contentRef.current) return;
      contentRef.current = next;
      if (onChange) onChange(next);
      else setViewContent(next);
    },
    [onChange],
  );

  const commitEdit = useCallback(() => {
    const current = editingRef.current;
    if (!current) return;
    editingRef.current = null;
    setEditing(null);
    const text = current.draft.trim().slice(0, MAX_LABEL_LENGTH);
    const node = contentRef.current.nodes.find((item) => item.id === current.id);
    if (node && text && text !== node.label) {
      apply(updateNode(contentRef.current, current.id, { label: text }));
    }
  }, [apply]);

  const startEdit = useCallback((id: string, typed?: string) => {
    const node = contentRef.current.nodes.find((item) => item.id === id);
    if (!node) return;
    setSelectedId(id);
    const next = { id, draft: typed ?? node.label, selectAll: typed === undefined };
    editingRef.current = next;
    setEditing(next);
  }, []);

  const insert = useCallback(
    (build: (current: MindMapContent, id: string, label: string) => MindMapContent) => {
      commitEdit();
      const id = crypto.randomUUID();
      const label = t("editor.newTopic");
      const next = build(contentRef.current, id, label);
      if (next === contentRef.current) return;
      apply(next);
      setSelectedId(id);
      const state = { id, draft: label, selectAll: true };
      editingRef.current = state;
      setEditing(state);
    },
    [apply, commitEdit, t],
  );

  const state = useMemo<CanvasState>(
    () => ({
      readOnly,
      selectedId,
      dropTargetId,
      editing,
      canAdd: content.nodes.length < MAX_NODES,
      sourceOf: (id) => content.nodes.find((node) => node.id === id),
      setDraft: (draft) =>
        setEditing((current) => {
          const next = current ? { ...current, draft } : current;
          editingRef.current = next;
          return next;
        }),
      commitEdit,
      cancelEdit: () => {
        editingRef.current = null;
        setEditing(null);
      },
      startEdit: (id) => startEdit(id),
      addChildOf: (parentId) =>
        insert((current, id, label) => addChild(current, parentId, id, label)),
      addSiblingOf: (siblingId) =>
        insert((current, id, label) => addSibling(current, siblingId, id, label)),
      setIcon: (id, icon) => apply(updateNode(contentRef.current, id, { icon })),
      resetPosition: (id) => apply(updateNode(contentRef.current, id, { offsetY: 0 })),
      remove: (id) => {
        const node = contentRef.current.nodes.find((item) => item.id === id);
        apply(removeSubtree(contentRef.current, id));
        setSelectedId(node?.parentId ?? null);
      },
      toggleCollapse: (id) => {
        const node = contentRef.current.nodes.find((item) => item.id === id);
        if (node) apply(updateNode(contentRef.current, id, { collapsed: !node.collapsed }));
      },
      restyle: (id, patch) => {
        const node = contentRef.current.nodes.find((item) => item.id === id);
        if (!node) return;
        const next = { ...patch };
        // A background needs a box to paint, and a topic without a box has no background.
        if (next.fill && (next.shape ?? node.shape) === "none") next.shape = "rounded";
        if (next.shape === "none") next.fill = null;
        apply(updateNode(contentRef.current, id, next));
      },
    }),
    [readOnly, selectedId, dropTargetId, editing, content, commitEdit, startEdit, insert, apply],
  );

  useEffect(() => {
    if (readOnly) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (isTypingTarget(event.target) || editingRef.current) return;
      if (!selectedId || event.ctrlKey || event.metaKey || event.altKey) return;
      const current = contentRef.current;
      const node = current.nodes.find((item) => item.id === selectedId);
      if (!node) return;
      const select = (target: MindMapNode | undefined) => {
        if (!target) return;
        event.preventDefault();
        setSelectedId(target.id);
      };
      switch (event.key) {
        case "Tab":
          event.preventDefault();
          insert((value, id, label) => addChild(value, node.id, id, label));
          return;
        case "Enter":
          event.preventDefault();
          insert((value, id, label) => addSibling(value, node.id, id, label));
          return;
        case "Delete":
        case "Backspace":
          if (node.parentId === null) return;
          event.preventDefault();
          apply(removeSubtree(current, node.id));
          setSelectedId(node.parentId);
          return;
        case "F2":
          event.preventDefault();
          startEdit(node.id);
          return;
        case "Escape":
          setSelectedId(null);
          return;
        case "ArrowLeft":
          select(current.nodes.find((item) => item.id === node.parentId));
          return;
        case "ArrowRight":
          if (node.collapsed) apply(updateNode(current, node.id, { collapsed: false }));
          select(childrenOf(current, node.id)[0]);
          return;
        case "ArrowUp":
        case "ArrowDown": {
          if (node.parentId === null) return;
          const siblings = childrenOf(current, node.parentId);
          const index = siblings.findIndex((item) => item.id === node.id);
          select(siblings[index + (event.key === "ArrowUp" ? -1 : 1)]);
          return;
        }
        default:
          // Typing over a selected topic replaces its text, as in a spreadsheet cell.
          if (event.key.length === 1 && event.key !== " ") {
            event.preventDefault();
            startEdit(node.id, event.key);
          }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [readOnly, selectedId, insert, apply, startEdit]);

  const nodes = useMemo<TopicNode[]>(
    () =>
      scene.nodes.map((node) => {
        const moved = drag?.ids.has(node.id) ? drag : null;
        return {
          id: node.id,
          type: "topic",
          position: { x: node.x + (moved?.dx ?? 0), y: node.y + (moved?.dy ?? 0) },
          width: node.width,
          height: node.height,
          measured: { width: node.width, height: node.height },
          handles: [
            {
              type: "target",
              position: Position.Left,
              x: 0,
              y: node.height / 2,
              width: 1,
              height: 1,
            },
            {
              type: "source",
              position: Position.Right,
              x: node.width,
              y: node.height / 2,
              width: 1,
              height: 1,
            },
          ],
          data: { scene: node },
          draggable: !readOnly && node.parentId !== null && editing?.id !== node.id,
          selectable: false,
          zIndex: moved ? 5 : 0,
        };
      }),
    [scene, drag, readOnly, editing],
  );

  const edges = useMemo<BranchEdge[]>(
    () =>
      scene.nodes.flatMap((node) =>
        node.parentId === null
          ? []
          : [
              {
                id: `branch-${node.id}`,
                type: "branch" as const,
                source: node.parentId,
                target: node.id,
                data: { color: node.color, width: branchWidth(node.depth) },
                selectable: false,
                focusable: false,
              },
            ],
      ),
    [scene],
  );

  const selectedScene = selectedId ? sceneById.get(selectedId) : undefined;

  const dropTargetAt = (id: string, ids: Set<string>, dx: number, dy: number): string | null => {
    const dragged = sceneById.get(id);
    if (!dragged) return null;
    const centerX = dragged.x + dx + dragged.width / 2;
    const centerY = dragged.y + dy + dragged.height / 2;
    const hit = scene.nodes.find(
      (node) =>
        !ids.has(node.id) &&
        centerX >= node.x - 8 &&
        centerX <= node.x + node.width + 8 &&
        centerY >= node.y - 6 &&
        centerY <= node.y + node.height + 6,
    );
    return hit?.id ?? null;
  };

  return (
    <CanvasContext.Provider value={state}>
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        nodesConnectable={false}
        elementsSelectable={false}
        nodesFocusable={false}
        edgesFocusable={false}
        deleteKeyCode={null}
        selectionKeyCode={null}
        multiSelectionKeyCode={null}
        zoomOnDoubleClick={false}
        nodeDragThreshold={4}
        fitView
        fitViewOptions={{ padding: 0.35, maxZoom: 1 }}
        minZoom={0.2}
        maxZoom={2.5}
        className="bg-card"
        onNodeClick={(_, node) => {
          if (editingRef.current && editingRef.current.id !== node.id) commitEdit();
          setSelectedId(node.id);
        }}
        onPaneClick={() => {
          commitEdit();
          setSelectedId(null);
        }}
        onNodeDragStart={(_, node) => {
          commitEdit();
          setSelectedId(node.id);
          setDrag({ id: node.id, ids: subtreeIds(contentRef.current, node.id), dx: 0, dy: 0 });
        }}
        onNodeDrag={(_, node) => {
          const origin = sceneById.get(node.id);
          if (!origin || !drag) return;
          const dx = node.position.x - origin.x;
          const dy = node.position.y - origin.y;
          setDrag({ ...drag, dx, dy });
          setDropTargetId(dropTargetAt(node.id, drag.ids, dx, dy));
        }}
        onNodeDragStop={(_, node) => {
          const origin = sceneById.get(node.id);
          const source = contentRef.current.nodes.find((item) => item.id === node.id);
          if (origin && source && source.parentId !== null && drag) {
            const dx = node.position.x - origin.x;
            const dy = node.position.y - origin.y;
            const target = dropTargetAt(node.id, drag.ids, dx, dy);
            if (target) {
              // Dropped on a topic: it becomes that topic's last subtopic, back on its own row.
              apply(
                updateNode(
                  moveNode(contentRef.current, node.id, target, Number.MAX_SAFE_INTEGER),
                  node.id,
                  {
                    offsetY: 0,
                  },
                ),
              );
            } else {
              const siblings = childrenOf(contentRef.current, source.parentId);
              const index = siblings.findIndex((sibling) => sibling.id === node.id);
              const centerY = origin.y + dy + origin.height / 2;
              const above = siblings.filter((sibling) => {
                if (sibling.id === node.id) return false;
                const placed = sceneById.get(sibling.id);
                return placed !== undefined && placed.y + placed.height / 2 < centerY;
              }).length;
              if (above !== index) {
                // Dragged past a sibling: that is a reorder, so the topic returns to its row.
                apply(
                  updateNode(
                    moveNode(contentRef.current, node.id, source.parentId, above),
                    node.id,
                    {
                      offsetY: 0,
                    },
                  ),
                );
              } else {
                // Stayed in place in the list: keep the gap the person just chose.
                const offsetY = Math.round(
                  Math.max(-MAX_OFFSET_Y, Math.min(MAX_OFFSET_Y, (source.offsetY ?? 0) + dy)),
                );
                apply(updateNode(contentRef.current, node.id, { offsetY }));
              }
            }
          }
          setDrag(null);
          setDropTargetId(null);
        }}
      >
        {!readOnly && selectedScene && !editing && (
          <Panel position="bottom-center" className="max-sm:!mb-18">
            <TopicToolbar scene={selectedScene} />
          </Panel>
        )}
        <Panel position="bottom-right">
          <div className="flex items-center gap-0.5 rounded-xl border border-border bg-popover p-1 text-popover-foreground shadow-md">
            <button
              type="button"
              className={toolButton}
              aria-label={t("editor.zoomOut")}
              title={t("editor.zoomOut")}
              onClick={() => void zoomOut()}
            >
              <Minus aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label={t("editor.zoomReset")}
              title={t("editor.zoomReset")}
              onClick={() => void zoomTo(1)}
              className="h-9 min-w-14 rounded-lg px-2 text-xs font-bold tabular-nums hover:bg-accent hover:text-accent-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring"
            >
              {Math.round(zoom * 100)}%
            </button>
            <button
              type="button"
              className={toolButton}
              aria-label={t("editor.zoomIn")}
              title={t("editor.zoomIn")}
              onClick={() => void zoomIn()}
            >
              <Plus aria-hidden="true" />
            </button>
            <span className="mx-0.5 h-5 w-px bg-border" aria-hidden="true" />
            <button
              type="button"
              className={toolButton}
              aria-label={t("editor.fitView")}
              title={t("editor.fitView")}
              onClick={() => void fitView({ padding: 0.3, maxZoom: 1 })}
            >
              <Maximize2 aria-hidden="true" />
            </button>
          </div>
        </Panel>
      </ReactFlow>
    </CanvasContext.Provider>
  );
}

export const MindMapCanvas = memo(function MindMapCanvas(props: MindMapCanvasProps) {
  return (
    <ReactFlowProvider>
      <Canvas {...props} />
    </ReactFlowProvider>
  );
});

export default MindMapCanvas;
