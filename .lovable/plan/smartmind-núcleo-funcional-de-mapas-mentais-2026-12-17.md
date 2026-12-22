# SmartMind: núcleo funcional de mapas mentais

## Ponto de partida

O que existe hoje é apenas uma página de apresentação e uma página de definições de idioma. Não há contas, não há armazenamento e não há editor de mapas. A marca SmartMind, a paleta vermelha, o favicon e as traduções PT/EN ficam; a página de apresentação é substituída pelo produto real.

## O que vai passar a funcionar

1. **Contas privadas**
   - Criar conta e entrar com email e palavra-passe.
   - Recuperar palavra-passe por email, com página para definir a nova.
   - Terminar sessão.
   - Cada pessoa vê apenas os seus próprios mapas.

2. **Painel (Os Meus Mapas)**
   - Lista real dos mapas guardados, com título e data da última alteração.
   - Botão «Novo Mapa Mental» que cria o mapa e abre o editor.
   - Pesquisa por título.
   - Marcar e desmarcar favoritos, com filtro «Favoritos».
   - Mudar o nome e eliminar (com confirmação).
   - Estado vazio com convite para criar o primeiro mapa.

3. **Editor de mapas**
   - Tela livre com zoom e arrastar.
   - Nó central criado automaticamente; adicionar nós filhos e nós soltos.
   - Editar o texto de um nó com duplo clique.
   - Mover nós, ligar dois nós arrastando de um para o outro, eliminar nós e ligações.
   - Título do mapa editável no topo.
   - Guardar automático após cada alteração, com indicador «A guardar…» / «Guardado», e botão «Guardar» manual.
   - Ao reabrir o mapa, tudo aparece como ficou: nós, textos, posições e ligações.

4. **Idioma**
   - Todo o texto novo (entrada, painel, editor, avisos, erros) em PT e EN, com português por defeito.
   - Mudar de idioma não altera o conteúdo dos mapas nem perde trabalho por guardar.

## Fora desta etapa

Exportar PDF, partilha pública, modelos e colaboração. Ficam para depois de o núcleo estar a funcionar.

## Ordem de construção

1. Ativar o Lovable Cloud e o início de sessão por email.
2. Criar o armazenamento dos mapas com acesso restrito ao dono.
3. Páginas de entrada, criação de conta e recuperação de palavra-passe.
4. Painel com lista, criação, pesquisa, favoritos, mudar nome e eliminar.
5. Editor com nós, ligações e guardar automático.
6. Traduções PT/EN de tudo o que foi acrescentado.
7. Verificação no app em funcionamento: criar conta, criar mapa, adicionar e ligar nós, sair, voltar a entrar e confirmar que o mapa reabre igual; confirmar que uma segunda conta não vê os mapas da primeira.

## Detalhes técnicos

```text
/                      -> redireciona para /painel
/entrar                -> entrar / criar conta / esqueci-me da palavra-passe
/reset-password        -> definir nova palavra-passe (público)
/_authenticated/painel         -> lista de mapas
/_authenticated/mapa/$mapId    -> editor
/_authenticated/definicoes     -> idioma e sessão
```

- Tabela `public.mind_maps`: `id`, `user_id` (uuid simples), `title`, `is_favorite`, `content jsonb` (nós e ligações com posições), `created_at`, `updated_at`. Uma única migração com GRANT a `authenticated`, RLS ativa e políticas de SELECT/INSERT/UPDATE/DELETE por `auth.uid() = user_id`; gatilho para `updated_at`.
- Operações de mapas em `src/lib/mind-maps.functions.ts` com `requireSupabaseAuth`, entradas validadas com Zod (limites de tamanho no título e no conteúdo), e `attachSupabaseAuth` em `src/start.ts`.
- Guarda de rotas no layout `_authenticated`; lista e editor com TanStack Query e invalidação após cada alteração.
- Editor com `@xyflow/react`, carregado só no browser; guardar automático com espera de ~1 s e gravação pendente antes de sair da página.
- Sem tabela de perfis: a conta usa apenas email e palavra-passe. A preferência de idioma continua guardada no dispositivo.
- Confirmação de email mantida ligada (padrão): depois de criar conta, é preciso clicar no link recebido por email antes de entrar.
- Testes para as regras: validação de entrada dos mapas e filtro de pesquisa/favoritos; atualização dos testes de rotas existentes.

## Ideias opcionais

- Perfil com nome a mostrar e idioma guardado na conta (segue a pessoa entre dispositivos).
- Entrar com Google.
- Entrar logo após criar conta, sem confirmar o email.
- Cores por nó e disposição automática dos ramos.
