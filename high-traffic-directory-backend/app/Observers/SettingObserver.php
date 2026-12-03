<?php

declare(strict_types=1);

namespace App\Observers;

use App\Models\SiteSetting;
use App\Services\CacheRegistryService;
use Illuminate\Support\Facades\Cache;

class SettingObserver
{
    /**
     * Handle the SiteSetting "saved" event.
     */
    public function saved(SiteSetting $setting): void
    {
        Cache::forget(CacheRegistryService::SITE_SETTINGS_KEY);
    }

    /**
     * Handle the SiteSetting "deleted" event.
     */
    public function deleted(SiteSetting $setting): void
    {
        Cache::forget(CacheRegistryService::SITE_SETTINGS_KEY);
    }
}
