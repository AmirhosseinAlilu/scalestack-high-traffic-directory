<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Responses\ApiResponse;
use App\Services\CacheRegistryService;
use App\Services\PerformanceTelemetryService;
use App\Services\SecurityAuditLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class DevCacheController extends Controller
{
    public function __construct(
        private CacheRegistryService $cacheRegistry,
        private PerformanceTelemetryService $telemetry,
        private ?SecurityAuditLogger $auditLogger = null,
    ) {}

    /**
     * Flush all tracked platform and feed cache keys on demand (Admin only).
     */
    public function flush(Request $request): JsonResponse
    {
        $this->telemetry->setPaginationMode('none');
        $this->telemetry->setCacheStatus('BYPASSED');

        if (! $request->user() || ! $request->user()->isAdmin()) {
            ($this->auditLogger ?? app(SecurityAuditLogger::class))
                ->logUnauthorizedAccess('cache_flush', $request);

            return ApiResponse::error(
                'Forbidden. Only administrators may flush platform caches.',
                ['authorization' => ['Administrator privileges are required.']],
                403
            );
        }

        $result = $this->cacheRegistry->flushAllTracked();

        ($this->auditLogger ?? app(SecurityAuditLogger::class))
            ->logAdminAction('cache_flush', $request, [
                'flushed_keys_count' => $result['flushed_keys_count'],
            ]);

        return ApiResponse::success([
            'flushed' => true,
            'flushed_keys_count' => $result['flushed_keys_count'],
            'timestamp' => now()->toIso8601String(),
        ], 'All tracked cache keys were flushed successfully');
    }
}
