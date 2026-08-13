# ── Nanban all-in-one image: builds the web app, serves app + API from one port ──
# Build:  docker build -t nanban .
# Run:    docker run -p 8081:8081 nanban      → open http://localhost:8081
# Optional server-side LLM: docker run -p 8081:8081 -e LLM_KEY=... -e LLM_BASE_URL=... -e LLM_MODEL=... nanban

# ── Stage 1: build the frontend ──
FROM node:20-slim AS webbuild
WORKDIR /app
COPY package.json ./
COPY web/package.json web/
RUN npm install --no-audit --no-fund && npm --prefix web install --no-audit --no-fund
COPY web ./web
RUN npm --prefix web run build

# ── Stage 2: runtime (server + built app) ──
FROM node:20-slim
WORKDIR /app
ENV NODE_ENV=production
COPY package.json ./
RUN npm install --omit=dev --no-audit --no-fund
COPY server.js ./
COPY shared ./shared
COPY --from=webbuild /app/web/dist ./web/dist
ENV PORT=8081
EXPOSE 8081
CMD ["node", "server.js"]
