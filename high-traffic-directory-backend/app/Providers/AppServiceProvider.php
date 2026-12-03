<?php

declare(strict_types=1);

namespace App\Providers;

use App\Models\Category;
use App\Models\Post;
use App\Models\SiteSetting;
use App\Observers\CategoryObserver;
use App\Observers\PostObserver;
use App\Observers\SettingObserver;
use App\Services\CacheRegistryService;
use App\Services\PerformanceTelemetryService;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        $this->app->singleton(PerformanceTelemetryService::class, function () {
            return new PerformanceTelemetryService;
        });

        $this->app->singleton(CacheRegistryService::class, function () {
            return new CacheRegistryService;
        });
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        // Eagerly resolve telemetry service so DB::listen is registered immediately
        $this->app->make(PerformanceTelemetryService::class);

        // Register Eloquent observers for automatic cache invalidation
        Post::observe(PostObserver::class);
        Category::observe(CategoryObserver::class);
        SiteSetting::observe(SettingObserver::class);

        $this->configureRateLimiters();
    }

    private function configureRateLimiters(): void
    {
        RateLimiter::for('auth-register', fn (Request $request) => Limit::perMinute(10)->by('register|'.$request->ip()));

        RateLimiter::for('auth-login', fn (Request $request) => [
            Limit::perMinute(5)->by('login|'.strtolower((string) $request->input('email')).'|'.$request->ip()),
            Limit::perMinute(20)->by('login-ip|'.$request->ip()),
        ]);

        RateLimiter::for('auth-forgot-password', fn (Request $request) => Limit::perMinute(3)->by('forgot|'.$request->ip()));

        RateLimiter::for('auth-reset-password', fn (Request $request) => Limit::perMinute(5)->by('reset|'.$request->ip()));

        RateLimiter::for('api-read', fn (Request $request) => Limit::perMinute(60)->by('read|'.($request->user('sanctum')?->id ?: $request->ip())));

        RateLimiter::for('api-write', fn (Request $request) => Limit::perMinute(30)->by('write|'.($request->user()?->id ?: $request->ip())));

        RateLimiter::for('uploads', fn (Request $request) => Limit::perMinute(10)->by('uploads|'.($request->user()?->id ?: $request->ip())));
    }
}
