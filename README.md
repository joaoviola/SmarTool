# SmarTool

Ferramentas de marketing que normalmente se pagam à parte, reunidas numa aplicação só e a correr na sua própria infraestrutura: construtor de funis com assistente de IA, construtor de páginas a partir de um link ou de um screenshot, e construtor de VSL.

Feito para quem vende, não para quem programa. Cada separador faz uma coisa e devolve algo pronto a usar: um funil com números, uma página em ZIP pronta a subir, um link de VSL para colar onde quiser.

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

- Botão de compra que aparece ao minuto e segundo exatos que definir, contados a partir do momento em que a pessoa começa a ver
- Contador de urgência com o seu próprio momento de entrada, por cima do botão
- Barra de progresso que corre à frente do tempo real nos primeiros minutos
- Sem avançar: recuar sobre o que já viu é permitido, saltar à frente não
- Continua onde a pessoa parou, mesmo depois de fechar a página
- Simulador de presença com a cidade real de quem está a ver
- Pixéis: Meta, TikTok, GTM, GA4, Clarity, vários de cada

### Definições
Marca branca: o seu nome, o seu logótipo, a sua cor em toda a aplicação. E mudança de palavra-passe.

---

## Tecnologia

TanStack Start · React 19 · TypeScript · Tailwind 4 · Supabase (Postgres + Auth + RLS) · Playwright · API da Anthropic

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

As que não têm `VITE_` nunca chegam ao browser. A `service_role` e a da Anthropic são dessas — **nunca lhes ponha `VITE_` à frente.**

A chave da Anthropic precisa de saldo de API, que é comprado à parte de uma subscrição Pro ou Max.

### 6. A base de dados

No Supabase, abra o **SQL Editor** e cole os ficheiros de `drizzle/migrations/` **pela ordem dos números**, do `0001` ao último. Cada um cria as suas tabelas e as suas políticas de acesso.

### 7. Construir e arrancar

```bash
bun run build
```

Para ficar a correr e voltar sozinho depois de um reinício:

```bash
sudo npm install -g pm2 && pm2 start "bun run start" --name smartool && pm2 save && pm2 startup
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

## Se alguma coisa correr mal

**O vídeo da VSL não toca.** Veja se o link é mesmo de um vídeo público. Vídeos privados ou com incorporação desativada não tocam em lado nenhum fora do YouTube.

**O construtor de páginas falha ao extrair.** Quase sempre é o Chromium em falta — repita o passo 4. Em servidores pequenos pode ser falta de memória: 2 GB é o mínimo e ele abre um navegador real.

**O assistente de IA responde com erro de saldo.** A chave da Anthropic não tem crédito de API. Uma subscrição Pro ou Max não dá crédito de API; é comprado à parte.

**Mudou o `.env` e nada mudou.** Reconstrua e reinicie: `bun run build && pm2 restart smartool`.

---

## Desenvolvimento local

```bash
bun install && bun run dev
```

Para trabalhar sem tocar na base de dados de produção, suba o Supabase local com `supabase start` e crie um `.env.local` a apontar para as portas locais. O Vite dá prioridade ao `.env.local` sobre o `.env`, e o `.gitignore` ignora-o.

---

## Licença

Projeto privado. Todos os direitos reservados.
