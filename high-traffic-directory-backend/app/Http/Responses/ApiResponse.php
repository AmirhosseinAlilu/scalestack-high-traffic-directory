<?php

declare(strict_types=1);

namespace App\Http\Responses;

use App\Services\PerformanceTelemetryService;
use Illuminate\Http\JsonResponse;

class ApiResponse
{
    /**
     * Build unified success JSON response.
     *
     * @param  array<string, mixed>  $meta
     */
    public static function success(
        mixed $data = null,
        string $message = 'Request completed successfully',
        array $meta = [],
        int $status = 200
    ): JsonResponse {
        $telemetryService = app(PerformanceTelemetryService::class);

        $responseMeta = array_merge([
            'telemetry' => $telemetryService->toArray(),
        ], $meta);

        return response()->json([
            'status' => 'success',
            'message' => $message,
            'data' => $data,
            'meta' => $responseMeta,
        ], $status);
    }

    /**
     * Build unified error JSON response.
     *
     * @param  array<string, mixed>  $meta
     */
    public static function error(
        string $message = 'An error occurred',
        mixed $errors = null,
        int $status = 400,
        array $meta = []
    ): JsonResponse {
        $telemetryService = app(PerformanceTelemetryService::class);

        $responseMeta = array_merge([
            'telemetry' => $telemetryService->toArray(),
        ], $meta);

        return response()->json([
            'status' => 'error',
            'message' => $message,
            'errors' => $errors,
            'meta' => $responseMeta,
        ], $status);
    }
}
