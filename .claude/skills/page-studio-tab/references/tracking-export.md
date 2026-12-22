# Tracking and publishing

## Tracking panel

A visible button "Pixels e rastreio" in the top bar opens it. **Every channel is a list with "+ Adicionar outro"**, so the user can add any number. `assets/example-ui/panels.js` has a tested version (`drawTracking`).

| Channel | Fields per entry |
|---|---|
| Pixel da Meta (Facebook e Instagram) | ID, switch "Enviar também pela API de conversões" |
| Google Tag Manager | GTM- |
| Google Analytics 4 | G- |
| Google Ads | AW-, conversion label, event that triggers it |
| Pixel do TikTok | Code, switch for the Events API |
| Microsoft Clarity | Project code |
| Código próprio | Any other pixel: code, at the top or the end |
| Verificação do domínio | Meta and Google tags |
| Privacidade | Privacy page, ask for consent |

Stored in `page.tracking`:

```json
{ "meta": [{ "id": "", "name": "", "server": true }], "gtm": ["GTM-"], "ga4": ["G-"],
  "googleAds": [{ "id": "AW-", "label": "", "event": "InitiateCheckout" }], "tiktok": [{ "id": "", "server": false }], "clarity": [],
  "custom": [{ "name": "", "place": "head", "code": "" }], "verification": { "meta": "", "google": "" },
  "consent": "required", "privacyUrl": "" }
```

- Validate each entry while typing with `checkTracking`. It also refuses a Meta access token pasted into the page. The older single-value format still loads.
- Short help beside each field on where to find the number.
- Let the user save a set of pixels ("Os meus pixels") and apply it to any page.
- If GTM and another channel are both filled in, warn: "Se o teu GTM já tem este pixel, os eventos contam a dobrar."
- Consent: the default loads trackers only after the visitor accepts. "Não pedir" is the owner's decision. EU visitors generally need to be asked; suggest they check the rules that apply to them. This is not legal advice.
- Custom code runs on the published page after consent, never in the editor.

## Conversions

Choose an event on any button or form: Lead, Contact, InitiateCheckout, AddToCart, CompleteRegistration, ViewContent, Schedule, Subscribe, plus an optional value and currency. PageView is automatic. GTM receives `ps_<event>` in the data layer. Custom code can call `psTrack('Lead', { value, currency })`.

The browser and the server send the same `event_id`, so Meta and TikTok count the event once.

**Purchase is left out on purpose.** A click is not a sale. It should come from the payment provider: many have their own Meta and TikTok integration, otherwise use their confirmed webhook. Explain this in the panel.

## Conversions API tokens

One token per pixel, in the hosting's environment variables, named after the pixel: `META_CAPI_TOKEN_<pixel id>` and `TIKTOK_ACCESS_TOKEN_<pixel id>`. `.env.example` in the ZIP already lists the right names, so the user only pastes the values in Vercel or Netlify. The studio does not ask for them, store them or write them into the ZIP. Email and phone are hashed before they leave the server, and nothing is sent without consent.

Meta's API version is set by `META_API_VERSION`, with v26.0 as default. Versions expire, so check Meta's changelog when you implement or update this.

Testing: set the test event code, publish, open the page, accept cookies, click, and look in "Test events" in Meta or TikTok Events Manager. Remove the code afterwards.

## Download

1. `ed.getHtml({ final: true })`
2. `preflight(html, { tracking, sourceHost })`. Errors block the download and link to the element; warnings do not.
3. `buildSite({ html, assets, tracking, files, name })`, then `zipSite`

| Code | Portuguese |
|---|---|
| `placeholder-text` | Ainda há textos entre [parênteses] por preencher |
| `placeholder-image` | Ainda há imagens de exemplo |
| `image-missing` | Há imagens em falta |
| `video-not-replaced` | Há vídeos por substituir. Os que ficarem vazios não aparecem |
| `form-not-connected` | Há formulários que ainda não enviam para lado nenhum |
| `bad-id:<channel>` | Este código de rastreio não parece correto |
| `token-in-page` | Isto é um token secreto. Vai nas variáveis do alojamento, não na página |
| `no-title` | Falta o título da página |
| `empty-link` | Há botões sem link |
| `still-points-to-source` | Ainda há links para o site original |
| `remote-media` | Há imagens ou vídeos alojados noutro site |
| `image-without-alt`, `no-description` | Melhora a acessibilidade e o Google |
| `no-tracking`, `no-conversion-event`, `no-privacy-page` | Rastreio incompleto |

ZIP contents:

```
public/            index.html, config.js, runtime.js, assets/
vercel.json        no build step, serves public/
netlify.toml       the same for Netlify
package.json
LEIA-ME.md         publishing steps in Portuguese
# only with Conversions API:
api/events.js      netlify/functions/events.mjs      lib/conversions.mjs      .env.example
```

On ordinary hosting the user uploads the contents of `public/`. Pixels work there; the Conversions API does not, because it needs a server.

## Which hosting to recommend

State this in the download screen, because it affects the owner's money and account:

- **Vercel Hobby (free) is for personal, non-commercial use only.** A sales page counts as commercial, so it needs Pro. See https://vercel.com/docs/limits/fair-use-guidelines
- **Netlify's free plan** has announced support for commercial projects, with a monthly credit limit after which the site can pause. See https://www.netlify.com/pricing/
- Plans change. Check both pages when you build this, and link to them instead of writing prices into the interface.

A "Publicar" button that uses the hosting's API is a possible later step. It needs the user's hosting token, stored encrypted on the server, and their confirmation each time.
