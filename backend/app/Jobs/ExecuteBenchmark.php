<?php

namespace App\Jobs;

use App\Models\BenchmarkRun;
use App\Models\BenchmarkResult;
use App\Models\ApiKey;
use App\Services\EncryptionService;
use App\Services\ProviderService;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\Log;

class ExecuteBenchmark implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public int $tries = 3;
    public int $timeout = 300;

    public function __construct(
        public int $runId,
        public string $promptContent,
        public array $variables,
        public array $models,
        public int $iterations = 1,
    ) {}

    public function handle(ProviderService $providerService, EncryptionService $encryption): void
    {
        $run = BenchmarkRun::find($this->runId);
        if (!$run) return;

        $run->update(['status' => 'processing']);

        $totalCost = 0;
        $filledPrompt = $this->fillTemplate($this->promptContent, $this->variables);

        foreach ($this->models as $model) {
            for ($i = 0; $i < $this->iterations; $i++) {
                try {
                    $apiKey = ApiKey::where('user_id', $run->user_id)
                        ->whereJsonContains('models', $model)
                        ->first();

                    if (!$apiKey) {
                        BenchmarkResult::create([
                            'run_id' => $run->id,
                            'model_name' => $model,
                            'status' => 'failed',
                            'error_message' => "No API key configured for model: {$model}",
                        ]);
                        continue;
                    }

                    $host = $this->providerHost($apiKey->base_url);

                    $decryptedKey = $encryption->decrypt($apiKey->encrypted_key);
                    $result = $providerService->sendPrompt(
                        $apiKey->provider,
                        $decryptedKey,
                        $filledPrompt,
                        $model,
                        $apiKey->base_url
                    );

                    $totalCost += $result['cost'];

                    BenchmarkResult::create([
                        'run_id' => $run->id,
                        'model_name' => $model,
                        'provider' => $apiKey->provider,
                        'provider_host' => $host,
                        'raw_output' => $result['output'],
                        'latency_ms' => $result['latency_ms'],
                        'prompt_tokens' => $result['prompt_tokens'],
                        'completion_tokens' => $result['completion_tokens'],
                        'cost' => $result['cost'],
                        'status' => 'success',
                    ]);
                } catch (\Exception $e) {
                    Log::error("Benchmark error for model {$model}: " . $e->getMessage());

                    BenchmarkResult::create([
                        'run_id' => $run->id,
                        'model_name' => $model,
                        'provider' => isset($apiKey) ? $apiKey->provider : null,
                        'provider_host' => isset($apiKey) ? $this->providerHost($apiKey->base_url) : null,
                        'status' => 'failed',
                        'error_message' => $e->getMessage(),
                    ]);
                }
            }
        }

        $run->update([
            'status' => 'completed',
            'total_cost' => $totalCost,
        ]);
    }

    private function fillTemplate(string $template, array $variables): string
    {
        foreach ($variables as $key => $value) {
            $template = str_replace('{{' . $key . '}}', $value, $template);
        }
        return $template;
    }

    private function providerHost(?string $baseUrl): ?string
    {
        if (!$baseUrl) {
            return null;
        }

        return parse_url($baseUrl, PHP_URL_HOST) ?: null;
    }
}
