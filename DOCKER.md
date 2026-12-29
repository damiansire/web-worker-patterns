# Docker Guide for Web Worker Patterns

This guide explains in detail how to use Docker to run this project.

> **🌐 This guide is also available in other languages:**
> [Español](docs/DOCKER.es.md) | [Português](docs/DOCKER.pt.md)

> **Today the image does not build**, so the app does not start with these commands. The
> `Dockerfile` runs `npm ci` before it copies `scripts/` and `packages/`, and the install needs both;
> and its Node 20 is older than the one Angular 22 asks for. Until that is fixed, run the app with
> `npm run dev` (see [Quick Start](README.md#quick-start)).

## Table of Contents

- [Why Docker?](#why-docker)
- [Installing Docker](#installing-docker)
- [Quick Usage](#quick-usage)
- [Troubleshooting](#troubleshooting)
- [Useful Commands](#useful-commands)
- [Project Architecture](#project-architecture)
- [Configuration Files](#configuration-files)
- [Tips and Best Practices](#tips-and-best-practices)
- [FAQ](#faq)
- [Need Help?](#need-help)

## Why Docker?

Docker provides:

- **Zero configuration**: No need to install Node.js or any web server
- **Portability**: Works the same on macOS, Windows, and Linux
- **Isolation**: Does not interfere with other services on your system
- **Reproducibility**: Everyone uses exactly the same environment
- **Production-like**: Serves the built Angular app (multi-stage build); no Node required on the host

## Installing Docker

### macOS

1. Download Docker Desktop: https://www.docker.com/products/docker-desktop
2. Open the downloaded `.dmg` file
3. Drag Docker to your Applications folder
4. Open Docker from Applications
5. Wait for the Docker icon to appear in the menu bar

### Windows

1. Download Docker Desktop: https://www.docker.com/products/docker-desktop
2. Run the installer
3. Follow the instructions (may require a restart)
4. Open Docker Desktop from the Start menu
5. Wait for the Docker icon to appear in the system tray

**Note for Windows**: Docker Desktop uses WSL 2 (Windows Subsystem for Linux) by default; it also works with Hyper-V.

### Linux (Ubuntu/Debian)

Follow Docker's own steps for [Ubuntu](https://docs.docker.com/engine/install/ubuntu/) or [Debian](https://docs.docker.com/engine/install/debian/); they include Compose. Check it with `docker compose version`.

## Quick Usage

Docker builds the Angular app and serves it with nginx (no Node.js on the host). After code changes, rebuild the image.

Run these from the folder of the repo (to clone it, see [Quick Start](README.md#quick-start)):

```bash
# 1. Verify Docker is running
docker ps

# 2. Build and start
docker compose up -d --build

# 3. Open in the browser
# http://localhost:9000
```

For local development with hot-reload, use `npm start` or the project scripts in `scripts/start/` (see README).

## Troubleshooting

### "Cannot connect to the Docker daemon"

**Problem**: Docker is not running.

**Solution**:

**macOS:**

```bash
open -a Docker
# Wait 10-30 seconds
docker ps
```

**Windows:**

- Search for "Docker Desktop" in the Start menu
- Click to launch it
- Wait for the icon to appear in the system tray

**Linux:**

```bash
sudo systemctl start docker
```

### "Port is already allocated"

**Problem**: The port is being used by another container or service.

**Solution 1** - Stop the container that has it:

```bash
# Which container has the port
docker ps --filter publish=9000

# Stop it by its name, and try again
docker stop <name>
docker compose up -d
```

**Solution 2** - See what's using the port:

```bash
# macOS/Linux
lsof -i :9000

# Windows (PowerShell)
Get-Process -Id (Get-NetTCPConnection -LocalPort 9000).OwningProcess
```

**Solution 3** - Change the port in `docker-compose.yml`:

```yaml
ports:
  - "8080:80" # Use port 8080
  # or any other available port
```

Then restart:

```bash
docker compose down
docker compose up -d
```

### "Error response from daemon: Conflict"

**Problem**: A container with the same name already exists.

**Solution**:

```bash
# It was created from another folder, or by hand: remove it by name
docker rm -f web-worker-patterns

# Recreate
docker compose up -d
```

### Changes are not reflected in the browser

**Solution**:

```bash
# 1. Clear browser cache (Ctrl+Shift+R or Cmd+Shift+R)

# 2. Or rebuild the container (there is no hot-reload in Docker, see Tips below)
docker compose up -d --build
```

### Permission denied on Linux

**Problem**: `permission denied while trying to connect to the Docker daemon socket`

**Solution**:

```bash
# Add your user to the docker group
sudo usermod -aG docker $USER

# Log out and log back in
# Or run:
newgrp docker

# Verify
docker ps
```

## Useful Commands

### View container status

```bash
# List active containers
docker ps

# View all containers (including stopped)
docker ps -a

# View logs in real time
docker compose logs -f

# View logs for a specific service
docker compose logs -f web-worker-patterns
```

### Container management

```bash
# Start
docker compose up -d

# Stop
docker compose down

# Restart
docker compose restart

# Rebuild (after Dockerfile or code changes)
docker compose up -d --build

# Stop without removing
docker compose stop

# Start again
docker compose start
```

### View information

```bash
# View resource statistics
docker stats

# Inspect the container
docker inspect web-worker-patterns

# View health status
docker ps --format "table {{.Names}}\t{{.Status}}"
```

### Access the container

```bash
# Open a shell inside the container
docker exec -it web-worker-patterns sh

# View files inside the container
docker exec web-worker-patterns ls -la /usr/share/nginx/html

# View nginx configuration
docker exec web-worker-patterns cat /etc/nginx/conf.d/default.conf
```

### Cleanup

```bash
# Remove the container and the image built for it
docker compose down --rmi local

# Clean the unnamed images that earlier builds leave
docker image prune

# Clean everything (containers, networks, images, volumes)
# Careful: it cleans the whole machine, not just this project
docker system prune -a --volumes
```

## Project Architecture

```
┌──────────────────┐
│   Browser        │  http://localhost:9000
│  (Your machine)  │
└────────┬─────────┘
         │
         ▼
┌──────────────────┐
│   Docker Host    │  Port 9000 → 80
│  (Your machine)  │
└────────┬─────────┘
         │
         ▼
┌──────────────────┐
│   Container      │  Nginx Alpine
│   web-worker-    │  - Serves built Angular app
│   patterns       │  - SPA routing (try_files)
└────────┬─────────┘
         │
         ▼
┌──────────────────┐
│  Built app       │  From image (dist/ in build stage)
│  /usr/share/     │  Rebuild with --build after changes
│  nginx/html/     │
└──────────────────┘
```

## Configuration Files

### `Dockerfile`

Multi-stage build:

- **Stage 1 (build)**: Node runs `npm ci` and `npm run build` to produce the Angular app in `dist/` (today it fails here: see the note at the top)
- **Stage 2 (serve)**: nginx:alpine serves only the built static files from `dist/web-worker-patterns/browser/`
- Nginx is configured for SPA routing (`try_files` to `index.html`)

### `docker-compose.yml`

Defines the service:

- Ports (9000:80 by default; change if needed). Other devices on your network can open it too; `127.0.0.1:9000:80` keeps it on this machine.
- No volume: the image contains the built app; run `docker compose up -d --build` after code changes
- Healthcheck, container name and restart policy (`unless-stopped`: the container comes back when Docker starts, until you stop it)

### `nginx.conf`

Server config inside the image: SPA routing, browser cache for JavaScript and CSS, and the [security headers](#security-headers).

### `.dockerignore`

Files that are NOT copied to the container:

- .git
- node_modules
- `scripts/start/` (the launcher of the local dev server)

## Tips and Best Practices

### Development

- **No hot-reload in Docker**: The image serves a built snapshot. For live reload, use `npm start` or the scripts in `scripts/start/` on the host.
- **Rebuild after changes**: `docker compose up -d --build`
- **Check the logs**: `docker compose logs -f` is your friend

### Production

For production, consider:

- Using a more robust image (nginx:stable)
- Configuring SSL/TLS
- Optimizing cache
- Adding gzip compression

### Performance

The container uses:

- Nginx Alpine
- Browser cache for JavaScript and CSS (`Cache-Control` in `nginx.conf`)

### Security headers

The nginx config (`nginx.conf`) sends these headers. The `.js` and `.css` files only carry the first two and `nosniff`:

- `Cross-Origin-Opener-Policy: same-origin` + `Cross-Origin-Embedder-Policy: require-corp`: these make the document **cross-origin isolated** (`crossOriginIsolated === true`), which is the real prerequisite for `SharedArrayBuffer` / `Atomics`. The shared-memory demo (example 12) only takes the real path when this is true; otherwise it falls back to the simulated backend.
- `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`
- A restrictive `Content-Security-Policy` (`default-src 'self'`, `worker-src 'self' blob:`, `object-src 'none'`, `frame-ancestors 'none'`)

You can verify them on a running container with `curl -I http://localhost:9000` (in Windows PowerShell, `curl.exe -I http://localhost:9000`).

## FAQ

### Do I need to know Docker to use this?

Not much: once the image builds (see the note at the top), the two commands in
[Quick Usage](#quick-usage) (`docker compose up -d --build`, then open `http://localhost:9000`) are
all you need. There is no separate script that starts Docker for you; `scripts/start/` starts the
local dev server (`npm start`), not the container.

### Can I change the port?

Yes. Edit `docker-compose.yml` and change `"9000:80"` to `"YOUR_PORT:80"`, then run `docker compose up -d`.

### Are changes saved after stopping the container?

Yes, your source files stay on your machine. The container serves a copy made when the image was built: to see a change, run `docker compose up -d --build`.

### How much space does it take?

Almost all of it is the base image (`nginx:alpine`); the built app is small. `docker image ls` shows the size, and `docker stats` how much memory the container uses.

### Can I use Docker Desktop UI?

Yes. You can manage everything from the Docker Desktop graphical interface.

---

## Need Help?

If you have problems:

1. Check this troubleshooting guide
2. Run `docker compose logs -f` to see errors
3. Verify Docker is running: `docker ps`
4. Try rebuilding: `docker compose up -d --build`

---

Made with love for the developer community.
