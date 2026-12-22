import "@xyflow/react/dist/style.css";

import {
  applyNodeChanges,
  Background,
  BackgroundVariant,
  EdgeLabelRenderer,
  Handle,
  MarkerType,
  Position,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  ViewportPortal,
  type Edge,
  type EdgeProps,
  type Node,
  type Connection,
  type Edge as RFEdge,
  type NodeChange,
  type NodeProps,
} from "@xyflow/react";
import { X } from "lucide-react";

import {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type DragEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";

import { useI18n } from "@/lib/i18n/language-context";

import { MarkLayer, MarkShape, MarkToolbar, type MarkTool } from "./funnel-marks";
import { NoteView, StageView, type NoteNode, type StageNode } from "./funnel-notes";
import { cn } from "@/lib/utils";

import {
  edgePath,
  formatPeople,
  getElement,
  nodeMarkup,
  sizeOf,
  type FunnelDoc,
  type FunnelMark,
  type FunnelNode,
  type ForecastResult,
  type Locale,
} from "./core/index.js";

type StepNode = Node<
  { node: FunnelNode; people: number; selected: boolean; showNumbers: boolean },
  "step"
>;
type FlowEdge = Edge<
  {
    kind: string;
    rate: number | null;
    people: number | null;
    selected: boolean;
    highlighted: boolean;
    deleteLabel: string;
    onDelete: (id: string) => void;
    /** Path and chip position, routed by the core from the two node boxes. */
    d: string;
    mid: [number, number];
  },
  "flow"
>;

/** Colour and dash of each link kind: solid main path, dashed follow-up, red refusal, dotted note. */
const EDGE_STYLE: Record<string, { stroke: string; dash?: string }> = {
  flow: { stroke: "#2f6fed" },
  followup: { stroke: "#7c4ddb", dash: "7 6" },
  no: { stroke: "#c62a2f", dash: "7 6" },
  link: { stroke: "#94a3b8", dash: "2 6" },
};

/** Height reserved under the icon for the element's name. */
const LABEL_HEIGHT = 30;
/** Padding the core's own iconSvg leaves around the shape. */
const SHAPE_PAD = 3;

function StepView({ data }: NodeProps<StepNode>) {
  const { node, people, selected, showNumbers } = data;
  const { w, h } = sizeOf(node.type);
  // nodeMarkup returns a bare <g> drawn around the origin, so it needs an <svg> whose viewBox
  // is centred the same way. Every user value inside it is escaped by the core.
  const markup = useMemo(
    () =>
      nodeMarkup(node.type, {
        ...(node.data?.color !== undefined ? { color: node.data.color } : {}),
        ...(node.data?.image !== undefined ? { imageHref: node.data.image } : {}),
      }),
    [node.type, node.data?.color, node.data?.image],
  );

  const name = node.label?.trim() || getElement(node.type)?.name.pt || node.type;

  return (
    <div
      className="relative flex flex-col items-center"
      style={{ width: w + SHAPE_PAD * 2, height: h + SHAPE_PAD * 2 + LABEL_HEIGHT }}
      data-funnel-node={node.id}
    >
      <Handle
        type="target"
        position={Position.Left}
        className="!size-3.5 !border-2 !border-background !bg-muted-foreground transition-all hover:!size-5 hover:!bg-primary"
      />
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox={`${-w / 2 - SHAPE_PAD} ${-h / 2 - SHAPE_PAD} ${w + SHAPE_PAD * 2} ${h + SHAPE_PAD * 2}`}
        width={w + SHAPE_PAD * 2}
        height={h + SHAPE_PAD * 2}
        className={cn("shrink-0", selected && "drop-shadow-[0_0_3px_var(--ring)]")}
        aria-hidden="true"
        dangerouslySetInnerHTML={{ __html: markup }}
      />
      {/* Colour never carries meaning on its own: the name is always shown. */}
      <span
        className={cn(
          "mt-1 line-clamp-2 w-28 text-center text-[11px] font-semibold leading-tight",
          selected ? "text-foreground" : "text-muted-foreground",
        )}
      >
        {name}
      </span>
      {showNumbers && people > 0 && (
        <span className="pointer-events-none absolute -top-2 left-1/2 -translate-x-1/2 rounded-full bg-foreground px-2 py-0.5 text-[10px] font-bold text-background">
          {formatPeople(people)}
        </span>
      )}
      <Handle
        type="source"
        position={Position.Right}
        className="!size-3.5 !border-2 !border-background !bg-primary shadow-sm transition-all hover:!size-5"
      />
    </div>
  );
}

function FlowEdgeView({ id, markerEnd, data }: EdgeProps<FlowEdge>) {
  const style = EDGE_STYLE[data?.kind ?? "flow"] ?? EDGE_STYLE["flow"]!;
  if (!data) return null;
  const path = data.d;
  const mid = { x: data.mid[0], y: data.mid[1] };
  const active = data.selected || data.highlighted;
  const colour = data.highlighted ? "#e0a100" : style.stroke;
  return (
    <>
      {/* Invisible fat line under the visible one: a thin arrow is impossible to hit. */}
      <path d={path} fill="none" stroke="transparent" strokeWidth={24} className="cursor-pointer" />
      <path
        d={path}
        fill="none"
        stroke={colour}
        strokeWidth={active ? 6 : 4}
        strokeLinecap="round"
        markerEnd={markerEnd}
        {...(style.dash ? { strokeDasharray: style.dash } : {})}
      />
      {/* People moving along the path: a dash that travels, so the direction reads at a glance. */}
      <path
        d={path}
        fill="none"
        stroke={colour}
        strokeWidth={active ? 6 : 4}
        strokeLinecap="round"
        strokeDasharray="1 14"
        className="funnel-edge-flow"
        opacity={0.9}
      />
      {data.rate != null && (
        <g transform={`translate(${mid.x}, ${mid.y})`}>
          <rect
            x={-20}
            y={-11}
            width={40}
            height={22}
            rx={11}
            fill="#ffffff"
            stroke={data.highlighted ? "#e0a100" : style.stroke}
            strokeWidth={active ? 2.5 : 1}
            className="cursor-pointer"
          />
          <text
            textAnchor="middle"
            dominantBaseline="central"
            fontSize={11}
            fontWeight={700}
            fill={colour}
            className="pointer-events-none"
          >
            {data.rate}%
          </text>
        </g>
      )}
      {/* One click removes the link. Shown on the selected arrow so the canvas stays calm. */}
      {data.selected && (
        <EdgeLabelRenderer>
          <button
            type="button"
            aria-label={data.deleteLabel}
            title={data.deleteLabel}
            onClick={(event) => {
              event.stopPropagation();
              data.onDelete(id);
            }}
            style={{ transform: `translate(-50%, -50%) translate(${mid.x}px, ${mid.y - 24}px)` }}
            className="nodrag nopan pointer-events-auto absolute inline-flex size-6 items-center justify-center rounded-full border border-border bg-background text-destructive shadow-md hover:bg-destructive hover:text-destructive-foreground"
          >
            <X className="size-3.5" aria-hidden="true" />
          </button>
        </EdgeLabelRenderer>
      )}
    </>
  );
}

type AnyNode = StepNode | NoteNode | StageNode;

const nodeTypes = { step: memo(StepView), note: memo(NoteView), stage: memo(StageView) };
const edgeTypes = { flow: memo(FlowEdgeView) };

export interface FunnelCanvasProps {
  doc: FunnelDoc;
  result: ForecastResult;
  selectedId: string | null;
  selectedEdgeId: string | null;
  /** Hides the people chips and percentages, for a clean print or screenshot. */
  showNumbers?: boolean;
  /** Arrow the "what to improve first" panel is pointing at. */
  highlightedEdgeId?: string | null;
  readOnly?: boolean;
  locale?: Locale;
  onSelect: (id: string | null) => void;
  onSelectEdge: (id: string | null) => void;
  onMove: (id: string, x: number, y: number) => void;
  onConnect: (from: string, to: string) => void;
  /** Drop of a palette item, in canvas coordinates. */
  onDropElement: (type: string, x: number, y: number) => void;
  onDeleteEdge: (id: string) => void;
  /** Dragging an arrow end onto another node moves the link. */
  onReconnect: (edgeId: string, from: string, to: string) => void;
  onMoveNote: (id: string, x: number, y: number) => void;
  onMoveStage: (id: string, x: number) => void;
  onResizeNote: (id: string, w: number) => void;
  onResizeStage: (id: string, w: number) => void;
  onChangeNote: (id: string, text: string) => void;
  onDeleteNote: (id: string) => void;
  onChangeStage: (id: string, label: string) => void;
  onDeleteStage: (id: string) => void;
  selectedMarkId: string | null;
  onSelectMark: (id: string | null) => void;
  onDrawMark: (mark: Omit<FunnelMark, "id">) => void;
  onChangeMark: (mark: FunnelMark) => void;
  onDeleteMark: (id: string) => void;
}

function Canvas({
  doc,
  result,
  selectedId,
  selectedEdgeId,
  showNumbers = true,
  highlightedEdgeId = null,
  readOnly = false,
  onSelect,
  onSelectEdge,
  onMove,
  onConnect,
  onDropElement,
  onDeleteEdge,
  onReconnect,
  onMoveNote,
  onMoveStage,
  onResizeNote,
  onResizeStage,
  onChangeNote,
  onDeleteNote,
  onChangeStage,
  onDeleteStage,
  selectedMarkId,
  onSelectMark,
  onDrawMark,
  onChangeMark,
  onDeleteMark,
}: FunnelCanvasProps) {
  const { t } = useI18n();
  const { screenToFlowPosition } = useReactFlow();

  const computed = useMemo<StepNode[]>(
    () =>
      doc.nodes.map((node) => ({
        id: node.id,
        type: "step" as const,
        position: { x: node.x, y: node.y },
        draggable: !readOnly,
        data: {
          node,
          people: result.nodes[node.id]?.people ?? 0,
          selected: selectedId === node.id,
          showNumbers,
        },
      })),
    [doc.nodes, result.nodes, selectedId, readOnly, showNumbers],
  );

  // React Flow owns the node positions while a drag is in flight. Feeding it a freshly built
  // array on every render fought the pointer and made dragging feel stuck and heavy; now the
  // document only catches up once the drag ends.
  const annotations = useMemo<AnyNode[]>(() => {
    const noteNodes: NoteNode[] = (doc.notes ?? []).map((note) => ({
      id: note.id,
      type: "note" as const,
      position: { x: note.x, y: note.y },
      draggable: !readOnly,
      // Annotations sit behind the funnel so they never cover a step.
      zIndex: -1,
      data: {
        note,
        readOnly,
        onChange: onChangeNote,
        onResize: onResizeNote,
        onDelete: onDeleteNote,
      },
    }));
    const stageNodes: StageNode[] = (doc.stages ?? []).map((stage) => ({
      id: stage.id,
      type: "stage" as const,
      position: { x: stage.x, y: -150 },
      draggable: !readOnly,
      zIndex: -1,
      data: {
        stage,
        readOnly,
        onChange: onChangeStage,
        onResize: onResizeStage,
        onDelete: onDeleteStage,
      },
    }));
    return [...stageNodes, ...noteNodes];
  }, [
    doc.notes,
    doc.stages,
    readOnly,
    onChangeNote,
    onChangeStage,
    onResizeNote,
    onResizeStage,
    onDeleteNote,
    onDeleteStage,
  ]);

  const [nodes, setNodes] = useState<AnyNode[]>([...computed, ...annotations]);
  useEffect(() => setNodes([...computed, ...annotations]), [computed, annotations]);
  const handleNodesChange = useCallback(
    (changes: NodeChange<AnyNode>[]) => setNodes((current) => applyNodeChanges(changes, current)),
    [],
  );

  const [tool, setTool] = useState<MarkTool>("select");
  const [drawing, setDrawing] = useState<FunnelMark | null>(null);

  // While a drawing tool is active the canvas must not pan, or the drag would move the view
  // instead of making a mark.
  const drawingMode = tool !== "select";

  const pointAt = useCallback(
    (event: { clientX: number; clientY: number }) =>
      screenToFlowPosition({ x: event.clientX, y: event.clientY }),
    [screenToFlowPosition],
  );

  const handleDrop = useCallback(
    (event: DragEvent) => {
      event.preventDefault();
      const type = event.dataTransfer.getData("application/smartmind-funnel-element");
      if (!type) return;
      const point = screenToFlowPosition({ x: event.clientX, y: event.clientY });
      onDropElement(type, Math.round(point.x), Math.round(point.y));
    },
    [onDropElement, screenToFlowPosition],
  );

  const edges = useMemo<FlowEdge[]>(() => {
    const byId = new Map(doc.nodes.map((node) => [node.id, node]));
    return doc.edges.flatMap((edge) => {
      const from = byId.get(edge.from);
      const to = byId.get(edge.to);
      // A half-connected edge has nothing to route between; drop it rather than draw nonsense.
      if (!from || !to) return [];
      const route = edgePath(from, to);
      const stroke = (EDGE_STYLE[edge.kind] ?? EDGE_STYLE["flow"]!).stroke;
      return [
        {
          id: edge.id,
          source: edge.from,
          target: edge.to,
          type: "flow" as const,
          reconnectable: true as const,
          markerEnd: {
            type: MarkerType.ArrowClosed,
            width: 18,
            height: 18,
            color: highlightedEdgeId === edge.id ? "#e0a100" : stroke,
          },
          data: {
            kind: edge.kind,
            rate: showNumbers ? edge.rate : null,
            people: result.edges[edge.id] ?? null,
            selected: selectedEdgeId === edge.id,
            highlighted: highlightedEdgeId === edge.id,
            deleteLabel: t("funnel.deleteLink"),
            onDelete: onDeleteEdge,
            d: route.d,
            mid: route.mid,
          },
        },
      ];
    });
  }, [
    doc.nodes,
    doc.edges,
    result.edges,
    selectedEdgeId,
    highlightedEdgeId,
    onDeleteEdge,
    showNumbers,
    t,
  ]);

  const handleReconnect = useCallback(
    (oldEdge: RFEdge, connection: Connection) => {
      if (!connection.source || !connection.target) return;
      onReconnect(oldEdge.id, connection.source, connection.target);
    },
    [onReconnect],
  );

  const handleConnect = useCallback(
    (connection: { source: string | null; target: string | null }) => {
      if (connection.source && connection.target && connection.source !== connection.target) {
        onConnect(connection.source, connection.target);
      }
    },
    [onConnect],
  );

  const beginDraw = (event: ReactPointerEvent) => {
    if (!drawingMode || event.button !== 0) return;
    const start = pointAt(event);
    setDrawing({
      id: "drawing",
      kind: tool,
      x: Math.round(start.x),
      y: Math.round(start.y),
      x2: Math.round(start.x),
      y2: Math.round(start.y),
    });
  };

  const moveDraw = (event: ReactPointerEvent) => {
    if (!drawing) return;
    const now = pointAt(event);
    setDrawing({ ...drawing, x2: Math.round(now.x), y2: Math.round(now.y) });
  };

  const endDraw = () => {
    if (!drawing) return;
    const tiny = Math.abs(drawing.x2 - drawing.x) < 6 && Math.abs(drawing.y2 - drawing.y) < 6;
    // A click with no drag is usually a misfire, except for text, which has no size of its own.
    if (!tiny || drawing.kind === "text") {
      const { id: _drawingId, ...rest } = drawing;
      onDrawMark(
        drawing.kind === "text" ? { ...rest, x2: rest.x + 160, y2: rest.y + 24, text: "" } : rest,
      );
    }
    setDrawing(null);
    setTool("select");
  };

  return (
    <div
      className="size-full"
      onPointerDown={beginDraw}
      onPointerMove={moveDraw}
      onPointerUp={endDraw}
      onPointerLeave={() => setDrawing(null)}
    >
      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={handleNodesChange}
        onDrop={handleDrop}
        onDragOver={(event) => {
          event.preventDefault();
          event.dataTransfer.dropEffect = "copy";
        }}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        // Funnel x,y are icon centres, which is what the core's geometry assumes.
        nodeOrigin={[0.5, 0.5]}
        nodesConnectable={!readOnly}
        elementsSelectable
        deleteKeyCode={null}
        selectionKeyCode={null}
        multiSelectionKeyCode={null}
        zoomOnDoubleClick={false}
        fitView
        fitViewOptions={{ padding: 0.3, maxZoom: 1 }}
        minZoom={0.2}
        maxZoom={2}
        className="bg-card"
        aria-label={t("funnel.canvasLabel")}
        nodeDragThreshold={1}
        onNodeClick={(_, node) => onSelect(node.type === "step" ? node.id : null)}
        onEdgeClick={(_, edge) => onSelectEdge(edge.id)}
        panOnDrag={!drawingMode}
        selectionOnDrag={false}
        onPaneClick={() => {
          onSelect(null);
          onSelectEdge(null);
          onSelectMark(null);
        }}
        onNodeDragStop={(_, node) => {
          const x = Math.round(node.position.x);
          const y = Math.round(node.position.y);
          // Steps, notes and stage bands all drag, but each is stored in its own place.
          if (node.type === "note") onMoveNote(node.id, x, y);
          else if (node.type === "stage") onMoveStage(node.id, x);
          else onMove(node.id, x, y);
        }}
        onConnect={handleConnect}
        onReconnect={handleReconnect}
      >
        {/* Free marks sit in the viewport so they pan and zoom with the funnel. */}
        <ViewportPortal>
          <MarkLayer
            marks={doc.marks ?? []}
            selectedId={selectedMarkId}
            readOnly={readOnly}
            toFlow={pointAt}
            onSelect={onSelectMark}
            onChange={onChangeMark}
            onDelete={onDeleteMark}
          />
          {drawing && (
            <svg
              className="pointer-events-none absolute overflow-visible"
              style={{ width: 1, height: 1 }}
            >
              <MarkShape mark={drawing} />
            </svg>
          )}
        </ViewportPortal>
        <Background variant={BackgroundVariant.Dots} gap={24} size={1} />
        <MarkToolbar tool={tool} onPick={setTool} />
      </ReactFlow>
    </div>
  );
}

export function FunnelCanvas(props: FunnelCanvasProps) {
  return (
    <ReactFlowProvider>
      <div className="relative size-full">
        <Canvas {...props} />
      </div>
    </ReactFlowProvider>
  );
}
