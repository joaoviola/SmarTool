import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { AlertCircle, ArrowLeft, Check, Loader2, Redo2, Undo2 } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

import { LanguageSwitcher } from "@/components/language-switcher";
import { ExportMenu } from "@/components/mind-map/export-menu";
import { MindMapCanvas } from "@/components/mind-map/mind-map-canvas";
import { ShareDialog } from "@/components/mind-map/share-dialog";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n/language-context";
import { isTypingTarget } from "@/lib/keyboard";
import { MAX_TITLE_LENGTH, type MindMapContent, type MindMapDetail } from "@/lib/mind-maps";
import { updateMindMap } from "@/lib/mind-maps.functions";
import { MIND_MAPS_KEY, mindMapDetailOptions } from "@/lib/mind-maps.queries";
import { cn } from "@/lib/utils";

type SaveStatus = "saved" | "unsaved" | "saving" | "error";

const AUTOSAVE_DELAY_MS = 1000;
const HISTORY_LIMIT = 100;

interface History {
  past: MindMapContent[];
  present: MindMapContent;
  future: MindMapContent[];
}

const bar =
  "pointer-events-auto flex min-w-0 items-center gap-1 rounded-2xl border border-border bg-popover p-1.5 text-popover-foreground shadow-md";

export function MapEditor({ map }: { map: MindMapDetail }) {
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const update = useServerFn(updateMindMap);
  const { mutateAsync } = useMutation({
    mutationFn: (input: { id: string; title: string; content: MindMapContent }) =>
      update({ data: input }),
  });

  const [title, setTitle] = useState(map.title);
  const [status, setStatus] = useState<SaveStatus>("saved");
  const [shareToken, setShareToken] = useState(map.shareToken);
  const [history, setHistory] = useState<History>({
    past: [],
    present: map.content,
    future: [],
  });

  const titleRef = useRef(map.title);
  const contentRef = useRef(map.content);
  const savedTitleRef = useRef(map.title);
  const savedKeyRef = useRef(JSON.stringify([map.title, map.content]));
  const savingRef = useRef(false);
  const timerRef = useRef<number | undefined>(undefined);
  const shareTokenRef = useRef(map.shareToken);
  shareTokenRef.current = shareToken;

  // An emptied title keeps the last saved one, so a map never ends up without a name.
  const currentSnapshot = () => {
    const effectiveTitle = titleRef.current.trim() || savedTitleRef.current;
    const content = contentRef.current;
    return { title: effectiveTitle, content, key: JSON.stringify([effectiveTitle, content]) };
  };

  const saveRef = useRef<() => Promise<void>>(async () => {});
  saveRef.current = async () => {
    window.clearTimeout(timerRef.current);
    if (savingRef.current) return;
    const snapshot = currentSnapshot();
    if (snapshot.key === savedKeyRef.current) {
      setStatus("saved");
      return;
    }
    savingRef.current = true;
    setStatus("saving");
    try {
      const summary = await mutateAsync({
        id: map.id,
        title: snapshot.title,
        content: snapshot.content,
      });
      savedKeyRef.current = snapshot.key;
      savedTitleRef.current = snapshot.title;
      queryClient.setQueryData(mindMapDetailOptions(map.id).queryKey, {
        ...summary,
        shareToken: shareTokenRef.current,
        content: snapshot.content,
      });
      void queryClient.invalidateQueries({ queryKey: [...MIND_MAPS_KEY, "list"] });
      savingRef.current = false;
      if (currentSnapshot().key === snapshot.key) {
        setStatus("saved");
      } else {
        setStatus("unsaved");
        timerRef.current = window.setTimeout(() => void saveRef.current(), AUTOSAVE_DELAY_MS);
      }
    } catch (error) {
      console.error(error);
      savingRef.current = false;
      setStatus("error");
    }
  };

  const scheduleSave = useCallback(() => {
    window.clearTimeout(timerRef.current);
    if (currentSnapshot().key === savedKeyRef.current) {
      if (!savingRef.current) setStatus("saved");
      return;
    }
    if (!savingRef.current) setStatus("unsaved");
    timerRef.current = window.setTimeout(() => void saveRef.current(), AUTOSAVE_DELAY_MS);
    // currentSnapshot only reads refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleContentChange = useCallback((content: MindMapContent) => {
    setHistory((current) =>
      content === current.present
        ? current
        : {
            past: [...current.past, current.present].slice(-HISTORY_LIMIT),
            present: content,
            future: [],
          },
    );
  }, []);

  const undo = useCallback(() => {
    setHistory((current) => {
      const previous = current.past[current.past.length - 1];
      if (!previous) return current;
      return {
        past: current.past.slice(0, -1),
        present: previous,
        future: [current.present, ...current.future],
      };
    });
  }, []);

  const redo = useCallback(() => {
    setHistory((current) => {
      const next = current.future[0];
      if (!next) return current;
      return {
        past: [...current.past, current.present],
        present: next,
        future: current.future.slice(1),
      };
    });
  }, []);

  // Every change of the map, undo and redo included, goes to the automatic save.
  useEffect(() => {
    contentRef.current = history.present;
    scheduleSave();
  }, [history.present, scheduleSave]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || isTypingTarget(event.target)) return;
      const key = event.key.toLowerCase();
      if (key === "z") {
        event.preventDefault();
        if (event.shiftKey) redo();
        else undo();
      } else if (key === "y") {
        event.preventDefault();
        redo();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [undo, redo]);

  // Leaving the editor writes whatever is still pending.
  useEffect(
    () => () => {
      void saveRef.current();
    },
    [],
  );

  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (currentSnapshot().key !== savedKeyRef.current) event.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const statusView = {
    saved: { icon: Check, text: t("editor.statusSaved"), className: "text-success" },
    saving: { icon: Loader2, text: t("editor.statusSaving"), className: "text-muted-foreground" },
    unsaved: {
      icon: AlertCircle,
      text: t("editor.statusUnsaved"),
      className: "text-muted-foreground",
    },
    error: { icon: AlertCircle, text: t("editor.statusError"), className: "text-destructive" },
  }[status];
  const StatusIcon = statusView.icon;

  return (
    <div className="relative h-dvh overflow-hidden bg-card">
      <main className="absolute inset-0">
        <MindMapCanvas content={history.present} onChange={handleContentChange} />
      </main>

      <header className="pointer-events-none absolute inset-x-0 top-0 z-20 flex flex-wrap items-start justify-between gap-2 p-3">
        <div className={cn(bar, "max-w-full")}>
          <Button asChild variant="ghost" size="icon" className="shrink-0">
            <Link to="/mapas" aria-label={t("editor.back")} title={t("editor.back")}>
              <ArrowLeft aria-hidden="true" />
            </Link>
          </Button>
          <input
            aria-label={t("editor.titleLabel")}
            value={title}
            maxLength={MAX_TITLE_LENGTH}
            onChange={(event) => {
              setTitle(event.target.value);
              titleRef.current = event.target.value;
              scheduleSave();
            }}
            onBlur={() => {
              if (!title.trim()) {
                setTitle(savedTitleRef.current);
                titleRef.current = savedTitleRef.current;
              }
            }}
            className="w-36 min-w-0 truncate rounded-lg border border-transparent bg-transparent px-2 py-1.5 text-sm font-extrabold tracking-tight text-foreground outline-hidden hover:border-border focus-visible:border-input focus-visible:ring-2 focus-visible:ring-ring sm:w-64"
          />
          <button
            type="button"
            role="status"
            disabled={status === "saved" || status === "saving"}
            onClick={() => void saveRef.current()}
            title={status === "error" || status === "unsaved" ? t("editor.save") : undefined}
            className={cn(
              "inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-semibold enabled:hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring",
              statusView.className,
            )}
          >
            <StatusIcon
              className={cn("size-3.5 shrink-0", status === "saving" && "animate-spin")}
              aria-hidden="true"
            />
            <span className={cn(status === "saved" && "hidden sm:inline")}>{statusView.text}</span>
          </button>
        </div>

        <div className={bar}>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={t("editor.undo")}
            title={t("editor.undo")}
            disabled={history.past.length === 0}
            onClick={undo}
          >
            <Undo2 aria-hidden="true" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={t("editor.redo")}
            title={t("editor.redo")}
            disabled={history.future.length === 0}
            onClick={redo}
          >
            <Redo2 aria-hidden="true" />
          </Button>
          <span className="mx-0.5 h-5 w-px shrink-0 bg-border" aria-hidden="true" />
          <ExportMenu
            getContent={() => contentRef.current}
            getTitle={() => titleRef.current.trim() || savedTitleRef.current}
          />
          <ShareDialog mapId={map.id} shareToken={shareToken} onShareTokenChange={setShareToken} />
          <LanguageSwitcher className="ml-1 hidden lg:inline-flex" />
        </div>
      </header>
    </div>
  );
}
