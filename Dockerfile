# Multi-stage, non-root. Runs the Streamable HTTP entry (remote clients).
# better-sqlite3 is a native module, so the runtime stage needs its build prerequisites.
FROM node:22-slim AS build
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ && rm -rf /var/lib/apt/lists/*
COPY package*.json tsconfig.json ./
RUN npm ci
COPY src ./src
RUN npm run build

FROM node:22-slim
WORKDIR /app
ENV NODE_ENV=production
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ && rm -rf /var/lib/apt/lists/*
COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY --from=build /app/build ./build
# Mount the SQLite file read-only at runtime, e.g. -v $PWD/data.db:/app/data.db:ro
# Secrets (MCP_BEARER_TOKEN) are injected at runtime by the orchestrator — never baked in.
USER node
EXPOSE 8080
CMD ["node", "--enable-source-maps", "build/http.js"]
