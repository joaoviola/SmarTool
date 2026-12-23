import { h } from "./core/site/runtime.js";
import { RATIO_VALUE } from "./quiz-video-fields";

/**
 * O leitor de vídeo do quiz, com a técnica do construtor de VSL.
 *
 * O núcleo desenha o vídeo num `<iframe>` do YouTube com a interface deles à vista: o
 * logótipo no canto, o título por cima, as sugestões no fim. Num quiz de venda isso é um
 * convite a sair a meio. A aba VSL já resolveu isto e o dono quer o mesmo aqui — mas o
 * leitor da VSL é React e o quiz é desenhado em JavaScript simples dentro de um shadow
 * root, por isso a técnica é a mesma e o código é novo.
 *
 * A técnica são quatro coisas, e nenhuma funciona sem as outras três:
 *
 * 1. **O endereço.** `youtube-nocookie.com` com todos os interruptores que desenham a
 *    interface deles desligados.
 * 2. **O recorte.** Desligar não chega: o logótipo fica. O `<iframe>` é ampliado para além
 *    da caixa e o resto é cortado, por isso a interface deles cai fora do enquadramento.
 * 3. **Os controlos.** Com os do YouTube desligados, sem estes não havia como pausar. Play,
 *    pausa, velocidade e recuar ao início, numa faixa ao fundo do vídeo.
 * 4. **Uma camada por cima que engole os cliques**, para que nenhum chegue ao que resta da
 *    interface deles por baixo.
 *
 * O que não muda: o leitor continua a dizer ao núcleo onde vai o vídeo, pelo mesmo
 * `ctx.watch(segundos, percentagem, terminou)`. É esse número que faz o botão aparecer à
 * hora que o dono escolheu, e é por isso que essa parte continua a funcionar como estava.
 */

type Ctx = {
  t: (key: string) => string;
  edit?: boolean;
  watch: (seconds: number, percent: number, ended: boolean) => void;
  clock?: () => void;
  later: (fn: () => void, ms: number) => void;
};

type Video = { kind: string; provider?: string; src: string; id?: string };

type Props = {
  autoplay?: boolean;
  hideBar?: boolean;
  vertical?: boolean;
  ratio?: string;
  fitScreen?: boolean;
  maxHeight?: number;
  presenceGap?: number;
  presenceSize?: number;
  barColour?: string;
  border?: boolean;
  borderColour?: string;
  borderWidth?: number;
  cardColour?: string;
  cardOpacity?: number;
  noticeText?: string;
  listenText?: string;
  endText?: string;
  presence?: boolean;
  presenceFrom?: number;
  presenceTo?: number;
  presenceColour?: string;
};

/**
 * A curva do YellowVSL, a mesma da aba VSL.
 *
 * A barra corre à frente do relógio — bem à frente — para o vídeo parecer curto, e as duas
 * voltam a encontrar-se exactamente no fim. Aos 6% do vídeo a barra vai em 30%; a meio, em
 * mais de 80%. O que nunca acontece é a barra dizer que acabou antes de acabar: uma barra
 * que mente sobre isso é pior do que não ter barra nenhuma.
 */
export function smartPercent(fraction: number): number {
  const points: [number, number][] = [
    [0, 0],
    [0.03, 0.18],
    [0.06, 0.3],
    [0.12, 0.44],
    [0.2, 0.56],
    [0.3, 0.66],
    [0.42, 0.75],
    [0.55, 0.82],
    [0.7, 0.89],
    [0.85, 0.95],
    [1, 1],
  ];
  const at = Math.min(1, Math.max(0, fraction));
  for (let index = 1; index < points.length; index += 1) {
    const [x1, y1] = points[index - 1] as [number, number];
    const [x2, y2] = points[index] as [number, number];
    if (at <= x2) {
      const span = x2 - x1 || 1;
      return (y1 + ((at - x1) / span) * (y2 - y1)) * 100;
    }
  }
  return 100;
}

/** A cidade do fuso horário: a definição da máquina, que uma VPN não toca. */
function zoneCity(): string {
  try {
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone ?? "";
    return (zone.split("/").pop() ?? "").replace(/_/g, " ");
  } catch {
    return "";
  }
}

/**
 * De onde vem mesmo quem está a ver.
 *
 * O fuso horário sozinho engana-se com quem usa VPN — a máquina continua a dizer Luanda
 * enquanto o tráfego chega de Lisboa — por isso pergunta-se primeiro à ligação e o fuso
 * fica como recurso. A pergunta nunca trava a página: a cidade do fuso aparece logo e é
 * substituída se a resposta for outra.
 *
 * Perguntado uma vez por página, não uma vez por vídeo.
 */
let cityOnce: Promise<string> | null = null;
function visitorCity(): Promise<string> {
  cityOnce ??= (async () => {
    try {
      const answer = await fetch("https://ipwho.is/?fields=city", {
        signal: AbortSignal.timeout(4000),
      });
      const body = (await answer.json()) as { city?: unknown };
      if (typeof body.city === "string" && body.city.trim()) return body.city.trim();
    } catch {
      // A cidade do fuso fica. Uma consulta bloqueada não vale uma linha partida.
    }
    return zoneCity();
  })();
  return cityOnce;
}

/**
 * O endereço do leitor, com a interface de cada plataforma desligada.
 *
 * O Drive e o Bunny servem o ficheiro e desenham o seu próprio leitor; aí o recorte é o que
 * faz o trabalho todo.
 */
function embedUrl(video: Video): string {
  const id = video.id ?? "";
  if (video.provider === "youtube" && id)
    return (
      `https://www.youtube-nocookie.com/embed/${id}` +
      "?autoplay=1&mute=1&controls=0&modestbranding=1&rel=0&iv_load_policy=3" +
      "&disablekb=1&fs=0&playsinline=1&enablejsapi=1"
    );
  try {
    const url = new URL(video.src);
    if (video.provider === "vimeo") {
      for (const [key, value] of Object.entries({
        autoplay: "1",
        muted: "1",
        controls: "0",
        title: "0",
        byline: "0",
        portrait: "0",
        badge: "0",
        dnt: "1",
      }))
        url.searchParams.set(key, value);
    }
    if (video.provider === "bunny") {
      url.searchParams.set("autoplay", "true");
      url.searchParams.set("muted", "true");
      url.searchParams.set("preload", "true");
    }
    return url.href;
  } catch {
    return video.src;
  }
}

/**
 * Quanto o `<iframe>` tem de crescer para a imagem cobrir a caixa e a interface da
 * plataforma cair fora dela.
 *
 * O `zoom` é o que faz o trabalho de esconder. O cabeçalho do YouTube — a fotografia do
 * canal, o nome e o título do vídeo — ocupa cerca de 13% do alto da imagem, e o `<iframe>`
 * está centrado, por isso o que sobra é cortado metade em cima e metade em baixo: para
 * tirar 13% do topo a imagem tem de ser 26% mais alta do que a caixa. 1,32 dá essa margem
 * com folga. Menos do que isto e o nome do canal fica à vista, que foi exactamente o que
 * aconteceu com os 4% da primeira tentativa.
 *
 * Esticar só para baixo resulta numa caixa larga e falha numa alta: o YouTube põe a imagem
 * 16:9 dentro da forma do `<iframe>`, por isso um `<iframe>` estreito e muito alto desenha
 * uma tira de vídeo a flutuar em preto. A largura tem de crescer primeiro, até a imagem
 * ficar alta o suficiente para cobrir a caixa; só então a altura a mais empurra a interface
 * para fora da vista. Um pouco a mais, nunca a menos: uma imagem que fica dois pixéis
 * aquém deixa um fio preto na borda.
 */
function cropStyle(ratio: number, zoom: number): Record<string, string> {
  // Um pouco a mais, nunca a menos: uma imagem que fica dois pixéis aquém da caixa deixa
  // um fio preto na borda.
  const cover = 1.04;
  const widthPercent = Math.max(100, (16 / 9 / ratio) * 100) * cover * zoom;
  const picturePercent = Math.max(100, ratio * (9 / 16) * 100) * cover * zoom;
  return {
    position: "absolute",
    border: "0",
    width: `${widthPercent}%`,
    height: `${picturePercent}%`,
    left: "50%",
    top: "50%",
    transform: "translate(-50%, -50%)",
    "pointer-events": "none",
  };
}

const ICON = {
  play: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>',
  pause:
    '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6 5h4v14H6zm8 0h4v14h-4z"/></svg>',
  // O mesmo desenho que o núcleo usa no seu cartão: altifalante, ondas e a barra por
  // cima. O dono escolheu este, e com razão — lê-se de longe como "está sem som".
  mute: '<svg viewBox="0 0 48 32" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 12v8h6l8 7V5l-8 7z" fill="currentColor"/><path class="w1" d="M27 11c2 3 2 7 0 10"/><path class="w2" d="M32 8c4 5 4 11 0 16"/><path class="w3" d="M37 5c6 7 6 15 0 22"/><path d="M4 3l38 26"/></svg>',
  replay:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>',
  eye: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z"/><circle cx="12" cy="12" r="3"/></svg>',
};

const SPEEDS = [1, 1.25, 1.5, 2] as const;

/**
 * O estilo do leitor, numa constante e não só na folha da aplicação.
 *
 * O construtor desenha dentro de um shadow root, que não vê a folha de estilos da página.
 * Enquanto o leitor só existia na página publicada isso não se notava; no dia em que passou
 * a ser desenhado também no editor, apareceu lá sem estilo nenhum — o olho da presença e o
 * ícone do cartão em tamanho natural, do tamanho da caixa, e o vídeo por baixo deles.
 *
 * Daqui sai para os dois sítios: para a folha adoptada do shadow root e para a página.
 */
export const PLAYER_CSS = `.qzv {border-radius: 18px; color: #fff} .qzv-g {position: absolute; inset: 0; z-index: 10; background: transparent; border: 0; cursor: pointer} .qzv-u {position: absolute; top: 8px; right: 8px; z-index: 30; width: 34px; height: 34px; display: grid; place-items: center; border: 0; border-radius: 999px; background: rgba(0, 0, 0, 0.45); color: #fff; cursor: pointer; backdrop-filter: blur(4px)} .qzv-u svg {width: 17px; height: 17px} .qzv-c {position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%); z-index: 20; width: min(78%, 22rem); display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 18px 24px; border: 0; border-radius: 14px; background: color-mix(in srgb, var(--qz-primary, #1240e0) 92%, transparent); color: #fff; font-weight: 700; text-align: center; cursor: pointer; box-shadow: 0 18px 50px rgba(0, 0, 0, 0.45)} .qzv-c.over {background: color-mix(in srgb, var(--qz-bad, #c22222) 92%, transparent)} .qzv-c b {font-size: clamp(0.85rem, 2.4vw, 1.05rem); line-height: 1.2} .qzv-i svg {height: clamp(1.9rem, 6vw, 2.6rem); width: auto} .qzv-b {position: absolute; inset-inline: 0; bottom: 0; z-index: 25; display: flex; flex-direction: column; background: rgba(0, 0, 0, 0.42); backdrop-filter: blur(8px); border-end-start-radius: inherit; border-end-end-radius: inherit} .qzv-p {height: 10px; width: 100%; background: rgba(255, 255, 255, 0.2); color: var(--qz-primary, #1240e0)} .qzv-t {display: flex; align-items: center; gap: 4px; padding: 6px 8px} .qzv-b.slim .qzv-t {display: none} .qzv-k {border: 0; background: none; color: #fff; padding: 4px 8px; cursor: pointer; display: grid; place-items: center} .qzv-s svg {width: 20px; height: 20px} .qzv-r {border: 0; background: none; color: #fff; font: inherit; font-size: 12px; font-weight: 700; opacity: 0.9; padding: 2px 4px; cursor: pointer; white-space: nowrap; overflow: hidden; text-overflow: ellipsis} .qzv-x {border: 0; background: none; color: #fff; font: inherit; font-size: 12px; font-weight: 700; padding: 4px 10px; border-radius: 999px; opacity: 0.7; cursor: pointer} .qzv-x.on {background: rgba(255, 255, 255, 0.25); opacity: 1} .qzv-w {display: flex; align-items: center; justify-content: center; gap: 6px; margin: 0 0 14px; font-size: 13px; font-weight: 700; color: var(--qz-text, inherit)} .qzv-w.hi strong {color: var(--qzv-hi)} .qzv-city {font-weight: 800} .qzv-e svg {width: 15px; height: 15px; display: block}
@keyframes qzv-be{0%,55%,to{transform:translate(-50%,-50%)}15%,40%{transform:translate(-50%,-50%) scale(1.035)}}@keyframes qzv-wave{0%,to{opacity:.15}50%{opacity:1}}.qzv-c{animation:qzv-be 1.6s infinite}.qzv-i .w1,.qzv-i .w2,.qzv-i .w3{animation:qzv-wave 1.5s infinite}.qzv-i .w2{animation-delay:.2s}.qzv-i .w3{animation-delay:.4s}@media(prefers-reduced-motion:reduce){.qzv-c,.qzv-i .w1,.qzv-i .w2,.qzv-i .w3{animation:none}}@media(max-width:540px){.qz-main{padding:10px 12px 16px;gap:10px}}`;

/**
 * Desenha o vídeo. Devolve `null` quando não é caso para este leitor — aí o núcleo desenha
 * o dele, como sempre fez.
 */
export function renderQuizVideo(
  ctx: Ctx,
  props: Props,
  video: Video,
  tall: boolean,
): HTMLElement | null {
  // O editor desenha o mesmo leitor que a página, com a mesma moldura, o mesmo cartão e o
  // mesmo contador — apenas sem carregar o vídeo. Deixá-lo com o cartaz do núcleo criava
  // duas realidades: o dono configurava uma coisa no painel e via outra na página, e não
  // tinha como acompanhar o que estava a fazer sem publicar e ir ver.
  // Um ficheiro toca no leitor do próprio navegador, que já não tem marca de ninguém para
  // esconder; e a VSL da casa desenha-se a si mesma. Nos dois casos o núcleo faz melhor.
  if (video.kind === "file" || video.provider === "own" || video.provider === "smartool")
    return null;
  if (!["youtube", "vimeo", "drive", "bunny"].includes(String(video.provider))) return null;

  // A forma escolhida no editor manda; sem ela fica o interruptor "vídeo vertical" que o
  // núcleo já tinha, para nada mudar em quizzes montados antes destes campos existirem.
  const ratio = RATIO_VALUE[String(props.ratio ?? "")] ?? (tall ? 9 / 16 : 16 / 9);
  // O Drive e o Bunny desenham o seu próprio leitor e não têm cabeçalho para esconder:
  // ampliá-los só cortaria imagem a troco de nada.
  const zoom = video.provider === "youtube" || video.provider === "vimeo" ? 1.32 : 1;
  /**
   * A caixa do vídeo.
   *
   * `fitScreen` é o que impede o vídeo em pé de empurrar os controlos para fora do ecrã:
   * num telemóvel, 9:16 a toda a largura é mais alto do que o ecrã inteiro, e quem abre a
   * página tem de rolar para encontrar o botão de play. Com um tecto de altura a caixa
   * encolhe e centra-se, e tudo cabe de uma vez.
   */
  const box = h("div", {
    class: "qz-v qzv" + (tall ? " tall" : ""),
    style: {
      position: "relative",
      overflow: "hidden",
      background: "#000",
      "aspect-ratio": String(ratio),
      "border-radius": "18px",
      margin: "0 auto",
      // Um número em pixéis vale o mesmo no editor e na página; `svh` mede o ecrã do
      // visitante e dentro do telemóvel desenhado do construtor não quer dizer nada.
      ...(Number(props.maxHeight) > 0
        ? { "max-height": `${Number(props.maxHeight)}px`, width: "auto", "max-width": "100%" }
        : props.fitScreen !== false && ratio < 1 && !ctx.edit
          ? { "max-height": "62svh", width: "auto", "max-width": "100%" }
          : {}),
      ...(props.border
        ? {
            border: `${Number(props.borderWidth) || 3}px solid ${
              props.borderColour || "var(--qz-primary, #1240e0)"
            }`,
          }
        : {}),
    },
  }) as HTMLElement;

  const frame = h("iframe", {
    // No editor o vídeo não carrega: um filme a tocar por baixo de cada repintura do
    // construtor é barulho para quem está a escrever texto. Tudo o resto é igual.
    src: ctx.edit ? null : embedUrl(video),
    title: ctx.t("b.video"),
    allow: "autoplay; encrypted-media; picture-in-picture",
    referrerpolicy: "strict-origin-when-cross-origin",
    style: cropStyle(ratio, zoom),
  }) as HTMLIFrameElement;
  box.append(frame);

  // ------------------------------------------------------------------ estado
  let muted = true;
  let paused = false;
  let ended = false;
  let at = 0;
  let total = 0;
  let speed: number = 1;
  let furthest = 0;
  /**
   * O relógio do botão, que não é o relógio do vídeo.
   *
   * O vídeo arranca sozinho e sem som — é a única forma de o navegador o deixar arrancar —
   * e o seu relógio anda desde esse instante. Prender o botão a ele era o mesmo que não o
   * prender a nada: passados os segundos escolhidos o botão aparecia sozinho, com o vídeo
   * mudo ao fundo e ninguém a ouvi-lo. Este só começa no primeiro toque, pára quando se
   * pausa, e é o que vai para `ctx.watch`.
   */
  let banked = 0;
  let since: number | null = null;
  const played = () => banked + (since === null ? 0 : (Date.now() - since) / 1000);

  const say = (func: string, args: unknown[] = []) =>
    frame.contentWindow?.postMessage(JSON.stringify({ event: "command", func, args }), "*");
  const vimeo = (method: string, value?: unknown) =>
    frame.contentWindow?.postMessage(JSON.stringify({ method, value }), "*");

  /**
   * Repete um comando durante uns segundos.
   *
   * O `<iframe>` só obedece depois de o seu próprio código estar à escuta, e um toque que
   * chegue um instante cedo demais era engolido em silêncio — ficava um vídeo que parecia
   * encravado e controlos que não faziam nada. Repetir não custa nada.
   */
  const insist = (run: () => void) => {
    run();
    let times = 0;
    const timer = setInterval(() => {
      if (!frame.isConnected || times >= 12) return clearInterval(timer);
      run();
      times += 1;
    }, 250);
  };

  // ------------------------------------------------------------------ desenho
  const bar = h("span", {
    style: {
      display: "block",
      height: "100%",
      width: "0%",
      background: "currentColor",
      transition: "width .5s ease",
    },
  }) as HTMLElement;

  const centre = h("button", {
    type: "button",
    class: "qzv-c",
    style: {
      background: `color-mix(in srgb, ${
        props.cardColour || "var(--qz-primary, #1240e0)"
      } ${Math.min(100, Math.max(10, Number(props.cardOpacity) || 92))}%, transparent)`,
    },
  }) as HTMLButtonElement;
  const centreTop = h("b", null, "") as HTMLElement;
  const centreIcon = h("span", { class: "qzv-i", html: ICON.mute }) as HTMLElement;
  const centreFoot = h("b", null, "") as HTMLElement;
  centre.append(centreTop, centreIcon, centreFoot);

  const playIcon = h("span", { class: "qzv-s", html: ICON.play }) as HTMLElement;
  const resumeWord = h(
    "button",
    { type: "button", class: "qzv-r" },
    ctx.t("q.resume"),
  ) as HTMLElement;
  const speedButtons = SPEEDS.map(
    (rate) =>
      h(
        "button",
        {
          type: "button",
          class: "qzv-x" + (rate === 1 ? " on" : ""),
          onclick: () => {
            speed = rate;
            for (const [index, element] of speedButtons.entries())
              element.classList.toggle("on", SPEEDS[index] === rate);
            if (video.provider === "youtube") insist(() => say("setPlaybackRate", [rate]));
            if (video.provider === "vimeo") insist(() => vimeo("setPlaybackRate", rate));
          },
        },
        `${rate}x`,
      ) as HTMLElement,
  );

  const strip = h(
    "div",
    {
      class: "qzv-b" + (props.hideBar ? " slim" : ""),
      ...(props.barColour
        ? { style: { background: `color-mix(in srgb, ${props.barColour} 82%, transparent)` } }
        : {}),
    },
    h("div", { class: "qzv-p" }, bar),
    h(
      "div",
      { class: "qzv-t" },
      h("button", { type: "button", class: "qzv-k", onclick: () => tap() }, playIcon),
      resumeWord,
      ...speedButtons,
    ),
  ) as HTMLElement;

  const replayButton = h("button", {
    type: "button",
    class: "qzv-u",
    "aria-label": ctx.t("a.restart"),
    html: ICON.replay,
    onclick: () => replay(),
  }) as HTMLElement;

  // A camada que engole os cliques, para nenhum chegar ao que resta da interface por baixo.
  const shield = h("button", {
    type: "button",
    class: "qzv-g",
    "aria-label": ctx.t("b.video"),
    onclick: () => tap(),
  }) as HTMLElement;

  box.append(shield, replayButton, centre, strip);

  // ------------------------------------------------------------------ presença
  let above: HTMLElement | null = null;
  // Ligada salvo ordem em contrário. O campo ainda não existe no editor do núcleo, e um
  // simulador que só aparece depois de alguém o ir ligar num sítio que não existe é um
  // simulador que nunca aparece — foi o que aconteceu na primeira tentativa.
  if (props.presence !== false) {
    const line = h("p", { class: "qzv-w" }) as HTMLElement;
    const eye = h("span", { class: "qzv-e", html: ICON.eye });
    const count = h("strong", null, "") as HTMLElement;
    const where = h("span", null, "") as HTMLElement;
    line.append(eye, count, document.createTextNode(" "), where);
    // `box.before()` não faz nada num elemento que ainda não tem pai, e nesta altura a
    // caixa só existe aqui — o núcleo ainda a vai inserir. Por isso a linha é guardada e
    // devolvida à volta da caixa, no fim.
    above = line;

    const from = Math.max(1, Number(props.presenceFrom) || 120);
    const to = Math.max(from + 1, Number(props.presenceTo) || 480);
    if (Number(props.presenceGap) >= 0 && props.presenceGap !== undefined)
      line.style.marginBottom = `${Number(props.presenceGap)}px`;
    if (Number(props.presenceSize) > 0) line.style.fontSize = `${Number(props.presenceSize)}px`;
    if (props.presenceColour) {
      line.style.setProperty("--qzv-hi", props.presenceColour);
      line.classList.add("hi");
    }
    let watchers = from + Math.floor(Math.random() * (to - from));
    const write = (city: string) => {
      count.textContent = String(watchers);
      if (!city) {
        where.textContent = ` ${ctx.t("q.alsoWatchingPlain")}`;
        return;
      }
      // A cidade sai realçada à parte: é o que faz a frase parecer dita a quem está a ler,
      // e não uma frase igual para toda a gente.
      where.textContent = ` ${ctx.t("q.alsoWatching")} `;
      const place = h("strong", { class: "qzv-city" }, city);
      where.append(place);
    };
    write(zoneCity());
    void visitorCity().then(write);
    // Oscila de um em um, como um contador a sério, em vez de ficar parado.
    const drift = setInterval(
      () => {
        if (!box.isConnected) return clearInterval(drift);
        const step = (Math.random() < 0.5 ? -1 : 1) * (1 + Math.floor(Math.random() * 2));
        watchers = Math.min(to, Math.max(from, watchers + step));
        count.textContent = String(watchers);
      },
      4000 + Math.random() * 4000,
    );
  }

  // ------------------------------------------------------------------ pintura
  function paint() {
    // No editor fica sempre no estado de arranque: é esse que o dono está a desenhar, e é
    // o que ele precisa de ver enquanto mexe nas cores e nos textos.
    const hazy = ctx.edit || muted || paused || ended;
    frame.style.filter = hazy ? "blur(14px)" : "none";
    frame.style.transition = "filter 400ms ease";
    frame.style.transform = `translate(-50%, -50%)${hazy ? " scale(1.08)" : ""}`;
    centre.hidden = !hazy;
    // Terminado não é pausado: um pede para continuar, o outro diz que a oportunidade
    // está a fechar. A cor muda com a frase, senão a frase passa despercebida.
    centre.classList.toggle("over", ended);
    centreTop.textContent = ended
      ? props.endText || ctx.t("q.ended")
      : paused
        ? ctx.t("q.resume")
        : props.noticeText || ctx.t("q.started");
    centreIcon.innerHTML = paused || ended ? ICON.play : ICON.mute;
    centreFoot.textContent =
      paused || ended ? ctx.t("q.clickResume") : props.listenText || ctx.t("q.listen");
    playIcon.innerHTML = paused || muted ? ICON.play : ICON.pause;
    resumeWord.hidden = !paused;
    // Vazia até arrancarem mesmo: o arranque sem som não é progresso de ninguém.
    bar.style.width = muted ? "0%" : `${total > 0 ? smartPercent(at / total) : 0}%`;
  }

  function report(seconds: number, duration: number, done: boolean) {
    at = seconds;
    if (duration > 0) total = duration;
    if (seconds > furthest) furthest = seconds;
    if (done && !ended) {
      ended = true;
      stopClock();
      paint();
    }
    // Segundos ouvidos, não segundos decorridos. O fim conta na mesma: quem chega ao fim
    // do vídeo ganhou o botão, tenha ouvido tudo ou tenha adiantado.
    const heard = played();
    ctx.watch(heard, total > 0 ? (heard / total) * 100 : 0, done);
  }

  const startClock = () => {
    if (since === null) since = Date.now();
  };
  const stopClock = () => {
    if (since !== null) {
      banked += (Date.now() - since) / 1000;
      since = null;
    }
  };

  function tap() {
    if (muted) {
      muted = false;
      paused = false;
      startClock();
      insist(() => {
        if (video.provider === "youtube") {
          say("unMute");
          say("setVolume", [100]);
          say("seekTo", [0, true]);
          say("playVideo");
        } else if (video.provider === "vimeo") {
          vimeo("setMuted", false);
          vimeo("setVolume", 1);
          vimeo("setCurrentTime", 0);
          vimeo("play");
        }
      });
      paint();
      return;
    }
    if (ended) return replay();
    paused = !paused;
    if (paused) stopClock();
    else startClock();
    if (video.provider === "youtube") say(paused ? "pauseVideo" : "playVideo");
    if (video.provider === "vimeo") vimeo(paused ? "pause" : "play");
    paint();
  }

  function replay() {
    ended = false;
    paused = false;
    muted = false;
    at = 0;
    banked = 0;
    since = Date.now();
    insist(() => {
      if (video.provider === "youtube") {
        say("seekTo", [0, true]);
        say("unMute");
        say("playVideo");
      } else if (video.provider === "vimeo") {
        vimeo("setCurrentTime", 0);
        vimeo("setMuted", false);
        vimeo("play");
      }
    });
    paint();
  }

  // ------------------------------------------------------------------ ligação
  if (ctx.edit) {
    // Sem ligação nenhuma: no editor não há vídeo a quem perguntar as horas.
    paint();
    if (above) {
      const line = above;
      queueMicrotask(() => box.parentElement?.insertBefore(line, box));
    }
    return box;
  }
  if (video.provider === "youtube") {
    /**
     * Fala com o `<iframe>` por `postMessage`, sem carregar o código do YouTube.
     *
     * `enablejsapi=1` faz o `<iframe>` responder a um aperto de mão com uma corrente de
     * mensagens que trazem o tempo, a duração e o estado. É tudo o que este leitor precisa,
     * e mantém o `<iframe>` intocável: nenhum código do YouTube corre na nossa página.
     */
    const onMessage = (event: MessageEvent) => {
      if (event.source !== frame.contentWindow) return;
      let payload: {
        event?: string;
        info?: { currentTime?: number; duration?: number; playerState?: number };
      };
      try {
        payload = JSON.parse(String(event.data)) as typeof payload;
      } catch {
        return;
      }
      const info = payload.info;
      if (!info) return;
      const seconds = typeof info.currentTime === "number" ? info.currentTime : at;
      const duration = typeof info.duration === "number" ? info.duration : total;
      report(seconds, duration, info.playerState === 0);
      if (!muted && !paused) paint();
    };
    window.addEventListener("message", onMessage);
    const handshake = setInterval(() => {
      if (!frame.isConnected) {
        clearInterval(handshake);
        window.removeEventListener("message", onMessage);
        return;
      }
      frame.contentWindow?.postMessage(
        JSON.stringify({ event: "listening", id: 1, channel: "widget" }),
        "*",
      );
    }, 500);
  } else if (video.provider === "vimeo") {
    const onMessage = (event: MessageEvent) => {
      if (event.source !== frame.contentWindow) return;
      let payload: { event?: string; data?: { seconds?: number; duration?: number } };
      try {
        payload = JSON.parse(String(event.data)) as typeof payload;
      } catch {
        return;
      }
      if (payload.event === "ready") {
        for (const name of ["timeupdate", "ended"]) vimeo("addEventListener", name);
      }
      if (payload.event === "timeupdate" && payload.data)
        report(payload.data.seconds ?? 0, payload.data.duration ?? total, false);
      if (payload.event === "ended") report(total, total, true);
      if (!muted && !paused) paint();
    };
    window.addEventListener("message", onMessage);
  } else {
    /**
     * Drive e Bunny servem o ficheiro e desenham o seu próprio leitor, sem nos dizerem onde
     * vai. O relógio passa a contar a partir do momento em que a pessoa carrega para ouvir —
     * que é quando o discurso começa a sério — e é esse número que o botão usa. Deixa de
     * haver velocidade, porque não há a quem a pedir.
     */
    for (const element of speedButtons) element.hidden = true;
    let since: number | null = null;
    const tick = () => {
      if (!box.isConnected) return;
      if (since !== null && !paused) report((Date.now() - since) / 1000, total, false);
      ctx.later(tick, 500);
    };
    const start = () => {
      since ??= Date.now();
    };
    shield.addEventListener("click", start);
    centre.addEventListener("click", start);
    ctx.later(tick, 500);
    ctx.clock?.();
  }

  paint();
  /**
   * A linha da presença entra acima do vídeo, mas só depois de o núcleo ter posto a caixa
   * na página.
   *
   * Devolver um `<div>` com as duas coisas lá dentro parecia mais limpo e custou caro: o
   * núcleo procura a caixa do vídeo pela classe `qz-v` para lhe prender a regra do botão
   * — "mostrar só a certa altura" — e com um invólucro pelo meio deixava de a encontrar.
   * O botão passou a aparecer logo ao abrir, que é precisamente o que essa regra existe
   * para impedir. Quem sai daqui tem de ser a caixa, e mais nada.
   */
  if (above) {
    const line = above;
    queueMicrotask(() => box.parentElement?.insertBefore(line, box));
  }
  return box;
}

/**
 * De um link para o que o leitor precisa de saber.
 *
 * Quatro serviços, que são os que o dono usa: YouTube, Vimeo, Google Drive e Bunny.net.
 * Qualquer outro endereço `https` que acabe num ficheiro de vídeo é servido como ficheiro,
 * pelo leitor do próprio navegador — aí não há marca de ninguém para esconder.
 *
 * Devolve `null` para o que não reconhece, e o núcleo diz "este link não dá".
 */
export function resolveQuizVideo(link: string): Video | null {
  const text = String(link || "").trim();
  if (!text) return null;
  let url: URL;
  try {
    url = new URL(text);
  } catch {
    return null;
  }
  if (url.protocol !== "https:") return null;
  const host = url.hostname.replace(/^www\./, "");

  if (host === "youtu.be") {
    const id = url.pathname.slice(1);
    return /^[\w-]{6,20}$/.test(id) ? { kind: "embed", provider: "youtube", src: text, id } : null;
  }
  if (host === "youtube.com" || host === "youtube-nocookie.com" || host === "m.youtube.com") {
    const id =
      url.searchParams.get("v") ||
      url.pathname.match(/\/(?:embed|shorts|live|v)\/([\w-]{6,20})/)?.[1] ||
      "";
    return /^[\w-]{6,20}$/.test(id) ? { kind: "embed", provider: "youtube", src: text, id } : null;
  }
  if (host === "vimeo.com" || host === "player.vimeo.com") {
    const id = url.pathname.match(/(\d{6,12})/)?.[1] ?? "";
    if (!id) return null;
    // O endereço de partilha não toca; o do leitor é outro.
    return { kind: "embed", provider: "vimeo", src: `https://player.vimeo.com/video/${id}`, id };
  }
  if (host === "drive.google.com") {
    const id = url.pathname.match(/\/d\/([\w-]{10,60})/)?.[1] || url.searchParams.get("id") || "";
    if (!id) return null;
    return {
      kind: "embed",
      provider: "drive",
      src: `https://drive.google.com/file/d/${id}/preview`,
      id,
    };
  }
  if (host === "iframe.mediadelivery.net" || host.endsWith(".b-cdn.net")) {
    return { kind: "embed", provider: "bunny", src: text, id: url.pathname };
  }
  if (/\.(mp4|webm|ogv|mov|m3u8)$/i.test(url.pathname))
    return { kind: "file", provider: "file", src: text };
  return null;
}
