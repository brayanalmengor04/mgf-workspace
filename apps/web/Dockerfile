FROM node:22-bookworm-slim AS build
WORKDIR /repo

COPY apps/web/package.json apps/web/package-lock.json ./apps/web/
RUN cd apps/web && npm ci

COPY types ./types
COPY apps/web ./apps/web

WORKDIR /repo/apps/web
ENV PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=0
RUN npx playwright install chromium
RUN npm run build

FROM node:22-bookworm-slim AS run
WORKDIR /app
ENV NODE_ENV=production
ENV HOST=0.0.0.0
ENV PORT=4321

COPY --from=build /repo/apps/web/package.json /repo/apps/web/package-lock.json ./
RUN npm ci --omit=dev
COPY --from=build /repo/apps/web/dist ./dist
COPY --from=build /root/.cache/ms-playwright /root/.cache/ms-playwright
RUN npx playwright install chromium

EXPOSE 4321
CMD ["node", "./dist/server/entry.mjs"]