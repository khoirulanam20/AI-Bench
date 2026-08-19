<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('benchmark_results', function (Blueprint $table) {
            $table->string('provider', 100)->nullable()->after('model_name');
            $table->string('provider_host', 255)->nullable()->after('provider');
        });
    }

    public function down(): void
    {
        Schema::table('benchmark_results', function (Blueprint $table) {
            $table->dropColumn(['provider', 'provider_host']);
        });
    }
};
