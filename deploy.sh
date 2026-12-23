#!/usr/bin/env bash
# Publica o SmarTool numa VPS com um comando:  ./deploy.sh
#
# Faz o mesmo de cada vez, pela mesma ordem, e pára ao primeiro erro em vez de deixar o
# servidor a meio: traz o código, instala, constrói e só então reinicia. Enquanto constrói, a
# versão antiga continua a servir.
set -euo pipefail

APP="${APP_NAME:-smartool}"
BRANCH="${DEPLOY_BRANCH:-main}"

diz() { printf '\n\033[1;36m==> %s\033[0m\n' "$1"; }

diz "A trazer o $BRANCH"
git fetch --quiet origin "$BRANCH"
git checkout --quiet "$BRANCH"
git reset --hard --quiet "origin/$BRANCH"

diz "Dependências"
if command -v bun >/dev/null 2>&1; then
  bun install --frozen-lockfile
  CONSTRUIR="bun run build"
  ARRANCAR="bun run start"
else
  npm ci
  CONSTRUIR="npm run build"
  ARRANCAR="npm run start"
fi

diz "Verificações"
npx --yes tsc --noEmit

diz "A construir"
$CONSTRUIR

diz "O navegador interno do construtor de páginas"
npx --yes playwright install --with-deps chromium || \
  echo "Aviso: o Chromium não instalou. Tudo funciona menos a extração de páginas."

diz "A arrancar"
if pm2 describe "$APP" >/dev/null 2>&1; then
  pm2 reload "$APP" --update-env
else
  pm2 start "$ARRANCAR" --name "$APP"
  pm2 save
fi

diz "Pronto. $APP está no ar."
pm2 status "$APP"
