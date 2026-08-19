<?php

namespace App\Services;

use Illuminate\Support\Facades\Http;
use RuntimeException;

class ProviderService
{
    public function __construct(
        private ModelPricingService $pricing,
    ) {}

    /**
     * @return array{output: string, latency_ms: int, prompt_tokens: int, completion_tokens: int, cost: float}
     */
    public function sendPrompt(string $provider, string $apiKey, string $prompt, string $model, ?string $baseUrl = null): array
    {
        return match (strtolower($provider)) {
            'openai' => $this->sendOpenAi($apiKey, $prompt, $model, $baseUrl),
            'openai_compatible' => $this->sendOpenAi(
                $apiKey,
                $prompt,
                $model,
                $baseUrl ?? throw new RuntimeException('Base URL is required for openai_compatible provider')
            ),
            'anthropic' => $this->sendAnthropic($apiKey, $prompt, $model, $baseUrl),
            default    => throw new RuntimeException("Unsupported provider: {$provider}"),
        };
    }

    /**
     * @return array{output: string, latency_ms: int, prompt_tokens: int, completion_tokens: int, cost: float}
     */
    private function sendOpenAi(string $apiKey, string $prompt, string $model, ?string $baseUrl = null): array
    {
        $url = $this->resolveUrl(
            $baseUrl,
            'https://api.openai.com/v1/chat/completions',
            '/chat/completions'
        );

        $response = Http::withHeaders([
            'Authorization' => 'Bearer ' . $apiKey,
            'Content-Type'  => 'application/json',
        ])
            ->retry(3, 1000)
            ->timeout(60)
            ->post($url, [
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

        // Prefer cost from provider response if present
        $cost = isset($usage['cost'])
            ? (float) $usage['cost']
            : (isset($data['cost']) ? (float) $data['cost'] : $this->pricing->calculateCost($model, $promptTokens, $completionTokens));

        return [
            'output'            => $output,
            'latency_ms'        => (int) ($response->transferStats->getTransferTime() * 1000),
            'prompt_tokens'     => $promptTokens,
            'completion_tokens' => $completionTokens,
            'cost'              => $cost,
        ];
    }

    /**
     * @return array{output: string, latency_ms: int, prompt_tokens: int, completion_tokens: int, cost: float}
     */
    private function sendAnthropic(string $apiKey, string $prompt, string $model, ?string $baseUrl = null): array
    {
        $url = $this->resolveUrl(
            $baseUrl,
            'https://api.anthropic.com/v1/messages',
            '/messages'
        );

        $response = Http::withHeaders([
            'x-api-key'         => $apiKey,
            'anthropic-version' => '2023-06-01',
            'Content-Type'      => 'application/json',
        ])
            ->retry(3, 1000)
            ->timeout(60)
            ->post($url, [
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
            'cost'              => $this->pricing->calculateCost($model, $promptTokens, $completionTokens),
        ];
    }

    /**
     * ponytail: if base_url is API root (e.g. https://openrouter.ai/api/v1), append suffix;
     * if user pasted full endpoint URL, use as-is.
     */
    private function resolveUrl(?string $baseUrl, string $default, string $suffix): string
    {
        if (!$baseUrl) {
            return $default;
        }

        $baseUrl = rtrim($baseUrl, '/');

        if (str_ends_with($baseUrl, $suffix) || str_contains($baseUrl, '/chat/completions') || str_contains($baseUrl, '/messages')) {
            return $baseUrl;
        }

        return $baseUrl . $suffix;
    }
}
