-- Onde as imagens dos quizzes vivem.
--
-- Público para leitura: um quiz publicado mostra-as a quem não tem sessão nenhuma. A escrita
-- é só do servidor, com a service role, e cada ficheiro fica debaixo do identificador do dono.
insert into storage.buckets (id, name, public)
values ('quiz-images', 'quiz-images', true)
on conflict (id) do nothing;
