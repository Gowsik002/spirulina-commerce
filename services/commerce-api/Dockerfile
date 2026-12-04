# syntax=docker/dockerfile:1
FROM node:22-alpine

RUN corepack enable

WORKDIR /app

COPY . .
RUN pnpm install --frozen-lockfile \
  && pnpm --filter @spirulina/shared build \
  && pnpm --filter @spirulina/commerce-api build \
  && pnpm prune --prod

ENV NODE_ENV=production \
    MIGRATIONS_DIR=/app/services/commerce-api/drizzle \
    UPLOAD_DIR=/var/lib/spirulina/uploads

# Payment proofs live on a mounted volume, owned by the unprivileged user.
RUN mkdir -p /var/lib/spirulina/uploads && chown -R node:node /var/lib/spirulina

EXPOSE 3000

USER node

# One-off commands (run via `docker compose run --rm api <cmd>`):
#   node services/commerce-api/dist/db/migrate-cli.js   apply migrations
#   node services/commerce-api/dist/db/admin-cli.js     create/reset a staff account
CMD ["node", "services/commerce-api/dist/server.js"]
