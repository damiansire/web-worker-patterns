# Stage 1: Build the Angular app
FROM node:20-alpine AS build

WORKDIR /app

# Copy package files and install dependencies
COPY package.json package-lock.json* ./
RUN npm ci

# Copy source and build for production
COPY . .
RUN npm run build

# Stage 2: Serve with nginx
FROM nginx:alpine

# Copy built app from previous stage (Angular outputs to dist/web-worker-patterns/browser)
COPY --from=build /app/dist/web-worker-patterns/browser /usr/share/nginx/html

# SPA: serve index.html for all routes.
# COOP/COEP leave the document cross-origin isolated from the first load, which SharedArrayBuffer
# needs (example 12). Without them the app falls back to public/coi-serviceworker.js, which has to
# reload the page. The rest is basic hardening: nosniff, anti-clickjacking, referrer and a CSP.
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
