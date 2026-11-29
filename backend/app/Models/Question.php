<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Question extends Model
{
    protected $fillable = ['type', 'prompt', 'options', 'answer', 'evidence'];

    // الإجابة والدليل لا يخرجان في أي استجابة JSON، فالدليل يكشف الإجابة
        protected $hidden = ['answer', 'evidence', 'reports_count'];

    protected function casts(): array
    {
        return [
            'options' => 'array',
            'answer' => 'json',
        ];
    }

    public function concept(): BelongsTo
    {
        return $this->belongsTo(Concept::class);
    }
}