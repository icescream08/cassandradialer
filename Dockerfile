# syntax=docker/dockerfile:1
#
# Cassandra — single-container build.
#
# Stage 1: build the client (Vite -> static files)
# Stage 2: build the server (tsc -> dist)
# Stage 3: slim runtime with production deps only
#

# ─── Stage 1: Build client ────────────────────────────────────────────
FROM node:20-alpine AS client-build
WORKDIR /app/client
COPY client/package.json client/package-lock.json* ./
RUN npm install --no-audit --no-fund
COPY client/ ./
RUN npm run build


# ─── Stage 2: Build server ────────────────────────────────────────────
FROM node:20-alpine AS server-build
WORKDIR /app/server
COPY server/package.json server/package-lock.json* ./
RUN npm install --no-audit --no-fund
COPY server/ ./
RUN npm run build


# ─── Stage 3: Runtime ─────────────────────────────────────────────────
FROM node:20-alpine AS runtime
ENV NODE_ENV=production
WORKDIR /app

# Install server production deps only
COPY server/package.json server/package-lock.json* ./server/
WORKDIR /app/server
RUN npm install --production --no-audit --no-fund

# Copy server build output
COPY --from=server-build /app/server/dist ./dist

# Copy built client into /app/client-dist (server/app.ts resolves ../../client-dist)
WORKDIR /app
COPY --from=client-build /app/client/dist ./client-dist

# Data directory for SQLite (will be mounted as Fly volume)
RUN mkdir -p /data
ENV DATABASE_URL=/data/cassandra.db
ENV PORT=3001

EXPOSE 3001

WORKDIR /app/server
CMD ["node", "dist/index.js"]
