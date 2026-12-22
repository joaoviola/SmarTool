# Implementation Plan: Construtor de Funil — completar e tornar independente

## Overview

O Construtor de Funil tem hoje tela, paleta, previsão e alavancas, mas falta-lhe tudo o que o
torna uma ferramenta de trabalho: não se apaga, não se duplica, não há rascunho nem lixeira, os
conectores não se reconectam, não há exportação, não há rastreio real e não há criação assistida.
Este plano fecha essas lacunas e corta a dependência do Lovable.

O estado atual foi verificado, não assumido: `tsc` a 0 erros, 32/32 testes do projeto, 13/13 do
core da skill, e o `npm run lint` **já falhava antes** deste trabalho (ficheiros em
`src/integrations/supabase/` acusam 21 erros de formatação sozinhos).

## Architecture Decisions

- **Rascunho e lixeira por colunas, não por tabelas.** `status` (`draft` | `published`) e
  `deleted_at` em `public.funnels`. Apagar é mover para a lixeira; esvaziar a lixeira é o único
  apagar definitivo. Evita uma segunda tabela e mantém as políticas RLS existentes.
- **O rastreio real é um serviço à parte dentro do mesmo projeto**, não um remendo no editor:
  uma rota pública de ingestão + um snippet JS + uma tabela de eventos. Sem servidor sempre
  ligado não há rastreio; isto implica publicar a app (ver Riscos).
- **A IA corre no servidor.** A chave da Anthropic nunca chega ao browser: fica em
  `ANTHROPIC_API_KEY` e só o `createServerFn` lhe toca. A resposta é validada com o
  `validateFunnel` do core antes de tocar na tela.
- **Desacoplar do Lovable substituindo `@lovable.dev/vite-tanstack-config` por um
  `vite.config.ts` explícito.** É a única dependência que esconde plugins, porta e target de
  build; sem ela o projeto deixa de precisar da conta Lovable para construir.
- **O core da skill não se reescreve.** Elementos novos entram por uma linha em `catalog.js` e
  `build-glyphs.mjs`; os 13 testes do core são o portão.

## Task List

### Fase 1: CRUD, rascunhos e lixeira

- [x] Task 1: Migração `0003` — `status`, `deleted_at` e índices
- [x] Task 2: Server functions de CRUD — duplicar, arquivar, restaurar, apagar definitivo
- [x] Task 3: Lista de funis com cartões, menu de ações, separadores Ativos/Rascunhos/Lixeira

### Checkpoint: CRUD
- [x] `tsc` limpo, 32+ testes a passar, core 13/13
- [x] Criar, renomear, duplicar, arquivar, restaurar e esvaziar funcionam no localhost

### Fase 2: Tela utilizável

- [x] Task 4: Conectores reconectáveis e apagar nó/ligação pelo teclado
- [x] Task 5: Barra de topo — nome editável, desfazer/refazer, mostrar números
- [x] Task 6: Elementos em falta — navegador/web, pessoas, leads, e cor de destaque

### Checkpoint: Tela
- [ ] Construir um funil de 10 passos do zero sem tocar na base de dados à mão

### Fase 3: Sair com o trabalho

- [x] Task 7: Exportar PDF e PNG via `renderFunnelSvg`
- [x] Task 8: Importar e exportar JSON com `validateFunnel`

### Checkpoint: Exportação
- [x] PDF abre com o funil legível; JSON reimportado reproduz o mesmo funil

### Fase 4: Independência

- [ ] Task 9: `vite.config.ts` explícito, sem `@lovable.dev/vite-tanstack-config`
- [ ] Task 10: Remover reporting e badge do Lovable; instruções de build e deploy

### Checkpoint: Independência
- [ ] `npm run build` passa sem nenhum pacote `@lovable.dev`

### Fase 5: Rastreamento real

- [ ] Task 11: Migração de eventos + rota pública de ingestão com consentimento
- [ ] Task 12: Snippet JS e ecrã de instalação por funil
- [ ] Task 13: Números reais sobre o mapa, via `compareActuals`

### Checkpoint: Rastreio
- [ ] Uma página de teste envia um evento e o número aparece no nó correspondente

### Fase 6: Criação por IA

- [ ] Task 14: Server function com a API da Anthropic, saída validada pelo core
- [ ] Task 15: Interface de conversa para descrever e gerar o funil

### Checkpoint: Completo
- [ ] Descrever um funil em texto produz um funil válido e editável

## Risks and Mitigations

| Risk | Impact | Mitigation |
|------|--------|------------|
| Rastreio real exige servidor público e app online | Alto | Fase 5 só arranca depois da Fase 4 (independência + deploy). Antes disso o painel usa números manuais via `compareActuals`, sem fingir medição. |
| Chave da Anthropic exposta no browser | Alto | Só no servidor, em `ANTHROPIC_API_KEY`. Nunca pedir a chave no chat nem colocá-la em `VITE_*`. |
| Rastreio implica dados pessoais (RGPD) | Alto | Só eventos anónimos com id de visitante rotativo; banner de consentimento obrigatório; sem rastreio antes do sim. |
| A IA devolver um funil inválido | Médio | `validateFunnel` antes de mostrar; em erro, mantém o funil atual e explica. |
| Trocar a config do Vite partir o build | Médio | Task 9 isolada, com checkpoint próprio e `npm run build` como portão. |
| Migrações em produção sem credenciais | Médio | O SQL fica no repositório; aplicação em produção é do dono, pelo SQL Editor do Supabase. |

## Open Questions

- A app vai ser publicada onde? O rastreio real (Fase 5) precisa de um endereço público fixo.
- A chave da Anthropic já existe, ou é preciso criá-la na consola da Anthropic?
- A lixeira deve esvaziar sozinha ao fim de N dias, ou só à mão?
