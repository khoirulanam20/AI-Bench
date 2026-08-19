<?php

namespace Database\Factories;

use App\Models\User;
use App\Models\BenchmarkRun;
use Illuminate\Database\Eloquent\Factories\Factory;

class BenchmarkRunFactory extends Factory
{
    protected $model = BenchmarkRun::class;

    public function definition(): array
    {
        return [
            'user_id' => User::factory(),
            'prompt_id' => null,
            'status' => fake()->randomElement(['pending', 'processing', 'completed', 'failed']),
            'total_cost' => fake()->randomFloat(6, 0, 10),
        ];
    }
}
