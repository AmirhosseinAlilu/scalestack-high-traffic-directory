<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Post;
use App\Models\SiteSetting;
use App\Models\User;
use App\Services\CacheRegistryService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class PostObserverInvalidationTest extends TestCase
{
    use RefreshDatabase;

    private User $author;

    private Category $category;

    protected function setUp(): void
    {
        parent::setUp();
        Cache::flush();

        $this->author = User::factory()->create();
        Sanctum::actingAs($this->author);

        $this->category = Category::create([
            'name' => 'Tech & Startups',
            'slug' => 'tech-startups',
            'posts_count' => 0,
        ]);
    }

    public function test_post_creation_invalidates_cached_feed_and_trending_caches(): void
    {
        // 1. Warm up feed cache (first request is MISS, second is HIT)
        $this->getJson('/api/v1/posts?type=article&use_cache=1');
        $hit = $this->getJson('/api/v1/posts?type=article&use_cache=1');
        $this->assertEquals('HIT', $hit->json('meta.telemetry.cache_status'));

        // Warm up widgets cache
        $this->getJson('/api/v1/widgets/sidebar');
        $this->assertTrue(Cache::has(CacheRegistryService::TRENDING_POSTS_KEY));
        $this->assertTrue(Cache::has(CacheRegistryService::CATEGORIES_TREE_KEY));

        // 2. Create new post via API
        $createResponse = $this->postJson('/api/v1/posts', [
            'author_id' => $this->author->id,
            'category_id' => $this->category->id,
            'title' => 'Sample post for smart cache invalidation',
            'excerpt' => 'Summary for testing Observer and cache registry eviction',
            'body' => 'Full Laravel cache architecture article content...',
            'type' => 'article',
            'tags' => ['Laravel', 'Redis'],
            'reading_time_min' => 4,
        ]);

        $createResponse->assertStatus(201)
            ->assertJson([
                'status' => 'success',
                'data' => [
                    'title' => 'Sample post for smart cache invalidation',
                    'type' => 'article',
                ],
            ]);

        // 3. Next read must immediately be a cache MISS with fresh data
        $afterCreate = $this->getJson('/api/v1/posts?type=article&use_cache=1');
        $this->assertEquals('MISS', $afterCreate->json('meta.telemetry.cache_status'));

        // 4. Trending and Category tree caches must also be invalidated
        $this->assertFalse(Cache::has(CacheRegistryService::TRENDING_POSTS_KEY));
        $this->assertFalse(Cache::has(CacheRegistryService::CATEGORIES_TREE_KEY));

        // 5. Category posts_count should be automatically incremented by Observer
        $this->category->refresh();
        $this->assertEquals(1, $this->category->posts_count);
    }

    public function test_post_update_and_deletion_invalidates_feed_cache(): void
    {
        $post = Post::create([
            'author_id' => $this->author->id,
            'category_id' => $this->category->id,
            'title' => 'Post for testing update and delete invalidation',
            'slug' => 'test-post-update-delete',
            'excerpt' => 'Summary',
            'body' => 'Body',
            'type' => 'article',
            'status' => 'published',
            'published_at' => now(),
        ]);

        // Warm up cache
        $this->getJson('/api/v1/posts?use_cache=1');
        $hit = $this->getJson('/api/v1/posts?use_cache=1');
        $this->assertEquals('HIT', $hit->json('meta.telemetry.cache_status'));

        // Update post
        $updateResponse = $this->putJson("/api/v1/posts/{$post->id}", [
            'title' => 'Updated post title',
        ]);
        $updateResponse->assertStatus(200);

        // Feed cache must now be a MISS
        $afterUpdate = $this->getJson('/api/v1/posts?use_cache=1');
        $this->assertEquals('MISS', $afterUpdate->json('meta.telemetry.cache_status'));

        // Re-warm
        $this->getJson('/api/v1/posts?use_cache=1');

        // Delete post
        $deleteResponse = $this->deleteJson("/api/v1/posts/{$post->id}");
        $deleteResponse->assertStatus(200);

        // Feed cache must be MISS again
        $afterDelete = $this->getJson('/api/v1/posts?use_cache=1');
        $this->assertEquals('MISS', $afterDelete->json('meta.telemetry.cache_status'));
    }

    public function test_category_and_settings_observers_invalidate_sidebar_widgets(): void
    {
        // Warm up sidebar widgets cache
        $this->getJson('/api/v1/widgets/sidebar');
        $this->assertTrue(Cache::has(CacheRegistryService::CATEGORIES_TREE_KEY));
        $this->assertTrue(Cache::has(CacheRegistryService::SITE_SETTINGS_KEY));

        // Updating Category must invalidate categories tree cache
        $this->category->update(['name' => 'Tech & AI Updated']);
        $this->assertFalse(Cache::has(CacheRegistryService::CATEGORIES_TREE_KEY));

        // Updating Setting must invalidate site settings cache
        SiteSetting::create(['key' => 'new_key', 'value' => 'val', 'group' => 'general']);
        $this->assertFalse(Cache::has(CacheRegistryService::SITE_SETTINGS_KEY));
    }
}
