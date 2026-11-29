<?php

namespace App\Http\Controllers;

use App\Models\AttemptAnswer;
use App\Models\Lecture;
use App\Models\Question;
use App\Models\QuizAttempt;
use App\Services\MasteryCalculator;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class QuizController extends Controller
{
    public function start(Request $request, int $lecture): JsonResponse
    {
        $model = $this->ownedLecture($request, $lecture);

        $ids = $model->questions()
            ->where('questions.reports_count', 0)
            ->pluck('questions.id')
            ->shuffle()
            ->values()
            ->all();

        if ($ids === []) {
            return response()->json(['message' => 'لا توجد أسئلة جاهزة لهذه المحاضرة بعد.'], 409);
        }

        $attempt = QuizAttempt::create([
            'user_id' => $request->user()->id,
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

    public function mastery(Request $request, int $lecture): JsonResponse
    {
        $model = $this->ownedLecture($request, $lecture)->load('concepts');

        $answers = AttemptAnswer::query()
            ->whereHas('attempt', fn ($q) => $q
                ->where('user_id', $request->user()->id)
                ->where('lecture_id', $model->id))
            ->whereHas('question', fn ($q) => $q->where('reports_count', 0))
            ->with('question:id,concept_id')
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->get()
            ->groupBy(fn (AttemptAnswer $a) => $a->question->concept_id);

        $concepts = $model->concepts->map(function ($concept) use ($answers) {
            $results = ($answers[$concept->id] ?? collect())
                ->map(fn (AttemptAnswer $a) => (bool) $a->is_correct)
                ->all();

            return [
                'concept_id' => $concept->id,
                'title' => $concept->title,
                'answered' => count($results),
                'mastery' => MasteryCalculator::score($results),
            ];
        })->values();

        $scored = $concepts->pluck('mastery')->filter(fn ($m) => $m !== null);

        return response()->json([
            'lecture_id' => $model->id,
            'overall' => $scored->isEmpty() ? null : round($scored->avg(), 1),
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