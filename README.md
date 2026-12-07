# ScaleStack — High-Traffic Engineering Directory, Content Hub & Live Performance Telemetry

[![Full-Stack CI](https://github.com/AmirhosseinAlilu/scalestack-high-traffic-directory/actions/workflows/ci.yml/badge.svg)](https://github.com/AmirhosseinAlilu/scalestack-high-traffic-directory/actions/workflows/ci.yml)
[![React](https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=000)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-Strict-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind%20CSS-v4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com)
[![PHP](https://img.shields.io/badge/PHP-8.4-777BB4?style=flat-square&logo=php&logoColor=white)](https://php.net)
[![Laravel](https://img.shields.io/badge/Laravel-13%20REST%20API-FF2D20?style=flat-square&logo=laravel&logoColor=white)](https://laravel.com)
[![Docker Ready](https://img.shields.io/badge/Docker-Nginx%20%2B%20MySQL%20%2B%20Redis-2496ED?style=flat-square&logo=docker&logoColor=white)](high-traffic-directory-backend/docker-compose.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg?style=flat-square)](LICENSE)

A full-stack portfolio monorepo demonstrating **high-traffic web architecture**, **multi-faceted search & cursor pagination**, **deterministic Redis cache orchestration**, **Eloquent ORM N+1 detection**, and **OWASP-aligned API security hardening**.

Built with a **React 19 + TypeScript + Tailwind v4** frontend (`./src`) backed by a strict-typed **PHP 8.4 + Laravel 13** REST API (`./high-traffic-directory-backend`)—with automatic offline simulation fallback so the frontend remains interactive standalone or connected to the live backend.

---

## Business Value

- **Scale Feeds Without Database Meltdowns:** Cursor-based seek pagination (`O(1)`) and observer-driven Redis cache invalidation keep directory and feed response times predictable as datasets grow.
- **Prevent Hidden N+1 Bottlenecks:** Built-in telemetry compares eager vs lazy queries in real time so performance regressions are caught before production.
- **Production Security & Safe Uploads:** Magic-byte file validation, HTML sanitization, RBAC policies, and least-privilege Docker MySQL setup harden user-generated content.

---

## Screenshots

| Live Cache & SQL Telemetry HUD | High-Traffic Directory & Filters |
| :---: | :---: |
| ![Directory & Telemetry HUD](docs/screenshots/directory-hud.png) | ![Multi-Faceted Feed & Cursor Pagination](docs/screenshots/directory-feed.png) |

---

## Core Engineering Highlights

### 1. Live Performance, Cache & SQL N+1 Telemetry HUD
- Toggleable developer HUD embedded cleanly above the workspace (`src/components/PerformanceHud.tsx`).
- Displays live **Cache HIT / MISS / BYPASS** state, backend execution timing (ms), executed SQL query count, active Redis cache keys, and live TTL countdown.
- **Interactive N+1 Simulator:** Switch between Eager Loading (`with(['author', 'category', 'tags'])`, 2 SQL queries) and simulated Lazy Loading (`simulate_n_plus_1=1`, 26 queries) while inspecting exact SQL statements and `response.data.meta` payloads live in the browser.

### 2. Multi-Layer Redis Caching & Reactive Observer Invalidation
- **Deterministic Key Registry (`CacheRegistryService`):** Normalizes query filter parameters into canonical keys tracked without dangerous global wildcard `KEYS` scans.
- **Observer-Driven Eviction (`PostObserver`, `CategoryObserver`, `SettingObserver`):** Publishing, updating, or deleting entries automatically invalidates feed, category tree, and trending caches while maintaining atomic `posts_count` counters.
- **Protected Admin Flush:** Cache flush triggers (`POST /api/v1/dev/cache/flush`) require an authenticated admin Sanctum token.

### 3. Million-Row Scale Pagination & Query Pipeline
- **Cursor-Based Seek Method (`cursorPaginate`):** Eliminates `O(N)` deep-offset table scans (`LIMIT N OFFSET M`) in favor of `O(1)` B-Tree index seeks, plus interactive comparison against traditional Offset pagination.
- **Composite Indexing:** Migration-level composite indexes across `(status, type, published_at)`, `(category_id, views_count)`, and pivot `post_tag (post_id, tag_id)`.
- **Debounced Multi-Faceted Engine (`FilterEngineBar`):** 300ms debounced keyword search combined with content type, domain categories, multi-select tags, timeframe, sorting, and live API endpoint preview/copy.

### 4. OWASP-Aligned Security Hardening
- **Authentication & Access Control:** Laravel Sanctum Bearer token expiration, password reset flow with session revocation, account lockout throttling, and `PostPolicy` authorization (preventing horizontal IDOR / unauthorized edits & admin mass-assignment).
- **Input Sanitization & Upload Defense:** Rich-text HTML sanitization via `symfony/html-sanitizer`, SQL LIKE wildcard escaping, magic-byte MIME verification (`finfo`), SVG script blocking, and randomized non-public upload filenames.
- **Transport & Database Security:** Security headers middleware (`CSP`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`), least-privilege MySQL Docker user initialization, and automated checksum-verified database backups (`app:backup-database` / `app:restore-database`).

---

## Repository Structure

```text
scalestack-high-traffic-directory/
├── src/                               # React 19 + TypeScript Frontend
│   ├── components/                    # Header, FilterEngineBar, PerformanceHud, Modals, Cards
│   ├── data/                          # Seeded international fallback dataset (ScaleStack)
│   ├── services/                      # Axios API client, param serializers, mappers & unit tests
│   ├── types/                         # Shared TypeScript interfaces
│   └── utils/                         # Filter/pagination/telemetry engine & unit tests
├── public/                            # Static brand assets (favicon.svg)
├── high-traffic-directory-backend/    # Strict PHP 8.4 + Laravel 13 REST API
│   ├── app/
│   │   ├── Console/Commands/          # Automated DB backup & restore commands
│   │   ├── Enums/                     # Backed PHP 8.4 filter, status & type enums
│   │   ├── Filters/                   # Composable PostFilter query pipeline
│   │   ├── Http/                      # Controllers, FormRequests, API Resources, Security Middleware
│   │   ├── Observers/                 # Reactive cache invalidation observers
│   │   ├── Policies/                  # RBAC authorization policies
│   │   └── Services/                  # CacheRegistryService, PerformanceTelemetryService, SecureFileUploadService
│   ├── database/                      # Composite-indexed migrations & English portfolio seeders
│   ├── docker/                        # Nginx config & least-privilege MySQL init SQL
│   ├── routes/                        # Versioned /api/v1 endpoints & throttling rules
│   ├── tests/Feature/                 # Comprehensive feature, security & N+1 regression suite
│   ├── docker-compose.yml             # PHP 8.4-FPM, Nginx, MySQL 8.0 & Redis 7 stack
│   └── README.md                      # Detailed backend API & telemetry contract docs
├── index.html
├── package.json
└── vite.config.ts                     # Vite dev server with /api proxy to Laravel backend
```

---

## Quick Start

### Option A: Full-Stack Local Development (Frontend + Laravel API)

**1. Start the Laravel API Backend**
```bash
cd high-traffic-directory-backend
composer install
cp .env.example .env
php artisan key:generate
php artisan migrate:fresh --seed
php artisan serve
# API available at http://127.0.0.1:8000/api/v1/health
```

**2. Start the React Frontend**
```bash
# In repository root
npm install
cp .env.example .env.local
npm run dev
# App available at http://localhost:3000 (auto-proxies /api to 127.0.0.1:8000)
```

> **Standalone Demo Mode:** If the backend is offline, the frontend seamlessly falls back to local deterministic filtering and telemetry simulation so every HUD feature works immediately.

### Option B: Docker Backend Stack (PHP 8.4 + Nginx + MySQL 8.0 + Redis 7)
```bash
cd high-traffic-directory-backend
cp .env.docker.example .env.docker
# Fill strong credentials & APP_KEY inside .env.docker
docker compose --env-file .env.docker up -d --build
docker compose exec app php artisan migrate:fresh --seed
```

---

## Verification & Testing

### Frontend Checks
```bash
npm run lint     # TypeScript type-checking (tsc --noEmit)
npm test         # Node test runner covering API client & engine utilities
npm run build    # Production Vite bundle check
```

### Backend Checks
```bash
cd high-traffic-directory-backend
php artisan test --compact
composer audit --no-interaction
```

---

## Demo Credentials (Local Development Seed)

When seeding in local/dev environments (`SEED_DEFAULT_PASSWORD` env variable controls custom seed passwords; strong 12+ char passwords are enforced in production):
- **Admin:** `admin@scalestack.dev`
- **Staff Author:** `sarah.mitchell@scalestack.dev`

---

## Author

**Amirhossein Alilu** — Full-Stack Laravel & React Systems Engineer  
GitHub: [@AmirhosseinAlilu](https://github.com/AmirhosseinAlilu)

Licensed under the [MIT License](LICENSE).
