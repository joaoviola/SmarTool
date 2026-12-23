-- Os tokens das APIs de conversão dos quizzes (Meta e TikTok).
--
-- Os pixels continuam onde o núcleo os guarda: dentro do documento de cada quiz, em
-- `settings.tracking`. Cada quiz tem os seus, quantos forem precisos, e é de lá que a página
-- publicada os carrega.
--
-- O token é outra coisa. Não é uma definição: é uma chave de acesso à conta de anúncios do
-- dono. Por isso não entra no documento do quiz nem chega a nenhum navegador — fica aqui,
-- cifrado com AES-256-GCM por uma chave que vive no ambiente do servidor (`QUIZ_TOKEN_KEY`)
-- e não nesta base. Quem leia esta tabela sem essa chave não leva nada que possa usar.
--
-- Um token por pixel e por quiz, que é como a Meta e o TikTok os emitem.
--
-- Tabela nova apenas: nada do que existe é tocado.
create table if not exists public.quiz_tokens (
  funnel_id uuid not null references public.quiz_funnels (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  channel text not null check (channel in ('meta', 'tiktok')),
  pixel_id text not null check (char_length(pixel_id) between 1 and 40),
  sealed text not null,
  -- Os últimos quatro caracteres, para o painel dizer "já cá está" sem revelar o resto.
  last4 text not null default '' check (char_length(last4) <= 4),
  updated_at timestamptz not null default now(),
  primary key (funnel_id, channel, pixel_id)
);

create index if not exists quiz_tokens_owner on public.quiz_tokens (user_id);

grant all on public.quiz_tokens to service_role;

-- Sem políticas para `authenticated`: um token, mesmo cifrado, não tem que passar pelo
-- navegador do dono. Só o servidor lhe toca, com a service role, depois de confirmar quem é.
alter table public.quiz_tokens enable row level security;
