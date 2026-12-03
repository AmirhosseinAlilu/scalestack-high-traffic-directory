<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Enums\DateRangeFilter;
use App\Enums\PostStatus;
use App\Enums\PostType;
use App\Enums\SortOption;
use App\Models\Category;
use App\Models\Post;
use App\Models\SiteSetting;
use App\Models\Tag;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class DatabaseSchemaTest extends TestCase
{
    use RefreshDatabase;

    public function test_post_creation_with_enums_and_relationships(): void
    {
        $user = User::factory()->create([
            'bio' => 'Senior Backend Developer',
            'avatar' => 'https://avatars.example.com/u1.png',
        ]);

        $category = Category::create([
            'name' => 'Laravel Engineering',
            'slug' => 'laravel-tutorials',
            'icon' => 'code-bracket',
            'posts_count' => 1,
        ]);

        $tag = Tag::create([
            'name' => 'Laravel',
            'slug' => 'laravel',
        ]);

        $post = Post::create([
            'author_id' => $user->id,
            'category_id' => $category->id,
            'title' => 'Scalable Laravel Architecture with PHP 8.4',
            'slug' => 'scalable-laravel-architecture-php-84',
            'excerpt' => 'Exploring filtering pipelines and multi-layer caching',
            'body' => 'Full technical deep-dive into Laravel and Redis at high traffic scale...',
            'type' => PostType::ARTICLE,
            'status' => PostStatus::PUBLISHED,
            'location_city' => 'Remote (Global)',
            'budget_usd' => null,
            'views_count' => 1500,
            'comments_count' => 12,
            'reading_time_min' => 7,
            'is_featured' => true,
            'published_at' => now(),
        ]);

        $post->tags()->attach($tag);

        $this->assertDatabaseHas('posts', [
            'slug' => 'scalable-laravel-architecture-php-84',
            'type' => 'article',
            'status' => 'published',
            'views_count' => 1500,
        ]);

        $post->refresh();
        $this->assertInstanceOf(PostType::class, $post->type);
        $this->assertInstanceOf(PostStatus::class, $post->status);
        $this->assertEquals(PostType::ARTICLE, $post->type);
        $this->assertEquals(PostStatus::PUBLISHED, $post->status);
        $this->assertTrue($post->is_featured);
        $this->assertEquals('Laravel Engineering', $post->category->name);
        $this->assertEquals('Senior Backend Developer', $post->author->bio);
        $this->assertCount(1, $post->tags);
        $this->assertEquals('laravel', $post->tags->first()->slug);
    }

    public function test_site_settings_can_be_created_and_queried_by_group(): void
    {
        SiteSetting::create([
            'key' => 'site_title',
            'value' => 'ScaleStack - High-Traffic Engineering Directory',
            'group' => 'general',
        ]);

        $setting = SiteSetting::where('key', 'site_title')->first();
        $this->assertNotNull($setting);
        $this->assertEquals('ScaleStack - High-Traffic Engineering Directory', $setting->value);
    }

    public function test_enums_have_valid_values(): void
    {
        $this->assertEquals('article', PostType::ARTICLE->value);
        $this->assertEquals('listing', PostType::LISTING->value);
        $this->assertEquals('product', PostType::PRODUCT->value);

        $this->assertEquals('published', PostStatus::PUBLISHED->value);
        $this->assertEquals('draft', PostStatus::DRAFT->value);

        $this->assertEquals('popular', SortOption::POPULAR->value);
        $this->assertEquals('latest', SortOption::LATEST->value);
        $this->assertEquals('discussed', SortOption::DISCUSSED->value);

        $this->assertEquals('24h', DateRangeFilter::TWENTY_FOUR_HOURS->value);
        $this->assertEquals('7d', DateRangeFilter::SEVEN_DAYS->value);
        $this->assertEquals('30d', DateRangeFilter::THIRTY_DAYS->value);
        $this->assertEquals('all', DateRangeFilter::ALL->value);
    }
}
