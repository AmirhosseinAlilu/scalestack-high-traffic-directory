<?php

declare(strict_types=1);

namespace App\Observers;

use App\Models\Category;
use App\Services\CacheRegistryService;
use Illuminate\Support\Facades\Cache;

class CategoryObserver
{
    /**
     * Handle the Category "saved" event (covers created and updated).
     */
    public function saved(Category $category): void
    {
        Cache::forget(CacheRegistryService::CATEGORIES_TREE_KEY);
    }

    /**
     * Handle the Category "deleted" event.
     */
    public function deleted(Category $category): void
    {
        Cache::forget(CacheRegistryService::CATEGORIES_TREE_KEY);
    }
}
