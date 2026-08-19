<?php

namespace Tests\Feature;

use App\Models\User;
use App\Models\Prompt;
use App\Models\BenchmarkRun;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class BenchmarkTest extends TestCase
{
    use RefreshDatabase;

    private User $user;
    private string $token;

    protected function setUp(): void
    {
        parent::setUp();
        $this->user = User::factory()->create(['role' => 'developer']);
        $this->token = $this->user->createToken('test')->plainTextToken;
    }

    public function test_user_can_list_benchmarks(): void
    {
        BenchmarkRun::factory()->count(3)->create(['user_id' => $this->user->id]);

        $response = $this->withHeader('Authorization', 'Bearer ' . $this->token)
            ->getJson('/api/benchmarks');

        $response->assertOk();
    }

    public function test_user_can_get_dashboard(): void
    {
        $response = $this->withHeader('Authorization', 'Bearer ' . $this->token)
            ->getJson('/api/dashboard');

        $response->assertOk();
        $response->assertJsonStructure(['stats', 'recent_runs']);
    }

    public function test_user_can_view_benchmark(): void
    {
        $run = BenchmarkRun::factory()->create(['user_id' => $this->user->id]);

        $response = $this->withHeader('Authorization', 'Bearer ' . $this->token)
            ->getJson("/api/benchmarks/{$run->id}");

        $response->assertOk();
    }

    public function test_unauthenticated_user_cannot_access_api(): void
    {
        $response = $this->getJson('/api/dashboard');
        $response->assertStatus(401);
    }
}
