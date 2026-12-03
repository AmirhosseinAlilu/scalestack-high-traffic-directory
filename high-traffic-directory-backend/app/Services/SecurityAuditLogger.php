<?php

declare(strict_types=1);

namespace App\Services;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;

class SecurityAuditLogger
{
    /**
     * Log an authentication-related event without exposing secrets or raw credentials.
     *
     * @param  array<string, mixed>  $context
     */
    public function logAuthEvent(string $event, string $level = 'info', ?Request $request = null, array $context = []): void
    {
        $payload = array_merge($this->baseContext($request), $context, [
            'event' => $event,
        ]);

        if (isset($payload['email']) && is_string($payload['email'])) {
            $payload['email'] = $this->maskEmail($payload['email']);
        }

        $this->write($level, "auth.{$event}", $payload);
    }

    /**
     * Log an unauthorized access or privilege escalation attempt.
     *
     * @param  array<string, mixed>  $context
     */
    public function logUnauthorizedAccess(string $action, ?Request $request = null, array $context = []): void
    {
        $payload = array_merge($this->baseContext($request), $context, [
            'event' => 'unauthorized_access',
            'action' => $action,
        ]);

        $this->write('warning', "security.unauthorized.{$action}", $payload);
    }

    /**
     * Log sensitive administrative or system maintenance actions.
     *
     * @param  array<string, mixed>  $context
     */
    public function logAdminAction(string $action, ?Request $request = null, array $context = []): void
    {
        $payload = array_merge($this->baseContext($request), $context, [
            'event' => 'admin_action',
            'action' => $action,
        ]);

        $this->write('notice', "security.admin.{$action}", $payload);
    }

    /**
     * Log suspicious parameter abuse or resource exhaustion probes.
     *
     * @param  array<string, mixed>  $context
     */
    public function logSuspiciousActivity(string $reason, ?Request $request = null, array $context = []): void
    {
        $payload = array_merge($this->baseContext($request), $context, [
            'event' => 'suspicious_activity',
            'reason' => $reason,
        ]);

        $this->write('warning', "security.suspicious.{$reason}", $payload);
    }

    /**
     * Build standard request metadata for audit trails.
     *
     * @return array{ip: ?string, method: ?string, path: ?string, user_id: ?int, user_agent: ?string, timestamp: string}
     */
    private function baseContext(?Request $request): array
    {
        $resolvedRequest = $request ?? request();
        $user = $resolvedRequest->user('sanctum') ?? $resolvedRequest->user();

        return [
            'ip' => $resolvedRequest->ip(),
            'method' => $resolvedRequest->method(),
            'path' => $resolvedRequest->path(),
            'user_id' => $user?->id,
            'user_agent' => substr((string) $resolvedRequest->userAgent(), 0, 200) ?: null,
            'timestamp' => now()->toIso8601String(),
        ];
    }

    private function maskEmail(string $email): string
    {
        $parts = explode('@', $email, 2);
        if (count($parts) !== 2) {
            return '***';
        }

        [$local, $domain] = $parts;
        $visible = substr($local, 0, min(2, strlen($local)));

        return "{$visible}***@{$domain}";
    }

    /**
     * @param  array<string, mixed>  $context
     */
    private function write(string $level, string $message, array $context): void
    {
        match ($level) {
            'warning' => Log::channel('security')->warning($message, $context),
            'error' => Log::channel('security')->error($message, $context),
            'notice' => Log::channel('security')->notice($message, $context),
            default => Log::channel('security')->info($message, $context),
        };
    }
}
