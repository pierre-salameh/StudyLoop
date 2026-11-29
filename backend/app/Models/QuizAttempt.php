<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class QuizAttempt extends Model
{
    protected $fillable = ['user_id', 'lecture_id', 'question_ids'];

    protected function casts(): array
    {
        return [
            'question_ids' => 'array',
            'completed_at' => 'datetime',
        ];
    }

    public function answers(): HasMany
    {
        return $this->hasMany(AttemptAnswer::class, 'quiz_attempt_id');
    }
}