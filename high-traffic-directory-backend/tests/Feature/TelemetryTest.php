<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\Category;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class TelemetryTest extends TestCase
{
    use RefreshDatabase;

    public function test_api_response_contains_telemetry_hud_metadata(): void
    {
        $response = $this->getJson('/api/v1/health');

        $response->assertStatus(200)
            ->assertJsonStructure([
                'status',
                'message',
                'data',
                'meta' => [
                    'telemetry' => [
                        'cache_status',
                        'cache_key',
                        'ttl_remaining_seconds',
                        'execution_time_ms',
                        'queries_count',
                        'eager_loading_active',
                        'pagination_mode',
                        'sql_log',
                    ],
                ],
            ]);

        $this->assertIsFloat($response->json('meta.telemetry.execution_time_ms'));
        $this->assertIsInt($response->json('meta.telemetry.queries_count'));
        $this->assertIsArray($response->json('meta.telemetry.sql_log'));
    }

    public function test_telemetry_accurately_counts_database_queries(): void
    {
        // Query route that executes DB queries
        $user = User::factory()->create();
        Category::create([
            'name' => 'Telemetry Test',
            'slug' => 'telemetry-cat',
            'posts_count' => 0,
        ]);

        $response = $this->getJson('/api/v1/test-telemetry-queries');

        $response->assertStatus(200);
        $queriesCount = $response->json('meta.telemetry.queries_count');
        $this->assertGreaterThanOrEqual(1, $queriesCount);
        $this->assertNotEmpty($response->json('meta.telemetry.sql_log'));
    }
}
