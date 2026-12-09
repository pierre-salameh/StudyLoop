<?php

namespace App\Http\Controllers;

use App\Models\AttemptAnswer;
use App\Models\Lecture;
use App\Models\Question;
use App\Models\QuizAttempt;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use App\Services\ReviewPlanner;

class QuizController extends Controller
{
    public function start(Request $request, ReviewPlanner $planner, int $lecture): JsonResponse
    {
        $data = $request->validate(['mode' => ['sometimes', 'in:full,review']]);
        $mode = $data['mode'] ?? 'full';

        $model = $this->ownedLecture($request, $lecture);
        $userId = $request->user()->id;

        if ($mode === 'review') {
            $ids = $planner->plan($model, $userId);

            if ($ids === []) {
                $next = collect($planner->analyze($model, $userId))
                    ->pluck('next_review_at')
                    ->filter()
                    ->sort()
                    ->first();

                return response()->json([
                    'message' => 'لا شيء يحتاج مراجعة الآن. أحسنت!',
                    'next_review_at' => $next?->toIso8601String(),
                ], 409);
            }
        } else {
            $ids = $model->questions()
                ->where('questions.reports_count', 0)
                ->pluck('questions.id')
                ->shuffle()
                ->values()
                ->all();

            if ($ids === []) {
                return response()->json(['message' => 'لا توجد أسئلة جاهزة لهذه المحاضرة بعد.'], 409);
            }
        }

        $attempt = QuizAttempt::create([
            'user_id' => $userId,
            'lecture_id' => $model->id,
            'question_ids' => $ids,
        ]);

        return response()->json($this->payload($attempt), 201);
    }

    public function show(Request $request, int $attempt): JsonResponse
    {
        $model = $this->ownedAttempt($request, $attempt);

        $answers = $model->answers()->with('question')->get()->map(fn (AttemptAnswer $a) => [
            'question_id' => $a->question_id,
            'response' => $a->response,
            'is_correct' => $a->is_correct,
            'correct_answer' => $a->question->answer,
            'evidence' => $a->question->evidence,
        ])->values();

        return response()->json($this->payload($model) + [
            'score' => [
                'correct' => $answers->where('is_correct', true)->count(),
                'total' => count($model->question_ids),
            ],
            'answers' => $answers,
        ]);
    }

    public function answer(Request $request, int $attempt): JsonResponse
    {
        $model = $this->ownedAttempt($request, $attempt);

        if ($model->completed_at !== null) {
            return response()->json(['message' => 'انتهى هذا الاختبار.'], 409);
        }

        $data = $request->validate([
            'question_id' => ['required', 'integer'],
            'response' => ['required'],
        ]);

        if (! in_array($data['question_id'], $model->question_ids, true)) {
            return response()->json(['message' => 'هذا السؤال ليس ضمن الاختبار.'], 422);
        }

        if ($model->answers()->where('question_id', $data['question_id'])->exists()) {
            return response()->json(['message' => 'أجبت عن هذا السؤال سابقاً.'], 409);
        }

        $question = Question::findOrFail($data['question_id']);
        $isCorrect = $this->grade($question, $data['response']);

        if ($isCorrect === null) {
            return response()->json(['message' => 'صيغة الإجابة غير صالحة لهذا السؤال.'], 422);
        }

        $model->answers()->create([
            'question_id' => $question->id,
            'response' => $data['response'],
            'is_correct' => $isCorrect,
        ]);

        if ($model->answers()->count() >= count($model->question_ids)) {
            $model->completed_at = now();
            $model->save();
        }

        return response()->json([
            'is_correct' => $isCorrect,
            'correct_answer' => $question->answer,
            'evidence' => $question->evidence,
            'completed' => $model->completed_at !== null,
        ]);
    }

    public function report(Request $request, int $question): JsonResponse
    {
        $model = Question::whereHas(
            'concept.lecture.course',
            fn ($q) => $q->where('user_id', $request->user()->id),
        )->findOrFail($question);

        $model->increment('reports_count');

        return response()->json([
            'message' => 'شكراً، استُبعد هذا السؤال من الاختبارات وحساب نسبة الفهم.',
        ]);
    }

      public function mastery(Request $request, ReviewPlanner $planner, int $lecture): JsonResponse
    {
        $model = $this->ownedLecture($request, $lecture);

        $concepts = collect($planner->analyze($model, $request->user()->id))
            ->map(fn (array $row) => [
                'concept_id' => $row['concept']->id,
                'title' => $row['concept']->title,
                'answered' => $row['answered'],
                'mastery' => $row['mastery'],
                'due' => $row['due'],
                'next_review_at' => $row['next_review_at']?->toIso8601String(),
                'last_answered_at' => $row['last_answered_at']?->toIso8601String(),
            ])
            ->values();

        $scored = $concepts->pluck('mastery')->filter(fn ($m) => $m !== null);

        return response()->json([
            'lecture_id' => $model->id,
            'overall' => $scored->isEmpty() ? null : round($scored->avg(), 1),
            'due_count' => $concepts->where('due', true)->count(),
            'next_review_at' => $concepts->where('due', false)->pluck('next_review_at')->filter()->sort()->first(),
            'concepts' => $concepts,
        ]);
    }

    /**
     * null تعني أن صيغة الإجابة لا تناسب نوع السؤال
     */
    private function grade(Question $question, mixed $response): ?bool
    {
        if ($question->type === 'mcq') {
            if (! is_int($response) || $response < 0 || $response >= count($question->options)) {
                return null;
            }

            return $response === $question->answer;
        }

        return is_bool($response) ? $response === $question->answer : null;
    }

    /**
     * أسئلة الاختبار بترتيبها، دون الإجابات ولا الأدلة (مخفية في النموذج)
     *
     * @return array<string, mixed>
     */
    private function payload(QuizAttempt $attempt): array
    {
        $ids = $attempt->question_ids;

        $questions = Question::with('concept:id,title')
            ->whereIn('id', $ids)
            ->get()
            ->sortBy(fn (Question $q) => array_search($q->id, $ids, true))
            ->values();

        return [
            'id' => $attempt->id,
            'lecture_id' => $attempt->lecture_id,
            'completed' => $attempt->completed_at !== null,
            'questions' => $questions,
            'answered_ids' => $attempt->answers()->pluck('question_id')->all(),
        ];
    }

    private function ownedLecture(Request $request, int $id): Lecture
    {
        return Lecture::whereHas(
            'course',
            fn ($q) => $q->where('user_id', $request->user()->id),
        )->findOrFail($id);
    }

    private function ownedAttempt(Request $request, int $id): QuizAttempt
    {
        return QuizAttempt::where('user_id', $request->user()->id)->findOrFail($id);
    }
}