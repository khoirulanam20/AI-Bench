<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\ApiKey;
use App\Services\EncryptionService;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class ApiKeyController extends Controller
{
    public function index(Request $request)
    {
        $keys = $request->user()->apiKeys()
            ->select('id', 'provider', 'base_url', 'models', 'created_at', 'updated_at')
            ->get();
        $keys->each->append('has_key');
        return response()->json($keys);
    }

    public function models(Request $request)
    {
        $keys = $request->user()->apiKeys()->select('provider', 'models')->get();
        $models = [];

        foreach ($keys as $key) {
            $providerLabel = match ($key->provider) {
                'openai_compatible' => 'OpenAI Compatible',
                default => $key->provider,
            };

            foreach ($key->models ?? [] as $model) {
                $models[] = [
                    'name' => $model,
                    'provider' => $key->provider,
                    'label' => $model . ' (' . $providerLabel . ')',
                ];
            }
        }

        return response()->json($models);
    }

    public function store(Request $request, EncryptionService $encryption, \App\Services\ModelPricingService $pricing)
    {
        $validated = $request->validate([
            'provider' => 'required|string|in:openai,anthropic,cohere,openai_compatible',
            'api_key' => 'required|string|min:10',
            'models' => 'required|array|min:1',
            'models.*' => 'string|max:100',
            'base_url' => [
                Rule::requiredIf($request->input('provider') === 'openai_compatible'),
                'nullable',
                'url',
                'max:500',
            ],
        ]);

        $key = $request->user()->apiKeys()->create([
            'provider' => $validated['provider'],
            'encrypted_key' => $encryption->encrypt($validated['api_key']),
            'base_url' => $validated['base_url'] ?? null,
            'models' => $validated['models'],
        ]);

        $pricingSync = null;
        try {
            $pricingSync = $pricing->syncIfSumopod($key->base_url);
        } catch (\Throwable $e) {
            // ponytail: key save must not fail if pricing catalog is unreachable
        }

        return response()->json([
            'id' => $key->id,
            'provider' => $key->provider,
            'base_url' => $key->base_url,
            'models' => $key->models,
            'has_key' => true,
            'pricing_sync' => $pricingSync,
            'message' => 'API key saved successfully',
        ], 201);
    }

    public function syncPricing(\App\Services\ModelPricingService $pricing)
    {
        try {
            $result = $pricing->sync();
            return response()->json(array_merge([
                'message' => 'Pricing synced',
            ], $result));
        } catch (\Throwable $e) {
            return response()->json(['message' => $e->getMessage()], 400);
        }
    }

    public function pricingStatus(\App\Services\ModelPricingService $pricing)
    {
        return response()->json($pricing->status());
    }

    public function destroy(Request $request, ApiKey $apiKey)
    {
        if ($apiKey->user_id !== $request->user()->id) {
            return response()->json(['message' => 'Unauthorized'], 403);
        }

        $apiKey->delete();
        return response()->json(['message' => 'API key deleted']);
    }

    public function test(Request $request, ApiKey $apiKey, EncryptionService $encryption, \App\Services\ProviderService $providerService)
    {
        if ($apiKey->user_id !== $request->user()->id) {
            return response()->json(['message' => 'Unauthorized'], 403);
        }

        $model = $apiKey->models[0] ?? $this->getDefaultModel($apiKey->provider);

        try {
            $decryptedKey = $encryption->decrypt($apiKey->encrypted_key);
            $result = $providerService->sendPrompt(
                $apiKey->provider,
                $decryptedKey,
                'Say "Hello, I am working!" in one sentence.',
                $model,
                $apiKey->base_url
            );
            return response()->json(['status' => 'ok', 'response' => $result['output']]);
        } catch (\Exception $e) {
            return response()->json(['status' => 'error', 'message' => $e->getMessage()], 400);
        }
    }

    private function getDefaultModel(string $provider): string
    {
        return match ($provider) {
            'openai' => 'gpt-4o-mini',
            'anthropic' => 'claude-3-haiku-20240307',
            'cohere' => 'command',
            default => 'gpt-4o-mini',
        };
    }
}
