import { useEffect, useRef } from "react";

/**
 * A ponte entre a aplicação e o construtor do núcleo.
 *
 * O construtor é JavaScript simples que desenha dentro de um shadow root — tem os seus
 * próprios estilos, ícones e estado, e não sabe que existe React. Este componente dá-lhe um
 * sítio onde viver, entrega-lhe o que só a aplicação sabe (guardar, publicar, imagens, os
 * vídeos do construtor de VSL) e desmonta-o ao sair.
 *
 * Não altera uma linha do núcleo: uma actualização futura da skill substitui a pasta inteira
 * e isto continua a funcionar.
 */

/** O que o núcleo devolve ao montar, do que precisamos. */
type Builder = { destroy: () => void; getFunnel: () => unknown };

export type BuilderBridge = {
  funnel: unknown;
  lang: "pt" | "en";
  theme: "light" | "dark";
  onSave: (funnel: unknown) => Promise<{ revision: number }>;
  onPublish: (funnel: unknown) => Promise<{ url: string }>;
  uploadImage: (file: File) => Promise<string>;
  listVideos: () => Promise<unknown[]>;
  loadEvents: () => Promise<unknown[]>;
  onBack: () => void;
  download: (name: string, text: string) => void;
};

export function QuizBuilder(bridge: BuilderBridge) {
  const host = useRef<HTMLDivElement | null>(null);
  // O construtor não é recriado a cada renderização: guarda o seu próprio estado, e remontá-lo
  // perderia o passo aberto, o desfazer e o que estava por gravar.
  const live = useRef<Builder | null>(null);
  const latest = useRef(bridge);
  latest.current = bridge;

  useEffect(() => {
    const element = host.current;
    if (!element) return;
    let cancelled = false;

    void (async () => {
      const { mountBuilder } = (await import("./core/client/builder.js")) as {
        mountBuilder: (host: HTMLElement, options: Record<string, unknown>) => Builder;
      };
      if (cancelled || !host.current) return;
      live.current = mountBuilder(host.current, {
        // Lidos do ref, para o construtor falar sempre com a versão actual das funções
        // sem ter de ser remontado quando uma delas muda de identidade.
        funnel: latest.current.funnel,
        lang: latest.current.lang,
        theme: latest.current.theme,
        onSave: (funnel: unknown) => latest.current.onSave(funnel),
        onPublish: (funnel: unknown) => latest.current.onPublish(funnel),
        uploadImage: (file: File) => latest.current.uploadImage(file),
        listVideos: () => latest.current.listVideos(),
        loadEvents: () => latest.current.loadEvents(),
        onBack: () => latest.current.onBack(),
        download: (name: string, text: string) => latest.current.download(name, text),
      });
    })();

    return () => {
      cancelled = true;
      live.current?.destroy();
      live.current = null;
    };
    // Só a identidade do quiz remonta o construtor. Trocar de quiz é começar de novo;
    // tudo o resto viaja pelo ref.
  }, []);

  return <div ref={host} className="min-h-[70svh] w-full" />;
}
