<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Enums\PostStatus;
use App\Enums\PostType;
use App\Models\Category;
use App\Models\Post;
use App\Models\Tag;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Tests\TestCase;

class NPlusOneSimulationTest extends TestCase
{
    use RefreshDatabase;

    public function test_eager_loading_keeps_queries_at_minimum_while_simulation_flag_triggers_n_plus_one(): void
    {
        Cache::flush();

        $category = Category::create(['name' => 'Performance', 'slug' => 'performance', 'posts_count' => 0]);
        $tag = Tag::create(['name' => 'Optimization', 'slug' => 'optimization']);

        // Create 6 posts each with distinct author to clearly show N+1 difference
        for ($i = 1; $i <= 6; $i++) {
            $user = User::factory()->create(['name' => "User {$i}"]);
            $post = Post::create([
                'author_id' => $user->id,
                'category_id' => $category->id,
                'title' => "Performance Post {$i}",
                'slug' => "performance-post-{$i}",
                'excerpt' => 'Performance optimization benchmark',
                'body' => 'Full benchmark writeup',
                'type' => PostType::ARTICLE,
                'status' => PostStatus::PUBLISHED,
                'published_at' => now(),
            ]);
            $post->tags()->attach($tag);
        }

        // 1. Normal Eager Loading: Eager loads author, category, tags
        $cleanResponse = $this->getJson('/api/v1/posts?use_cache=0&per_page=6');
        $cleanResponse->assertStatus(200);

        $cleanQueriesCount = $cleanResponse->json('meta.telemetry.queries_count');
        $this->assertTrue($cleanResponse->json('meta.telemetry.eager_loading_active'));
        $this->assertLessThanOrEqual(5, $cleanQueriesCount);

        // 2. Simulated N+1 mode: Lazy loads relationships item by item
        $nPlusOneResponse = $this->getJson('/api/v1/posts?use_cache=0&per_page=6&simulate_n_plus_1=1');
        $nPlusOneResponse->assertStatus(200);

        $simulatedQueriesCount = $nPlusOneResponse->json('meta.telemetry.queries_count');
        $this->assertFalse($nPlusOneResponse->json('meta.telemetry.eager_loading_active'));

        // Simulated queries must be significantly higher than clean queries
        $this->assertGreaterThan($cleanQueriesCount, $simulatedQueriesCount);
        $this->assertGreaterThanOrEqual(10, $simulatedQueriesCount);
    }
}
