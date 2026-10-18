# Production image for the SkillUp web app (Next.js standalone output).
# Build:  docker build -t skillup-web .
# Run:    docker compose --profile app up --build   (after `pnpm db:migrate` against the same database)

FROM node:24-alpine AS base
RUN npm install -g pnpm@10.34.7
WORKDIR /repo

FROM base AS build
COPY . .
RUN pnpm install --frozen-lockfile
RUN pnpm --filter @skillup/web build

FROM node:24-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production \
    PORT=3000 \
    HOSTNAME=0.0.0.0 \
    CONTENT_DIR=/app/content
COPY --from=build --chown=node:node /repo/apps/web/.next/standalone ./
COPY --from=build --chown=node:node /repo/apps/web/.next/static ./apps/web/.next/static
COPY --from=build --chown=node:node /repo/apps/web/public ./apps/web/public
COPY --from=build --chown=node:node /repo/content ./content
USER node
EXPOSE 3000
CMD ["node", "apps/web/server.js"]
