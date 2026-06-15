# ─── Stage 1: Build React with Vite ──────────────────────────────────────────
FROM node:20-alpine AS builder

WORKDIR /app

# Install deps first (cached layer)
COPY package.json package-lock.json ./
RUN npm ci --silent

# Copy source and build
COPY . .
RUN npm run build
# Result: /app/dist/


# ─── Stage 2: Serve with Nginx ────────────────────────────────────────────────
FROM nginx:1.27-alpine

# Remove default nginx config
RUN rm /etc/nginx/conf.d/default.conf

# Copy our custom nginx config
COPY nginx.conf /etc/nginx/conf.d/clinix.conf

# Copy Vite build output to nginx web root
COPY --from=builder /app/dist /usr/share/nginx/html

# Nginx listens on 80 (mapped to host port 80 in docker-compose)
EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
