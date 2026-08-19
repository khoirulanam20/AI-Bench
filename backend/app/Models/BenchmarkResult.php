<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class BenchmarkResult extends Model
{
    /**
     * The attributes that are mass assignable.
     *
     * @var array<int, string>
     */
    protected $fillable = [
        'run_id',
        'model_name',
        'provider',
        'provider_host',
        'raw_output',
        'latency_ms',
        'prompt_tokens',
        'completion_tokens',
        'cost',
        'status',
        'error_message',
    ];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'cost' => 'decimal:6',
        ];
    }

    /**
     * Get the benchmark run that owns the result.
     */
    public function run(): BelongsTo
    {
        return $this->belongsTo(BenchmarkRun::class, 'run_id');
    }
}
