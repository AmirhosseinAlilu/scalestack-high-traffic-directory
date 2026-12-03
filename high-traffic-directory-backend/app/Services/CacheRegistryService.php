<?php

declare(strict_types=1);

namespace App\Services;

use Illuminate\Support\Facades\Cache;

class CacheRegistryService
{
    public const FEED_KEYS_REGISTRY = 'posts:feed:keys_registry';
    public const CATEGORIES_TREE_KEY = 'categories:tree:v1';
    public const SITE_SETTINGS_KEY = 'site:settings:v1';
    public const TRENDING_POSTS_KEY = 'posts:trending:v1';

    /**
     * Generate deterministic feed cache key from sorted parameters.
     *
     * @param array<string, mixed> $normalizedParams
     * @return string
     */
    public function getFeedCacheKey(array $normalizedParams): string
    {
        ksort($normalizedParams);
        return 'posts:feed:'.md5((string) json_encode($normalizedParams));
    }

    /**
     * Retrieve feed payload from cache.
     *
     * @param string $key
     * @return array<string, mixed>|null
     */
    public function getFeed(string $key): ?array
    {
        $cached = Cache::get($key);
        if ($cached && is_array($cached) && isset($cached['payload'])) {
            return $cached['payload'];
        }

        return null;
    }

    /**
     * Store feed payload in cache and track in registry.
     *
     * @param string $key
     * @param array<string, mixed> $payload
     * @param int $ttlSeconds
     */
    public function putFeed(string $key, array $payload, int $ttlSeconds = 900): void
    {
        $expiresAt = time() + $ttlSeconds;

        Cache::put($key, [
            'payload' => $payload,
            'expires_at' => $expiresAt,
        ], $ttlSeconds);

        // Track key in registry for automatic batch invalidation
        $keys = Cache::get(self::FEED_KEYS_REGISTRY, []);
        if (!is_array($keys)) {
            $keys = [];
        }

        if (!in_array($key, $keys, true)) {
            $keys[] = $key;
            Cache::put(self::FEED_KEYS_REGISTRY, $keys, 86400); // 24h retention for key registry
        }
    }

    /**
     * Get remaining TTL in seconds for a specific cache key.
     *
     * @param string $key
     * @return int
     */
    public function getTtlRemaining(string $key): int
    {
        $cached = Cache::get($key);
        if ($cached && is_array($cached) && isset($cached['expires_at'])) {
            return max(0, (int) $cached['expires_at'] - time());
        }

        return 0;
    }

    /**
     * Invalidate all tracked feed cache keys.
     */
    public function flushFeedCaches(): void
    {
        $keys = Cache::get(self::FEED_KEYS_REGISTRY, []);
        if (is_array($keys)) {
            foreach ($keys as $key) {
                Cache::forget($key);
            }
        }

        Cache::forget(self::FEED_KEYS_REGISTRY);
    }

    /**
     * Invalidate widget caches.
     */
    public function flushWidgetCaches(): void
    {
        Cache::forget(self::CATEGORIES_TREE_KEY);
        Cache::forget(self::SITE_SETTINGS_KEY);
        Cache::forget(self::TRENDING_POSTS_KEY);
    }

    /**
     * Flush all tracked platform keys (for dev flush endpoint).
     *
     * @return array{flushed_keys_count: int}
     */
    public function flushAllTracked(): array
    {
        $keys = Cache::get(self::FEED_KEYS_REGISTRY, []);
        $count = is_array($keys) ? count($keys) : 0;

        $this->flushFeedCaches();
        $this->flushWidgetCaches();

        return [
            'flushed_keys_count' => $count + 3,
        ];
    }
}
