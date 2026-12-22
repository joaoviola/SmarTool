# Forecast

## How numbers move

`forecast(doc)` starts from each node's `data.visitors` and sends people along edges by percentage. It returns:

- `nodes[id]`: `{ people, cost, revenue }`
- `edges[id]`: people on that arrow, or `null` for visual links
- `summary`: `visitors, cost, revenue, profit, leads, sales, extras, engagements, roas, costPerLead, costPerSale, averageOrder`
- `warnings`: `{ code, id }`

Ratios are `null` when there is nothing to divide by. Show "—", not 0 or Infinity.

Rules worth explaining in the interface:

- `people` counts passages. Someone who returns through remarketing counts again.
- `flow` and `no` share the same people, so together they should not pass 100%. `followup` runs in parallel and is not part of that total.
- Only `action.purchase` (first order) and `action.extra` (bump, upsell, downsell) bring revenue. A checkout page alone does not.
- "Profit" here is sales minus the costs typed in. It leaves out product cost, fees and taxes unless the user adds them as costs, so label it "Lucro estimado".
- Results keep fractions inside. Round only on display.

Example: 5,000 visitors costing 1,000, 30% reach checkout, 10% of those pay 20. Result: 150 sales, 3,000 revenue, 2,000 profit, ROAS 3.

## Forecast bar

Show by funnel goal. With sales: visitors, sales, revenue, cost, estimated profit, ROAS. Without any purchase node: visitors, contacts, engagements, cost, cost per contact. The template's `metric` field names the main one.

## Improvements over a plain funnel map

- **"O que melhorar primeiro"** uses `findLevers(doc)`. It raises each percentage by a tenth of itself and ranks the gain. Text example: "Passar de 12% para 13,2% em Página de vendas → Checkout daria mais X Kz." Clicking highlights the arrow. For awareness funnels pass `{ metric: 'engagements' }`.
- **"Quero chegar a…"** uses `trafficForGoal(doc, 'sales' | 'leads' | 'revenue' | 'profit', target)`. It assumes rates stay the same and costs on traffic grow in proportion; say that beside the result. `null` means the goal cannot be reached with the current numbers.
- **Planned vs actual** uses `compareActuals(doc)`. Status `below`, `on-track` or `above`; show a word or arrow as well as colour.

## Warning texts

| Code | Portuguese | English |
|---|---|---|
| `rates-over-100` | As saídas desta etapa somam mais de 100% | Exits from this step add up to more than 100% |
| `sale-without-price` | Esta compra ainda não tem preço | This purchase has no price yet |
| `traffic-goes-nowhere` | Este tráfego não está ligado a nenhuma página | This traffic is not connected to any page |
| `loop-does-not-settle` | Este ciclo nunca perde pessoas; baixa uma das percentagens | This loop never loses people; lower one of the rates |

Warnings inform and never block saving.

## Templates

| id | Purpose |
|---|---|
| `brand-awareness` | Make a brand known, followed and remembered; no sale needed |
| `whatsapp-sales` | Chat, qualify, propose, close and deliver |
| `course-launch` | Free lessons, then a short open cart |
| `direct-offer` | Direct sale with bump, upsell and downsell |

After one is opened, show a small dismissible note: "Os números são exemplos. Troca-os pelos teus."

New templates go in `templates.js` in the same compact form. The tests require both languages, valid links, no warnings and a positive main metric.
