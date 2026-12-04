# syntax=docker/dockerfile:1
FROM node:22-alpine AS build

RUN corepack enable

WORKDIR /app

COPY . .
RUN pnpm install --no-frozen-lockfile && pnpm --filter @spirulina/storefront build

FROM nginx:1.27-alpine

COPY infra/nginx/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/apps/storefront/dist /usr/share/nginx/html

EXPOSE 80
