<?php

declare(strict_types=1);

use App\Http\Controllers\Api\V1\AuthController;
use App\Http\Controllers\Api\V1\DevCacheController;
use App\Http\Controllers\Api\V1\PostController;
use App\Http\Controllers\Api\V1\UploadController;
use App\Http\Controllers\Api\V1\WidgetController;
use App\Http\Responses\ApiResponse;
use App\Models\Category;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->group(function (): void {
    // 1. Health check & Telemetry Ping
    Route::get('/health', function (): JsonResponse {
        return ApiResponse::success([
            'app' => 'ScaleStack High-Traffic Directory API',
            'php_version' => PHP_VERSION,
            'environment' => config('app.env'),
            'timestamp' => now()->toIso8601String(),
        ], 'API is operational');
    });

    // 2. Authentication & Rate-limited Login / Register / Password Reset
    Route::prefix('auth')->group(function (): void {
        Route::post('/register', [AuthController::class, 'register'])->middleware('throttle:auth-register');
        Route::post('/login', [AuthController::class, 'login'])->middleware('throttle:auth-login');
        Route::post('/forgot-password', [AuthController::class, 'forgotPassword'])->middleware('throttle:auth-forgot-password');
        Route::post('/reset-password', [AuthController::class, 'resetPassword'])->middleware('throttle:auth-reset-password');

        Route::middleware('auth:sanctum')->group(function (): void {
            Route::post('/logout', [AuthController::class, 'logout']);
            Route::post('/logout-all', [AuthController::class, 'logoutAll']);
            Route::get('/me', [AuthController::class, 'me']);
        });
    });

    // 3. Public Read Endpoints (Rate limited to 60 req/min)
    Route::middleware('throttle:api-read')->group(function (): void {
        Route::get('/posts', [PostController::class, 'index']);
        Route::get('/posts/{slug}', [PostController::class, 'show']);
        Route::get('/widgets/sidebar', [WidgetController::class, 'sidebar']);
    });

    // 4. Authenticated Mutation Endpoints (Requires valid Sanctum Bearer token)
    Route::middleware(['auth:sanctum', 'throttle:api-write'])->group(function (): void {
        Route::post('/posts', [PostController::class, 'store']);
        Route::put('/posts/{post}', [PostController::class, 'update']);
        Route::delete('/posts/{post}', [PostController::class, 'destroy']);

        Route::post('/uploads/image', [UploadController::class, 'storeImage'])->middleware('throttle:uploads');

        // Admin-only operations
        Route::post('/dev/cache/flush', [DevCacheController::class, 'flush']);
    });

    // 5. Test/Dev route only available in local or testing environments
    if (app()->environment('local', 'testing')) {
        Route::get('/test-telemetry-queries', function (): JsonResponse {
            $usersCount = User::count();
            $categories = Category::all();

            return ApiResponse::success([
                'users_count' => $usersCount,
                'categories_count' => $categories->count(),
            ], 'Telemetry queries verified');
        });
    }
});
