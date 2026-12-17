# --- Stage 1: Prune monorepo untuk api, worker & @crunchygreen/realtime ---
FROM node:22-alpine AS pruner
RUN apk add --no-cache libc6-compat
RUN corepack enable && corepack prepare pnpm@latest --activate
WORKDIR /app

COPY . .
RUN npx turbo prune api worker @crunchygreen/realtime --docker

# --- Stage 2: Install dependencies & build ---
FROM node:22-alpine AS builder
RUN apk add --no-cache libc6-compat openssl
RUN corepack enable && corepack prepare pnpm@latest --activate
WORKDIR /app

COPY --from=pruner /app/out/json/ .
COPY --from=pruner /app/out/pnpm-lock.yaml ./pnpm-lock.yaml
RUN pnpm install --frozen-lockfile

COPY --from=pruner /app/out/full/ .

# Dummy URL khusus tahap build agar prisma generate lolos di dalam Turbo
RUN DATABASE_URL="postgresql://dummy:dummy@localhost:5432/dummy" \
    DIRECT_URL="postgresql://dummy:dummy@localhost:5432/dummy" \
    pnpm turbo run build --filter=api --filter=worker --filter=@crunchygreen/realtime --env-mode=loose

# --- Stage 3: Production Runner ---
FROM node:22-alpine AS runner
RUN apk add --no-cache libc6-compat openssl
RUN corepack enable && corepack prepare pnpm@latest --activate
RUN npm install -g tsx
WORKDIR /app

ENV NODE_ENV=production

COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/pnpm-workspace.yaml ./pnpm-workspace.yaml
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/packages ./packages
COPY --from=builder /app/apps/api ./apps/api
COPY --from=builder /app/apps/worker ./apps/worker
COPY --from=builder /app/apps/realtime ./apps/realtime

EXPOSE 5002 1883 8888

CMD ["tsx", "apps/api/src/app.ts"]