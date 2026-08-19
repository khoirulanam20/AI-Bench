<?php

use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\ApiKeyController;
use App\Http\Controllers\Api\PromptController;
use App\Http\Controllers\Api\BenchmarkController;
use App\Http\Controllers\Api\AdminController;
use Illuminate\Support\Facades\Route;

// Public routes
Route::post('/auth/register', [AuthController::class, 'register']);
Route::post('/auth/login', [AuthController::class, 'login']);

// Protected routes
Route::middleware('auth:sanctum')->group(function () {
    // Auth
    Route::post('/auth/logout', [AuthController::class, 'logout']);
    Route::get('/auth/me', [AuthController::class, 'me']);
    Route::put('/auth/profile', [AuthController::class, 'updateProfile']);

    // API Keys
    Route::get('/api-keys/models', [ApiKeyController::class, 'models']);
    Route::get('/api-keys/pricing', [ApiKeyController::class, 'pricingStatus']);
    Route::post('/api-keys/sync-pricing', [ApiKeyController::class, 'syncPricing']);
    Route::get('/api-keys', [ApiKeyController::class, 'index']);
    Route::post('/api-keys', [ApiKeyController::class, 'store']);
    Route::delete('/api-keys/{apiKey}', [ApiKeyController::class, 'destroy']);
    Route::post('/api-keys/{apiKey}/test', [ApiKeyController::class, 'test']);

    // Prompts
    Route::get('/prompts', [PromptController::class, 'index']);
    Route::post('/prompts', [PromptController::class, 'store']);
    Route::get('/prompts/{prompt}', [PromptController::class, 'show']);
    Route::put('/prompts/{prompt}', [PromptController::class, 'update']);
    Route::delete('/prompts/{prompt}', [PromptController::class, 'destroy']);
    Route::post('/prompts/{prompt}/favorite', [PromptController::class, 'toggleFavorite']);

    // Benchmarks (rate limited)
    Route::middleware('throttle:60,1')->group(function () {
        Route::get('/benchmarks', [BenchmarkController::class, 'index']);
        Route::post('/benchmarks', [BenchmarkController::class, 'store']);
        Route::get('/benchmarks/{run}', [BenchmarkController::class, 'show']);
        Route::delete('/benchmarks/{run}', [BenchmarkController::class, 'destroy']);
        Route::get('/dashboard', [BenchmarkController::class, 'dashboard']);
    });

    // Admin routes
    Route::middleware('admin')->prefix('admin')->group(function () {
        Route::get('/users', [AdminController::class, 'users']);
        Route::put('/users/{user}', [AdminController::class, 'updateUser']);
        Route::delete('/users/{user}', [AdminController::class, 'deleteUser']);
        Route::get('/stats', [AdminController::class, 'globalStats']);
        Route::get('/runs', [AdminController::class, 'allRuns']);
        Route::get('/settings', [AdminController::class, 'getSettings']);
        Route::put('/settings', [AdminController::class, 'updateSettings']);
    });
});
