# Obraz strony: budowa SvelteKit w osobnym etapie, w obrazie końcowym tylko wynik budowy
# i zależności produkcyjne (pg). Bez skryptów instalacyjnych pakietów, proces jako zwykły użytkownik.
FROM node:24-bookworm-slim@sha256:873f586f3794f52281bd039bf02c048a0be08fde619338f9941bad1eb6b34530 AS budowa
# Budowa na wspólnym serwerze: limit pamięci Node, żeby nie zabrać jej grze.
ENV NODE_OPTIONS=--max-old-space-size=384
WORKDIR /app
COPY package.json package-lock.json .npmrc ./
RUN npm ci --ignore-scripts --no-audit --no-fund
COPY vite.config.ts tsconfig.json ./
COPY src ./src
COPY static ./static
RUN npm run build

FROM node:24-bookworm-slim@sha256:873f586f3794f52281bd039bf02c048a0be08fde619338f9941bad1eb6b34530
ENV NODE_ENV=production
WORKDIR /app
COPY package.json package-lock.json .npmrc ./
RUN npm ci --omit=dev --ignore-scripts --no-audit --no-fund && npm cache clean --force
COPY --from=budowa /app/build ./build
USER node
EXPOSE 3000
CMD ["node", "--max-old-space-size=160", "build/index.js"]
