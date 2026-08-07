# Static app container: builds the Vite app, serves dist/ with server/static-server.mjs.
# No backend logic here — this is the same client-only app you can also just
# `npm run build` and host anywhere that serves static files.

FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app/dist ./dist
COPY --from=build /app/server/static-server.mjs ./server/static-server.mjs
EXPOSE 4173
CMD ["node", "server/static-server.mjs"]
