import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import {
  ArrowLeft,
  Check,
  Download,
  Eye,
  EyeOff,
  Loader2,
  Redo2,
  TriangleAlert,
  Undo2,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { useI18n } from "@/lib/i18n/language-context";
import { isTypingTarget } from "@/lib/keyboard";
import type { TranslationKey } from "@/lib/i18n/translations";

import {
  forecast,
  formatMoney,
  formatPeople,
  getElement,
  newId,
  removeNodes,
  sizeOf,
  type FunnelDoc,
  type FunnelEdge,
  type FunnelNode,
  type FunnelMark,
  type FunnelNote,
  type FunnelStage,
} from "./core/index.js";
import { FunnelAiChat } from "./funnel-ai-chat";
import { FunnelCanvas } from "./funnel-canvas";
import {
  exportFunnelJson,
  exportFunnelPdf,
  exportFunnelPng,
  readFunnelJson,
} from "./funnel-export";
import { FunnelControls } from "./funnel-controls";
import { FunnelInspector } from "./funnel-inspector";
import { FunnelPalette } from "./funnel-palette";
import { FunnelSummaryBar } from "./funnel-summary-bar";
import type { FunnelDetail } from "./funnels";
import { updateFunnel } from "./funnels.functions";
import { FUNNELS_KEY } from "./funnels.queries";

const AUTOSAVE_DELAY_MS = 1000;

const WARNING_LABELS: Record<string, TranslationKey> = {
  "rates-over-100": "funnel.warningRatesOver100",
  "sale-without-price": "funnel.warningSaleWithoutPrice",
  "traffic-goes-nowhere": "funnel.warningTrafficGoesNowhere",
  "loop-does-not-settle": "funnel.warningLoop",
};

type SaveState = "saved" | "saving" | "error";

export function FunnelEditor({ funnel }: { funnel: FunnelDetail }) {
  const { language, t } = useI18n();
  const queryClient = useQueryClient();

  const [doc, setDoc] = useState<FunnelDoc>(funnel.content);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<SaveState>("saved");
  const [highlightedEdgeId, setHighlightedEdgeId] = useState<string | null>(null);
  const [selectedMarkId, setSelectedMarkId] = useState<string | null>(null);
  const [showNumbers, setShowNumbers] = useState(true);
  const [title, setTitle] = useState(funnel.title);
  const fileInput = useRef<HTMLInputElement | null>(null);
  // One entry per committed change, so a drag or a burst of typing is a single step back.
  const [history, setHistory] = useState<FunnelDoc[]>([funnel.content]);
  const [historyAt, setHistoryAt] = useState(0);

  const docRef = useRef(doc);
  docRef.current = doc;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const save = useMutation({
    mutationFn: (patch: { content?: FunnelDoc; title?: string }) =>
      updateFunnel({ data: { id: funnel.id, ...patch } }),
    onSuccess: () => {
      setSaveState("saved");
      void queryClient.invalidateQueries({ queryKey: FUNNELS_KEY });
    },
    onError: () => setSaveState("error"),
  });

  // Autosave on a short delay, exactly like the mind-map editor.
  const persist = useCallback(
    (next: FunnelDoc) => {
      setDoc(next);
      setSaveState("saving");
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => save.mutate({ content: next }), AUTOSAVE_DELAY_MS);
    },
    [save],
  );

  const apply = useCallback(
    (next: FunnelDoc) => {
      persist(next);
      setHistory((past) => [...past.slice(0, historyAt + 1), next]);
      setHistoryAt((at) => at + 1);
    },
    [persist, historyAt],
  );

  const undo = useCallback(() => {
    if (historyAt === 0) return;
    const previous = history[historyAt - 1];
    if (!previous) return;
    setHistoryAt(historyAt - 1);
    persist(previous);
  }, [history, historyAt, persist]);

  const redo = useCallback(() => {
    const next = history[historyAt + 1];
    if (!next) return;
    setHistoryAt(historyAt + 1);
    persist(next);
  }, [history, historyAt, persist]);

  const rename = useCallback(
    (value: string) => {
      setTitle(value);
      const trimmed = value.trim();
      if (!trimmed) return;
      setSaveState("saving");
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => save.mutate({ title: trimmed }), AUTOSAVE_DELAY_MS);
    },
    [save],
  );

  // A pending edit must not be lost when the tab unmounts.
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const result = useMemo(() => forecast(doc), [doc]);

  const addNode = useCallback(
    (type: string, at?: { x: number; y: number }) => {
      const size = sizeOf(type);
      const current = docRef.current;
      // Dropped elements land under the pointer; clicked ones go to the right of the last one.
      const right = current.nodes.reduce((most, node) => Math.max(most, node.x), 0);
      const node: FunnelNode = {
        id: newId("n"),
        type,
        label: getElement(type)?.name[language] ?? "",
        x: at ? at.x : current.nodes.length === 0 ? 0 : right + size.w + 80,
        y: at ? at.y : 0,
        data: {},
      };
      apply({ ...current, nodes: [...current.nodes, node] });
      setSelectedNodeId(node.id);
      setSelectedEdgeId(null);
    },
    [apply, language],
  );

  const patchNode = useCallback(
    (id: string, patch: Partial<FunnelNode>) => {
      const current = docRef.current;
      apply({
        ...current,
        nodes: current.nodes.map((node) => (node.id === id ? { ...node, ...patch } : node)),
      });
    },
    [apply],
  );

  const patchEdge = useCallback(
    (id: string, patch: Partial<FunnelEdge>) => {
      const current = docRef.current;
      apply({
        ...current,
        edges: current.edges.map((edge) => (edge.id === id ? { ...edge, ...patch } : edge)),
      });
    },
    [apply],
  );

  const deleteNode = useCallback(
    (id: string) => {
      apply(removeNodes(docRef.current, [id]));
      setSelectedNodeId(null);
    },
    [apply],
  );

  const deleteEdge = useCallback(
    (id: string) => {
      const current = docRef.current;
      apply({ ...current, edges: current.edges.filter((edge) => edge.id !== id) });
      setSelectedEdgeId(null);
    },
    [apply],
  );

  const connect = useCallback(
    (from: string, to: string) => {
      const current = docRef.current;
      if (current.edges.some((edge) => edge.from === from && edge.to === to)) return;
      const edge: FunnelEdge = { id: newId("e"), from, to, kind: "flow", rate: 100 };
      apply({ ...current, edges: [...current.edges, edge] });
      setSelectedEdgeId(edge.id);
      setSelectedNodeId(null);
    },
    [apply],
  );

  const addNote = useCallback(() => {
    const current = docRef.current;
    const note: FunnelNote = {
      id: newId("note"),
      text: "",
      x: 0,
      y: 180 + (current.notes?.length ?? 0) * 110,
      w: 200,
    };
    apply({ ...current, notes: [...(current.notes ?? []), note] });
  }, [apply]);

  const addStage = useCallback(() => {
    const current = docRef.current;
    const right = current.stages?.reduce((most, s) => Math.max(most, s.x + s.w), 0) ?? 0;
    const stage: FunnelStage = {
      id: newId("stage"),
      label: t("funnel.newStage"),
      x: right,
      w: 320,
    };
    apply({ ...current, stages: [...(current.stages ?? []), stage] });
  }, [apply, t]);

  const drawMark = useCallback(
    (mark: Omit<FunnelMark, "id">) => {
      const current = docRef.current;
      const created: FunnelMark = { ...mark, id: newId("mark") };
      apply({ ...current, marks: [...(current.marks ?? []), created] });
      setSelectedMarkId(created.id);
    },
    [apply],
  );

  const changeMark = useCallback(
    (mark: FunnelMark) => {
      const current = docRef.current;
      apply({
        ...current,
        marks: (current.marks ?? []).map((m) => (m.id === mark.id ? mark : m)),
      });
    },
    [apply],
  );

  const deleteMark = useCallback(
    (id: string) => {
      const current = docRef.current;
      apply({ ...current, marks: (current.marks ?? []).filter((m) => m.id !== id) });
      setSelectedMarkId(null);
    },
    [apply],
  );

  const moveNote = useCallback(
    (id: string, x: number, y: number) => {
      const current = docRef.current;
      apply({
        ...current,
        notes: (current.notes ?? []).map((n) => (n.id === id ? { ...n, x, y } : n)),
      });
    },
    [apply],
  );

  const moveStage = useCallback(
    (id: string, x: number) => {
      const current = docRef.current;
      apply({
        ...current,
        stages: (current.stages ?? []).map((s) => (s.id === id ? { ...s, x } : s)),
      });
    },
    [apply],
  );

  const resizeNote = useCallback(
    (id: string, w: number) => {
      const current = docRef.current;
      apply({
        ...current,
        notes: (current.notes ?? []).map((n) => (n.id === id ? { ...n, w } : n)),
      });
    },
    [apply],
  );

  const resizeStage = useCallback(
    (id: string, w: number) => {
      const current = docRef.current;
      apply({
        ...current,
        stages: (current.stages ?? []).map((s) => (s.id === id ? { ...s, w } : s)),
      });
    },
    [apply],
  );

  const changeNote = useCallback(
    (id: string, text: string) => {
      const current = docRef.current;
      apply({
        ...current,
        notes: (current.notes ?? []).map((n) => (n.id === id ? { ...n, text } : n)),
      });
    },
    [apply],
  );

  const changeStage = useCallback(
    (id: string, label: string) => {
      const current = docRef.current;
      apply({
        ...current,
        stages: (current.stages ?? []).map((s) => (s.id === id ? { ...s, label } : s)),
      });
    },
    [apply],
  );

  const deleteNote = useCallback(
    (id: string) => {
      const current = docRef.current;
      apply({ ...current, notes: (current.notes ?? []).filter((n) => n.id !== id) });
    },
    [apply],
  );

  const deleteStage = useCallback(
    (id: string) => {
      const current = docRef.current;
      apply({ ...current, stages: (current.stages ?? []).filter((s) => s.id !== id) });
    },
    [apply],
  );

  const reconnect = useCallback(
    (edgeId: string, from: string, to: string) => {
      const current = docRef.current;
      apply({
        ...current,
        edges: current.edges.map((edge) => (edge.id === edgeId ? { ...edge, from, to } : edge)),
      });
    },
    [apply],
  );

  // Delete removes whatever is selected. The guard keeps it quiet while a number is being typed
  // in the inspector, which is the one place a stray Backspace would destroy work.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Delete" && event.key !== "Backspace") return;
      if (isTypingTarget(event.target)) return;
      if (selectedNodeId) {
        event.preventDefault();
        deleteNode(selectedNodeId);
      } else if (selectedEdgeId) {
        event.preventDefault();
        deleteEdge(selectedEdgeId);
      } else if (selectedMarkId) {
        event.preventDefault();
        deleteMark(selectedMarkId);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedNodeId, selectedEdgeId, selectedMarkId, deleteNode, deleteEdge, deleteMark]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== "z") return;
      if (isTypingTarget(event.target)) return;
      event.preventDefault();
      if (event.shiftKey) redo();
      else undo();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [undo, redo]);

  const selectedNode = doc.nodes.find((node) => node.id === selectedNodeId) ?? null;
  const selectedEdge = doc.edges.find((edge) => edge.id === selectedEdgeId) ?? null;

  const uniqueWarnings = [...new Set(result.warnings.map((warning) => warning.code))];

  return (
    <div className="flex h-screen flex-col bg-background">
      <header className="flex h-14 shrink-0 items-center gap-3 border-b border-border px-3">
        <Link
          to="/funis"
          aria-label={t("funnel.title")}
          className="inline-flex size-9 items-center justify-center rounded-lg hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
        </Link>
        <Input
          aria-label={t("funnel.rename")}
          value={title}
          onChange={(event) => rename(event.target.value)}
          className="h-8 w-56 border-transparent bg-transparent text-sm font-extrabold hover:border-border focus-visible:border-border"
        />
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={t("funnel.undo")}
          title={t("funnel.undo")}
          disabled={historyAt === 0}
          onClick={undo}
        >
          <Undo2 aria-hidden="true" />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={t("funnel.redo")}
          title={t("funnel.redo")}
          disabled={historyAt >= history.length - 1}
          onClick={redo}
        >
          <Redo2 aria-hidden="true" />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-pressed={showNumbers}
          aria-label={t(showNumbers ? "funnel.numbersHide" : "funnel.numbersShow")}
          title={t(showNumbers ? "funnel.numbersHide" : "funnel.numbersShow")}
          onClick={() => setShowNumbers((on) => !on)}
        >
          {showNumbers ? <Eye aria-hidden="true" /> : <EyeOff aria-hidden="true" />}
        </Button>
        <span
          role="status"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground"
        >
          {saveState === "saving" && (
            <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
          )}
          {saveState === "saved" && <Check className="size-3.5 text-success" aria-hidden="true" />}
          {saveState === "error" && (
            <TriangleAlert className="size-3.5 text-destructive" aria-hidden="true" />
          )}
          {t(
            saveState === "saving"
              ? "funnel.saving"
              : saveState === "error"
                ? "funnel.saveError"
                : "funnel.saved",
          )}
        </span>

        <FunnelAiChat
          currency={doc.currency}
          locale={doc.locale}
          onApply={(next) => {
            // The proposal replaces the canvas but keeps this funnel's identity and its title.
            apply({ ...next, id: doc.id, name: title.trim() || next.name });
            setSelectedNodeId(null);
            setSelectedEdgeId(null);
            setSelectedMarkId(null);
            toast.success(t("funnel.aiApplied"));
          }}
        />

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button type="button" variant="outline" size="sm">
              <Download aria-hidden="true" />
              {t("funnel.export")}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start">
            <DropdownMenuItem
              onSelect={() => {
                void exportFunnelPdf(docRef.current, title, {
                  numbers: showNumbers,
                  locale: language,
                }).catch(() => toast.error(t("funnel.exportFailed")));
              }}
            >
              {t("funnel.exportPdf")}
            </DropdownMenuItem>
            <DropdownMenuItem
              onSelect={() => {
                void exportFunnelPng(docRef.current, title, {
                  numbers: showNumbers,
                  locale: language,
                }).catch(() => toast.error(t("funnel.exportFailed")));
              }}
            >
              {t("funnel.exportPng")}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => exportFunnelJson(docRef.current, title)}>
              {t("funnel.exportJson")}
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => fileInput.current?.click()}>
              {t("funnel.importJson")}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <input
          ref={fileInput}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={async (event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (!file) return;
            const result = await readFunnelJson(file);
            // A bad file must never replace work that is already on screen.
            if (!result.doc) {
              toast.error(t("funnel.importFailed"));
              return;
            }
            apply(result.doc);
            setSelectedNodeId(null);
            setSelectedEdgeId(null);
          }}
        />
      </header>

      {uniqueWarnings.length > 0 && (
        <div className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-1 border-b border-border bg-primary-soft px-3 py-2 text-xs text-primary-soft-foreground">
          <span className="font-bold">{t("funnel.warnings")}:</span>
          {uniqueWarnings.map((code) => (
            <span key={code}>{WARNING_LABELS[code] ? t(WARNING_LABELS[code]) : code}</span>
          ))}
        </div>
      )}

      <div className="flex min-h-0 flex-1">
        <FunnelPalette
          locale={language}
          onAdd={addNode}
          onAddNote={addNote}
          onAddStage={addStage}
        />
        <div className="min-w-0 flex-1">
          <FunnelCanvas
            doc={doc}
            result={result}
            selectedId={selectedNodeId}
            selectedEdgeId={selectedEdgeId}
            showNumbers={showNumbers}
            highlightedEdgeId={highlightedEdgeId}
            onSelect={(id) => {
              setSelectedNodeId(id);
              setSelectedEdgeId(null);
            }}
            onSelectEdge={(id) => {
              setSelectedEdgeId(id);
              setSelectedNodeId(null);
            }}
            onMove={(id, x, y) => patchNode(id, { x, y })}
            onConnect={connect}
            onDropElement={(type, x, y) => addNode(type, { x, y })}
            onDeleteEdge={deleteEdge}
            onReconnect={reconnect}
            onMoveNote={moveNote}
            onMoveStage={moveStage}
            onResizeNote={resizeNote}
            onResizeStage={resizeStage}
            onChangeNote={changeNote}
            onDeleteNote={deleteNote}
            onChangeStage={changeStage}
            onDeleteStage={deleteStage}
            selectedMarkId={selectedMarkId}
            onSelectMark={setSelectedMarkId}
            onDrawMark={drawMark}
            onChangeMark={changeMark}
            onDeleteMark={deleteMark}
          />
        </div>
        <div className="flex w-72 shrink-0 flex-col overflow-y-auto border-l border-border bg-background">
          <FunnelInspector
            doc={doc}
            result={result}
            node={selectedNode}
            edge={selectedEdge}
            locale={language}
            onPatchNode={patchNode}
            onPatchEdge={patchEdge}
            onDeleteNode={deleteNode}
          />
          <FunnelControls
            doc={doc}
            locale={language}
            onHighlightEdge={setHighlightedEdgeId}
            onSelectEdge={(id) => {
              setSelectedEdgeId(id);
              setSelectedNodeId(null);
            }}
          />
        </div>
      </div>

      <FunnelSummaryBar doc={doc} result={result} locale={language} />
    </div>
  );
}
