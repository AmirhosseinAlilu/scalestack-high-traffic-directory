<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\UploadImageRequest;
use App\Http\Responses\ApiResponse;
use App\Services\PerformanceTelemetryService;
use App\Services\SecureFileUploadService;
use App\Services\SecurityAuditLogger;
use Illuminate\Http\JsonResponse;
use InvalidArgumentException;

class UploadController extends Controller
{
    public function __construct(
        private SecureFileUploadService $uploadService,
        private PerformanceTelemetryService $telemetry,
        private ?SecurityAuditLogger $auditLogger = null,
    ) {}

    /**
     * Validate, re-encode, and store an uploaded image securely.
     */
    public function storeImage(UploadImageRequest $request): JsonResponse
    {
        $this->telemetry->setPaginationMode('none');

        $directory = (string) $request->input('directory', 'uploads');

        try {
            $url = $this->uploadService->storeImage($request->file('image'), $directory);
        } catch (InvalidArgumentException $e) {
            ($this->auditLogger ?? app(SecurityAuditLogger::class))
                ->logSuspiciousActivity('invalid_file_upload', $request, [
                    'reason' => $e->getMessage(),
                ]);

            return ApiResponse::error(
                $e->getMessage(),
                ['image' => [$e->getMessage()]],
                422
            );
        }

        ($this->auditLogger ?? app(SecurityAuditLogger::class))
            ->logAuthEvent('image_uploaded', 'info', $request, [
                'directory' => $directory,
            ]);

        return ApiResponse::success(
            ['url' => $url],
            'Image sanitized and stored successfully',
            [],
            201
        );
    }
}
