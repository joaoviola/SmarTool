import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";

import { WORDS } from "@/features/quiz/quiz-app";
import { loadQuizDraft } from "@/features/quiz/quiz.functions";

/**
 * A janela de teste do quiz, num separador só dela.
 *
 * O núcleo tem a sua: um telemóvel desenhado dentro de uma caixa, por cima do construtor.
 * Serve para espreitar, não para ver — num ecrã grande nunca se sabe como a coisa fica, e
 * é no ecrã grande que o dono mostra o quiz a quem compra.
 *
 * Esta é a página a sério, na mesma rota e com o mesmo desenho da publicada, só que lê o
 * **rascunho**: é o que está a ser editado, não o que está no ar. Por isso pede sessão.
 *
 * O que não faz, de propósito:
 *
 * - **não grava nada**. Uma visita de teste não pode entrar nos números do dono, senão a
 *   taxa de conclusão passa a medir o dono a testar-se a si próprio;
 * - **não carrega pixéis**. Um teste não é uma conversão, e a Meta não tem como saber isso.
 *
 * Tudo o resto é igual ao que o visitante vê, incluindo os links, que abrem: testar o botão
 * é metade do que se vem cá fazer.
 */
export const Route = createFileRoute("/q/teste/$id")({
  ssr: false,
  component: TestQuiz,
});

function TestQuiz() {
  const { id } = Route.useParams();
  const host = useRef<HTMLDivElement | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "missing">("loading");

  useEffect(() => {
    let cancelled = false;
    let live: { destroy?: () => void } | null = null;
    let previous = "";

    void (async () => {
      const row = await loadQuizDraft({ data: { id } }).catch(() => null);
      if (cancelled) return;
      if (!row?.draft) {
        setState("missing");
        return;
      }
      setState("ready");

      const [
        { mountQuiz },
        { applyRealSocialIcons },
        { registerFlags },
        { renderQuizVideo, resolveQuizVideo },
        { DICTIONARIES },
      ] = await Promise.all([
        import("@/features/quiz/core/site/runtime.js"),
        import("@/features/quiz/quiz-social-icons"),
        import("@/features/quiz/quiz-flags"),
        import("@/features/quiz/quiz-video"),
        import("@/features/quiz/core/shared/i18n.js"),
      ]);
      if (cancelled || !host.current) return;
      applyRealSocialIcons();
      registerFlags();

      const funnel = row.draft as Record<string, unknown>;
      const theme = (funnel["theme"] ?? {}) as Record<string, string>;
      const background = theme["bg"] ?? "";
      if (/^#[0-9a-f]{3,8}$/i.test(background)) {
        previous = document.body.style.background;
        document.body.style.background = background;
      }
      document.title = `${row.name || "Quiz"} · teste`;

      // Sem `pixels` e sem `onEvent`: o quiz é o mesmo, a contabilidade é que não existe.
      // `utm_source=teste` fica à vista do dono se ele usar a variável nalgum texto.
      live = mountQuiz(host.current, funnel, {
        mode: "live",
        params: { utm_source: "teste" },
        /**
         * Memória que morre com a página, em vez do armazenamento do navegador.
         *
         * O bloco de vídeo tem "quem já viu não espera outra vez": assim que alguém passa
         * o tempo escolhido uma vez, fica gravado e o botão aparece logo nas visitas
         * seguintes. É o que deve acontecer a um visitante — e é exactamente o que não
         * pode acontecer a quem está a testar, porque a partir da primeira vez deixa de
         * ver o que o visitante vê e julga que a regra se partiu. Um objecto que não sabe
         * guardar nada faz o núcleo cair para memória, e cada abertura começa limpa.
         */
        storage: {},
        words: WORDS(DICTIONARIES),
        resolveVideo: resolveQuizVideo,
        renderVideo: renderQuizVideo,
      });
    })();

    return () => {
      cancelled = true;
      live?.destroy?.();
      if (previous !== "") document.body.style.background = previous;
    };
  }, [id]);

  if (state === "missing") {
    return (
      <div className="flex min-h-screen w-full items-center justify-center px-6 text-center">
        <p className="text-sm font-bold opacity-60">
          Este quiz não existe, ou não é seu. Inicie sessão e tente outra vez.
        </p>
      </div>
    );
  }

  return (
    <>
      {/*
        A faixa diz o que é, para ninguém confundir um teste com a página no ar e mandar o
        endereço a um cliente. Não é fixa: rola com a página e sai do caminho.
      */}
      {state === "ready" && (
        <p className="w-full bg-amber-100 px-4 py-1.5 text-center text-xs font-bold text-amber-900">
          Teste · nada daqui entra nos teus números
        </p>
      )}
      <div ref={host} className="grid min-h-screen w-full" />
    </>
  );
}
