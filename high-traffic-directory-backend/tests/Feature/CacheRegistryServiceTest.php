<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Enums\PostStatus;
use App\Enums\PostType;
use App\Models\Category;
use App\Models\Post;
use App\Models\SiteSetting;
use App\Models\Tag;
use App\Models\User;
use App\Services\CacheRegistryService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class CacheRegistryServiceTest extends TestCase
{
    use RefreshDatabase;

    private User $author;

    private Category $category;

    protected function setUp(): void
    {
        parent::setUp();
        Cache::flush();

        $this->author = User::factory()->create();
        $this->category = Category::create([
            'name' => 'Laravel & Cache Architecture',
            'slug' => 'laravel-caching',
            'icon' => 'server',
            'posts_count' => 1,
        ]);

        SiteSetting::create([
            'key' => 'site_name',
            'value' => 'ScaleStack',
            'group' => 'general',
        ]);

        $post = Post::create([
            'author_id' => $this->author->id,
            'category_id' => $this->category->id,
            'title' => 'Redis Caching Patterns in Laravel',
            'slug' => 'redis-caching-laravel',
            'excerpt' => 'Analyzing multi-layer cache stores and targeted invalidation',
            'body' => 'Detailed technical content...',
            'type' => PostType::ARTICLE,
            'status' => PostStatus::PUBLISHED,
            'views_count' => 2500,
            'comments_count' => 15,
            'published_at' => now(),
        ]);

        $tag = Tag::create(['name' => 'Redis', 'slug' => 'redis']);
        $post->tags()->attach($tag);
    }

    public function test_deterministic_cache_key_generation_is_order_independent(): void
    {
        $service = app(CacheRegistryService::class);

        $key1 = $service->getFeedCacheKey(['type' => 'article', 'q' => 'redis']);
        $key2 = $service->getFeedCacheKey(['q' => 'redis', 'type' => 'article']);

        $this->assertEquals($key1, $key2);
        $this->assertStringStartsWith('posts:feed:', $key1);
    }

    public function test_first_request_is_cache_miss_and_second_is_cache_hit_with_zero_queries(): void
    {
        Cache::flush();

        // 1st request -> MISS
        $response1 = $this->getJson('/api/v1/posts?type=article&use_cache=1');
        $response1->assertStatus(200);
        $this->assertEquals('MISS', $response1->json('meta.telemetry.cache_status'));
        $this->assertGreaterThan(0, $response1->json('meta.telemetry.queries_count'));

        // 2nd request -> HIT with 0 queries
        $response2 = $this->getJson('/api/v1/posts?type=article&use_cache=1');
        $response2->assertStatus(200);
        $this->assertEquals('HIT', $response2->json('meta.telemetry.cache_status'));
        $this->assertEquals(0, $response2->json('meta.telemetry.queries_count'));
        $this->assertGreaterThan(0, $response2->json('meta.telemetry.ttl_remaining_seconds'));
    }

    public function test_request_with_use_cache_zero_bypasses_cache(): void
    {
        $response = $this->getJson('/api/v1/posts?use_cache=0');

        $response->assertStatus(200);
        $this->assertEquals('BYPASSED', $response->json('meta.telemetry.cache_status'));
        $this->assertEquals(0, $response->json('meta.telemetry.ttl_remaining_seconds'));
    }

    public function test_sidebar_widgets_cached_endpoint_returns_tree_settings_and_trending(): void
    {
        $response = $this->getJson('/api/v1/widgets/sidebar');

        $response->assertStatus(200)
            ->assertJsonStructure([
                'status',
                'message',
                'data' => [
                    'categories_tree' => [
                        '*' => ['id', 'name', 'slug', 'icon', 'posts_count', 'children'],
                    ],
                    'site_settings',
                    'trending_posts' => [
                        '*' => ['id', 'title', 'slug', 'views_count'],
                    ],
                    'popular_tags' => [
                        '*' => ['id', 'name', 'slug'],
                    ],
                ],
                'meta' => [
                    'telemetry',
                ],
            ]);

        // Verify keys were stored in cache
        $this->assertTrue(Cache::has(CacheRegistryService::CATEGORIES_TREE_KEY));
        $this->assertTrue(Cache::has(CacheRegistryService::SITE_SETTINGS_KEY));
        $this->assertTrue(Cache::has(CacheRegistryService::TRENDING_POSTS_KEY));
    }

    public function test_dev_cache_flush_endpoint_clears_all_tracked_keys(): void
    {
        $admin = User::factory()->create(['is_admin' => true]);
        Sanctum::actingAs($admin);

        // Warm up caches
        $this->getJson('/api/v1/posts?use_cache=1');
        $this->getJson('/api/v1/widgets/sidebar');

        $flushResponse = $this->postJson('/api/v1/dev/cache/flush');
        $flushResponse->assertStatus(200)
            ->assertJson([
                'status' => 'success',
                'data' => [
                    'flushed' => true,
                ],
            ]);

        // Next posts request must be a MISS
        $after = $this->getJson('/api/v1/posts?use_cache=1');
        $this->assertEquals('MISS', $after->json('meta.telemetry.cache_status'));
    }
}
