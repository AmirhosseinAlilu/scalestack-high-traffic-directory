# ScaleStack High-Traffic Directory & Content Platform (REST API Backend)
### Production-Grade High-Traffic Engineering Blog, Resource Directory & Live Telemetry API

[![PHP Version](https://img.shields.io/badge/PHP-8.4.27-777BB4?style=flat-square&logo=php&logoColor=white)](https://php.net)
[![Laravel Framework](https://img.shields.io/badge/Laravel-12-FF2D20?style=flat-square&logo=laravel&logoColor=white)](https://laravel.com)
[![Docker Ready](https://img.shields.io/badge/Docker-Ready%20(Compose)-2496ED?style=flat-square&logo=docker&logoColor=white)](docker-compose.yml)
[![Auth & RBAC](https://img.shields.io/badge/Auth-Sanctum%20RBAC-indigo?style=flat-square&logo=auth0&logoColor=white)](https://laravel.com/docs/sanctum)
[![Architecture](https://img.shields.io/badge/Architecture-Filter%20Pipeline%20%26%20Service%20Layer-blue?style=flat-square)](https://github.com/AmirhosseinAlilu/scalestack-high-traffic-directory)
[![License](https://img.shields.io/badge/License-MIT-blue.svg?style=flat-square)](../LICENSE)

---

## Overview

**ScaleStack Backend** is a high-performance, security-hardened Laravel REST API designed for high-traffic engineering content platforms and technical job/tool directories. It powers the ScaleStack React frontend and provides a **Live Performance, Redis Cache & SQL N+1 Telemetry Inspector HUD** contract out of the box.

Every source file uses strict PHP 8.4 typing (`declare(strict_types=1);`), backed Enums, a composable query filter pipeline (`app/Filters/`), centralized deterministic cache key tracking (`CacheRegistryService`), reactive model observer invalidation, encrypted offsite backup commands, and real-time query telemetry (`PerformanceTelemetryService`).

---

## Architecture & Core Patterns

- **Runtime:** PHP 8.4+ with Laravel 12 API-first structure.
- **Query Filter Pipeline Pattern:** `app/Filters/PostFilter.php` handles keyword search, type filtering, category hierarchy filtering, tag intersection, date windows, and sorting cleanly.
- **Dedicated Service Layer:**
  - `app/Services/CacheRegistryService.php`: Tracks deterministic feed cache keys for atomic invalidation without wildcard `KEYS` scans.
  - `app/Services/PerformanceTelemetryService.php`: Captures live DB query counts, SQL statements, execution timing, eager loading flags, and cache hit/miss states.
  - `app/Services/SecureFileUploadService.php`: Enforces magic-byte inspection (`finfo`), SVG blocking, extension allowlists, and randomized filenames outside web-executable paths.
- **Reactive Cache Invalidation:** `app/Observers/PostObserver.php`, `CategoryObserver.php`, and `SettingObserver.php` automatically invalidate affected cache pools on writes/deletes.
- **Cursor-Based Seek Pagination:** Uses `cursorPaginate` to eliminate deep-offset full table scans (`OFFSET N`) under high-volume workloads.
- **Unified API Envelope & OWASP Hardening:** `app/Http/Responses/ApiResponse.php`, CSP/HSTS/Frame security headers middleware, Sanctum token expiration & RBAC policies (`PostPolicy`), strict rate limiting, HTML sanitization (`symfony/html-sanitizer`), and structured security logging.

---

## Live Telemetry HUD Contract

Every response is wrapped in a standardized JSON envelope containing `meta.telemetry` for real-time inspection in the frontend Performance HUD:

```json
{
  "status": "success",
  "message": "Posts retrieved successfully",
  "data": [ ... ],
  "meta": {
    "pagination": {
      "per_page": 15,
      "next_cursor": "eyJpZCI6MTMsIl9wb2ludHNUb05leHRJdGVtcyI6dHJ1ZX0",
      "prev_cursor": null,
      "has_more": true
    },
    "telemetry": {
      "cache_status": "HIT",
      "cache_key": "posts:feed:9a4cb3e0e719543e120892f3427ab75f",
      "ttl_remaining_seconds": 894,
      "execution_time_ms": 1.42,
      "queries_count": 0,
      "eager_loading_active": true,
      "pagination_mode": "cursor",
      "sql_log": []
    }
  }
}
```

### Telemetry Fields

| Field | Type | Description |
|---|---|---|
| `cache_status` | `string` | `HIT` (served with 0 DB queries), `MISS` (queried & cached), or `BYPASSED` (explicit cache bypass). |
| `cache_key` | `string` | Deterministic SHA/MD5 hash derived from normalized sorted query parameters. |
| `ttl_remaining_seconds` | `int` | Remaining TTL in seconds before cache expiration. |
| `execution_time_ms` | `float` | Total request-to-response backend latency in milliseconds. |
| `queries_count` | `int` | Exact SQL query count executed during the request lifecycle. |
| `eager_loading_active` | `bool` | Confirms eager loading (`with(['author', 'category', 'tags'])`) prevented N+1 queries. |
| `pagination_mode` | `string` | Active pagination strategy (`cursor` or `none`). |
| `sql_log` | `array` | Executed SQL statements with per-query timing (exposed safely when telemetry debug access is permitted). |

### Live N+1 Query Simulator

To demonstrate real-time N+1 detection in the frontend HUD, pass `?use_cache=0&simulate_n_plus_1=1` to `GET /api/v1/posts`. The backend intentionally disables eager loading so you can observe `eager_loading_active: false` and the linear spike in `queries_count`.

---

## Database Schema & Composite Indexing

Defined in `database/migrations/2026_11_02_170000_create_platform_tables.php`, tables use targeted single-column and composite B-Tree indexes to avoid full table scans:

```sql
CREATE INDEX idx_posts_status_type_published ON posts (status, type, published_at);
CREATE INDEX idx_posts_category_views ON posts (category_id, views_count);
CREATE UNIQUE INDEX uq_post_tag ON post_tag (post_id, tag_id);
CREATE INDEX idx_post_tag_composite ON post_tag (post_id, tag_id);
CREATE UNIQUE INDEX categories_slug_unique ON categories (slug);
CREATE UNIQUE INDEX tags_slug_unique ON tags (slug);
CREATE UNIQUE INDEX posts_slug_unique ON posts (slug);
```

---

## API Endpoints Summary

| Method | Endpoint | Purpose | Caching / Auth |
|---|---|---|---|
| `GET` | `/api/v1/health` | Health check & PHP runtime metadata | Live telemetry |
| `POST` | `/api/v1/auth/register` | Register standard member account | Throttled, Sanctum token |
| `POST` | `/api/v1/auth/login` | Authenticate & issue Sanctum token | Account lockout & security logging |
| `POST` | `/api/v1/auth/logout` | Revoke active access token | Authenticated |
| `POST` | `/api/v1/auth/forgot-password` | Request password reset token/link | Throttled |
| `POST` | `/api/v1/auth/reset-password` | Complete password reset | Throttled |
| `GET` | `/api/v1/posts` | Filtered & cursor-paginated feed | 15-min deterministic cache (`HIT`/`MISS`) |
| `POST` | `/api/v1/posts` | Create post/listing (`budget_usd`, tags) | Authenticated + Observer invalidation |
| `GET` | `/api/v1/posts/{slug}` | Single post details + atomic view increment | Eager-loaded |
| `PUT` | `/api/v1/posts/{id}` | Update post/listing | Policy (`PostPolicy`) + Observer |
| `DELETE` | `/api/v1/posts/{id}` | Delete post/listing | Policy (`PostPolicy`) + Observer |
| `POST` | `/api/v1/uploads` | Verified file upload (`finfo` magic bytes) | Authenticated |
| `GET` | `/api/v1/widgets/sidebar` | Category hierarchy, trending posts & settings | Layered 60m & 15m caches |
| `POST` | `/api/v1/dev/cache/flush` | Flush registered cache pools from HUD | Admin / Dev authorized |

### Query Parameters for `GET /api/v1/posts`
- `q`: Keyword search across `title` and `excerpt`
- `type`: `article` | `listing` | `product`
- `category`: Category slug (e.g., `laravel-ecosystem`)
- `tags`: Comma-separated or array of tag slugs (e.g., `laravel,redis`)
- `date_range`: `24h` | `7d` | `30d` | `all`
- `sort`: `popular` | `latest` | `discussed`
- `cursor`: Opaque pagination cursor
- `use_cache`: `1` (default) or `0` (bypass cache)
- `simulate_n_plus_1`: `1` or `0`

---

## Automated Tests

```bash
php artisan test --compact
```

---

## Docker Deployment

Includes **PHP 8.4-FPM**, **Nginx**, **MySQL 8.0** (least-privilege user initialization), and **Redis 7** (password-protected):

```bash
cp .env.docker.example .env.docker
# Set strong secrets and generate APP_KEY
docker compose --env-file .env.docker up -d --build
docker compose exec app php artisan migrate:fresh --seed
```

---

## Local Quickstart

```bash
composer install
cp .env.example .env
php artisan key:generate
php artisan migrate:fresh --seed
php artisan serve
```

Health check URL: `http://127.0.0.1:8000/api/v1/health`

### Seeded Accounts (Development)
When seeding outside production (`SEED_DEFAULT_PASSWORD` required in production with 12+ characters):
- **Admin:** `admin@scalestack.dev`
- **Staff Engineer:** `sarah.mitchell@scalestack.dev`
- **Automated Backup Command:** `php artisan app:backup-database --disk=s3` (verified checksum + optional restore command `app:restore-database`).

---

## Author
- **Amirhossein Alilu** — Full-Stack Laravel & React Systems Engineer
- License: MIT
