FROM node:20-alpine AS base
WORKDIR /app

# Install dependencies using the root npm workspace
FROM base AS dependencies
COPY package.json package-lock.json ./
COPY packages/shared/package.json ./packages/shared/package.json
COPY apps/web/package.json ./apps/web/package.json
RUN npm ci

# Build shared package and Next.js frontend (copy explicit source paths, never .env files)
FROM base AS builder
COPY package.json package-lock.json ./
COPY --from=dependencies /app/node_modules ./node_modules
COPY packages/shared/package.json packages/shared/tsconfig.json ./packages/shared/
COPY packages/shared/src ./packages/shared/src
COPY apps/web/package.json apps/web/next.config.mjs apps/web/tsconfig.json apps/web/tailwind.config.ts apps/web/postcss.config.mjs apps/web/next-env.d.ts ./apps/web/
COPY apps/web/public ./apps/web/public
COPY apps/web/src ./apps/web/src

ARG NEXT_PUBLIC_APP_URL=https://book-wise-umber.vercel.app
ARG NEXT_PUBLIC_API_URL=https://bookwise-2837.onrender.com/api/v1
ARG NEXT_PUBLIC_SOCKET_URL=https://bookwise-2837.onrender.com
ARG NEXT_PUBLIC_ENABLE_ONLINE_PAYMENTS=false
ENV NEXT_PUBLIC_APP_URL=$NEXT_PUBLIC_APP_URL
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL
ENV NEXT_PUBLIC_SOCKET_URL=$NEXT_PUBLIC_SOCKET_URL
ENV NEXT_PUBLIC_ENABLE_ONLINE_PAYMENTS=$NEXT_PUBLIC_ENABLE_ONLINE_PAYMENTS

RUN npm --workspace=@bookwise/shared run build
RUN npm --workspace=@bookwise/web run build

# Production runtime
FROM base AS runner
ENV NODE_ENV=production
ENV PORT=3000

COPY package.json package-lock.json ./
COPY --from=dependencies /app/node_modules ./node_modules
COPY --from=builder /app/packages/shared/package.json ./packages/shared/package.json
COPY --from=builder /app/packages/shared/dist ./packages/shared/dist
COPY --from=builder /app/apps/web/package.json ./apps/web/package.json
COPY --from=builder /app/apps/web/next.config.mjs ./apps/web/next.config.mjs
COPY --from=builder /app/apps/web/public ./apps/web/public
COPY --from=builder /app/apps/web/.next ./apps/web/.next

EXPOSE 3000

CMD ["npm", "--workspace=@bookwise/web", "run", "start"]
