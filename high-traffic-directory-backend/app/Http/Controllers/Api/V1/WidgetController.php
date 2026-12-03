<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Enums\PostStatus;
use App\Http\Controllers\Controller;
use App\Http\Resources\CategoryResource;
use App\Http\Responses\ApiResponse;
use App\Models\Category;
use App\Models\Post;
use App\Models\SiteSetting;
use App\Models\Tag;
use App\Services\CacheRegistryService;
use App\Services\PerformanceTelemetryService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;

class WidgetController extends Controller
{
    public function __construct(
        private CacheRegistryService $cacheRegistry,
        private PerformanceTelemetryService $telemetry
    ) {}

    /**
     * Get cached sidebar bootstrap widgets (category tree, settings, trending posts, popular tags).
     */
    public function sidebar(Request $request): JsonResponse
    {
        $this->telemetry->setPaginationMode('none');

        $isCacheHit = Cache::has(CacheRegistryService::CATEGORIES_TREE_KEY)
            && Cache::has(CacheRegistryService::SITE_SETTINGS_KEY)
            && Cache::has(CacheRegistryService::TRENDING_POSTS_KEY);

        $this->telemetry->setCacheStatus($isCacheHit ? 'HIT' : 'MISS');
        $this->telemetry->setCacheKey('widgets:sidebar:composite');
        $this->telemetry->setTtlRemainingSeconds(3600);

        $categoriesTree = Cache::remember(
            CacheRegistryService::CATEGORIES_TREE_KEY,
            3600,
            fn () => CategoryResource::collection(
                Category::with('children')->whereNull('parent_id')->get()
            )->resolve()
        );

        $siteSettings = Cache::remember(
            CacheRegistryService::SITE_SETTINGS_KEY,
            3600,
            fn () => SiteSetting::all()->pluck('value', 'key')->all()
        );

        $trendingData = Cache::remember(
            CacheRegistryService::TRENDING_POSTS_KEY,
            900,
            function () {
                $posts = Post::where('status', PostStatus::PUBLISHED->value)
                    ->orderByDesc('views_count')
                    ->take(5)
                    ->get(['id', 'title', 'slug', 'views_count'])
                    ->toArray();

                $tags = Tag::withCount('posts')
                    ->orderByDesc('posts_count')
                    ->take(10)
                    ->get(['id', 'name', 'slug'])
                    ->toArray();

                return [
                    'trending_posts' => $posts,
                    'popular_tags' => $tags,
                ];
            }
        );

        return ApiResponse::success([
            'categories_tree' => $categoriesTree,
            'site_settings' => $siteSettings,
            'trending_posts' => $trendingData['trending_posts'],
            'popular_tags' => $trendingData['popular_tags'],
        ], 'Sidebar widgets retrieved successfully');
    }
}
