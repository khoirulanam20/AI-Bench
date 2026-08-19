<?php

namespace App\Services;

use Illuminate\Support\Facades\Http;
use RuntimeException;

class ProviderService
{
    /**
     * Model pricing per 1K tokens: [prompt_price, completion_price] in USD.
     */
    private const MODEL_PRICING = [
        // OpenAI models
        'gpt-4o'              => [0.0025, 0.01],
        'gpt-4o-mini'         => [0.00015, 0.0006],
        'gpt-4-turbo'         => [0.01, 0.03],
        'gpt-3.5-turbo'       => [0.0005, 0.0015],
        // Anthropic models
        'claude-sonnet-4-20250514'    => [0.003, 0.015],
        'claude-3-5-haiku-20241022'   => [0.001, 0.005],
        'claude-3-opus-20240229'      => [0.015, 0.075],
    ];

    /**
     * Send a prompt to the specified provider and return the response details.
     *
     * @return array{output: string, latency_ms: int, prompt_tokens: int, completion_tokens: int, cost: float}
     */
    public function sendPrompt(string $provider, string $apiKey, string $prompt, string $model): array
    {
        return match (strtolower($provider)) {
            'openai'   => $this->sendOpenAi($apiKey, $prompt, $model),
            'anthropic' => $this->sendAnthropic($apiKey, $prompt, $model),
            default    => throw new RuntimeException("Unsupported provider: {$provider}"),
        };
    }

    /**
     * Send a prompt to the OpenAI API.
     *
     * @return array{output: string, latency_ms: int, prompt_tokens: int, completion_tokens: int, cost: float}
     */
    private function sendOpenAi(string $apiKey, string $prompt, string $model): array
    {
        $response = Http::withHeaders([
            'Authorization' => 'Bearer ' . $apiKey,
            'Content-Type'  => 'application/json',
        ])
            ->retry(3, 1000) // 3 attempts, 1s base delay (exponential backoff handled by Laravel)
            ->timeout(60)
            ->post('https://api.openai.com/v1/chat/completions', [
                'model'    => $model,
                'messages' => [
                    ['role' => 'user', 'content' => $prompt],
                ],
            ]);

        if ($response->failed()) {
            throw new RuntimeException('OpenAI API error: ' . $response->body());
        }

        $data = $response->json();
        $usage = $data['usage'] ?? [];

        $promptTokens = $usage['prompt_tokens'] ?? 0;
        $completionTokens = $usage['completion_tokens'] ?? 0;
        $output = $data['choices'][0]['message']['content'] ?? '';

        return [
            'output'            => $output,
            'latency_ms'        => (int) ($response->transferStats->getTransferTime() * 1000),
            'prompt_tokens'     => $promptTokens,
            'completion_tokens' => $completionTokens,
            'cost'              => $this->calculateCost($model, $promptTokens, $completionTokens),
        ];
    }

    /**
     * Send a prompt to the Anthropic API.
     *
     * @return array{output: string, latency_ms: int, prompt_tokens: int, completion_tokens: int, cost: float}
     */
    private function sendAnthropic(string $apiKey, string $prompt, string $model): array
    {
        $response = Http::withHeaders([
            'x-api-key'         => $apiKey,
            'anthropic-version' => '2023-06-01',
            'Content-Type'      => 'application/json',
        ])
            ->retry(3, 1000)
            ->timeout(60)
            ->post('https://api.anthropic.com/v1/messages', [
                'model'      => $model,
                'max_tokens' => 4096,
                'messages'   => [
                    ['role' => 'user', 'content' => $prompt],
                ],
            ]);

        if ($response->failed()) {
            throw new RuntimeException('Anthropic API error: ' . $response->body());
        }

        $data = $response->json();
        $usage = $data['usage'] ?? [];

        $promptTokens = $usage['input_tokens'] ?? 0;
        $completionTokens = $usage['output_tokens'] ?? 0;

        // Anthropic returns content as an array of blocks
        $output = '';
        foreach ($data['content'] ?? [] as $block) {
            if (($block['type'] ?? '') === 'text') {
                $output .= $block['text'] ?? '';
            }
        }

        return [
            'output'            => $output,
            'latency_ms'        => (int) ($response->transferStats->getTransferTime() * 1000),
            'prompt_tokens'     => $promptTokens,
            'completion_tokens' => $completionTokens,
            'cost'              => $this->calculateCost($model, $promptTokens, $completionTokens),
        ];
    }

    /**
     * Calculate the cost for a request based on token counts and model pricing.
     */
    private function calculateCost(string $model, int $promptTokens, int $completionTokens): float
    {
        $pricing = self::MODEL_PRICING[$model] ?? null;

        if ($pricing === null) {
            // Unknown model — return 0 cost
            return 0.0;
        }

        [$promptPricePer1k, $completionPricePer1k] = $pricing;

        return ($promptTokens / 1000 * $promptPricePer1k)
             + ($completionTokens / 1000 * $completionPricePer1k);
    }
}
