<?php

namespace Tests\Feature;

use App\Models\User;
use App\Models\Prompt;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PromptTest extends TestCase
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

    public function test_user_can_list_prompts(): void
    {
        Prompt::factory()->count(3)->create(['user_id' => $this->user->id]);

        $response = $this->withHeader('Authorization', 'Bearer ' . $this->token)
            ->getJson('/api/prompts');

        $response->assertOk();
        $response->assertJsonCount(3, 'data');
    }

    public function test_user_can_create_prompt(): void
    {
        $response = $this->withHeader('Authorization', 'Bearer ' . $this->token)
            ->postJson('/api/prompts', [
                'title' => 'Test Prompt',
                'content' => 'Translate {{input_text}} to {{language}}',
                'variables' => ['input_text' => '', 'language' => ''],
            ]);

        $response->assertStatus(201);
        $this->assertDatabaseHas('prompts', ['title' => 'Test Prompt']);
    }

    public function test_user_can_update_prompt(): void
    {
        $prompt = Prompt::factory()->create(['user_id' => $this->user->id]);

        $response = $this->withHeader('Authorization', 'Bearer ' . $this->token)
            ->putJson("/api/prompts/{$prompt->id}", [
                'title' => 'Updated Title',
            ]);

        $response->assertOk();
        $this->assertDatabaseHas('prompts', ['id' => $prompt->id, 'title' => 'Updated Title']);
    }

    public function test_user_can_delete_prompt(): void
    {
        $prompt = Prompt::factory()->create(['user_id' => $this->user->id]);

        $response = $this->withHeader('Authorization', 'Bearer ' . $this->token)
            ->deleteJson("/api/prompts/{$prompt->id}");

        $response->assertOk();
        $this->assertDatabaseMissing('prompts', ['id' => $prompt->id]);
    }

    public function test_user_can_toggle_favorite(): void
    {
        $prompt = Prompt::factory()->create(['user_id' => $this->user->id, 'is_favorite' => false]);

        $response = $this->withHeader('Authorization', 'Bearer ' . $this->token)
            ->postJson("/api/prompts/{$prompt->id}/favorite");

        $response->assertOk();
        $this->assertDatabaseHas('prompts', ['id' => $prompt->id, 'is_favorite' => true]);
    }

    public function test_user_cannot_access_other_users_prompt(): void
    {
        $otherUser = User::factory()->create();
        $prompt = Prompt::factory()->create(['user_id' => $otherUser->id]);

        $response = $this->withHeader('Authorization', 'Bearer ' . $this->token)
            ->getJson("/api/prompts/{$prompt->id}");

        $response->assertStatus(403);
    }
}
