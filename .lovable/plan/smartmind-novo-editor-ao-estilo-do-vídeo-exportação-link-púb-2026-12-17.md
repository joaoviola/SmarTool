# SmartMind: novo editor ao estilo do vídeo, exportação, link público e emails traduzidos

## O que vi no vídeo

O exemplo é um mapa mental em árvore, organizado automaticamente:

```text
                         ╭── IDENTIFICA UM PROBLEMA ─◉
                         │                              ╭─ CURSO ONLINE
  [ TEMA CENTRAL ] ──────┼── TRABALHE NA SOLUÇÃO ──○────┼─ MENTORIAS
                         │                              ╰─ DESAFIOS
                         ╰── JUNTA-SE A QUEM JÁ TEM... ─◉
```

- Os tópicos arrumam-se sozinhos; ninguém posiciona blocos à mão nem liga pontos.
- Cada ramo tem a sua cor e uma linha curva grossa; os tópicos são texto limpo, sem caixas e sem pontos de ligação à vista.
- Um botão "+" ao lado do tópico selecionado cria um subtópico; uma bolinha no fim do ramo recolhe e expande.
- Ao selecionar um tópico aparece uma barra flutuante com estilo: forma (sem caixa, retângulo, arredondado, oval), cor de fundo e cor da linha.
- Ecrã limpo: título e estado no canto superior esquerdo, desfazer/refazer, exportar e partilhar no canto superior direito, zoom com percentagem no canto inferior direito.

O editor atual (blocos soltos com quatro pontos, botões "Ideia ligada / Ideia solta", texto que rebenta a caixa) será substituído por este modelo.

## 1. Novo editor de mapas

- Estrutura em árvore com arrumação automática: tema central à esquerda, ramos para a direita, espaçamento calculado pelo tamanho real de cada texto (textos longos quebram linha sem sair do tópico).
- Ramos principais com cor própria atribuída automaticamente a partir de uma paleta que combina com o vermelho SmartMind; os subtópicos herdam a cor do ramo.
- Criar tópicos: botão "+" junto ao tópico selecionado, tecla Tab (subtópico) e Enter (tópico ao mesmo nível). O novo tópico abre já em modo de escrita.
- Editar com duplo clique ou começando a escrever; Esc cancela; Delete elimina o tópico e os seus subtópicos (com desfazer).
- Recolher e expandir ramos pela bolinha no fim do tópico, com o número de subtópicos escondidos.
- Arrastar um tópico para cima de outro para o mudar de ramo ou de ordem.
- Barra flutuante do tópico: forma, cor de fundo, cor da linha, adicionar subtópico, eliminar.
- Desfazer e refazer (botões e Ctrl+Z / Ctrl+Shift+Z).
- Barras flutuantes como no vídeo: voltar + título + estado "Guardado" à esquerda; desfazer/refazer, Exportar e Partilhar à direita; zoom −/percentagem/+ e "ajustar ao ecrã" em baixo à direita. Em telemóvel as barras encolhem para ícones.
- Guardar automático mantém-se. Os mapas já criados são convertidos para a nova estrutura ao abrir, sem perder textos.

## 2. Painel "Os Meus Mapas"

- Cartões em grelha com uma miniatura real do mapa (desenho pequeno dos ramos e cores), título, data, estrela de favorito e menu de ações.
- Separadores Recentes / Favoritos / Partilhados (mapas com link público ativo), mantendo pesquisa, criar, mudar nome e eliminar.

## 3. Exportar

- Botão Exportar no editor com duas opções: imagem PNG e PDF.
- O ficheiro contém o mapa inteiro (não só a parte visível), com fundo branco, boa resolução e o nome do mapa como nome do ficheiro.
- O PDF traz título e data no idioma ativo (PT ou EN).

## 4. Link público

- Botão Partilhar abre uma janela com um interruptor "Link público", o endereço e o botão Copiar.
- Quem tiver o link vê o mapa só para leitura, sem conta: pode mover, fazer zoom, recolher/expandir ramos e exportar, mas não alterar.
- Desligar o interruptor invalida o link de imediato; voltar a ligar gera um endereço novo.
- A página pública tem a marca SmartMind, seletor PT/EN e título do mapa na pré-visualização quando o link é colado em redes sociais.
- Mapas sem link ativo continuam visíveis apenas para o dono.

## 5. Emails totalmente traduzidos

- Os seis emails da conta (confirmação de registo, recuperação de palavra-passe, link de entrada, convite, mudança de email, código de verificação) passam a ter versão PT e EN, com a marca e o vermelho SmartMind.
- O idioma do email segue o idioma escolhido pela pessoa na app: fica guardado na conta no registo e é atualizado sempre que se muda o seletor PT/EN.
- Condição: emails personalizados só podem ser enviados a partir de um domínio seu (por exemplo smartmind.com). O projeto ainda não tem nenhum domínio de email configurado. Neste passo abro a janela de configuração do domínio; os modelos traduzidos ficam prontos e começam a ser usados assim que o domínio for verificado. Até lá, continuam a sair os emails padrão.
- Revisão das páginas à volta dos emails (confirmar email, link expirado, nova palavra-passe) para garantir que nenhuma mensagem de erro aparece em inglês quando a app está em português.

## Ordem de construção

1. Nova estrutura de dados em árvore e conversão dos mapas existentes.
2. Editor novo (arrumação automática, ramos coloridos, teclado, barra de estilo, recolher/expandir, desfazer/refazer).
3. Painel com miniaturas e separadores.
4. Exportar PNG e PDF.
5. Link público e página de leitura.
6. Emails PT/EN e configuração do domínio.
7. Testes na app em funcionamento: criar um mapa como o do vídeo, reabrir, exportar, abrir o link sem sessão, desligar o link, trocar de idioma.

## Detalhes técnicos

- Conteúdo: `content` passa a `{ version: 2, nodes: [{ id, parentId, order, label, collapsed, shape, fill, lineColor }] }`; posições deixam de ser guardadas. `parseStoredContent` converte o formato antigo (arestas → `parentId`; nós sem ligação passam a filhos da raiz). Validação Zod: uma única raiz, sem ciclos, pais existentes, limites atuais mantidos.
- Arrumação: função pura `layoutTree(nodes, sizes)` (árvore horizontal compacta) com testes unitários; `@xyflow/react` v12 continua a tratar de zoom/pan e desenho, com nó e aresta personalizados (curva bézier colorida, sem handles visíveis). O mesmo componente serve o editor e a página pública em modo só leitura.
- Histórico de desfazer/refazer em memória no editor (pilha limitada), a montante do guardar automático.
- Miniaturas: SVG desenhado a partir do conteúdo com a mesma função de arrumação; a listagem passa a devolver uma versão reduzida do conteúdo.
- Exportação no browser: `html-to-image` para PNG do mapa completo e `jspdf` para o PDF, carregados só ao clicar.
- Partilha: migração que acrescenta `share_token text unique` (nulo = privado) a `public.mind_maps`; função `get_shared_mind_map(token)` `SECURITY DEFINER` com `search_path` fixo, que devolve apenas título e conteúdo, com `EXECUTE` para `anon` e `authenticated`. Nenhuma política nova para `anon` na tabela. Token aleatório de 32 bytes gerado no servidor; server functions `enableSharing` / `disableSharing` autenticadas; rota pública `/m/$token` com `head()` próprio.
- Emails: modelos e rota criados com a ferramenta de emails de autenticação (não escritos à mão); cada entrada escolhe assunto e modelo por `user_metadata.language`, com PT como predefinição. `signUp` envia `language` nos metadados e o seletor de idioma chama `updateUser`.
- Todos os textos novos entram nos dicionários PT/EN em `src/lib/i18n/`.

## Fora deste plano

Modelos prontos, colaboração em tempo real, imagens/anexos nos tópicos e criação por IA (aparecem no vídeo, mas não foram pedidos).
