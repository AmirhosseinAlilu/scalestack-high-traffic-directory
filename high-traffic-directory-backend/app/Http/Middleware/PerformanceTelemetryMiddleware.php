<?php

declare(strict_types=1);

namespace App\Http\Middleware;

use App\Services\PerformanceTelemetryService;
use Closure;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class PerformanceTelemetryMiddleware
{
    public function __construct(private PerformanceTelemetryService $telemetry)
    {
    }

    /**
     * Handle incoming request and inject live performance telemetry into API JSON responses.
     *
     * @param Request $request
     * @param Closure(Request): Response $next
     * @return Response
     */
    public function handle(Request $request, Closure $next): Response
    {
        // Reset telemetry state for fresh request lifecycle
        $this->telemetry->reset();

        $response = $next($request);

        if ($response instanceof JsonResponse) {
            $data = $response->getData(true);

            if (is_array($data)) {
                $telemetryData = $this->telemetry->toArray();

                if (!isset($data['meta'])) {
                    $data['meta'] = [];
                }

                $existingTelemetry = $data['meta']['telemetry'] ?? [];
                $data['meta']['telemetry'] = array_merge($telemetryData, $existingTelemetry);

                // Always take latest execution time and query count from service
                $data['meta']['telemetry']['execution_time_ms'] = $telemetryData['execution_time_ms'];
                $data['meta']['telemetry']['queries_count'] = $telemetryData['queries_count'];
                $data['meta']['telemetry']['sql_log'] = $telemetryData['sql_log'];

                $response->setData($data);
            }
        }

        return $response;
    }
}
