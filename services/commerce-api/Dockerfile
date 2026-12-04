# syntax=docker/dockerfile:1
FROM node:22-alpine

RUN corepack enable

WORKDIR /app

COPY . .
RUN pnpm install --no-frozen-lockfile \
  && pnpm --filter @spirulina/shared build \
  && pnpm --filter @spirulina/commerce-api build \
  && pnpm prune --prod

ENV NODE_ENV=production
EXPOSE 3000

USER node

CMD ["node", "services/commerce-api/dist/server.js"]
