<?php

declare(strict_types=1);

namespace Database\Seeders;

use App\Enums\PostStatus;
use App\Enums\PostType;
use App\Models\Category;
use App\Models\Post;
use App\Models\SiteSetting;
use App\Models\Tag;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class DatabaseSeeder extends Seeder
{
    /**
     * Seed the application's database with international engineering data.
     */
    public function run(): void
    {
        // 1. Seed Site Settings
        $settings = [
            ['key' => 'site_title', 'value' => 'ScaleStack | High-Traffic Engineering Directory & Job Board', 'group' => 'general'],
            ['key' => 'site_description', 'value' => 'Deep-dive distributed systems articles, senior engineering opportunities, and performance tooling powered by Redis multi-layer caching.', 'group' => 'general'],
            ['key' => 'default_cache_ttl_seconds', 'value' => '900', 'group' => 'performance'],
            ['key' => 'hud_telemetry_enabled', 'value' => 'true', 'group' => 'telemetry'],
            ['key' => 'contact_email', 'value' => 'support@scalestack.dev', 'group' => 'general'],
            ['key' => 'allowed_origins', 'value' => 'http://localhost:3000,http://localhost:5173', 'group' => 'security'],
        ];

        foreach ($settings as $setting) {
            SiteSetting::updateOrCreate(['key' => $setting['key']], $setting);
        }

        // 2. Seed Users (Reject weak default passwords in production)
        $seedPassword = env('SEED_DEFAULT_PASSWORD');
        if (app()->environment('production') && (! is_string($seedPassword) || strlen($seedPassword) < 12)) {
            throw new \RuntimeException('SEED_DEFAULT_PASSWORD (min 12 chars) must be set when running DatabaseSeeder in production.');
        }

        $plainPassword = is_string($seedPassword) && $seedPassword !== ''
            ? $seedPassword
            : 'DevOnly!ScaleStack#2026';

        $admin = User::firstOrCreate(
            ['email' => 'admin@scalestack.dev'],
            [
                'name' => 'Amirhossein Alilu',
                'password' => Hash::make($plainPassword),
                'avatar' => 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&h=200&q=80',
                'bio' => 'Principal Systems Architect specializing in high-throughput Laravel, PHP 8.4, Redis clustering, and React 19.',
                'is_admin' => true,
            ]
        );

        $author2 = User::firstOrCreate(
            ['email' => 'sarah.mitchell@scalestack.dev'],
            [
                'name' => 'Sarah Mitchell',
                'password' => Hash::make($plainPassword),
                'avatar' => 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=200&h=200&q=80',
                'bio' => 'Staff Database Engineer focused on query optimization, composite indexing, and zero-downtime migrations.',
            ]
        );

        $author3 = User::firstOrCreate(
            ['email' => 'david.chen@scalestack.dev'],
            [
                'name' => 'David Chen',
                'password' => Hash::make($plainPassword),
                'avatar' => 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=200&h=200&q=80',
                'bio' => 'Infrastructure & DevOps Lead building distributed Redis caching layers and observability pipelines.',
            ]
        );

        // 3. Seed Category Hierarchy
        $backendParent = Category::firstOrCreate(
            ['slug' => 'backend-engineering'],
            ['name' => 'Backend & Distributed Systems', 'icon' => 'server', 'posts_count' => 0]
        );

        $laravelCategory = Category::firstOrCreate(
            ['slug' => 'laravel-ecosystem'],
            ['name' => 'Laravel & PHP 8.4 Architecture', 'parent_id' => $backendParent->id, 'icon' => 'code-bracket', 'posts_count' => 0]
        );

        $frontendParent = Category::firstOrCreate(
            ['slug' => 'frontend-engineering'],
            ['name' => 'Frontend & UI Performance', 'icon' => 'computer-desktop', 'posts_count' => 0]
        );

        $reactCategory = Category::firstOrCreate(
            ['slug' => 'react-modern'],
            ['name' => 'React 19 & TypeScript', 'parent_id' => $frontendParent->id, 'icon' => 'cube', 'posts_count' => 0]
        );

        $jobsCategory = Category::firstOrCreate(
            ['slug' => 'classifieds-jobs'],
            ['name' => 'Remote Engineering Roles', 'icon' => 'briefcase', 'posts_count' => 0]
        );

        $toolsCategory = Category::firstOrCreate(
            ['slug' => 'developer-tools'],
            ['name' => 'Developer Tools & SDKs', 'icon' => 'wrench-screwdriver', 'posts_count' => 0]
        );

        // 4. Seed Tags
        $tagNames = [
            'Laravel' => 'laravel',
            'React' => 'react',
            'PHP 8.4' => 'php-84',
            'Redis' => 'redis',
            'PostgreSQL' => 'postgresql',
            'Clean Architecture' => 'clean-architecture',
            'N+1 Prevention' => 'n-plus-1',
            'High Traffic' => 'high-traffic',
            'Remote Job' => 'remote-job',
            'TypeScript' => 'typescript',
            'Docker' => 'docker',
        ];

        $tags = [];
        foreach ($tagNames as $name => $slug) {
            $tags[$slug] = Tag::firstOrCreate(['slug' => $slug], ['name' => $name]);
        }

        // 5. Seed Real-world Content (Articles, Listings, Products)
        $postsData = [
            [
                'author_id' => $admin->id,
                'category_id' => $laravelCategory->id,
                'title' => 'Clean Architecture & Query Filter Pipelines in Laravel with PHP 8.4',
                'slug' => 'clean-architecture-pipeline-filters-laravel-php84',
                'excerpt' => 'How to compose multi-faceted directory search filters using the Pipeline pattern without bloating controllers or sacrificing index performance.',
                'body' => "In high-throughput directories handling millions of concurrent filter requests, keeping query logic maintainable and index-friendly is critical.\n\nBy isolating filtering concerns inside dedicated QueryFilter classes and enforcing strict PHP 8.4 typing alongside composite database indexes, controllers remain thin while MySQL/PostgreSQL execute predictable index range scans.",
                'type' => PostType::ARTICLE,
                'status' => PostStatus::PUBLISHED,
                'reading_time_min' => 9,
                'views_count' => 4820,
                'comments_count' => 34,
                'is_featured' => true,
                'published_at' => now()->subHours(5),
                'tags' => ['laravel', 'php-84', 'clean-architecture', 'high-traffic'],
            ],
            [
                'author_id' => $author2->id,
                'category_id' => $backendParent->id,
                'title' => 'Multi-Layer Redis Caching & Reactive Observer Invalidation at Scale',
                'slug' => 'advanced-multilayer-caching-redis-observers',
                'excerpt' => 'Designing deterministic MD5 parameter cache keys, tracking a centralized key registry, and invalidating stale feeds reactively via Eloquent Observers.',
                'body' => "Caching at scale is a double-edged sword: stale lists break user trust, yet uncached directory queries saturate connection pools.\n\nScaleStack solves this with deterministic CacheRegistryService keys combined with model observers (`PostObserver`, `CategoryObserver`, `SettingObserver`) so writes selectively flush impacted feed and sidebar caches within milliseconds.",
                'type' => PostType::ARTICLE,
                'status' => PostStatus::PUBLISHED,
                'reading_time_min' => 12,
                'views_count' => 7650,
                'comments_count' => 58,
                'is_featured' => true,
                'published_at' => now()->subDays(1),
                'tags' => ['redis', 'laravel', 'high-traffic', 'clean-architecture'],
            ],
            [
                'author_id' => $author2->id,
                'category_id' => $backendParent->id,
                'title' => 'Eliminating Eloquent N+1 Bottlenecks with Live Telemetry Inspection',
                'slug' => 'detecting-and-preventing-n-plus-1-eloquent',
                'excerpt' => 'Practical guide to enforcing eager loading across relationships and catching duplicate loop queries in real time with SQL telemetry.',
                'body' => "Even an application with sub-millisecond single queries collapses under N+1 lazy loading when serializing nested author, category, and tag relations.\n\nUsing DB::listen telemetry instrumentation, teams can inspect exact query counts per request and verify that `with(['author', 'category', 'tags'])` keeps database roundtrips constant regardless of page size.",
                'type' => PostType::ARTICLE,
                'status' => PostStatus::PUBLISHED,
                'reading_time_min' => 7,
                'views_count' => 3120,
                'comments_count' => 19,
                'is_featured' => false,
                'published_at' => now()->subDays(3),
                'tags' => ['n-plus-1', 'laravel', 'high-traffic'],
            ],
            [
                'author_id' => $admin->id,
                'category_id' => $jobsCategory->id,
                'title' => 'Senior Laravel & Distributed Systems Architect (100% Remote)',
                'slug' => 'hiring-senior-laravel-architect-full-remote',
                'excerpt' => 'Join an international engineering team scaling a 50M+ monthly request API platform with PHP 8.4, Redis Cluster, and MySQL 8.',
                'body' => "We are hiring a Senior Backend Architect experienced in Laravel internals, cursor-based pagination, Redis cache invalidation strategies, and OWASP API security hardening.\n\nCompensation includes competitive USD salary, async-friendly EU/US timezone overlap, and annual hardware/learning stipends.",
                'type' => PostType::LISTING,
                'status' => PostStatus::PUBLISHED,
                'location_city' => 'Remote (Global / EU & US)',
                'budget_usd' => 145000,
                'reading_time_min' => 3,
                'views_count' => 1890,
                'comments_count' => 14,
                'is_featured' => true,
                'published_at' => now()->subHours(12),
                'tags' => ['laravel', 'remote-job', 'high-traffic'],
            ],
            [
                'author_id' => $author3->id,
                'category_id' => $jobsCategory->id,
                'title' => 'Staff Frontend Engineer — Real-Time Observability UI (React 19 + TS)',
                'slug' => 'freelance-react-telemetry-hud-dashboard',
                'excerpt' => 'Contract or full-time role building low-latency telemetry inspectors, debounced faceted filters, and accessible dashboards.',
                'body' => "Looking for an experienced React 19 + TypeScript engineer to build responsive observability tooling consuming structured REST API telemetry contracts.\n\nExperience with Tailwind CSS, request cancellation via AbortController, and automated testing is strongly preferred.",
                'type' => PostType::LISTING,
                'status' => PostStatus::PUBLISHED,
                'location_city' => 'San Francisco, US (Remote)',
                'budget_usd' => 130000,
                'reading_time_min' => 4,
                'views_count' => 2410,
                'comments_count' => 8,
                'is_featured' => false,
                'published_at' => now()->subDays(2),
                'tags' => ['react', 'typescript', 'remote-job'],
            ],
            [
                'author_id' => $admin->id,
                'category_id' => $toolsCategory->id,
                'title' => 'ScaleStack Live Telemetry Inspector HUD — Open-Source Diagnostics',
                'slug' => 'introducing-scalestack-live-telemetry-hud',
                'excerpt' => 'Lightweight middleware and React HUD inspecting live Cache HIT/MISS rates, TTL countdowns, SQL logs, and N+1 regressions on every API call.',
                'body' => "The ScaleStack Telemetry HUD attaches non-intrusive request telemetry under `meta.telemetry` on every API response while automatically redacting password hashes and restricting raw SQL visibility in production.\n\nDevelopers can toggle Redis cache behavior and simulate N+1 anomalies interactively to benchmark architectural impact.",
                'type' => PostType::PRODUCT,
                'status' => PostStatus::PUBLISHED,
                'reading_time_min' => 6,
                'views_count' => 5200,
                'comments_count' => 42,
                'is_featured' => true,
                'published_at' => now()->subDays(4),
                'tags' => ['n-plus-1', 'redis', 'react', 'clean-architecture'],
            ],
            [
                'author_id' => $author3->id,
                'category_id' => $reactCategory->id,
                'title' => 'Debounced Search, Request Cancellation & Cursor Pagination in React 19',
                'slug' => 'optimizing-react-renders-cursor-pagination',
                'excerpt' => 'Preventing race conditions and redundant API bursts by combining 300ms input debouncing with AbortController and cursor seek tokens.',
                'body' => "Naive live search interfaces trigger an HTTP query on every keystroke, wasting database CPU and causing stale responses to overwrite newer results.\n\nBy pairing a 300ms debounce pipeline with AbortController cleanup and cursor-based API endpoints, frontend feeds stay crisp under heavy typing.",
                'type' => PostType::ARTICLE,
                'status' => PostStatus::PUBLISHED,
                'reading_time_min' => 8,
                'views_count' => 3800,
                'comments_count' => 23,
                'is_featured' => false,
                'published_at' => now()->subDays(6),
                'tags' => ['react', 'typescript', 'high-traffic'],
            ],
            [
                'author_id' => $author2->id,
                'category_id' => $toolsCategory->id,
                'title' => 'PHP 8.4 Native Query Benchmark & Cache Warmup CLI',
                'slug' => 'php-84-native-query-benchmark-package',
                'excerpt' => 'Zero-overhead microsecond SQL query profiler and deterministic cache key generator for production Laravel clusters.',
                'body' => 'Designed for zero-allocation overhead in production PHP 8.4 runtimes, this package records exact PDO statement timings and alerts engineering teams whenever query counts exceed configured budgets.',
                'type' => PostType::PRODUCT,
                'status' => PostStatus::PUBLISHED,
                'reading_time_min' => 5,
                'views_count' => 1950,
                'comments_count' => 11,
                'is_featured' => false,
                'published_at' => now()->subDays(8),
                'tags' => ['php-84', 'high-traffic', 'clean-architecture'],
            ],
        ];

        foreach ($postsData as $postInfo) {
            $postTags = $postInfo['tags'];
            unset($postInfo['tags']);

            $post = Post::updateOrCreate(['slug' => $postInfo['slug']], $postInfo);

            $attachedTagIds = [];
            foreach ($postTags as $slug) {
                if (isset($tags[$slug])) {
                    $attachedTagIds[] = $tags[$slug]->id;
                }
            }
            $post->tags()->sync($attachedTagIds);
        }
    }
}
