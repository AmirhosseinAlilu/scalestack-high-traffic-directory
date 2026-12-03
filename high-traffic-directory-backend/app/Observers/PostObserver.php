<?php

declare(strict_types=1);

namespace App\Observers;

use App\Models\Post;
use App\Services\CacheRegistryService;

class PostObserver
{
    public function __construct(private CacheRegistryService $cacheRegistry)
    {
    }

    /**
     * Handle the Post "created" event.
     */
    public function created(Post $post): void
    {
        if ($post->category) {
            $post->category->increment('posts_count');
        }

        $this->cacheRegistry->flushFeedCaches();
        $this->cacheRegistry->flushWidgetCaches();
    }

    /**
     * Handle the Post "updated" event.
     */
    public function updated(Post $post): void
    {
        $this->cacheRegistry->flushFeedCaches();
        $this->cacheRegistry->flushWidgetCaches();
    }

    /**
     * Handle the Post "deleted" event.
     */
    public function deleted(Post $post): void
    {
        if ($post->category && $post->category->posts_count > 0) {
            $post->category->decrement('posts_count');
        }

        $this->cacheRegistry->flushFeedCaches();
        $this->cacheRegistry->flushWidgetCaches();
    }
}
