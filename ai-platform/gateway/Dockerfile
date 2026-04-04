# ── Stage 1: deps ────────────────────────────────────────────────────────────
FROM node:20-alpine AS deps
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev

# ── Stage 2: dev ─────────────────────────────────────────────────────────────
FROM node:20-alpine AS dev
WORKDIR /app
COPY package*.json ./
# Install all deps (including devDependencies) for local development
RUN npm ci
COPY . .
EXPOSE 3000
CMD ["node", "--watch", "src/server.js"]

# ── Stage 3: production ───────────────────────────────────────────────────────
FROM node:20-alpine AS production
WORKDIR /app
# Copy only production node_modules from deps stage
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# Drop to non-root user for security
RUN addgroup -S appgroup && adduser -S appuser -G appgroup
USER appuser
EXPOSE 3000
CMD ["node", "src/server.js"]
