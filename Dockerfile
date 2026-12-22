FROM node:24-bookworm-slim AS build
WORKDIR /build
COPY package.json package-lock.json ./
RUN npm ci --include=dev --ignore-scripts --no-audit --no-fund
COPY tsconfig.json ./
COPY src/ ./src/
RUN npm run build && npm prune --omit=dev --ignore-scripts --no-audit --no-fund

FROM node:24-bookworm-slim
WORKDIR /srv/megaman
COPY --from=build /build/node_modules ./node_modules
COPY --from=build /build/dist ./dist
COPY package.json SOUL.md LICENSE ./
COPY deploy/gerdoo/workspace/ ./workspace/
RUN mkdir -p /var/lib/megaman && chown node:node /var/lib/megaman
WORKDIR /srv/megaman/workspace
ENV NODE_ENV=production PORT=8080 MEGAMAN_TRANSPORT=http \
    MEGAMAN_HTTP_DOCS_DIR=/srv/megaman/workspace/docs MEGAMAN_HTTP_DOCS=GUIDE.md \
    MEGAMAN_CODEGRAPH_DB_PATH=/var/lib/megaman/codegraph.sqlite
USER node
EXPOSE 8080
CMD ["node", "../dist/index.js"]
