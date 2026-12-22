import { useI18n } from "@/lib/i18n/language-context";
import { cn } from "@/lib/utils";

import {
  compareActuals,
  formatMoney,
  formatPeople,
  type ForecastResult,
  type FunnelDoc,
  type Locale,
} from "./core/index.js";

function Figure({
  label,
  plan,
  actual,
  strong,
}: {
  label: string;
  plan: string;
  actual?: string | undefined;
  strong?: boolean;
}) {
  return (
    <div className="min-w-28 shrink-0">
      <p className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">{label}</p>
      <p
        className={cn(
          "tabular-nums leading-tight text-foreground",
          strong ? "text-lg font-extrabold" : "text-base font-bold",
        )}
      >
        {plan}
      </p>
      {actual !== undefined && (
        <p className="text-[11px] font-semibold tabular-nums text-primary">{actual}</p>
      )}
    </div>
  );
}

/**
 * The skill puts the forecast bar at the bottom, and so does this: the numbers belong under the
 * drawing they describe. Every figure shows the plan, and the measured number beneath it when
 * one has been typed, so the two are never mistaken for each other.
 */
export function FunnelSummaryBar({
  doc,
  result,
  locale,
}: {
  doc: FunnelDoc;
  result: ForecastResult;
  locale: Locale;
}) {
  const { t } = useI18n();
  const actuals = Object.values(compareActuals(doc));
  const measured = actuals.reduce((sum, row) => sum + row.actual, 0);
  const hasActuals = actuals.length > 0;

  const money = (value: number) => formatMoney(value, doc.currency, locale);
  const people = (value: number) => formatPeople(value, locale);
  const ratio = (value: number | null) => (value === null ? "—" : `${value.toFixed(2)}x`);

  return (
    <footer
      aria-label={t("funnel.barLabel")}
      className="flex shrink-0 items-start gap-6 overflow-x-auto border-t border-border bg-background px-4 py-2.5"
    >
      <div className="shrink-0">
        <p className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
          {t("funnel.planned")}
        </p>
        {hasActuals ? (
          <p className="text-[11px] font-bold text-primary">{t("funnel.actual")}</p>
        ) : (
          <p className="max-w-40 text-[10px] leading-tight text-muted-foreground">
            {t("funnel.actualHint")}
          </p>
        )}
      </div>

      <Figure label={t("funnel.visitors")} plan={people(result.summary.visitors)} />
      <Figure
        label={t("funnel.leads")}
        plan={people(result.summary.leads)}
        {...(hasActuals ? { actual: people(measured) } : {})}
      />
      <Figure label={t("funnel.sales")} plan={people(result.summary.sales)} strong />
      <Figure label={t("funnel.revenue")} plan={money(result.summary.revenue)} strong />
      <Figure label={t("funnel.cost")} plan={money(result.summary.cost)} />
      <Figure label={t("funnel.profit")} plan={money(result.summary.profit)} strong />
      <Figure label={t("funnel.roas")} plan={ratio(result.summary.roas)} />
      <Figure
        label={t("funnel.costPerLead")}
        plan={result.summary.costPerLead === null ? "—" : money(result.summary.costPerLead)}
      />
    </footer>
  );
}
