FROM node:22-bookworm

WORKDIR /app
ENV PLAYWRIGHT_BROWSERS_PATH=/ms-playwright

COPY package*.json ./
RUN npm ci

COPY Auto-ilogbook/ilogbook-auto/package*.json ./Auto-ilogbook/ilogbook-auto/
RUN npm --prefix Auto-ilogbook/ilogbook-auto ci --omit=dev
RUN Auto-ilogbook/ilogbook-auto/node_modules/.bin/playwright install --with-deps chromium

COPY . .
RUN npm run build && npm prune --omit=dev && mkdir -p Auto-ilogbook/ilogbook-auto/output \
  && chown -R node:node /app /ms-playwright

ENV NODE_ENV=production \
    ENABLE_ILOGBOOK_AUTOMATION=true \
    HEADLESS=true \
    PORT=10000 \
    ILOGBOOK_PORT=3011

EXPOSE 10000
USER node
CMD ["npm", "start"]
