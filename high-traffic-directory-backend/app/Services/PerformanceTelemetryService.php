<?php

declare(strict_types=1);

namespace App\Services;

use DateTimeInterface;
use Illuminate\Support\Facades\DB;

class PerformanceTelemetryService
{
    private float $startTime;

    /**
     * @var list<array{sql: string, time_ms: float}>
     */
    private array $queries = [];

    private string $cacheStatus = 'BYPASSED';

    private ?string $cacheKey = null;

    private int $ttlRemainingSeconds = 0;

    private bool $eagerLoadingActive = true;

    private string $paginationMode = 'none';

    private bool $isListening = false;

    public function __construct()
    {
        $this->startTime = defined('LARAVEL_START') ? LARAVEL_START : microtime(true);
        $this->startListening();
    }

    /**
     * Start listening to database query events.
     */
    public function startListening(): void
    {
        if ($this->isListening) {
            return;
        }

        $this->isListening = true;

        DB::listen(function ($query): void {
            $sql = $this->interpolateQuery($query->sql, $query->bindings);
            $this->queries[] = [
                'sql' => $sql,
                'time_ms' => round((float) $query->time, 2),
            ];
        });
    }

    /**
     * Interpolate query bindings into raw SQL for HUD inspection.
     *
     * @param  array<int|string, mixed>  $bindings
     */
    private function interpolateQuery(string $sql, array $bindings): string
    {
        if (empty($bindings)) {
            return $sql;
        }

        foreach ($bindings as $binding) {
            $value = match (true) {
                is_numeric($binding) => (string) $binding,
                is_bool($binding) => $binding ? '1' : '0',
                is_null($binding) => 'NULL',
                $binding instanceof DateTimeInterface => "'".$binding->format('Y-m-d H:i:s')."'",
                default => "'".addslashes((string) $binding)."'",
            };

            $sql = preg_replace('/(\?)/', $value, $sql, 1) ?? $sql;
        }

        // Redact sensitive secrets from SQL telemetry log
        $sql = preg_replace('/(\$2y\$\d+\$[A-Za-z0-9.\/]{53})/', '[REDACTED_PASSWORD_HASH]', $sql) ?? $sql;
        $sql = preg_replace('/(password\s*=\s*)(\'[^\']+\')/i', '$1\'[REDACTED]\'', $sql) ?? $sql;
        $sql = preg_replace('/(remember_token\s*=\s*)(\'[^\']+\')/i', '$1\'[REDACTED]\'', $sql) ?? $sql;

        return $sql;
    }

    public function setCacheStatus(string $status): self
    {
        $this->cacheStatus = $status;

        return $this;
    }

    public function setCacheKey(?string $key): self
    {
        $this->cacheKey = $key;

        return $this;
    }

    public function setTtlRemainingSeconds(int $seconds): self
    {
        $this->ttlRemainingSeconds = max(0, $seconds);

        return $this;
    }

    public function setEagerLoadingActive(bool $active): self
    {
        $this->eagerLoadingActive = $active;

        return $this;
    }

    public function setPaginationMode(string $mode): self
    {
        $this->paginationMode = $mode;

        return $this;
    }

    /**
     * Build the telemetry telemetry HUD payload.
     *
     * @return array{
     *     cache_status: string,
     *     cache_key: ?string,
     *     ttl_remaining_seconds: int,
     *     execution_time_ms: float,
     *     queries_count: int,
     *     eager_loading_active: bool,
     *     pagination_mode: string,
     *     sql_log: list<array{sql: string, time_ms: float}>
     * }
     */
    public function toArray(): array
    {
        $executionTimeMs = round((microtime(true) - $this->startTime) * 1000, 2);
        $canViewSensitiveDetails = ! app()->environment('production')
            || (bool) (request()->user('sanctum')?->isAdmin() ?? false);

        return [
            'cache_status' => $this->cacheStatus,
            'cache_key' => $canViewSensitiveDetails ? $this->cacheKey : null,
            'ttl_remaining_seconds' => $this->ttlRemainingSeconds,
            'execution_time_ms' => max(0.1, $executionTimeMs),
            'queries_count' => count($this->queries),
            'eager_loading_active' => $this->eagerLoadingActive,
            'pagination_mode' => $this->paginationMode,
            'sql_log' => $canViewSensitiveDetails ? $this->queries : [],
        ];
    }

    public function reset(): void
    {
        $this->queries = [];
        $this->cacheStatus = 'BYPASSED';
        $this->cacheKey = null;
        $this->ttlRemainingSeconds = 0;
        $this->eagerLoadingActive = true;
        $this->paginationMode = 'none';
        $this->startTime = microtime(true);
    }
}
