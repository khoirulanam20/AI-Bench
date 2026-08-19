<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('benchmark_results', function (Blueprint $table) {
            $table->id();
            $table->foreignId('run_id')->constrained('benchmark_runs')->cascadeOnDelete();
            $table->string('model_name', 100);
            $table->text('raw_output')->nullable();
            $table->integer('latency_ms')->nullable();
            $table->integer('prompt_tokens')->nullable();
            $table->integer('completion_tokens')->nullable();
            $table->decimal('cost', 10, 6)->default(0);
            $table->string('status', 50)->default('success');
            $table->text('error_message')->nullable();
            $table->timestamps();

            $table->index(['run_id', 'status']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('benchmark_results');
    }
};
