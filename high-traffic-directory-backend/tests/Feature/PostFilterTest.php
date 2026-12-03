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
use Tests\TestCase;

class PostFilterTest extends TestCase
{
    use RefreshDatabase;

    private User $author;

    private Category $laravelCat;

    private Category $reactCat;

    private Tag $tagPhp;

    private Tag $tagReact;

    protected function setUp(): void
    {
        parent::setUp();

        $this->author = User::factory()->create(['name' => 'ScaleStack Engineer']);

        $this->laravelCat = Category::create([
            'name' => 'Laravel & Backend',
            'slug' => 'laravel-backend',
            'posts_count' => 0,
        ]);

        $this->reactCat = Category::create([
            'name' => 'Frontend & React',
            'slug' => 'react-frontend',
            'posts_count' => 0,
        ]);

        $this->tagPhp = Tag::create(['name' => 'PHP', 'slug' => 'php']);
        $this->tagReact = Tag::create(['name' => 'React', 'slug' => 'react']);

        // 1. Article in laravelCat with tagPhp, published 2 hours ago
        $post1 = Post::create([
            'author_id' => $this->author->id,
            'category_id' => $this->laravelCat->id,
            'title' => 'Modern Architecture with Laravel & PHP 8.4',
            'slug' => 'modern-laravel-php84',
            'excerpt' => 'Exploring key PHP 8.4 capabilities and distributed caching',
            'body' => 'Full technical article body...',
            'type' => PostType::ARTICLE,
            'status' => PostStatus::PUBLISHED,
            'views_count' => 500,
            'comments_count' => 20,
            'published_at' => now()->subHours(2),
        ]);
        $post1->tags()->attach($this->tagPhp);

        // 2. Listing in reactCat with tagReact, published 2 days ago
        $post2 = Post::create([
            'author_id' => $this->author->id,
            'category_id' => $this->reactCat->id,
            'title' => 'Senior React Frontend Engineer',
            'slug' => 'hiring-senior-react-dev',
            'excerpt' => 'Remote collaboration role for high-scale web platforms',
            'body' => 'Role requirements and stack details...',
            'type' => PostType::LISTING,
            'status' => PostStatus::PUBLISHED,
            'location_city' => 'Remote (Global)',
            'budget_usd' => 145000,
            'views_count' => 1200,
            'comments_count' => 5,
            'published_at' => now()->subDays(2),
        ]);
        $post2->tags()->attach($this->tagReact);

        // 3. Product in laravelCat with tagPhp & tagReact, published 15 days ago
        $post3 = Post::create([
            'author_id' => $this->author->id,
            'category_id' => $this->laravelCat->id,
            'title' => 'Telemetry HUD Inspector for Web Applications',
            'slug' => 'telemetry-hud-tool',
            'excerpt' => 'Real-time performance monitoring and N+1 detection toolkit',
            'body' => 'Package documentation and setup...',
            'type' => PostType::PRODUCT,
            'status' => PostStatus::PUBLISHED,
            'views_count' => 300,
            'comments_count' => 50,
            'published_at' => now()->subDays(15),
        ]);
        $post3->tags()->attach([$this->tagPhp->id, $this->tagReact->id]);
    }

    public function test_filter_by_keyword_matches_title_or_excerpt(): void
    {
        $response = $this->getJson('/api/v1/posts?q=PHP&use_cache=0');

        $response->assertStatus(200);
        $data = $response->json('data');
        $this->assertCount(1, $data);
        $this->assertEquals('modern-laravel-php84', $data[0]['slug']);
    }

    public function test_filter_by_post_type(): void
    {
        $response = $this->getJson('/api/v1/posts?type=listing&use_cache=0');

        $response->assertStatus(200);
        $data = $response->json('data');
        $this->assertCount(1, $data);
        $this->assertEquals('hiring-senior-react-dev', $data[0]['slug']);
    }

    public function test_filter_by_category_slug(): void
    {
        $response = $this->getJson('/api/v1/posts?category=react-frontend&use_cache=0');

        $response->assertStatus(200);
        $data = $response->json('data');
        $this->assertCount(1, $data);
        $this->assertEquals('hiring-senior-react-dev', $data[0]['slug']);
    }

    public function test_filter_by_tag_slug(): void
    {
        $response = $this->getJson('/api/v1/posts?tags=react&use_cache=0');

        $response->assertStatus(200);
        $data = $response->json('data');
        $this->assertCount(2, $data);
    }

    public function test_filter_by_date_range_24_hours(): void
    {
        $response = $this->getJson('/api/v1/posts?date_range=24h&use_cache=0');

        $response->assertStatus(200);
        $data = $response->json('data');
        $this->assertCount(1, $data);
        $this->assertEquals('modern-laravel-php84', $data[0]['slug']);
    }

    public function test_sort_by_popular_and_discussed(): void
    {
        // Popular: views_count DESC (post2 has 1200, post1 has 500, post3 has 300)
        $popular = $this->getJson('/api/v1/posts?sort=popular&use_cache=0');
        $popular->assertStatus(200);
        $this->assertEquals('hiring-senior-react-dev', $popular->json('data.0.slug'));

        // Discussed: comments_count DESC (post3 has 50, post1 has 20, post2 has 5)
        $discussed = $this->getJson('/api/v1/posts?sort=discussed&use_cache=0');
        $discussed->assertStatus(200);
        $this->assertEquals('telemetry-hud-tool', $discussed->json('data.0.slug'));
    }

    public function test_cursor_pagination_and_eager_loading_telemetry(): void
    {
        $response = $this->getJson('/api/v1/posts?use_cache=0');

        $response->assertStatus(200)
            ->assertJsonStructure([
                'status',
                'message',
                'data' => [
                    '*' => [
                        'id',
                        'title',
                        'slug',
                        'excerpt',
                        'type',
                        'author' => ['id', 'name'],
                        'category' => ['id', 'name', 'slug'],
                        'tags' => [
                            '*' => ['id', 'name', 'slug'],
                        ],
                    ],
                ],
                'meta' => [
                    'pagination' => [
                        'per_page',
                        'next_cursor',
                        'prev_cursor',
                    ],
                    'telemetry' => [
                        'eager_loading_active',
                        'pagination_mode',
                    ],
                ],
            ]);

        $this->assertTrue($response->json('meta.telemetry.eager_loading_active'));
        $this->assertEquals('cursor', $response->json('meta.telemetry.pagination_mode'));
    }
}
