# Obraz pollera: Node 24 (TypeScript bez kompilacji), tylko zależności produkcyjne,
# bez skryptów instalacyjnych pakietów, proces jako zwykły użytkownik.
FROM node:24-bookworm-slim@sha256:873f586f3794f52281bd039bf02c048a0be08fde619338f9941bad1eb6b34530
ENV NODE_ENV=production
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts --no-audit --no-fund && npm cache clean --force
COPY src ./src
USER node
CMD ["node", "--max-old-space-size=64", "src/main.ts"]
