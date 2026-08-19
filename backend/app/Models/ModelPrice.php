<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class ModelPrice extends Model
{
    protected $fillable = [
        'model_name',
        'input_per_1m',
        'output_per_1m',
        'source',
        'synced_at',
    ];

    protected function casts(): array
    {
        return [
            'input_per_1m' => 'float',
            'output_per_1m' => 'float',
            'synced_at' => 'datetime',
        ];
    }
}
