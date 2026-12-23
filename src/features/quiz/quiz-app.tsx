import { useEffect, useRef } from "react";

import type { QuizApi } from "./quiz-api";
import { registerFlags } from "./quiz-flags";
import { applyRealSocialIcons } from "./quiz-social-icons";
import { PLAYER_CSS, renderQuizVideo, resolveQuizVideo } from "./quiz-video";
import { registerQuizTemplates } from "./quiz-templates";
import { registerVideoFields, VIDEO_WORDS } from "./quiz-video-fields";

/**
 * A aba inteira, montada pelo núcleo.
 *
 * O núcleo não traz só o construtor: traz a lista dos quizzes com os números de cada um, a
 * galeria dos 32 modelos e o editor do que estiver aberto. Montar só o construtor era deixar
 * de fora dois terços do que já estava escrito e testado.
 *
 * Isto é a ponte. Dá-lhe um sítio onde viver, entrega-lhe a `api` — guardar, publicar, ler
 * eventos, contactos e encomendas, tudo contra esta base de dados — e desmonta-o ao sair.
 * Nenhuma linha do núcleo é tocada: uma versão nova da skill substitui a pasta inteira.
 */

type App = { destroy: () => void; setTheme: (theme: string) => void; home: () => void };

/**
 * Os remendos de estilo que o núcleo precisa e nós não lhe podemos escrever lá dentro.
 *
 * Vão por `adoptedStyleSheets` do shadow root: o núcleo refaz o seu `<style>` a cada
 * repintura, e um `<style>` nosso seria varrido com ele. As folhas adoptadas não são
 * tocadas pelo `replaceChildren`, e entram depois das do shadow tree, por isso ganham com
 * a mesma especificidade.
 *
 * `grid-auto-rows: max-content` na grelha da biblioteca de ilustrações. Sem isto, quando os
 * desenhos não cabem na altura do diálogo o navegador encolhe as linhas em vez de as deixar
 * rolar — e encolhe até ao mínimo, porque o quadrado do desenho ganha a altura por
 * `aspect-ratio` e não conta para o tamanho natural da linha. Em "Objetos", com 70 desenhos,
 * cada linha caía de 141px para 29: via-se uma tira do topo de cada desenho e nome nenhum.
 * Com 14 desenhos — "Mulheres", "Redes sociais" — cabia tudo e por isso parecia bem.
 *
 * `color:#fff` nos desenhos: os logótipos das redes sociais são pintados com
 * `currentColor` para o bloco de redes continuar a acertar nos seus três estilos, e dentro
 * do quadrado da cor da marca têm de ser brancos. Nenhum outro desenho do núcleo usa
 * `currentColor`, por isso a regra não apanha mais nada.
 */
const PATCH_CSS =
  `.lgrid{grid-auto-rows:max-content}.qz-art svg{color:#fff}` +
  // O estilo do leitor de vídeo. Sem isto o editor desenha-o sem estilo nenhum: o shadow
  // root não vê a folha da aplicação, e o leitor passou a ser desenhado também lá.
  PLAYER_CSS;

/**
 * O cartão do preço muda-se de "Oferta" para "Loja".
 *
 * É o bloco que mostra a unidade, o preço e a informação do pagamento dentro de uma moldura
 * com contorno — o cartão `1 unidade / 15.000 Kz / Pagamento na entrega` do modelo que o
 * dono usa. Quem vai montar a parte da loja procura-o ao lado de Produtos, Entrega e
 * Proforma, não numa secção à parte: é a exibição do produto, não um argumento de venda.
 *
 * `CATALOG` é um objecto de módulo e a paleta lê a categoria de cada bloco no momento em
 * que se desenha, por isso trocá-la antes de montar chega. Nada no documento muda: os
 * quizzes que já têm o bloco continuam exactamente iguais — só mudou a gaveta onde está
 * guardado na biblioteca.
 */
function priceGoesToShop(catalog: Record<string, { cat: string }>): void {
  const price = catalog["price"];
  if (price) price.cat = "shop";
}

/**
 * As frases do leitor de vídeo, que são da aplicação e não do núcleo.
 *
 * Ficam aqui e não dentro do leitor porque é o núcleo quem traduz: o leitor só sabe pedir
 * `ctx.t("q.resume")` e receber a frase na língua em que o quiz está escrito.
 */
export const PLAYER_WORDS = {
  pt: {
    "q.resume": "Continuar onde parou",
    "q.clickResume": "Clique para continuar",
    "q.ended": "O vídeo terminou",
    "q.alsoWatching": "pessoas também estão a ver agora em",
    "q.alsoWatchingPlain": "pessoas também estão a ver agora",
  },
  en: {
    "q.resume": "Pick up where you left off",
    "q.clickResume": "Click to continue",
    "q.ended": "The video has ended",
    "q.alsoWatching": "people are also watching now in",
    "q.alsoWatchingPlain": "people are also watching now",
  },
} as const;

/**
 * O nome do separador das bandeiras, que o núcleo não conhece.
 *
 * O núcleo substitui o dicionário inteiro do idioma pelo que lhe dermos, por isso leva o
 * dele com esta por cima: dar-lhe só a nossa deixaria o inglês a falar português.
 */
export const WORDS = (dictionaries: Record<string, Record<string, string>>) => ({
  pt: {
    ...dictionaries["pt"],
    "g.flags": "Bandeiras",
    "a.copyLink": "Copiar o link do quiz",
    "a.copied": "Copiado",
    "a.takeDown": "Tirar do ar",
    "a.goLive": "Pôr no ar",
    ...PLAYER_WORDS.pt,
    ...VIDEO_WORDS.pt,
  },
  en: {
    ...dictionaries["en"],
    "g.flags": "Flags",
    "a.copyLink": "Copy the quiz link",
    "a.copied": "Copied",
    "a.takeDown": "Take down",
    "a.goLive": "Put on air",
    ...PLAYER_WORDS.en,
    ...VIDEO_WORDS.en,
  },
});

export function QuizApp({
  api,
  lang,
  theme,
}: {
  api: QuizApi;
  lang: "pt" | "en";
  theme: "light" | "dark";
}) {
  const host = useRef<HTMLDivElement | null>(null);
  const live = useRef<App | null>(null);
  // A `api` muda de identidade a cada renderização; o núcleo guarda-a uma vez. Lê-la do ref
  // mantém-na actual sem remontar a aba e perder o que estava aberto.
  const latest = useRef(api);
  latest.current = api;

  useEffect(() => {
    let cancelled = false;

    void (async () => {
      const [{ mountQuizApp }, { DICTIONARIES }, { CATALOG }] = await Promise.all([
        import("./core/client/app.js") as Promise<{
          mountQuizApp: (host: HTMLElement, options: Record<string, unknown>) => App;
        }>,
        import("./core/shared/i18n.js"),
        import("./core/shared/schema.js"),
      ]);
      if (cancelled || !host.current) return;
      // Antes de montar: o núcleo lê isto quando pinta, mas pinta logo a seguir.
      applyRealSocialIcons();
      registerFlags();
      priceGoesToShop(CATALOG as Record<string, { cat: string }>);
      registerVideoFields(CATALOG as never);
      registerQuizTemplates();

      const bridge: Record<string, unknown> = {};
      for (const key of Object.keys(latest.current)) {
        bridge[key] = (...args: unknown[]) =>
          (latest.current as unknown as Record<string, (...a: unknown[]) => unknown>)[key]?.(
            ...args,
          );
      }

      live.current = mountQuizApp(host.current, {
        lang,
        theme,
        api: bridge,
        words: WORDS(DICTIONARIES),
        /**
         * O botão Testar abre a página a sério num separador novo.
         *
         * O núcleo mostrava um telemóvel desenhado dentro de uma caixa — bom para espreitar,
         * inútil para ver como a coisa fica num ecrã grande, que é onde metade das pessoas
         * abre o link. A página de teste é a mesma da publicada e lê o rascunho.
         */
        onPreview: (id: string) => window.open(`/q/teste/${id}`, "_blank", "noopener"),
        // Sem isto o núcleo trata um /v/ nosso como um link qualquer e perde o que o
        // distingue: a posição real do vídeo, que o YouTube nunca conta a ninguém.
        ownHosts: [window.location.host],
        /**
         * O vídeo do quiz é independente da aba VSL: aceita o link directo do YouTube, do
         * Vimeo, do Google Drive e do Bunny.net, e desenha-o com leitor próprio.
         *
         * Antes devolvia a página da VSL inteira dentro de uma moldura — cabeçalho, rodapé
         * e tudo. Um quiz não precisa de uma página dentro de outra: precisa do vídeo.
         */
        resolveVideo: resolveQuizVideo,
        /** O leitor com a técnica da VSL: sem a marca da plataforma, com controlos nossos. */
        renderVideo: renderQuizVideo,
        download: (name: string, text: string) => {
          const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
          const link = document.createElement("a");
          link.href = URL.createObjectURL(blob);
          link.download = name;
          link.click();
          URL.revokeObjectURL(link.href);
        },
      });

      const root = host.current.shadowRoot;
      if (root) {
        const sheet = new CSSStyleSheet();
        sheet.replaceSync(PATCH_CSS);
        root.adoptedStyleSheets = [...root.adoptedStyleSheets, sheet];
      }
    })();

    return () => {
      cancelled = true;
      live.current?.destroy();
      live.current = null;
    };
    // Trocar de idioma ou de tema remonta: o núcleo escreve os textos uma vez.
  }, [lang, theme]);

  // Altura real, não mínima: o núcleo põe `height:100%` nos seus painéis e, sem um número
  // de onde partir, eles crescem para sempre e a roda do rato não tem o que rolar.
  //
  // `min-h-0` desarma o `min-height:560px` que o núcleo põe no seu `:host`. Numa janela de
  // 620px de altura só há 537 para a aba: com os 560 à força, a caixa fica 23px mais alta do
  // que o sítio onde mora, a página ganha uma barra de deslocamento que não devia ter e o fim
  // dos painéis cai abaixo da dobra. Uma regra do lado de fora ganha sempre ao `:host`.
  return <div ref={host} className="h-[calc(100svh-5rem)] min-h-0 w-full overflow-hidden" />;
}
