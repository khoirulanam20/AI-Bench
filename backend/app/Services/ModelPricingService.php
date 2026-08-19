<?php

namespace App\Services;

use App\Models\ModelPrice;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use RuntimeException;

class ModelPricingService
{
    private const SUMOPOD_CATALOG_URL = 'https://api-gate.sumopod.com/webhook/sumopod/ai/models';

    private const DEFAULT_PRICING_PER_1M = [0.15, 0.60]; // gpt-4o-mini-ish

    private const HARDCODED_PER_1M = [
        'gpt-4o' => [2.5, 10.0],
        'gpt-4o-mini' => [0.15, 0.60],
        'gpt-4-turbo' => [10.0, 30.0],
        'gpt-3.5-turbo' => [0.50, 1.50],
        'claude-sonnet-4-20250514' => [3.0, 15.0],
        'claude-3-5-haiku-20241022' => [1.0, 5.0],
        'claude-3-opus-20240229' => [15.0, 75.0],
    ];

    /**
     * @return array{count: int, source: string, synced_at: string|null}
     */
    public function sync(?string $baseUrl = null): array
    {
        try {
            return $this->syncFromSumopodApi();
        } catch (\Throwable $e) {
            Log::warning('Sumopod live pricing sync failed, loading seed: '.$e->getMessage());
            return $this->syncFromSeed();
        }
    }

    /**
     * Auto-sync when API key base URL points at Sumopod.
     */
    public function syncIfSumopod(?string $baseUrl): ?array
    {
        if (! $this->isSumopodHost($baseUrl)) {
            return null;
        }

        return $this->sync($baseUrl);
    }

    public function isSumopodHost(?string $baseUrl): bool
    {
        if (! $baseUrl) {
            return false;
        }

        $host = parse_url($baseUrl, PHP_URL_HOST) ?: '';

        return str_contains(strtolower($host), 'sumopod.com');
    }

    /**
     * @return array{0: float, 1: float}|null [input_per_1m, output_per_1m]
     */
    public function pricingFor(string $model): ?array
    {
        $row = ModelPrice::query()->where('model_name', $model)->first();

        if (! $row) {
            $bare = str_contains($model, '/') ? substr($model, strrpos($model, '/') + 1) : $model;
            $row = ModelPrice::query()->where('model_name', $bare)->first()
                ?? ModelPrice::query()->where('model_name', 'like', '%/'.$bare)->first();
        }

        if ($row) {
            return [(float) $row->input_per_1m, (float) $row->output_per_1m];
        }

        return self::HARDCODED_PER_1M[$model]
            ?? self::HARDCODED_PER_1M[str_contains($model, '/') ? substr($model, strrpos($model, '/') + 1) : $model]
            ?? null;
    }

    public function calculateCost(string $model, int $promptTokens, int $completionTokens): float
    {
        $pricing = $this->pricingFor($model) ?? self::DEFAULT_PRICING_PER_1M;

        [$inputPer1m, $outputPer1m] = $pricing;

        return ($promptTokens / 1_000_000 * $inputPer1m)
             + ($completionTokens / 1_000_000 * $outputPer1m);
    }

    /**
     * @return array{count: int, source: string, synced_at: string|null}
     */
    public function status(): array
    {
        $count = ModelPrice::query()->count();
        $latest = ModelPrice::query()->max('synced_at');

        return [
            'count' => $count,
            'source' => ModelPrice::query()->value('source') ?? 'none',
            'synced_at' => $latest,
        ];
    }

    /**
     * @return array{count: int, source: string, synced_at: string|null}
     */
    private function syncFromSumopodApi(): array
    {
        $response = Http::timeout(20)
            ->acceptJson()
            ->get(self::SUMOPOD_CATALOG_URL);

        if ($response->failed()) {
            throw new RuntimeException('HTTP '.$response->status().': '.$response->body());
        }

        $rows = $response->json();
        if (! is_array($rows) || $rows === []) {
            throw new RuntimeException('Empty Sumopod catalog');
        }

        $now = now();
        $count = 0;

        foreach ($rows as $row) {
            $name = $row['model_name'] ?? null;
            if (! is_string($name) || $name === '') {
                continue;
            }

            // Sumopod returns cost per token; convert to $/1M
            $inputPer1m = (float) ($row['input_cost_per_token'] ?? 0) * 1_000_000;
            $outputPer1m = (float) ($row['output_cost_per_token'] ?? 0) * 1_000_000;

            ModelPrice::query()->updateOrCreate(
                ['model_name' => $name],
                [
                    'input_per_1m' => round($inputPer1m, 6),
                    'output_per_1m' => round($outputPer1m, 6),
                    'source' => 'sumopod',
                    'synced_at' => $now,
                ]
            );
            $count++;
        }

        if ($count === 0) {
            throw new RuntimeException('No models parsed from Sumopod catalog');
        }

        return [
            'count' => $count,
            'source' => 'sumopod_live',
            'synced_at' => $now->toIso8601String(),
        ];
    }

    /**
     * @return array{count: int, source: string, synced_at: string|null}
     */
    private function syncFromSeed(): array
    {
        $path = database_path('data/sumopod_model_prices.json');
        if (! is_file($path)) {
            throw new RuntimeException('Seed file missing: '.$path);
        }

        $rows = json_decode(file_get_contents($path), true);
        if (! is_array($rows) || $rows === []) {
            throw new RuntimeException('Invalid seed JSON');
        }

        $now = now();
        $count = 0;

        foreach ($rows as $row) {
            $name = $row['model_name'] ?? null;
            if (! is_string($name) || $name === '') {
                continue;
            }

            ModelPrice::query()->updateOrCreate(
                ['model_name' => $name],
                [
                    'input_per_1m' => (float) ($row['input_per_1m'] ?? 0),
                    'output_per_1m' => (float) ($row['output_per_1m'] ?? 0),
                    'source' => 'sumopod_seed',
                    'synced_at' => $now,
                ]
            );
            $count++;
        }

        return [
            'count' => $count,
            'source' => 'sumopod_seed',
            'synced_at' => $now->toIso8601String(),
        ];
    }
}
