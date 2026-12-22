# SmartMind — marca, identidade vermelha e sistema bilíngue

## Objetivo

Transformar a página inicial ainda vazia numa base SmartMind com marca própria, favicon original, paleta vermelha completa e português como idioma padrão, com alternância imediata para inglês. Não será usado o nome MINDORA.

## 1. Marca SmartMind e favicon

- Renomear o projeto para **SmartMind** e substituir os metadados genéricos «Lovable App» e «Lovable Generated Project» por título e descrição da SmartMind.
- Criar um símbolo original e simples em SVG, com um «S» associado a ligações/ideias, legível tanto no cabeçalho como em tamanhos pequenos.
- Usar esse mesmo símbolo em `public/favicon.svg`, atualizar a referência no cabeçalho do documento e eliminar `public/favicon.ico`, para que o ícone da Lovable deixe de ser servido.
- Atualizar também título, descrição e partilha social da página inicial; remover a menção de autor/Twitter da Lovable.

## 2. Identidade visual completa

- Definir uma família vermelha coordenada: vermelho principal, variações para interação, vermelho profundo para ênfase e fundos vermelhos suaves.
- Complementar com neutros quentes para fundo, cartões, texto e limites, mantendo o vermelho como destaque e não como fundo dominante em toda a página.
- Completar o sistema com cores semânticas de sucesso, aviso, informação e erro, além de estados de foco, seleção, gráficos, barra lateral e modo escuro.
- Registar todas as cores em tokens `oklch`, incluindo gradientes e sombras da marca; os componentes usarão apenas esses tokens.
- Aplicar tipografia moderna, cantos consistentes e contraste acessível. O painel terá uma apresentação limpa e profissional, sem imagens genéricas ou conteúdo comercial inventado.

## 3. Base bilingue PT | EN

- Substituir o placeholder por um painel inicial SmartMind com cabeçalho de marca, mensagem de boas-vindas e seletor **PT | EN** visível.
- Criar uma página real de **Definições** com o mesmo seletor e uma secção de preferências de idioma, acessível a partir do painel.
- Fazer o português ser o idioma inicial e o fallback. A opção inglesa traduzirá todos os textos visíveis, incluindo navegação, botões, estados vazios, mensagens, erro 404 e falhas de carregamento.
- Mudar o idioma sem recarregar a página, atualizar o atributo de idioma do documento e conservar a preferência entre sessões neste dispositivo.
- Manter qualquer conteúdo criado pelo utilizador fora do sistema de tradução, para nunca ser traduzido ou perdido ao mudar o idioma.

## 4. Limites desta etapa

- O projeto não contém atualmente editor de mapas mentais, modelos, favoritos, exportação PDF, autenticação ou partilha pública; esta etapa não criará versões fictícias desses módulos.
- A infraestrutura de tradução ficará pronta para esses módulos. Quando forem implementados, PDF, partilhas públicas e modelos deverão consumir o idioma selecionado e ter versões PT/EN, conforme as instruções enviadas.

## Detalhes técnicos

- Criar dicionários separados para `pt` e `en`, com chaves tipadas e tradução centralizada; evitar texto de interface fixo nos componentes.
- Adicionar um fornecedor de idioma com renderização inicial segura no servidor, leitura da preferência local apenas no browser e persistência em armazenamento local; não é necessária base de dados para esta preferência.
- Criar um componente reutilizável de seleção de idioma com nomes acessíveis e estado ativo claro.
- Manter o TanStack Router e adicionar a rota de definições com os seus próprios metadados.

## Verificação

- Testar fallback para português, tradução integral das chaves, persistência da escolha e ausência de alteração do conteúdo do utilizador.
- Executar os testes do projeto e validar a compilação.
- No browser, confirmar PT ao abrir, mudança imediata para EN, persistência após recarregar, navegação entre painel e definições e ausência de mistura de idiomas.
- Conferir o favicon SmartMind no separador, o carregamento de `/favicon.svg` e a remoção efetiva de `/favicon.ico`.
- Rever a apresentação em ecrã largo e estreito, incluindo contraste e estados de foco.
