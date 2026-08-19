<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AdminTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;
    private string $adminToken;

    protected function setUp(): void
    {
        parent::setUp();
        $this->admin = User::factory()->create(['role' => 'admin']);
        $this->adminToken = $this->admin->createToken('test')->plainTextToken;
    }

    public function test_admin_can_list_users(): void
    {
        User::factory()->count(3)->create();

        $response = $this->withHeader('Authorization', 'Bearer ' . $this->adminToken)
            ->getJson('/api/admin/users');

        $response->assertOk();
    }

    public function test_admin_can_update_user_role(): void
    {
        $user = User::factory()->create(['role' => 'developer']);

        $response = $this->withHeader('Authorization', 'Bearer ' . $this->adminToken)
            ->putJson("/api/admin/users/{$user->id}", ['role' => 'admin']);

        $response->assertOk();
        $this->assertDatabaseHas('users', ['id' => $user->id, 'role' => 'admin']);
    }

    public function test_non_admin_cannot_access_admin_routes(): void
    {
        $developer = User::factory()->create(['role' => 'developer']);
        $devToken = $developer->createToken('test')->plainTextToken;

        $response = $this->withHeader('Authorization', 'Bearer ' . $devToken)
            ->getJson('/api/admin/users');

        $response->assertStatus(403);
    }

    public function test_admin_can_get_settings(): void
    {
        $response = $this->withHeader('Authorization', 'Bearer ' . $this->adminToken)
            ->getJson('/api/admin/settings');

        $response->assertOk();
        $response->assertJsonStructure(['budget_alert_threshold', 'monthly_budget_limit']);
    }

    public function test_admin_can_update_settings(): void
    {
        $response = $this->withHeader('Authorization', 'Bearer ' . $this->adminToken)
            ->putJson('/api/admin/settings', [
                'budget_alert_threshold' => 200,
                'monthly_budget_limit' => 1000,
            ]);

        $response->assertOk();
    }
}
