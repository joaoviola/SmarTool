import { useMemo, useState } from "react";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useI18n } from "@/lib/i18n/language-context";
import type { TranslationKey } from "@/lib/i18n/translations";
import { cn } from "@/lib/utils";

import {
  compareActuals,
  findLevers,
  formatMoney,
  formatPeople,
  getElement,
  trafficForGoal,
  type FunnelDoc,
  type Locale,
} from "./core/index.js";

type GoalMetric = "sales" | "leads" | "revenue" | "profit";

const GOAL_LABELS: Record<GoalMetric, TranslationKey> = {
  sales: "funnel.sales",
  leads: "funnel.leads",
  revenue: "funnel.revenue",
  profit: "funnel.profit",
};

/** Name a lever's arrow in words the owner recognises: "Página de vendas → Checkout". */
function edgeName(doc: FunnelDoc, edgeId: string, locale: Locale): string {
  const edge = doc.edges.find((item) => item.id === edgeId);
  if (!edge) return edgeId;
  const nameOf = (id: string) => {
    const node = doc.nodes.find((item) => item.id === id);
    if (!node) return id;
    return node.label?.trim() || getElement(node.type)?.name[locale] || node.type;
  };
  return `${nameOf(edge.from)} → ${nameOf(edge.to)}`;
}

/**
 * The panel that turns the drawing into something measurable: what to improve first,
 * how much traffic a goal needs, and how the plan compares with real numbers.
 */
export function FunnelControls({
  doc,
  locale,
  onHighlightEdge,
  onSelectEdge,
}: {
  doc: FunnelDoc;
  locale: Locale;
  onHighlightEdge: (id: string | null) => void;
  onSelectEdge: (id: string) => void;
}) {
  const { t } = useI18n();
  const [goalMetric, setGoalMetric] = useState<GoalMetric>("sales");
  const [goalValue, setGoalValue] = useState("");

  const levers = useMemo(() => findLevers(doc).slice(0, 4), [doc]);
  const actuals = useMemo(() => Object.entries(compareActuals(doc)), [doc]);

  const target = Number(goalValue);
  const needed = useMemo(() => {
    if (!goalValue || !Number.isFinite(target) || target <= 0) return undefined;
    return trafficForGoal(doc, goalMetric, target);
  }, [doc, goalMetric, goalValue, target]);

  const money = (value: number) => formatMoney(value, doc.currency, locale);

  return (
    <section className="space-y-5 border-t border-border p-3">
      <div>
        <h2 className="text-xs font-bold text-muted-foreground">{t("funnel.leversTitle")}</h2>
        {levers.length === 0 ? (
          <p className="mt-1 text-xs text-muted-foreground">{t("funnel.leversEmpty")}</p>
        ) : (
          <ul className="mt-2 space-y-1">
            {levers.map((lever) => (
              <li key={lever.edgeId}>
                <button
                  type="button"
                  onMouseEnter={() => onHighlightEdge(lever.edgeId)}
                  onMouseLeave={() => onHighlightEdge(null)}
                  onFocus={() => onHighlightEdge(lever.edgeId)}
                  onBlur={() => onHighlightEdge(null)}
                  onClick={() => onSelectEdge(lever.edgeId)}
                  className="w-full rounded-lg border border-border px-2 py-1.5 text-left text-xs transition-colors hover:border-primary hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  <span className="block truncate font-semibold text-foreground">
                    {edgeName(doc, lever.edgeId, locale)}
                  </span>
                  <span className="block text-muted-foreground">
                    {t("funnel.leverFrom")} {lever.from.toFixed(0)}% → {lever.to.toFixed(1)}%
                  </span>
                  <span className="block font-semibold text-success">+{money(lever.gain)}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div>
        <h2 className="text-xs font-bold text-muted-foreground">{t("funnel.goalTitle")}</h2>
        <div className="mt-2 flex flex-wrap gap-1">
          {(Object.keys(GOAL_LABELS) as GoalMetric[]).map((metric) => (
            <button
              key={metric}
              type="button"
              aria-pressed={goalMetric === metric}
              onClick={() => setGoalMetric(metric)}
              className={cn(
                "rounded-full px-2.5 py-1 text-[11px] font-semibold",
                goalMetric === metric
                  ? "bg-primary text-primary-foreground"
                  : "bg-secondary text-muted-foreground hover:text-foreground",
              )}
            >
              {t(GOAL_LABELS[metric])}
            </button>
          ))}
        </div>
        <div className="mt-2 space-y-1">
          <Label htmlFor="funnel-goal" className="sr-only">
            {t("funnel.goalTitle")}
          </Label>
          <Input
            id="funnel-goal"
            type="number"
            min={0}
            inputMode="decimal"
            value={goalValue}
            placeholder={t("funnel.goalPlaceholder")}
            onChange={(event) => setGoalValue(event.target.value)}
          />
        </div>
        {needed !== undefined && (
          <p className="mt-2 rounded-lg bg-secondary p-2 text-xs">
            {needed === null ? (
              <span className="text-destructive">{t("funnel.goalImpossible")}</span>
            ) : (
              <>
                <span className="font-bold text-foreground">
                  {formatPeople(needed.visitors, locale)} {t("funnel.goalVisitors")}
                </span>
                <span className="mt-1 block text-muted-foreground">
                  {t("funnel.goalAssumption")}
                </span>
              </>
            )}
          </p>
        )}
      </div>

      {actuals.length > 0 && (
        <div>
          <h2 className="text-xs font-bold text-muted-foreground">{t("funnel.actualsTitle")}</h2>
          <ul className="mt-2 space-y-1">
            {actuals.map(([id, row]) => {
              const node = doc.nodes.find((item) => item.id === id);
              const name = node?.label?.trim() || getElement(node?.type ?? "")?.name[locale] || id;
              return (
                <li
                  key={id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-border px-2 py-1.5 text-xs"
                >
                  <span className="truncate font-semibold text-foreground">{name}</span>
                  {/* An arrow as well as colour, so the status does not rely on colour alone. */}
                  <span
                    className={cn(
                      "shrink-0 font-bold",
                      row.status === "above" && "text-success",
                      row.status === "below" && "text-destructive",
                    )}
                  >
                    {row.status === "above" ? "▲" : row.status === "below" ? "▼" : "="}{" "}
                    {formatPeople(row.actual, locale)} / {formatPeople(row.plan, locale)}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}
