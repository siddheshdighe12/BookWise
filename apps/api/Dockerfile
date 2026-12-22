
FROM node:20-alpine AS base
RUN apk add --no-cache openssl
WORKDIR /app

# Install dependencies
FROM base AS dependencies
COPY package.json package-lock.json ./
COPY packages/shared/package.json ./packages/shared/package.json
COPY apps/api/package.json ./apps/api/package.json
RUN npm ci

# Build shared package and API
FROM base AS builder
COPY package.json package-lock.json ./
COPY --from=dependencies /app/node_modules ./node_modules
COPY packages/shared ./packages/shared
COPY apps/api ./apps/api

RUN npm --workspace=@bookwise/shared run build
RUN npm --workspace=@bookwise/api run prisma:generate
RUN npm --workspace=@bookwise/api run build

# Production runtime
FROM base AS runner
ENV NODE_ENV=production

COPY package.json package-lock.json ./
COPY --from=dependencies /app/node_modules ./node_modules
COPY --from=builder /app/node_modules/.prisma ./node_modules/.prisma

COPY --from=builder /app/packages/shared/package.json ./packages/shared/package.json
COPY --from=builder /app/packages/shared/dist ./packages/shared/dist

COPY --from=builder /app/apps/api/package.json ./apps/api/package.json
COPY --from=builder /app/apps/api/dist ./apps/api/dist
COPY --from=builder /app/apps/api/prisma ./apps/api/prisma

EXPOSE 5000
CMD ["node", "apps/api/dist/index.js"]
