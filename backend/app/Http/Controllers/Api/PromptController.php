<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Prompt;
use Illuminate\Http\Request;

class PromptController extends Controller
{
    public function index(Request $request)
    {
        $prompts = $request->user()->prompts()
            ->orderBy('is_favorite', 'desc')
            ->orderBy('updated_at', 'desc')
            ->paginate($request->input('per_page', 20));

        return response()->json($prompts);
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'title' => 'required|string|max:255',
            'content' => 'required|string',
            'variables' => 'nullable|array',
            'variables.*' => 'nullable|string',
        ]);

        $prompt = $request->user()->prompts()->create($validated);
        return response()->json($prompt, 201);
    }

    public function show(Request $request, Prompt $prompt)
    {
        if ($prompt->user_id !== $request->user()->id) {
            return response()->json(['message' => 'Unauthorized'], 403);
        }
        return response()->json($prompt);
    }

    public function update(Request $request, Prompt $prompt)
    {
        if ($prompt->user_id !== $request->user()->id) {
            return response()->json(['message' => 'Unauthorized'], 403);
        }

        $validated = $request->validate([
            'title' => 'sometimes|string|max:255',
            'content' => 'sometimes|string',
            'variables' => 'nullable|array',
            'variables.*' => 'nullable|string',
        ]);

        $prompt->update($validated);
        return response()->json($prompt);
    }

    public function destroy(Request $request, Prompt $prompt)
    {
        if ($prompt->user_id !== $request->user()->id) {
            return response()->json(['message' => 'Unauthorized'], 403);
        }

        $prompt->delete();
        return response()->json(['message' => 'Prompt deleted']);
    }

    public function toggleFavorite(Request $request, Prompt $prompt)
    {
        if ($prompt->user_id !== $request->user()->id) {
            return response()->json(['message' => 'Unauthorized'], 403);
        }

        $prompt->update(['is_favorite' => !$prompt->is_favorite]);
        return response()->json($prompt);
    }
}
