<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\ApiKey;
use App\Services\EncryptionService;
use Illuminate\Http\Request;

class ApiKeyController extends Controller
{
    public function index(Request $request)
    {
        $keys = $request->user()->apiKeys()->select('id', 'provider', 'created_at', 'updated_at')->get();
        $keys->each->append('has_key');
        return response()->json($keys);
    }

    public function store(Request $request, EncryptionService $encryption)
    {
        $validated = $request->validate([
            'provider' => 'required|string|in:openai,anthropic,cohere',
            'api_key' => 'required|string|min:10',
        ]);

        $key = $request->user()->apiKeys()->updateOrCreate(
            ['provider' => $validated['provider']],
            ['encrypted_key' => $encryption->encrypt($validated['api_key'])]
        );

        return response()->json([
            'id' => $key->id,
            'provider' => $key->provider,
            'has_key' => true,
            'message' => 'API key saved successfully',
        ], 201);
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

        try {
            $decryptedKey = $encryption->decrypt($apiKey->encrypted_key);
            $result = $providerService->sendPrompt(
                $apiKey->provider,
                $decryptedKey,
                'Say "Hello, I am working!" in one sentence.',
                $this->getDefaultModel($apiKey->provider)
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
