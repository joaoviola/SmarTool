import { Columns3, StickyNote } from "lucide-react";
import { useMemo, useState } from "react";

import { Input } from "@/components/ui/input";
import { useI18n } from "@/lib/i18n/language-context";
import { cn } from "@/lib/utils";

import {
  CATEGORIES,
  categoryName,
  iconSvg,
  searchElements,
  type CategoryId,
  type Locale,
} from "./core/index.js";

/** Left rail of the funnel editor: every element the person can drop on the canvas. */
export function FunnelPalette({
  locale,
  onAdd,
  onAddNote,
  onAddStage,
}: {
  locale: Locale;
  onAdd: (type: string) => void;
  onAddNote: () => void;
  onAddStage: () => void;
}) {
  const { t } = useI18n();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<CategoryId | null>(null);

  const results = useMemo(() => searchElements(query, category), [query, category]);

  const grouped = useMemo(() => {
    const map = new Map<CategoryId, typeof results>();
    for (const element of results) {
      const list = map.get(element.category) ?? [];
      list.push(element);
      map.set(element.category, list);
    }
    return map;
  }, [results]);

  return (
    <aside
      aria-label={t("funnel.palette")}
      className="flex w-64 shrink-0 flex-col border-r border-border bg-background"
    >
      <div className="space-y-2 border-b border-border p-3">
        <Input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={t("funnel.paletteSearch")}
          aria-label={t("funnel.paletteSearch")}
        />
        <div role="group" aria-label={t("funnel.palette")} className="flex flex-wrap gap-1">
          {CATEGORIES.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-pressed={category === item.id}
              onClick={() => setCategory(category === item.id ? null : item.id)}
              className={cn(
                "rounded-full px-2.5 py-1 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                category === item.id
                  ? "bg-primary text-primary-foreground"
                  : "bg-secondary text-muted-foreground hover:text-foreground",
              )}
            >
              {categoryName(item.id, locale)}
            </button>
          ))}
        </div>
        <p className="text-[11px] leading-4 text-muted-foreground">{t("funnel.addHint")}</p>
        {/* Annotations are part of the document, not decoration, so they sit with the elements. */}
        <div role="group" aria-label={t("funnel.extras")} className="flex gap-1">
          <button
            type="button"
            onClick={onAddNote}
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-border px-2 py-1.5 text-xs font-semibold text-foreground hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <StickyNote className="size-3.5" aria-hidden="true" />
            {t("funnel.addNote")}
          </button>
          <button
            type="button"
            onClick={onAddStage}
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-border px-2 py-1.5 text-xs font-semibold text-foreground hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <Columns3 className="size-3.5" aria-hidden="true" />
            {t("funnel.addStage")}
          </button>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-3">
        {results.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("funnel.paletteEmpty")}</p>
        ) : (
          [...grouped.entries()].map(([id, elements]) => (
            <div key={id} className="mb-4">
              <p className="mb-1.5 text-[11px] font-bold text-muted-foreground">
                {categoryName(id, locale)}
              </p>
              <ul className="space-y-0.5">
                {elements.map((element) => (
                  <li key={element.id}>
                    <button
                      type="button"
                      draggable
                      onDragStart={(event) => {
                        event.dataTransfer.setData(
                          "application/smartmind-funnel-element",
                          element.id,
                        );
                        event.dataTransfer.effectAllowed = "copy";
                      }}
                      onClick={() => onAdd(element.id)}
                      title={element.hint[locale]}
                      className="flex w-full cursor-grab items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm text-foreground transition-colors hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:cursor-grabbing"
                    >
                      <span
                        aria-hidden="true"
                        className="inline-flex size-6 shrink-0 items-center justify-center"
                        // iconSvg builds the markup from the catalogue, never from user text.
                        dangerouslySetInnerHTML={{ __html: iconSvg(element.id, { size: 24 }) }}
                      />
                      <span className="truncate">{element.name[locale]}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))
        )}
      </div>
    </aside>
  );
}
