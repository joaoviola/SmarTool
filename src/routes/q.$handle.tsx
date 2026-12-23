import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef } from "react";

import { WORDS } from "@/features/quiz/quiz-app";
import { collectQuizEvents, getPublicQuiz } from "@/features/quiz/quiz.public";

/**
 * O quiz publicado, aberto a qualquer pessoa.
 *
 * Usa `mountQuiz` do núcleo — exactamente o mesmo leitor que o construtor usa na janela
 * Testar. É isso que garante que o que se edita é o que se publica: não há uma segunda
 * implementação para divergir da primeira.
 */
export const Route = createFileRoute("/q/$handle")({
  loader: ({ params }) => getPublicQuiz({ data: { handle: params.handle } }),
  head: ({ loaderData }) => {
    if (!loaderData?.found) return {};
    const meta: Record<string, string>[] = [
      { title: loaderData.title },
      { name: "description", content: loaderData.description },
      { property: "og:title", content: loaderData.title },
      { property: "og:description", content: loaderData.description },
      { name: "robots", content: "index,follow" },
    ];
    if (loaderData.image) meta.push({ property: "og:image", content: loaderData.image });
    return { meta: meta.filter((tag) => Object.values(tag).every(Boolean)) };
  },
  component: PublicQuiz,
});

function PublicQuiz() {
  const data = Route.useLoaderData();
  const host = useRef<HTMLDivElement | null>(null);

  // O fundo da aplicação apareceria por trás do quiz, por isso vai para o documento e sai
  // outra vez à saída, como na página pública da VSL.
  useEffect(() => {
    if (!data.found) return;
    const previous = document.body.style.background;
    document.body.style.background = data.background;
    return () => {
      document.body.style.background = previous;
    };
  }, [data]);

  useEffect(() => {
    if (!data.found || !host.current) return;
    let cancelled = false;
    let live: { destroy?: () => void; sid: string; vid: string } | null = null;
    const handle = data.handle;
    const funnel = data.funnel;

    void (async () => {
      const [
        { mountQuiz },
        { createPixels },
        { applyRealSocialIcons },
        { registerFlags },
        { renderQuizVideo, resolveQuizVideo },
        { DICTIONARIES },
      ] = await Promise.all([
        import("@/features/quiz/core/site/runtime.js"),
        import("@/features/quiz/core/site/pixels.js"),
        import("@/features/quiz/quiz-social-icons"),
        import("@/features/quiz/quiz-flags"),
        import("@/features/quiz/quiz-video"),
        import("@/features/quiz/core/shared/i18n.js"),
      ]);
      if (cancelled || !host.current) return;
      // Os logótipos verdadeiros e as bandeiras, antes de o núcleo pintar o que quer que seja:
      // um quiz publicado com uma bandeira teria um buraco onde ela devia estar.
      applyRealSocialIcons();
      registerFlags();

      const send = (event: unknown) => {
        // Um de cada vez, e sem esperar: se a rede falhar, perde-se este e não a sessão.
        // A chave primária do lado de lá faz com que o mesmo nunca conte duas vezes.
        void collectQuizEvents({ data: { handle, events: [event] as never } }).catch(() => {});
      };

      /**
       * O visitante aceitou e o pixel disparou: dizer o mesmo ao servidor.
       *
       * É ele que junta o token da API de conversões, o endereço e o navegador, e confirma
       * que o dono escolheu este evento neste quiz. Os dois lados levam o mesmo
       * identificador, por isso a Meta e o TikTok contam uma vez e não duas.
       *
       * Os pixéis podem disparar o `PageView` antes de `mountQuiz` devolver, e aí ainda não
       * há visita a que o prender. Esses ficam à espera e seguem a seguir.
       */
      const early: [string, string][] = [];
      const report = (name: string, eventId: string) => {
        if (!live) {
          early.push([name, eventId]);
          return;
        }
        send({
          id: "c" + eventId,
          sid: live.sid,
          vid: live.vid,
          type: "conversion",
          at: Date.now(),
          data: {
            name,
            eventId,
            url: window.location.origin + window.location.pathname,
            // Os biscoitos da própria plataforma. Vão e desaparecem: não são guardados.
            fbp: cookie("_fbp"),
            fbc: cookie("_fbc"),
            ttp: cookie("_ttp"),
            ttclid: new URLSearchParams(window.location.search).get("ttclid") || undefined,
          },
        });
      };

      // Sem isto a página publicada não carregava pixel nenhum: o núcleo só os liga a quem
      // lhe passar este objecto, e a nossa rota não lho passava.
      const pixels = createPixels(funnel, { server: report });

      // A assinatura é (elemento, funil, opções). O funil é clonado pelo núcleo, por isso
      // nada que não se possa clonar — uma função, por exemplo — pode viajar nesse lugar.
      live = mountQuiz(host.current, funnel, {
        mode: "live",
        pixels,
        onEvent: send,
        words: WORDS(DICTIONARIES),
        // O mesmo leitor do construtor: sem a marca da plataforma e com controlos nossos.
        resolveVideo: resolveQuizVideo,
        renderVideo: renderQuizVideo,
      });
      early.splice(0).forEach(([name, id]) => report(name, id));
    })();

    return () => {
      cancelled = true;
      live?.destroy?.();
    };
  }, [data]);

  if (!data.found) {
    return (
      <div className="flex min-h-screen w-full items-center justify-center px-6 text-center">
        <p className="text-sm font-bold opacity-60">Página não encontrada</p>
      </div>
    );
  }

  return <div ref={host} className="grid min-h-screen w-full" />;
}

/** O valor de um biscoito, lido do próprio documento. */
function cookie(name: string): string | undefined {
  return document.cookie.match(new RegExp("(?:^|; )" + name + "=([^;]*)"))?.[1];
}
