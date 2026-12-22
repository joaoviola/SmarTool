import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef } from "react";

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
    let live: { destroy?: () => void } | null = null;
    const handle = data.handle;
    const funnel = data.funnel;

    void (async () => {
      const { mountQuiz } = await import("@/features/quiz/core/site/runtime.js");
      if (cancelled || !host.current) return;
      // A assinatura é (elemento, funil, opções). O funil é clonado pelo núcleo, por isso
      // nada que não se possa clonar — uma função, por exemplo — pode viajar nesse lugar.
      live = mountQuiz(host.current, funnel, {
        mode: "live",
        onEvent: (event: unknown) => {
          // Um de cada vez, e sem esperar: se a rede falhar, perde-se este e não a sessão.
          // A chave primária do lado de lá faz com que o mesmo nunca conte duas vezes.
          void collectQuizEvents({ data: { handle, events: [event] as never } }).catch(() => {});
        },
      });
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
