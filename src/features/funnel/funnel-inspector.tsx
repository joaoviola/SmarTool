import { Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useI18n } from "@/lib/i18n/language-context";
import type { TranslationKey } from "@/lib/i18n/translations";

import {
  EDGE_KINDS,
  formatMoney,
  formatPeople,
  getElement,
  type EdgeKind,
  type ForecastResult,
  type FunnelDoc,
  type FunnelEdge,
  type FunnelNode,
  type Locale,
} from "./core/index.js";

const EDGE_KIND_LABELS: Record<EdgeKind, TranslationKey> = {
  flow: "funnel.edgeFlow",
  followup: "funnel.edgeFollowup",
  no: "funnel.edgeNo",
  link: "funnel.edgeLink",
};

function NumberField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number | undefined;
  onChange: (value: number | undefined) => void;
}) {
  const id = `funnel-${label.replace(/\s+/g, "-").toLowerCase()}`;
  return (
    <div className="space-y-1">
      <Label htmlFor={id} className="text-xs font-bold text-muted-foreground">
        {label}
      </Label>
      <Input
        id={id}
        type="number"
        min={0}
        inputMode="decimal"
        value={value ?? ""}
        onChange={(event) => {
          const next = event.target.value;
          onChange(next === "" ? undefined : Math.max(0, Number(next)));
        }}
      />
    </div>
  );
}

export function FunnelInspector({
  doc,
  result,
  node,
  edge,
  locale,
  onPatchNode,
  onPatchEdge,
  onDeleteNode,
}: {
  doc: FunnelDoc;
  result: ForecastResult;
  node: FunnelNode | null;
  edge: FunnelEdge | null;
  locale: Locale;
  onPatchNode: (id: string, patch: Partial<FunnelNode>) => void;
  onPatchEdge: (id: string, patch: Partial<FunnelEdge>) => void;
  onDeleteNode: (id: string) => void;
}) {
  const { t } = useI18n();

  return (
    <aside aria-label={t("funnel.inspector")} className="flex shrink-0 flex-col p-3">
      <p className="mb-3 text-xs font-bold text-muted-foreground">{t("funnel.inspector")}</p>

      {!node && !edge && (
        <p className="text-sm text-muted-foreground">{t("funnel.inspectorEmpty")}</p>
      )}

      {node && (
        <div className="space-y-3">
          <div className="space-y-1">
            <Label htmlFor="funnel-node-label" className="text-xs font-bold text-muted-foreground">
              {t("funnel.fieldLabel")}
            </Label>
            <Input
              id="funnel-node-label"
              value={node.label ?? ""}
              placeholder={getElement(node.type)?.name[locale] ?? ""}
              onChange={(event) => onPatchNode(node.id, { label: event.target.value })}
            />
          </div>

          <NumberField
            label={t("funnel.fieldVisitors")}
            value={node.data?.visitors}
            onChange={(visitors) =>
              onPatchNode(node.id, { data: { ...node.data, ...{ visitors } } })
            }
          />
          <NumberField
            label={t("funnel.fieldCost")}
            value={node.data?.cost}
            onChange={(cost) => onPatchNode(node.id, { data: { ...node.data, ...{ cost } } })}
          />
          <NumberField
            label={t("funnel.fieldPrice")}
            value={node.data?.price}
            onChange={(price) => onPatchNode(node.id, { data: { ...node.data, ...{ price } } })}
          />
          {/* Feeds "Planeado vs real": without it that panel can never have anything to show. */}
          <NumberField
            label={t("funnel.fieldActual")}
            value={node.data?.actual}
            onChange={(actual) => onPatchNode(node.id, { data: { ...node.data, ...{ actual } } })}
          />

          <dl className="rounded-xl bg-secondary p-3 text-sm">
            <div className="flex items-center justify-between">
              <dt className="text-muted-foreground">{t("funnel.people")}</dt>
              <dd className="font-bold">
                {formatPeople(result.nodes[node.id]?.people ?? 0, locale)}
              </dd>
            </div>
            <div className="mt-1 flex items-center justify-between">
              <dt className="text-muted-foreground">{t("funnel.revenue")}</dt>
              <dd className="font-bold">
                {formatMoney(result.nodes[node.id]?.revenue ?? 0, doc.currency, locale)}
              </dd>
            </div>
          </dl>

          <Button
            type="button"
            variant="outline"
            className="w-full text-destructive"
            onClick={() => onDeleteNode(node.id)}
          >
            <Trash2 aria-hidden="true" />
            {t("funnel.deleteNode")}
          </Button>
        </div>
      )}

      {edge && (
        <div className="space-y-3">
          <NumberField
            label={t("funnel.edgeRate")}
            value={edge.rate ?? undefined}
            onChange={(rate) =>
              onPatchEdge(edge.id, { rate: rate === undefined ? null : Math.min(100, rate) })
            }
          />
          <div className="space-y-1">
            <p className="text-xs font-bold text-muted-foreground">{t("funnel.edgeKind")}</p>
            <div role="group" aria-label={t("funnel.edgeKind")} className="grid grid-cols-2 gap-1">
              {EDGE_KINDS.map((kind) => (
                <button
                  key={kind}
                  type="button"
                  aria-pressed={edge.kind === kind}
                  onClick={() => onPatchEdge(edge.id, { kind })}
                  className={
                    edge.kind === kind
                      ? "rounded-lg bg-primary px-2 py-1.5 text-xs font-semibold text-primary-foreground"
                      : "rounded-lg bg-secondary px-2 py-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground"
                  }
                >
                  {t(EDGE_KIND_LABELS[kind])}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </aside>
  );
}
