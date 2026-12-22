<div align="center">

# SmarTool

**Cinco ferramentas de marketing numa aplicação só, a correr na sua própria infraestrutura.**

Funis com IA · Páginas a partir de um link · VSL sem a cara do YouTube · Funis de Quiz · Utilizadores

[![TanStack Start](https://img.shields.io/badge/TanStack_Start-1.168-ef4444?style=flat-square)](https://tanstack.com/start)
[![React](https://img.shields.io/badge/React-19-61dafb?style=flat-square)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6?style=flat-square)](https://www.typescriptlang.org)
[![Supabase](https://img.shields.io/badge/Supabase-Postgres_+_RLS-3ecf8e?style=flat-square)](https://supabase.com)

</div>

---

Ferramentas que normalmente se pagam à parte, reunidas num sítio só e na sua máquina. Nada do que montar vive na casa de outra pessoa.

Feito para quem vende, não para quem programa. Cada separador faz uma coisa e devolve algo pronto a usar: um funil com números, uma página em ZIP pronta a subir, um link de VSL para colar onde quiser, um quiz publicado num endereço seu.

| | O que lhe devolve |
|---|---|
| **Construtor de Funil** | Um funil desenhado a partir do que descreveu, com os números calculados |
| **Construtor de Páginas** | Uma página extraída de um link ou de um screenshot, editável e em ZIP |
| **Construtor de VSL** | Um vídeo sem nada do YouTube, com o botão ao segundo que escolher |
| **Funis de Quiz** | Um quiz publicado, a receber respostas e contactos |
| **Utilizadores** | Contas, papéis e limites por ferramenta |

---

## O que tem dentro

### Construtor de Funil
Descreva o negócio por palavras suas — ou por voz — e o assistente desenha o funil: etapas, taxas de conversão, diagnóstico, riscos. As conversas ficam gravadas como num chat, com título automático.

Os números não são inventados pela IA. Ela escolhe as etapas e as taxas; o motor de previsão do próprio projeto calcula visitantes, contactos e vendas a partir daí.

### Construtor de Páginas
Cole o link de uma página e um navegador interno abre-a, inspeciona-a e devolve o código ao editor. Ou arraste um screenshot e ele converte-o em HTML.

No editor troca textos, imagens, cores, links, tamanhos e secções, arrasta elementos para cima e para baixo, liga os pixéis e exporta tudo em ZIP.

### Construtor de VSL
Um vídeo do YouTube ou do Google Drive dentro de uma moldura que não mostra nada do YouTube — nem canal, nem controlos, nem logótipo, do início ao fim.

O endereço é seu: `/v/o-nome-que-escolher`, com aviso se já pertencer a outra VSL. E o link partilhado no WhatsApp ou no Facebook leva título, descrição e imagem.

- Botão de compra que aparece ao minuto e segundo exatos que definir, contados a partir do momento em que a pessoa começa a ver
- Contador de urgência com o seu próprio momento de entrada, por cima do botão
- Barra de progresso falsa: corre à frente do tempo real do princípio ao fim, em arranques e abrandamentos alternados, sem nunca parecer parada — e chega aos 100% ao segundo exato em que o vídeo acaba
- Botão de repetir que reinicia tudo: o relógio, o contador e o botão de compra
- Sem avançar: recuar sobre o que já viu é permitido, saltar à frente não
- Continua onde a pessoa parou, mesmo depois de fechar a página
- Simulador de presença com a cidade real de quem está a ver
- Pixéis: Meta, TikTok, GTM, GA4, Clarity, vários de cada

### Funis de Quiz
Perguntas que levam cada pessoa ao sítio certo para ela. **32 modelos** prontos — loja guiada, encomenda de comida, pedido de orçamento, marcação de atendimento, diagnóstico de vendas, importação, captação de contactos — e **31 componentes** para montar o seu: escolha, escala, régua, formulário, carrossel, antes e depois, preço, contador, testemunhos, gráfico.

Sete vistas: Construtor, Fluxo, Design, Encomendas, Contactos, Resultados e Definições. Cada resposta pontua, cada perfil leva a um destino, e o que é publicado é uma cópia congelada — editar o rascunho não muda o que está no ar até voltar a publicar.

Todo o quiz nasce com **política de privacidade e rodapé de direitos de autor** já escritos e editáveis. As respostas nunca chegam aos pixéis: eles recebem só o nome do acontecimento.

### Utilizadores
Administrador cria as contas, define o papel e **quanto de cada ferramenta** cada pessoa pode usar — funis, páginas, VSLs — e vê ao lado o que já criaram. Gera e troca palavras-passe, suspende e remove.

Não há inscrição pública para policiar nem convite por e-mail para se perder: o administrador cria a conta, define a primeira palavra-passe e entrega-a. O primeiro a entrar na instalação é o dono dela.

### Definições
Marca branca: o seu nome, o seu logótipo, a sua cor em toda a aplicação. E mudança de palavra-passe.

---

## Tecnologia

TanStack Start · React 19 · TypeScript · Tailwind 4 · Supabase (Postgres + Auth + RLS) · Playwright · API da Anthropic

---

## Onde alojar: a escolha, antes de qualquer comando

O SmarTool **não é um site de ficheiros**. É uma aplicação que corre Node em permanência, abre um navegador real para extrair páginas e fala com a Supabase do lado do servidor. Isso decide tudo o resto.

| | Hospedagem partilhada (cPanel) | VPS | Vercel / Netlify |
|---|---|---|---|
| Funis com IA | sim, com sorte | **sim** | sim |
| Construtor de VSL | sim | **sim** | sim |
| Construtor de páginas | **não** | **sim** | **não** |
| Processo sempre a correr | raramente permitido | **sim** | não se aplica |
| Custo típico | 2–5 USD | 5–12 USD | grátis até certo ponto |

**A recomendação: uma VPS de 4 GB.** Ronda os 6 a 12 dólares por mês e é a única opção onde as três ferramentas funcionam. O que a obriga é o construtor de páginas, que abre um Chromium verdadeiro para ler o site que lhe cola — e isso precisa de memória e de permissão para instalar bibliotecas de sistema que uma hospedagem partilhada não dá.

Se o construtor de páginas não lhe interessa, a Vercel serve e é gratuita para começar. Perde a extração de páginas e o screenshot para HTML; o resto fica igual.

Hospedagem partilhada é a opção que mais desilude. Está mais abaixo, com o que esperar.

---

## Instalação numa VPS

Testado em Ubuntu 22.04 e 24.04. Qualquer VPS com 2 GB de RAM chega; 4 GB se quiser usar o construtor de páginas com frequência, porque abre um navegador real.

### 1. Preparar o servidor

```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y curl git unzip
```

### 2. Instalar o Bun

```bash
curl -fsSL https://bun.sh/install | bash && source ~/.bashrc
```

### 3. Trazer o projeto

```bash
git clone https://github.com/joaoviola/SmarTool.git && cd SmarTool && bun install
```

### 4. O navegador interno

O construtor de páginas precisa de um Chromium verdadeiro:

```bash
bunx playwright install --with-deps chromium
```

### 5. As chaves

```bash
cp .env.example .env && nano .env
```

| Variável | Onde a encontrar |
|---|---|
| `SUPABASE_URL` e `VITE_SUPABASE_URL` | Supabase → Project Settings → API |
| `SUPABASE_PUBLISHABLE_KEY` e `VITE_SUPABASE_PUBLISHABLE_KEY` | a mesma página, chave `anon` |
| `SUPABASE_PROJECT_ID` e `VITE_SUPABASE_PROJECT_ID` | o identificador do projeto |
| `SUPABASE_SERVICE_ROLE_KEY` | a mesma página, chave `service_role` |
| `ANTHROPIC_API_KEY` | console.anthropic.com → API Keys |

O armazenamento das imagens dos quizzes é criado pela migração `0015` e não precisa de configuração.

As que não têm `VITE_` nunca chegam ao browser. A `service_role` e a da Anthropic são dessas — **nunca lhes ponha `VITE_` à frente.**

A chave da Anthropic precisa de saldo de API, que é comprado à parte de uma subscrição Pro ou Max.

### 6. A base de dados

No Supabase, abra o **SQL Editor** e cole os ficheiros de `drizzle/migrations/` **pela ordem dos números**, do `0001` ao último. Cada um cria as suas tabelas e as suas políticas de acesso.

### 7. Publicar com um comando

```bash
sudo npm install -g pm2 && ./deploy.sh
```

O `deploy.sh` traz o código, instala, verifica os tipos, constrói, instala o Chromium e só então reinicia — pela mesma ordem de cada vez, e pára ao primeiro erro em vez de deixar o servidor a meio. Enquanto constrói, a versão antiga continua a servir.

Para que volte sozinho depois de um reinício da máquina, uma vez só:

```bash
pm2 startup
```

Das próximas vezes que quiser publicar, basta:

```bash
./deploy.sh
```

### 8. Domínio e HTTPS

```bash
sudo apt install -y nginx certbot python3-certbot-nginx
```

Em `/etc/nginx/sites-available/smartool`:

```nginx
server {
    server_name o-seu-dominio.com;
    client_max_body_size 25M;

    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

```bash
sudo ln -s /etc/nginx/sites-available/smartool /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d o-seu-dominio.com
```

O `client_max_body_size` é preciso para os screenshots de páginas inteiras, que passam facilmente dos 10 MB.

---

## Instalação em hospedagem partilhada (cPanel)

Só vale a pena se o seu plano tiver **Setup Node.js App**. Sem isso não há nada a fazer: um plano de PHP puro não corre esta aplicação de forma nenhuma.

E mesmo com Node, **o construtor de páginas não vai funcionar** — nenhuma hospedagem partilhada deixa instalar as bibliotecas de sistema que o Chromium exige. Os funis e as VSL funcionam.

1. No cPanel, abra **Setup Node.js App** e crie uma aplicação: Node 20 ou superior, a pasta que quiser, o seu domínio.
2. Construa o projeto **no seu computador** com `bun run build` — a hospedagem partilhada normalmente não tem memória para o fazer.
3. Envie por FTP tudo menos `node_modules`. Inclua a pasta `.output`.
4. De volta ao cPanel, ponha as variáveis em **Environment Variables**, uma a uma. **Não envie o ficheiro `.env`** — numa hospedagem partilhada ele fica legível a partir da web com demasiada facilidade.
5. Em **Application Startup File**, aponte para `.output/server/index.mjs`.
6. Carregue em **Run NPM Install** e depois em **Restart**.

Se a aplicação cair sozinha de tempos a tempos, é o limite de memória do plano. Não há volta a dar a não ser mudar de plano — e nessa altura uma VPS custa o mesmo e faz tudo.

---

## Como está organizado

```
src/
  features/
    funnel/        Construtor de funil e o assistente de IA
    page-studio/   Extracção de páginas, editor e exportação
    vsl/           Leitor de VSL, definições e página pública
    quiz/          Funis de quiz
      core/        O núcleo da skill, intacto — nunca editar aqui
    members/       Utilizadores, papéis e limites
    settings/      Marca branca e palavra-passe
  routes/
    _authenticated/   As abas, com sessão
    v.$playerId.tsx   A VSL publicada
    q.$handle.tsx     O quiz publicado
drizzle/migrations/   Pela ordem dos números
deploy.sh             Publicar numa VPS com um comando
docs/                 O que falta, escrito
```

**`src/features/quiz/core/` vem de uma skill e está intacto.** Os tipos vivem fora dessa
pasta, em `core-types.d.ts`, para uma versão nova da skill poder substituir a pasta inteira
sem levar nada connosco.

## Decisões que valem a pena conhecer

**As respostas de um quiz não chegam aos pixéis.** Eles recebem só o nome do acontecimento.
Um quiz pergunta sobre saúde, dinheiro ou crenças, e isso não é dado de publicidade.

**O que é publicado é uma cópia congelada.** Editar o rascunho a seguir não muda o que está
no ar até voltar a publicar — importante quando há tráfego pago a apontar para lá.

**Um rascunho não existe para o público.** Todas as consultas públicas filtram por
`published_at not null`: a chave de serviço, que ignora as políticas, não pode ser a porta
por onde um rascunho sai.

**Cada acontecimento é validado contra o próprio quiz** antes de ser escrito. Ninguém
inventa uma etapa, um bloco ou uma pontuação que não existam. E a chave primária faz o mesmo
lote contar uma só vez, mesmo que a rede o envie duas.

**O botão da VSL tem relógio próprio**, contado desde que a pessoa começa a ver e parado
enquanto está em pausa. Não depende de nada que o YouTube diga — porque o YouTube não diz.

## Se alguma coisa correr mal

**O vídeo da VSL não toca.** Veja se o link é mesmo de um vídeo público. Vídeos privados ou com incorporação desativada não tocam em lado nenhum fora do YouTube.

**O construtor de páginas falha ao extrair.** Quase sempre é o Chromium em falta — repita o passo 4. Em servidores pequenos pode ser falta de memória: 2 GB é o mínimo e ele abre um navegador real.

**O assistente de IA responde com erro de saldo.** A chave da Anthropic não tem crédito de API. Uma subscrição Pro ou Max não dá crédito de API; é comprado à parte.

**Mudou o `.env` e nada mudou.** Reconstrua e reinicie: `./deploy.sh`.

**Um quiz publicado dá página não encontrada.** Só existe depois de carregar em Publicar no construtor. Guardar não publica.

**A aba Utilizadores não abre.** Falta a migração `0013`, que corrige uma recursão nas políticas. Cole-a no SQL Editor.

---

## Desenvolvimento local

```bash
bun install && bun run dev
```

Para trabalhar sem tocar na base de dados de produção, suba o Supabase local com `supabase start` e crie um `.env.local` a apontar para as portas locais. O Vite dá prioridade ao `.env.local` sobre o `.env`, e o `.gitignore` ignora-o.

---

## Licença

Projeto privado. Todos os direitos reservados.
