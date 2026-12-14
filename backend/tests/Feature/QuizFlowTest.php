<?php

namespace Tests\Feature;

use App\Models\Concept;
use App\Models\Course;
use App\Models\Lecture;
use App\Models\Question;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class QuizFlowTest extends TestCase
{
    use RefreshDatabase;

    /**
     * محاضرة جاهزة بمفهوم واحد وسؤالين: اختيار من متعدد (الإجابة الصحيحة الخيار 1) وصح/خطأ (الإجابة صح).
     *
     * @return array{lecture: Lecture, concept: Concept, mcq: Question, tf: Question}
     */
    private function quizFor(User $owner, bool $withQuestions = true): array
    {
        $course = Course::forceCreate(['user_id' => $owner->id, 'title' => 'REST']);

        $lecture = Lecture::forceCreate([
            'course_id' => $course->id,
            'title' => 'مقدمة',
            'content' => 'واجهة REST هي أسلوب لتصميم الواجهات البرمجية يعتمد على بروتوكول HTTP.',
            'status' => 'ready',
        ]);

        $concept = Concept::forceCreate([
            'lecture_id' => $lecture->id,
            'position' => 1,
            'title' => 'تعريف REST',
            'summary' => 'أسلوب لتصميم الواجهات.',
            'source_quote' => 'واجهة REST هي أسلوب لتصميم الواجهات البرمجية يعتمد على بروتوكول HTTP.',
        ]);

        $mcq = $tf = null;

        if ($withQuestions) {
            $mcq = Question::forceCreate([
                'concept_id' => $concept->id,
                'type' => 'mcq',
                'prompt' => 'على أي بروتوكول تعتمد واجهة REST؟',
                'options' => ['FTP', 'HTTP', 'SMTP', 'SSH'],
                'answer' => 1,
                'evidence' => 'واجهة REST هي أسلوب لتصميم الواجهات البرمجية يعتمد على بروتوكول HTTP.',
                'reports_count' => 0,
            ]);

            $tf = Question::forceCreate([
                'concept_id' => $concept->id,
                'type' => 'tf',
                'prompt' => 'واجهة REST تعتمد على بروتوكول HTTP.',
                'options' => null,
                'answer' => true,
                'evidence' => 'واجهة REST هي أسلوب لتصميم الواجهات البرمجية يعتمد على بروتوكول HTTP.',
                'reports_count' => 0,
            ]);
        }

        return compact('lecture', 'concept', 'mcq', 'tf');
    }

    /** @return int معرّف محاولة جديدة */
    private function startAttempt(Lecture $lecture): int
    {
        return $this->postJson("/api/lectures/{$lecture->id}/attempts", ['mode' => 'full'])
            ->assertCreated()
            ->json('id');
    }

    private function answer(int $attempt, Question $question, mixed $response)
    {
        return $this->postJson("/api/attempts/{$attempt}/answers", [
            'question_id' => $question->id,
            'response' => $response,
        ]);
    }

    public function test_starting_a_quiz_hides_answers_and_evidence(): void
    {
        $owner = User::factory()->create();
        ['lecture' => $lecture] = $this->quizFor($owner);

        Sanctum::actingAs($owner);

        $this->postJson("/api/lectures/{$lecture->id}/attempts", ['mode' => 'full'])
            ->assertCreated()
            ->assertJsonCount(2, 'questions')
            ->assertJsonMissingPath('questions.0.answer')
            ->assertJsonMissingPath('questions.0.evidence')
            ->assertJsonMissingPath('questions.0.reports_count');
    }

    public function test_a_lecture_without_questions_cannot_start_a_quiz(): void
    {
        $owner = User::factory()->create();
        ['lecture' => $lecture] = $this->quizFor($owner, withQuestions: false);

        Sanctum::actingAs($owner);

        $this->postJson("/api/lectures/{$lecture->id}/attempts", ['mode' => 'full'])
            ->assertStatus(409);
    }

    public function test_another_users_lecture_is_not_found(): void
    {
        ['lecture' => $lecture] = $this->quizFor(User::factory()->create());

        Sanctum::actingAs(User::factory()->create());

        $this->postJson("/api/lectures/{$lecture->id}/attempts", ['mode' => 'full'])
            ->assertNotFound();
    }

    public function test_answers_reveal_the_key_and_evidence_and_the_quiz_completes(): void
    {
        $owner = User::factory()->create();
        ['lecture' => $lecture, 'mcq' => $mcq, 'tf' => $tf] = $this->quizFor($owner);

        Sanctum::actingAs($owner);

        $attempt = $this->startAttempt($lecture);

        $this->answer($attempt, $mcq, 1)
            ->assertOk()
            ->assertJson(['is_correct' => true, 'correct_answer' => 1, 'completed' => false])
            ->assertJsonPath('evidence', $mcq->evidence);

        $this->answer($attempt, $tf, false)
            ->assertOk()
            ->assertJson(['is_correct' => false, 'correct_answer' => true, 'completed' => true]);

        $this->getJson("/api/attempts/{$attempt}")
            ->assertOk()
            ->assertJsonPath('score.correct', 1)
            ->assertJsonPath('score.total', 2);
    }

    public function test_a_question_cannot_be_answered_twice(): void
    {
        $owner = User::factory()->create();
        ['lecture' => $lecture, 'mcq' => $mcq] = $this->quizFor($owner);

        Sanctum::actingAs($owner);

        $attempt = $this->startAttempt($lecture);

        $this->answer($attempt, $mcq, 1)->assertOk();
        $this->answer($attempt, $mcq, 2)->assertStatus(409);
    }

    public function test_malformed_answers_are_rejected(): void
    {
        $owner = User::factory()->create();
        ['lecture' => $lecture, 'concept' => $concept, 'mcq' => $mcq, 'tf' => $tf] = $this->quizFor($owner);

        Sanctum::actingAs($owner);

        $attempt = $this->startAttempt($lecture);

        // سؤال أُضيف بعد بدء المحاولة، فليس ضمنها
        $outsider = Question::forceCreate([
            'concept_id' => $concept->id,
            'type' => 'tf',
            'prompt' => 'سؤال خارج المحاولة.',
            'options' => null,
            'answer' => true,
            'evidence' => 'واجهة REST هي أسلوب لتصميم الواجهات البرمجية يعتمد على بروتوكول HTTP.',
            'reports_count' => 0,
        ]);

        $this->answer($attempt, $mcq, 'HTTP')->assertStatus(422);   // نص بدل رقم الخيار
        $this->answer($attempt, $mcq, 9)->assertStatus(422);        // رقم خارج الخيارات
        $this->answer($attempt, $tf, 1)->assertStatus(422);         // رقم بدل قيمة منطقية
        $this->answer($attempt, $outsider, true)->assertStatus(422); // سؤال ليس ضمن المحاولة

        $this->assertDatabaseCount('attempt_answers', 0);
    }

    public function test_another_users_attempt_is_not_accessible(): void
    {
        $owner = User::factory()->create();
        ['lecture' => $lecture, 'mcq' => $mcq] = $this->quizFor($owner);

        Sanctum::actingAs($owner);

        $attempt = $this->startAttempt($lecture);

        Sanctum::actingAs(User::factory()->create());

        $this->getJson("/api/attempts/{$attempt}")->assertNotFound();
        $this->answer($attempt, $mcq, 1)->assertNotFound();
    }

    public function test_a_reported_question_is_excluded_from_new_quizzes(): void
    {
        $owner = User::factory()->create();
        ['lecture' => $lecture, 'mcq' => $mcq] = $this->quizFor($owner);

        Sanctum::actingAs($owner);

        $this->postJson("/api/questions/{$mcq->id}/report")->assertOk();

        $this->assertSame(1, $mcq->fresh()->reports_count);

        $this->postJson("/api/lectures/{$lecture->id}/attempts", ['mode' => 'full'])
            ->assertCreated()
            ->assertJsonCount(1, 'questions');
    }

    public function test_another_users_question_cannot_be_reported(): void
    {
        ['mcq' => $mcq] = $this->quizFor(User::factory()->create());

        Sanctum::actingAs(User::factory()->create());

        $this->postJson("/api/questions/{$mcq->id}/report")->assertNotFound();

        $this->assertSame(0, $mcq->fresh()->reports_count);
    }

    public function test_mastery_weighs_the_latest_answer_most(): void
    {
        $owner = User::factory()->create();
        ['lecture' => $lecture, 'mcq' => $mcq, 'tf' => $tf] = $this->quizFor($owner);

        Sanctum::actingAs($owner);

        $attempt = $this->startAttempt($lecture);

        // أولاً صحيحة ثم خاطئة: الأحدث خاطئة فيرجّح الفهم نحو الأسفل (0.7 / 1.7 ≈ 41.2)
        $this->answer($attempt, $mcq, 1)->assertOk();
        $this->answer($attempt, $tf, false)->assertOk();

        $response = $this->getJson("/api/lectures/{$lecture->id}/mastery")->assertOk();

        $this->assertSame(2, $response->json('concepts.0.answered'));
        $this->assertEqualsWithDelta(41.2, $response->json('concepts.0.mastery'), 0.05);
        $this->assertEqualsWithDelta(41.2, $response->json('overall'), 0.05);
    }
}