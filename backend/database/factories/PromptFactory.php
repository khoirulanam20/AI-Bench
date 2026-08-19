<?php

namespace Database\Factories;

use App\Models\User;
use App\Models\Prompt;
use Illuminate\Database\Eloquent\Factories\Factory;

class PromptFactory extends Factory
{
    protected $model = Prompt::class;

    public function definition(): array
    {
        return [
            'user_id' => User::factory(),
            'title' => fake()->sentence(3),
            'content' => 'Translate the following text to {{language}}: {{input_text}}',
            'variables' => ['language' => '', 'input_text' => ''],
            'is_favorite' => false,
        ];
    }
}
