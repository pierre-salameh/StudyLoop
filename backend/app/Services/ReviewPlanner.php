<?php

namespace App\Services;

use App\Models\AttemptAnswer;
use App\Models\Concept;
use App\Models\Lecture;
use Carbon\CarbonInterface;
use Illuminate\Support\Collection;

class ReviewPlanner
{
    private const MAX_QUESTIONS = 8;

    // المفهوم الأضعف من هذا يُعطى سؤالاً ثانياً في جلسة المراجعة
    private const WEAK_BELOW = 50;

    /**
     * يحلل حالة كل مفهوم: نسبة الفهم، ومتى يحين موعد مراجعته (تكرار متباعد).
     *
     * @return list<array{concept: Concept, mastery: ?float, answered: int, due: bool, next_review_at: ?CarbonInterface, last_answered_at: ?CarbonInterface}>
     */
    public function analyze(Lecture $lecture, int $userId): array
    {
        $lecture->loadMissing('concepts.questions');

        $answers = $this->answers($lecture, $userId)
            ->groupBy(fn (AttemptAnswer $a) => $a->question->concept_id);

        $rows = [];

        foreach ($lecture->concepts as $concept) {
            // مرتبة من الأحدث إلى الأقدم
            $conceptAnswers = $answers[$concept->id] ?? collect();

            $results = $conceptAnswers
                ->map(fn (AttemptAnswer $a) => (bool) $a->is_correct)
                ->values()
                ->all();

            $mastery = MasteryCalculator::score($results);
            $last = $conceptAnswers->first()?->created_at;
            $nextReview = $last?->copy()->addHours($this->intervalHours($mastery));
            

            $hasQuestions = $concept->questions->where('reports_count', 0)->isNotEmpty();
            $due = $hasQuestions && ($nextReview === null || $nextReview->lte(now()));

            $rows[] = [
                'concept' => $concept,
                'mastery' => $mastery,
                'answered' => count($results),
                'due' => $due,
                'next_review_at' => $nextReview,
                'last_answered_at' => $last,
            ];
        }

        return $rows;
    }

    /**
     * أسئلة جلسة المراجعة: من المفاهيم المستحقة، الأضعف أولاً.
     *
     * @return list<int>
     */
    public function plan(Lecture $lecture, int $userId): array
    {
        $due = collect($this->analyze($lecture, $userId))
            ->filter(fn (array $row) => $row['due'])
            // المفهوم الذي لم يُختبر بعد يُعامل كأن نسبته 50 عند الترتيب
            ->sortBy(fn (array $row) => $row['mastery'] ?? 50)
            ->values();

        if ($due->isEmpty()) {
            return [];
        }

        $byQuestion = $this->answers($lecture, $userId)->groupBy('question_id');

        $queues = [];

        foreach ($due as $row) {
            $queues[$row['concept']->id] = $this->orderedQuestions($row['concept'], $byQuestion);
        }

        $ids = [];

        // الجولة الأولى: سؤال لكل مفهوم مستحق
        foreach ($due as $row) {
            $first = $queues[$row['concept']->id][0] ?? null;

            if ($first !== null && count($ids) < self::MAX_QUESTIONS) {
                $ids[] = $first;
            }
        }

        // الجولة الثانية: سؤال إضافي للمفاهيم الضعيفة جداً
        foreach ($due as $row) {
            $second = $queues[$row['concept']->id][1] ?? null;
            $weak = $row['mastery'] !== null && $row['mastery'] < self::WEAK_BELOW;

            if ($weak && $second !== null && count($ids) < self::MAX_QUESTIONS) {
                $ids[] = $second;
            }
        }

        return $ids;
    }

    private function intervalHours(?float $mastery): int
    {
        return match (true) {
            $mastery === null || $mastery < 40 => 0,
            $mastery < 70 => 24,
            $mastery < 85 => 72,
            default => 168,
        };
    }

    /**
     * أسئلة المفهوم: التي أخطأ فيها أخيراً أولاً، ثم التي لم يُسأل عنها، ثم التي أجابها صحيحاً
     *
     * @param  Collection<int|string, Collection<int, AttemptAnswer>>  $byQuestion
     * @return list<int>
     */
    private function orderedQuestions(Concept $concept, Collection $byQuestion): array
    {
        return $concept->questions
            ->where('reports_count', 0)
            ->sortBy(function ($question) use ($byQuestion) {
                $last = ($byQuestion[$question->id] ?? collect())->first();

                if ($last === null) {
                    return 1;
                }

                return $last->is_correct ? 2 : 0;
            })
            ->pluck('id')
            ->values()
            ->all();
    }

    /**
     * إجابات المستخدم عن أسئلة المحاضرة الفعّالة، مرتبة من الأحدث إلى الأقدم
     *
     * @return Collection<int, AttemptAnswer>
     */
    private function answers(Lecture $lecture, int $userId): Collection
    {
        return AttemptAnswer::query()
            ->whereHas('attempt', fn ($q) => $q
                ->where('user_id', $userId)
                ->where('lecture_id', $lecture->id))
            ->whereHas('question', fn ($q) => $q->where('reports_count', 0))
            ->with('question:id,concept_id')
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->get();
    }
}