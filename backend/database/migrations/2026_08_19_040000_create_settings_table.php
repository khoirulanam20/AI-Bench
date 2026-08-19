<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('settings', function (Blueprint $table) {
            $table->id();
            $table->string('key')->unique();
            $table->text('value')->nullable();
            $table->timestamps();
        });

        // Insert default budget settings
        \Illuminate\Support\Facades\DB::table('settings')->insert([
            ['key' => 'budget_alert_threshold', 'value' => '100.00', 'created_at' => now(), 'updated_at' => now()],
            ['key' => 'monthly_budget_limit', 'value' => '500.00', 'created_at' => now(), 'updated_at' => now()],
        ]);
    }

    public function down(): void
    {
        Schema::dropIfExists('settings');
    }
};
