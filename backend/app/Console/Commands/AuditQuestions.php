<?php

namespace App\Console\Commands;

use App\Models\Question;
use App\Services\QuestionGenerator;
use Illuminate\Console\Command;

class AuditQuestions extends Command
{
    protected $signature = 'quiz:audit {--fix : استبعاد الأسئلة المعيبة من الاختبارات وحساب الفهم}';

    protected $description = 'يفحص الأسئلة المخزنة ويكشف التي دليلها ليس عبارة تقريرية (تمرين أو عنوان أو سؤال أو شيفرة)';

    public function handle(): int
    {
        $bad = Question::query()
            ->join('concepts', 'concepts.id', '=', 'questions.concept_id')
            ->where('questions.reports_count', 0)
            ->select('questions.*', 'concepts.lecture_id')
            ->get()
            ->filter(fn (Question $q) => ! QuestionGenerator::isStatement((string) $q->evidence));

        $total = Question::where('reports_count', 0)->count();

        if ($bad->isEmpty()) {
            $this->info("لا أسئلة معيبة. فُحص {$total} سؤالاً.");

            return self::SUCCESS;
        }

        $this->table(
            ['id', 'المحاضرة', 'النوع', 'الدليل'],
            $bad->map(fn (Question $q) => [
                $q->id,
                $q->lecture_id,
                $q->type,
                mb_substr((string) $q->evidence, 0, 70),
            ])->all(),
        );

          $this->warn("الأسئلة المعيبة: {$bad->count()} من أصل {$total}.");

        if (! $this->option('fix')) {
            $this->line('شغّل الأمر مع --fix لاستبعادها.');

            return self::SUCCESS;
        }

        // نستعمل آلية الإبلاغ نفسها: السؤال المستبعد يخرج من الاختبارات ومن حساب الفهم
        Question::whereIn('id', $bad->pluck('id'))->update(['reports_count' => 1]);

        $lectures = $bad->pluck('lecture_id')->unique()->sort()->values();

        $this->info('استُبعدت الأسئلة المعيبة.');
        $this->line('أعد بناء الناقص في هذه المحاضرات: ' . $lectures->implode('، '));
        $this->line('الأمر: php artisan quiz:build <رقم المحاضرة>');

        return self::SUCCESS;
    }
}