<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;

/** Conteúdo temporário; nunca incluído nas consultas do espaço do professor. */
class LocalAiTask extends Model
{
    use HasUuids;

    protected $guarded = [];
    protected $hidden = ['payload', 'result', 'lease', 'request_key'];

    protected function casts(): array
    {
        return ['payload' => 'encrypted:array', 'result' => 'encrypted:array',
            'expires_at' => 'datetime', 'lease_until' => 'datetime', 'attempts' => 'integer'];
    }
}
