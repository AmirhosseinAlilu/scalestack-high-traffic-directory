<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\ForgotPasswordRequest;
use App\Http\Requests\LoginRequest;
use App\Http\Requests\RegisterRequest;
use App\Http\Requests\ResetPasswordRequest;
use App\Http\Resources\UserResource;
use App\Http\Responses\ApiResponse;
use App\Models\User;
use App\Notifications\PasswordResetLinkNotification;
use App\Services\PerformanceTelemetryService;
use App\Services\SecurityAuditLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Password;

class AuthController extends Controller
{
    public function __construct(
        private PerformanceTelemetryService $telemetry,
        private ?SecurityAuditLogger $auditLogger = null,
    ) {}

    /**
     * Register a new non-admin user and issue a time-bounded Sanctum token.
     */
    public function register(RegisterRequest $request): JsonResponse
    {
        $this->telemetry->setPaginationMode('none');

        $validated = $request->validated();
        $validated['password'] = Hash::make($validated['password']);
        $validated['is_admin'] = false;

        $user = User::create($validated);
        $expiresAt = $this->tokenExpiry();
        $token = $user->createToken('auth-token', ['*'], $expiresAt)->plainTextToken;

        $this->logger()->logAuthEvent('register', 'info', $request, [
            'user_id' => $user->id,
            'email' => $user->email,
        ]);

        return ApiResponse::success([
            'user' => new UserResource($user),
            'access_token' => $token,
            'token_type' => 'Bearer',
            'expires_at' => $expiresAt->toIso8601String(),
        ], 'Account created successfully', [], 201);
    }

    /**
     * Authenticate user credentials and return a time-bounded bearer token.
     */
    public function login(LoginRequest $request): JsonResponse
    {
        $this->telemetry->setPaginationMode('none');

        $email = (string) $request->input('email');
        $user = User::where('email', $email)->first();

        if (! $user || ! Hash::check((string) $request->input('password'), $user->password)) {
            $this->logger()->logAuthEvent('login_failed', 'warning', $request, [
                'email' => $email,
            ]);

            return ApiResponse::error(
                'Invalid credentials',
                ['credentials' => ['The provided email or password is incorrect.']],
                401
            );
        }

        $expiresAt = $this->tokenExpiry();
        $token = $user->createToken('auth-token', ['*'], $expiresAt)->plainTextToken;

        $this->logger()->logAuthEvent('login_success', 'info', $request, [
            'user_id' => $user->id,
            'email' => $user->email,
            'is_admin' => $user->isAdmin(),
        ]);

        return ApiResponse::success([
            'user' => new UserResource($user),
            'access_token' => $token,
            'token_type' => 'Bearer',
            'expires_at' => $expiresAt->toIso8601String(),
            'is_admin' => $user->isAdmin(),
        ], 'Signed in successfully');
    }

    /**
     * Invalidate and revoke the current access token.
     */
    public function logout(Request $request): JsonResponse
    {
        $this->telemetry->setPaginationMode('none');

        $user = $request->user();
        if ($user && $user->currentAccessToken()) {
            $user->currentAccessToken()->delete();
            $this->logger()->logAuthEvent('logout', 'info', $request, ['user_id' => $user->id]);
        }

        return ApiResponse::success(
            ['revoked' => true],
            'Signed out and access token revoked'
        );
    }

    /**
     * Revoke all active access tokens across every device for the authenticated user.
     */
    public function logoutAll(Request $request): JsonResponse
    {
        $this->telemetry->setPaginationMode('none');

        $user = $request->user();
        if ($user) {
            $revokedCount = $user->tokens()->delete();
            $this->logger()->logAuthEvent('logout_all', 'notice', $request, [
                'user_id' => $user->id,
                'revoked_count' => $revokedCount,
            ]);
        }

        return ApiResponse::success(
            ['revoked_all' => true],
            'All active sessions across every device have been revoked'
        );
    }

    /**
     * Initiate password reset without enumerating existing accounts.
     */
    public function forgotPassword(ForgotPasswordRequest $request): JsonResponse
    {
        $this->telemetry->setPaginationMode('none');

        $email = (string) $request->input('email');
        $user = User::where('email', $email)->first();

        if ($user) {
            $token = Password::broker()->createToken($user);

            try {
                $user->notify(new PasswordResetLinkNotification($token));
                $this->logger()->logAuthEvent('password_reset_requested', 'notice', $request, [
                    'user_id' => $user->id,
                    'email' => $email,
                ]);
            } catch (\Throwable $e) {
                $this->logger()->logAuthEvent('password_reset_mail_failed', 'error', $request, [
                    'user_id' => $user->id,
                    'email' => $email,
                    'error' => $e->getMessage(),
                ]);
            }
        } else {
            $this->logger()->logAuthEvent('password_reset_unknown_email', 'info', $request, [
                'email' => $email,
            ]);
        }

        return ApiResponse::success(
            ['requested' => true],
            'If an account exists with this email, a password reset link has been sent.'
        );
    }

    /**
     * Complete password reset using a verified token and revoke all existing access tokens.
     */
    public function resetPassword(ResetPasswordRequest $request): JsonResponse
    {
        $this->telemetry->setPaginationMode('none');

        $email = (string) $request->input('email');
        $token = (string) $request->input('token');
        $user = User::where('email', $email)->first();

        if (! $user || ! Password::broker()->tokenExists($user, $token)) {
            $this->logger()->logAuthEvent('password_reset_failed', 'warning', $request, [
                'email' => $email,
            ]);

            return ApiResponse::error(
                'The password reset token is invalid or has expired.',
                ['token' => ['Invalid or expired token']],
                422
            );
        }

        $user->forceFill([
            'password' => Hash::make((string) $request->input('password')),
        ])->save();

        Password::broker()->deleteToken($user);
        $user->tokens()->delete();

        $this->logger()->logAuthEvent('password_reset_succeeded', 'notice', $request, [
            'user_id' => $user->id,
            'email' => $email,
        ]);

        return ApiResponse::success(
            ['reset' => true],
            'Password updated successfully and all prior sessions have been revoked.'
        );
    }

    /**
     * Retrieve the authenticated user profile.
     */
    public function me(Request $request): JsonResponse
    {
        $this->telemetry->setPaginationMode('none');

        $user = $request->user();

        return ApiResponse::success([
            'user' => new UserResource($user),
            'is_admin' => $user->isAdmin(),
        ], 'User profile retrieved successfully');
    }

    private function tokenExpiry(): Carbon
    {
        $minutes = (int) config('sanctum.expiration', 1440);

        return now()->addMinutes(max(5, $minutes));
    }

    private function logger(): SecurityAuditLogger
    {
        return $this->auditLogger ?? app(SecurityAuditLogger::class);
    }
}
