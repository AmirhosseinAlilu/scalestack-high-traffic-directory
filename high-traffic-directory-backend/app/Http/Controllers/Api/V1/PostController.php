<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Enums\PostStatus;
use App\Filters\PostFilter;
use App\Http\Controllers\Controller;
use App\Http\Requests\GetPostsRequest;
use App\Http\Requests\StorePostRequest;
use App\Http\Requests\UpdatePostRequest;
use App\Http\Resources\PostResource;
use App\Http\Responses\ApiResponse;
use App\Models\Post;
use App\Models\Tag;
use App\Services\CacheRegistryService;
use App\Services\PerformanceTelemetryService;
use App\Services\SecurityAuditLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class PostController extends Controller
{
    public function __construct(
        private PerformanceTelemetryService $telemetry,
        private ?CacheRegistryService $cacheRegistry = null,
        private ?SecurityAuditLogger $auditLogger = null,
    ) {}

    /**
     * Display a listing of filtered posts with cursor pagination, IDOR guards, and telemetry.
     */
    public function index(GetPostsRequest $request): JsonResponse
    {
        $this->telemetry->setPaginationMode('cursor');

        $viewer = $request->user('sanctum');
        $requestedStatus = $request->input('status');
        $isViewingPrivateStatus = $requestedStatus !== null && $requestedStatus !== PostStatus::PUBLISHED->value;

        if ($isViewingPrivateStatus && $viewer === null) {
            $this->logger()->logUnauthorizedAccess('list_non_published_posts', $request, [
                'requested_status' => (string) $requestedStatus,
            ]);

            return ApiResponse::error(
                'Unauthorized. Sign in to view unpublished posts.',
                ['authorization' => ['Guests cannot filter unpublished posts.']],
                403
            );
        }

        $scopedAuthorId = ($viewer && ! $viewer->isAdmin()) ? $viewer->id : null;
        $canUseDevOverrides = app()->environment('local', 'testing') || ($viewer?->isAdmin() ?? false);

        $requestedSimulation = $request->boolean('simulate_n_plus_1');
        if ($requestedSimulation && ! $canUseDevOverrides) {
            $this->logger()->logSuspiciousActivity('n_plus_1_simulation_blocked', $request);
        }
        $simulateNPlusOne = $canUseDevOverrides && $requestedSimulation && ! $isViewingPrivateStatus;

        $useCache = $request->input('use_cache', '1');
        $requestedCacheBypass = ! filter_var($useCache, FILTER_VALIDATE_BOOLEAN);
        if ($requestedCacheBypass && ! $canUseDevOverrides) {
            $this->logger()->logSuspiciousActivity('cache_bypass_blocked', $request);
        }

        // Private/non-published views are never served from or written into shared feed cache
        $isCacheEnabled = ! $isViewingPrivateStatus && (! $requestedCacheBypass || ! $canUseDevOverrides);

        if ($simulateNPlusOne) {
            $this->telemetry->setEagerLoadingActive(false);
            $this->telemetry->setCacheStatus('BYPASSED');

            $filter = new PostFilter(
                $request,
                scopedAuthorId: $scopedAuthorId,
                canQueryNonPublishedStatuses: false
            );
            $posts = Post::filter($filter)
                ->cursorPaginate((int) $request->input('per_page', 15));

            $serializedPosts = [];
            foreach ($posts as $p) {
                $author = $p->author;
                $cat = $p->category;
                $tags = $p->tags;

                $serializedPosts[] = [
                    'id' => $p->id,
                    'title' => $p->title,
                    'slug' => $p->slug,
                    'excerpt' => $p->excerpt,
                    'body' => $p->body,
                    'type' => $p->type instanceof \BackedEnum ? $p->type->value : (string) $p->type,
                    'status' => $p->status instanceof \BackedEnum ? $p->status->value : (string) $p->status,
                    'location_city' => $p->location_city,
                    'budget_usd' => $p->budget_usd,
                    'views_count' => $p->views_count,
                    'comments_count' => $p->comments_count,
                    'reading_time_min' => $p->reading_time_min,
                    'is_featured' => (bool) $p->is_featured,
                    'published_at' => $p->published_at?->toIso8601String(),
                    'created_at' => $p->created_at?->toIso8601String(),
                    'author' => $author ? [
                        'id' => $author->id,
                        'name' => $author->name,
                        'avatar' => $author->avatar,
                        'bio' => $author->bio,
                    ] : null,
                    'category' => $cat ? [
                        'id' => $cat->id,
                        'name' => $cat->name,
                        'slug' => $cat->slug,
                        'icon' => $cat->icon,
                    ] : null,
                    'tags' => $tags->map(fn ($t) => [
                        'id' => $t->id,
                        'name' => $t->name,
                        'slug' => $t->slug,
                    ])->all(),
                ];
            }

            return ApiResponse::success(
                $serializedPosts,
                'Posts retrieved (N+1 simulation mode enabled)',
                [
                    'pagination' => [
                        'per_page' => $posts->perPage(),
                        'next_cursor' => $posts->nextCursor()?->encode(),
                        'prev_cursor' => $posts->previousCursor()?->encode(),
                        'has_more' => $posts->hasMorePages(),
                    ],
                ]
            );
        }

        $this->telemetry->setEagerLoadingActive(true);

        $normalizedParams = $request->only([
            'q', 'type', 'status', 'category', 'tags', 'date_range', 'sort', 'cursor', 'per_page',
        ]);
        ksort($normalizedParams);

        $cacheRegistry = $this->cacheRegistry ?? app(CacheRegistryService::class);
        $cacheKey = $cacheRegistry->getFeedCacheKey($normalizedParams);
        $this->telemetry->setCacheKey($cacheKey);

        $filter = new PostFilter(
            $request,
            scopedAuthorId: $scopedAuthorId,
            canQueryNonPublishedStatuses: $viewer !== null
        );

        if (! $isCacheEnabled) {
            $this->telemetry->setCacheStatus('BYPASSED');
            $this->telemetry->setTtlRemainingSeconds(0);

            $result = $this->fetchPostsFromDatabase($request, $filter);

            return ApiResponse::success(
                $result['data'],
                'Posts retrieved (cache bypassed)',
                ['pagination' => $result['pagination']]
            );
        }

        $cachedPayload = $cacheRegistry->getFeed($cacheKey);

        if ($cachedPayload !== null) {
            $this->telemetry->setCacheStatus('HIT');
            $this->telemetry->setTtlRemainingSeconds($cacheRegistry->getTtlRemaining($cacheKey));

            return ApiResponse::success(
                $cachedPayload['data'],
                'Posts served from Redis L1 cache',
                ['pagination' => $cachedPayload['pagination']]
            );
        }

        $this->telemetry->setCacheStatus('MISS');
        $this->telemetry->setTtlRemainingSeconds(900);

        $result = $this->fetchPostsFromDatabase($request, $filter);
        $cacheRegistry->putFeed($cacheKey, $result, 900);

        return ApiResponse::success(
            $result['data'],
            'Posts queried from database and cached',
            ['pagination' => $result['pagination']]
        );
    }

    /**
     * Store a newly created post in storage while stripping privileged fields for non-admins.
     */
    public function store(StorePostRequest $request): JsonResponse
    {
        $data = $request->validated();
        $user = $request->user();
        $isAdmin = $user?->isAdmin() ?? false;

        if (! $isAdmin) {
            unset($data['author_id'], $data['is_featured'], $data['published_at']);
            $data['is_featured'] = false;
        }

        if ($user && (! $isAdmin || empty($data['author_id']))) {
            $data['author_id'] = $user->id;
        }

        if (empty($data['slug'])) {
            $data['slug'] = (Str::slug($data['title']) ?: 'post').'-'.Str::lower(Str::random(6));
        }

        if (empty($data['status'])) {
            $data['status'] = PostStatus::PUBLISHED->value;
        }

        if ($data['status'] === PostStatus::PUBLISHED->value && empty($data['published_at'])) {
            $data['published_at'] = now();
        }

        $tagsInput = $data['tags'] ?? [];
        unset($data['tags']);

        $post = Post::create($data);

        if (! empty($tagsInput)) {
            $this->syncPostTags($post, $tagsInput);
        }

        $post->load(['author', 'category', 'tags']);

        return ApiResponse::success(
            new PostResource($post),
            'Post created successfully and cache invalidated',
            [],
            201
        );
    }

    /**
     * Display the specified post with draft/archived IDOR protection.
     */
    public function show(Request $request, string $slug): JsonResponse
    {
        $this->telemetry->setPaginationMode('none');

        $post = is_numeric($slug)
            ? Post::with(['author', 'category', 'tags'])->find($slug)
            : Post::with(['author', 'category', 'tags'])->where('slug', $slug)->first();

        if (! $post) {
            return ApiResponse::error('Post not found', null, 404);
        }

        $viewer = $request->user('sanctum');
        $isPublished = $post->status === PostStatus::PUBLISHED;
        $canViewPrivate = $viewer !== null && ($viewer->isAdmin() || $viewer->id === $post->author_id);

        if (! $isPublished && ! $canViewPrivate) {
            $this->logger()->logUnauthorizedAccess('view_non_published_post', $request, [
                'post_id' => $post->id,
                'post_status' => $post->status->value,
            ]);

            return ApiResponse::error('Post not found', null, 404);
        }

        if ($isPublished) {
            $post->increment('views_count');
        }

        return ApiResponse::success(
            new PostResource($post),
            'Post details retrieved successfully'
        );
    }

    /**
     * Update the specified post in storage while enforcing ownership and privileged field guards.
     */
    public function update(UpdatePostRequest $request, Post $post): JsonResponse
    {
        $user = $request->user();
        if (! $user || ($user->id !== $post->author_id && ! $user->isAdmin())) {
            $this->logger()->logUnauthorizedAccess('update_post', $request, [
                'post_id' => $post->id,
            ]);

            return ApiResponse::error(
                'Forbidden. You are not authorized to edit this post.',
                ['authorization' => ['You do not own this post.']],
                403
            );
        }

        $data = $request->validated();

        if (! $user->isAdmin()) {
            unset($data['is_featured'], $data['published_at'], $data['author_id']);
        }

        $tagsInput = $data['tags'] ?? null;
        unset($data['tags']);

        $post->update($data);

        if ($tagsInput !== null) {
            $this->syncPostTags($post, $tagsInput);
        }

        $post->load(['author', 'category', 'tags']);

        return ApiResponse::success(
            new PostResource($post),
            'Post updated successfully'
        );
    }

    /**
     * Remove the specified post from storage.
     */
    public function destroy(Request $request, Post $post): JsonResponse
    {
        $user = $request->user();
        if (! $user || ($user->id !== $post->author_id && ! $user->isAdmin())) {
            $this->logger()->logUnauthorizedAccess('delete_post', $request, [
                'post_id' => $post->id,
            ]);

            return ApiResponse::error(
                'Forbidden. You are not authorized to delete this post.',
                ['authorization' => ['You do not own this post.']],
                403
            );
        }

        $post->delete();

        return ApiResponse::success(
            ['deleted' => true],
            'Post deleted successfully'
        );
    }

    /**
     * Fetch posts from database with eager loading to prevent N+1 queries.
     *
     * @return array{data: array<int, mixed>, pagination: array<string, mixed>}
     */
    private function fetchPostsFromDatabase(GetPostsRequest $request, PostFilter $filter): array
    {
        $perPage = (int) $request->input('per_page', 15);

        $posts = Post::with(['author', 'category', 'tags'])
            ->filter($filter)
            ->cursorPaginate($perPage);

        return [
            'data' => PostResource::collection($posts)->resolve(),
            'pagination' => [
                'per_page' => $posts->perPage(),
                'next_cursor' => $posts->nextCursor()?->encode(),
                'prev_cursor' => $posts->previousCursor()?->encode(),
                'has_more' => $posts->hasMorePages(),
            ],
        ];
    }

    /**
     * Normalize and synchronize post tags without duplicating code paths.
     *
     * @param  array<int, string>  $tagsInput
     */
    private function syncPostTags(Post $post, array $tagsInput): void
    {
        $tagIds = [];
        foreach ($tagsInput as $tagName) {
            $tagSlug = Str::slug($tagName) ?: 'tag-'.Str::lower(Str::random(5));
            $tag = Tag::firstOrCreate(
                ['slug' => $tagSlug],
                ['name' => $tagName]
            );
            $tagIds[] = $tag->id;
        }

        $post->tags()->sync($tagIds);
    }

    private function logger(): SecurityAuditLogger
    {
        return $this->auditLogger ?? app(SecurityAuditLogger::class);
    }
}
