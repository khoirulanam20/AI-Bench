<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Models\BenchmarkRun;
use Illuminate\Http\Request;

class AdminController extends Controller
{
    public function users(Request $request)
    {
        $users = User::withCount('benchmarkRuns', 'apiKeys')
            ->orderBy('created_at', 'desc')
            ->paginate($request->input('per_page', 20));

        return response()->json($users);
    }

    public function updateUser(Request $request, User $user)
    {
        $validated = $request->validate([
            'role' => 'sometimes|string|in:admin,developer',
        ]);

        $user->update($validated);
        return response()->json($user);
    }

    public function deleteUser(User $user)
    {
        $user->delete();
        return response()->json(['message' => 'User deleted']);
    }

    public function globalStats(Request $request)
    {
        $stats = [
            'total_users' => User::count(),
            'total_benchmarks' => BenchmarkRun::count(),
            'total_cost' => (float) BenchmarkRun::sum('total_cost'),
            'active_benchmarks' => BenchmarkRun::whereIn('status', ['pending', 'processing'])->count(),
        ];

        return response()->json($stats);
    }

    public function allRuns(Request $request)
    {
        $runs = BenchmarkRun::with(['user:id,name,email', 'prompt:id,title'])
            ->withCount('results')
            ->orderBy('created_at', 'desc')
            ->paginate($request->input('per_page', 20));

        return response()->json($runs);
    }

    public function getSettings()
    {
        return response()->json([
            'budget_alert_threshold' => (float) \App\Models\Setting::get('budget_alert_threshold', '100'),
            'monthly_budget_limit' => (float) \App\Models\Setting::get('monthly_budget_limit', '500'),
        ]);
    }

    public function updateSettings(Request $request)
    {
        $validated = $request->validate([
            'budget_alert_threshold' => 'sometimes|numeric|min:0',
            'monthly_budget_limit' => 'sometimes|numeric|min:0',
        ]);

        foreach ($validated as $key => $value) {
            \App\Models\Setting::set($key, (string) $value);
        }

        return response()->json(['message' => 'Settings updated']);
    }
}
