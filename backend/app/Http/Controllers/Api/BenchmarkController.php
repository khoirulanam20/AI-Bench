<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\BenchmarkRun;
use App\Models\Prompt;
use App\Jobs\ExecuteBenchmark;
use Illuminate\Http\Request;

class BenchmarkController extends Controller
{
    public function index(Request $request)
    {
        $runs = $request->user()->benchmarkRuns()
            ->with('prompt:id,title')
            ->withCount('results')
            ->orderBy('created_at', 'desc')
            ->paginate($request->input('per_page', 20));

        return response()->json($runs);
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'prompt_id' => 'required|exists:prompts,id',
            'variables' => 'nullable|array',
            'models' => 'required|array|min:1',
            'models.*' => 'string',
            'iterations' => 'integer|min:1|max:10',
        ]);

        // Check budget before starting benchmark
        $totalCostThisMonth = BenchmarkRun::where('user_id', $request->user()->id)
            ->whereMonth('created_at', now()->month)
            ->whereYear('created_at', now()->year)
            ->sum('total_cost');

        $budgetLimit = (float) \App\Models\Setting::get('monthly_budget_limit', '500');
        if ($totalCostThisMonth >= $budgetLimit) {
            return response()->json(['message' => 'Monthly budget limit reached. Contact admin.'], 403);
        }

        $prompt = Prompt::findOrFail($validated['prompt_id']);
        if ($prompt->user_id !== $request->user()->id) {
            return response()->json(['message' => 'Unauthorized'], 403);
        }

        $run = BenchmarkRun::create([
            'user_id' => $request->user()->id,
            'prompt_id' => $prompt->id,
            'status' => 'pending',
        ]);

        ExecuteBenchmark::dispatch(
            $run->id,
            $prompt->content,
            $validated['variables'] ?? [],
            $validated['models'],
            $validated['iterations'] ?? 1
        );

        return response()->json([
            'id' => $run->id,
            'status' => $run->status,
            'message' => 'Benchmark started in background',
        ], 201);
    }

    public function show(Request $request, BenchmarkRun $run)
    {
        if ($run->user_id !== $request->user()->id) {
            return response()->json(['message' => 'Unauthorized'], 403);
        }

        $run->load(['results', 'prompt:id,title']);
        return response()->json($run);
    }

    public function destroy(Request $request, BenchmarkRun $run)
    {
        if ($run->user_id !== $request->user()->id) {
            return response()->json(['message' => 'Unauthorized'], 403);
        }

        $run->delete();
        return response()->json(['message' => 'Benchmark run deleted']);
    }

    public function dashboard(Request $request)
    {
        $user = $request->user();

        $stats = [
            'total_benchmarks' => $user->benchmarkRuns()->count(),
            'total_cost' => (float) $user->benchmarkRuns()->sum('total_cost'),
            'avg_latency' => (int) $user->benchmarkRuns()
                ->join('benchmark_results', 'benchmark_runs.id', '=', 'benchmark_results.run_id')
                ->where('benchmark_results.status', 'success')
                ->avg('benchmark_results.latency_ms') ?: 0,
            'active_api_keys' => $user->apiKeys()->count(),
        ];

        $recentRuns = $user->benchmarkRuns()
            ->with('prompt:id,title')
            ->withCount('results')
            ->orderBy('created_at', 'desc')
            ->limit(5)
            ->get();

        return response()->json([
            'stats' => $stats,
            'recent_runs' => $recentRuns,
        ]);
    }
}
