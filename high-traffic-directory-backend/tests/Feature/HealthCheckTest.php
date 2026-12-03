<?php

declare(strict_types=1);

namespace Tests\Feature;

use Tests\TestCase;

class HealthCheckTest extends TestCase
{
    public function test_health_check_endpoint_returns_success_envelope(): void
    {
        $response = $this->getJson('/api/v1/health');

        $response->assertStatus(200)
            ->assertJson([
                'status' => 'success',
                'message' => 'API is operational',
                'data' => [
                    'app' => 'ScaleStack High-Traffic Directory API',
                    'php_version' => PHP_VERSION,
                ],
            ]);
    }
}
