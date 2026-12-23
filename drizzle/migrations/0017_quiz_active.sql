-- O interruptor de cada quiz: no ar ou fora do ar, sem perder o que está publicado.
--
-- Despublicar apagando `published_at` perdia a data e a cópia congelada: voltar a pôr no ar
-- obrigava a publicar outra vez, e quem tivesse mandado o link via um quiz diferente do que
-- tinha mandado. Uma coluna à parte desliga a porta e deixa a casa como estava.
--
-- `true` por omissão: os quizzes que já estão publicados continuam no ar depois da migração.
alter table public.quiz_funnels
  add column if not exists active boolean not null default true;
