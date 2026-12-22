# Construtor de Funil — tarefas

Plano completo em `tasks/plan.md`. Comandos de verificação do repositório:
`./node_modules/.bin/tsc --noEmit -p tsconfig.json`, `npm test`,
`(cd src/features/funnel/core && node --test test/core.test.js)`.

---

## Task 1: Migração `0003` — rascunho, lixeira e índices

**Description:** Acrescentar `status` e `deleted_at` a `public.funnels` para suportar rascunhos e
lixeira sem criar uma segunda tabela, mantendo as políticas RLS que já existem.

**Acceptance criteria:**
- [x] `status text not null default 'draft' check (status in ('draft','published'))`
- [x] `deleted_at timestamptz null`, com índice parcial para a listagem de ativos
- [x] Funis existentes passam a `published` e `deleted_at null`

**Verification:**
- [x] Migração aplica em local sem erro
- [x] `select` por status e por lixeira devolve os conjuntos certos

**Dependencies:** None
**Files likely touched:** `drizzle/migrations/0003_funnel_drafts_trash.sql`, `src/integrations/supabase/types.ts`
**Estimated scope:** Small

---

## Task 2: Server functions de CRUD

**Description:** Completar o CRUD: duplicar, publicar, arquivar (lixeira), restaurar e apagar
definitivo, além de renomear. Listagem passa a filtrar por estado.

**Acceptance criteria:**
- [x] `duplicateFunnel`, `setFunnelStatus`, `trashFunnel`, `restoreFunnel`, `purgeFunnel`
- [x] `listFunnels` aceita `scope: 'active' | 'draft' | 'trash'`
- [x] Apagar definitivo só actua em linhas já na lixeira

**Verification:**
- [x] `tsc` limpo
- [x] Cada função testada contra o Supabase local

**Dependencies:** Task 1
**Files likely touched:** `src/features/funnel/funnels.functions.ts`, `funnels.queries.ts`
**Estimated scope:** Medium

---

## Task 3: Lista de funis com ações e separadores

**Description:** A página `/funis` ganha cartões com miniatura, menu de ações e separadores
Ativos / Rascunhos / Lixeira, à imagem do painel de mapas.

**Acceptance criteria:**
- [x] Miniatura por `renderFunnelSvg`
- [x] Menu por cartão: renomear, duplicar, publicar/despublicar, mover para lixeira
- [x] Separador Lixeira com restaurar e apagar definitivo, com confirmação

**Verification:**
- [x] Percurso completo no localhost sem tocar na base de dados
- [x] `tsc` limpo, lint sem erros nos ficheiros tocados

**Dependencies:** Task 2
**Files likely touched:** `src/routes/_authenticated/funis.tsx`, `src/features/funnel/funnel-card.tsx`
**Estimated scope:** Medium

---

## Checkpoint: CRUD
- [x] `tsc` 0 erros, `npm test` verde, core 13/13
- [x] Criar, renomear, duplicar, arquivar, restaurar, esvaziar — todos verificados no browser

---

## Task 4: Conectores reconectáveis e teclado

**Description:** Arrastar a ponta de uma seta para outro nó religa-a; Delete apaga o que está
selecionado, exceto enquanto se escreve num campo.

**Acceptance criteria:**
- [x] `onReconnect` religa e grava
- [x] Delete/Backspace apaga nó (com as suas ligações) ou seta selecionada
- [x] Nunca dispara com o foco num input do inspetor

**Verification:**
- [ ] Religar, apagar por teclado e apagar por clique, verificados no browser
- [ ] Posições e ligações persistem após recarregar

**Dependencies:** None
**Files likely touched:** `src/features/funnel/funnel-canvas.tsx`, `funnel-editor.tsx`
**Estimated scope:** Medium

---

## Task 5: Barra de topo do editor

**Description:** Nome editável, desfazer/refazer e interruptor "Números", como a referência de UX
da skill descreve.

**Acceptance criteria:**
- [x] Nome editável grava com o mesmo autosave
- [x] Desfazer/refazer com Ctrl+Z e Shift+Ctrl+Z; um arrasto é um passo
- [x] "Números" esconde as etiquetas de pessoas e percentagens

**Verification:**
- [ ] 10 ações seguidas desfazem-se na ordem certa

**Dependencies:** None
**Files likely touched:** `src/features/funnel/funnel-editor.tsx`
**Estimated scope:** Medium

---

## Task 6: Elementos em falta e destaque

**Description:** Acrescentar navegador/web, pessoas, leads e outros em falta, e dar cor própria
aos elementos de pessoas para deixarem de ser azulejos pálidos.

**Acceptance criteria:**
- [x] Elementos novos em `catalog.js` com pt e en
- [x] `build-glyphs.mjs` corrido; sem glifos em falta
- [x] Elementos de pessoas com cor de destaque

**Verification:**
- [x] Core 13/13, incluindo o teste que rejeita ícones indistinguíveis

**Dependencies:** None
**Files likely touched:** `src/features/funnel/core/catalog.js`, `glyphs.js`
**Estimated scope:** Small

---

## Task 6b (acrescentada): Notas de texto e faixas de etapa

**Description:** O schema do core ja tinha `notes` e `stages` e o `renderFunnelSvg` ja os
desenhava; faltava liga-los ao editor.

**Acceptance criteria:**
- [x] Botoes 'Nota de texto' e 'Faixa de etapa' na paleta
- [x] Notas e faixas editaveis na tela, dentro do transform do canvas
- [x] Animacao continua nas setas (classe `funnel-edge-flow` + keyframes)

**Verification:**
- [x] 15 setas com `funnel-flow` a correr; 5 faixas do modelo a aparecer

---

## Checkpoint: Tela
- [ ] Construir um funil de 10 passos do zero, só com o rato e o teclado

---

## Task 7: Exportar PDF e PNG

**Description:** Exportação do funil com `renderFunnelSvg` desenhado em canvas e entregue por
`jspdf`, reaproveitando o padrão de `src/lib/mind-map-export.ts`.

**Acceptance criteria:**
- [x] PDF e PNG com o funil inteiro e os números
- [x] Nome do ficheiro a partir do título

**Verification:**
- [x] PDF abre e está legível; nada cortado

**Dependencies:** None
**Files likely touched:** `src/features/funnel/funnel-export.ts`, `funnel-editor.tsx`
**Estimated scope:** Medium

---

## Task 8: Importar e exportar JSON

**Acceptance criteria:**
- [x] Exporta o documento do schema, não objetos do React Flow
- [x] Importar corre `validateFunnel`; em erro mantém o atual e explica

**Verification:**
- [x] Exportar e reimportar reproduz o mesmo funil

**Dependencies:** Task 7
**Files likely touched:** `src/features/funnel/funnel-export.ts`
**Estimated scope:** Small

---

## Checkpoint: Exportação
- [x] PDF legível e JSON de ida e volta sem perdas

---

## Task 9: `vite.config.ts` explícito

**Description:** Substituir `@lovable.dev/vite-tanstack-config` pelos plugins declarados à mão,
para o projeto construir sem nada do Lovable.

**Acceptance criteria:**
- [ ] Plugins declarados: tanstackStart, react, tailwind, tsconfigPaths, nitro
- [ ] Porta e alias `@` preservados
- [ ] `@lovable.dev/vite-tanstack-config` fora do `package.json`

**Verification:**
- [ ] `npm run build` passa
- [ ] `npm run dev` serve na mesma porta e a app funciona igual

**Dependencies:** None
**Files likely touched:** `vite.config.ts`, `package.json`
**Estimated scope:** Medium

---

## Task 10: Tirar o resto do Lovable

**Acceptance criteria:**
- [ ] `src/lib/lovable-error-reporting.ts` removido ou substituído
- [ ] Badge "Edit with Lovable" fora do build
- [ ] README com build e deploy independentes

**Verification:**
- [ ] `grep -ri lovable src/` não devolve código ativo

**Dependencies:** Task 9
**Files likely touched:** `src/lib/lovable-error-reporting.ts`, `src/routes/__root.tsx`, `README.md`
**Estimated scope:** Small

---

## Checkpoint: Independência
- [ ] `npm run build` verde sem nenhum pacote `@lovable.dev`

---

## Task 11: Ingestão de eventos com consentimento

**Description:** Tabela de eventos e rota pública de ingestão. Só eventos anónimos, com id de
visitante rotativo, e nada é registado antes do consentimento.

**Acceptance criteria:**
- [ ] Tabela `funnel_events` ligada ao funil e ao nó
- [ ] Rota pública que aceita apenas origens registadas pelo dono
- [ ] Sem IP em bruto; id de visitante rotativo; limite de taxa

**Verification:**
- [ ] `curl` de um evento aparece na tabela; origem não registada é recusada

**Dependencies:** Task 9
**Files likely touched:** `drizzle/migrations/0004_funnel_events.sql`, `src/routes/api.track.ts`
**Estimated scope:** Large — rever a divisão antes de começar

---

## Task 12: Snippet e ecrã de instalação

**Acceptance criteria:**
- [ ] Snippet copiável por funil, com o id do nó
- [ ] Instruções em português simples
- [ ] Banner de consentimento no snippet

**Dependencies:** Task 11
**Estimated scope:** Medium

---

## Task 13: Números reais sobre o mapa

**Acceptance criteria:**
- [ ] Alternar entre planeado e real
- [ ] Estado por nó via `compareActuals`
- [ ] Sem dados, diz que não há; nunca mostra zero como se fosse medição

**Dependencies:** Task 12
**Estimated scope:** Medium

---

## Checkpoint: Rastreio
- [ ] Página de teste envia evento e o número aparece no nó certo

---

## Task 14: Geração de funil por IA (servidor) — FEITO

**Description:** `createServerFn` que recebe a descrição, chama a API da Anthropic e devolve um
documento validado pelo core.

**Acceptance criteria:**
- [x] Chave só em `ANTHROPIC_API_KEY`, lida no servidor, SDK importado dentro do handler
- [x] Saída passa por `validateFunnel` antes de ser usada; setas soltas são descartadas
- [x] Cada falha (sem chave, sem créditos, quota, recusa, JSON inválido) tem mensagem própria

**Verification:**
- [x] Conversão e validação exercitadas fora da API (10 setas propostas, 2 descartadas, 0 erros)
- [ ] Geração real por a conta Anthropic estar sem créditos — o pedido chega à API e volta 400

**Dependencies:** Task 9
**Files likely touched:** `src/features/funnel/funnel-ai.functions.ts`
**Estimated scope:** Medium

---

## Task 15: Conversa para criar o funil — FEITO

**Acceptance criteria:**
- [x] Pop-up no editor: descrever, ver proposta, aceitar ou refinar; não fecha ao clicar fora
- [x] Aceitar substitui a tela num único passo de desfazer; recusar não altera nada
- [x] Diz que os números são estimativas

---

## Task 16: Assistente com histórico na aba do funil — FEITO

**Acceptance criteria:**
- [x] Campo de conversa visível ao entrar em Construtor de Funil, com lista de conversas ao lado
- [x] Cada resposta cria o funil sozinha, como rascunho, com título automático
- [x] Conversa gravada em `public.funnel_chats`; recarregar a página e reabrir mantém os turnos
- [x] Resposta estruturada: diagnóstico, meta, visitantes e contactos necessários, ações, riscos
- [x] Os números da meta vêm de `trafficForGoal` + `forecast`, não do modelo
- [x] Entrada por voz quando o browser a suporta, sem enviar áudio para lado nenhum

**Files:** `funnel-chats.ts`, `funnel-chats.functions.ts`, `funnel-chats.queries.ts`,
`funnel-assistant.tsx`, `use-dictation.ts`, `0005_funnel_chats.sql`

**Dependencies:** Task 14
**Estimated scope:** Medium

---

## Checkpoint: Completo
- [ ] Descrever um funil em texto produz um funil válido e editável
- [ ] `tsc`, testes do projeto e do core, todos verdes
