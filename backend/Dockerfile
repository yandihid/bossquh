FROM node:22.23.4-alpine AS builder
RUN apk upgrade --no-cache brotli-libs ca-certificates
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY tsconfig.json ./
COPY src ./src
RUN npm run build
RUN npm prune --production

FROM node:22.23.4-alpine AS runner
RUN apk upgrade --no-cache brotli-libs ca-certificates
WORKDIR /app
ENV NODE_ENV=production
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/package.json ./package.json
USER node
EXPOSE 8080
CMD ["node", "dist/index.js"]
