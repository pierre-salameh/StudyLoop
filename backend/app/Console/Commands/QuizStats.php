<?php

namespace App\Console\Commands;

use App\Models\AttemptAnswer;
use App\Models\Lecture;
use Illuminate\Console\Command;

class QuizStats extends Command
{
    protected $signature = 'quiz:stats {lecture : Lecture id}';

    protected $description = 'Show per-concept question counts and the recorded answers of a lecture';

    public function handle(): int
    {
        $lecture = Lecture::with('concepts.questions')->find($this->argument('lecture'));

        if (! $lecture) {
            $this->error('Lecture not found.');

            return self::FAILURE;
        }

        $answers = AttemptAnswer::query()
            ->whereHas('attempt', fn ($q) => $q->where('lecture_id', $lecture->id))
            ->with('question:id,concept_id,type')
            ->orderBy('id')
            ->get();

        $rows = [];

        foreach ($lecture->concepts as $concept) {
            $questions = $concept->questions;
            $mine = $answers->filter(fn ($a) => $a->question->concept_id === $concept->id);

            $rows[] = [
                $concept->position,
                mb_substr($concept->title, 0, 28),
                $questions->where('reports_count', 0)->count() . ' / ' . $questions->count(),
                $mine->count(),
                $mine->where('is_correct', true)->count(),
            ];
        }

        $this->table(['#', 'المفهوم', 'أسئلة فعّالة / الكل', 'إجابات مسجلة', 'صحيحة'], $rows);

        $this->newLine();
        $this->info('كل الإجابات بالترتيب (الأقدم أولاً):');

        foreach ($answers as $answer) {
            $concept = $lecture->concepts->firstWhere('id', $answer->question->concept_id);

            $this->line(sprintf(
                '#%d | محاولة %d | %s | %s | %s',
                $answer->id,
                $answer->quiz_attempt_id,
                mb_substr($concept?->title ?? '?', 0, 28),
                $answer->question->type,
                $answer->is_correct ? 'صحيحة' : 'خاطئة',
            ));
        }

        return self::SUCCESS;
    }
}