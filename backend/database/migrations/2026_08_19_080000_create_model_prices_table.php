<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('model_prices', function (Blueprint $table) {
            $table->id();
            $table->string('model_name', 150)->unique();
            $table->decimal('input_per_1m', 12, 6)->default(0);
            $table->decimal('output_per_1m', 12, 6)->default(0);
            $table->string('source', 50)->default('sumopod');
            $table->timestamp('synced_at')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('model_prices');
    }
};
