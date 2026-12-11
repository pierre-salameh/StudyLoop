<?php

namespace App\Console\Commands;

use App\Models\Lecture;
use Illuminate\Console\Command;

class QuizShow extends Command
{
    protected $signature = 'quiz:show {lecture : Lecture id} {--active : إخفاء الأسئلة المستبعدة}';

    protected $description = 'Print the question bank of a lecture (with answers) for review';

    public function handle(): int
    {
        $lecture = Lecture::with('concepts.questions')->find($this->argument('lecture'));

        if (! $lecture) {
            $this->error('Lecture not found.');

            return self::FAILURE;
        }

        $this->info("المحاضرة: {$lecture->title} | حالة الاختبار: " . ($lecture->quiz_status ?? 'لم يُبنَ'));

        $active = 0;
        $excluded = 0;

        foreach ($lecture->concepts as $concept) {
            $this->newLine();
            $this->info("{$concept->position}. {$concept->title}");

            $questions = $concept->questions->filter(
                fn ($q) => ! $this->option('active') || (int) $q->reports_count === 0,
            );

            if ($questions->isEmpty()) {
                $this->line('   لا توجد أسئلة');

                continue;
            }

            foreach ($questions as $question) {
                $isExcluded = (int) $question->reports_count > 0;

                $isExcluded ? $excluded++ : $active++;

                $flag = $isExcluded ? ' [مستبعد]' : '';

                $this->line("   [{$question->type}]{$flag} {$question->prompt}");

                if ($question->type === 'mcq') {
                    foreach ($question->options as $i => $option) {
                        $mark = $i === $question->answer ? '[✓]' : '[ ]';
                        $this->line("       {$mark} {$option}");
                    }
                } else {
                    $this->line('       الإجابة: ' . ($question->answer ? 'صح' : 'خطأ'));
                }

                $this->line('       الدليل: ' . $question->evidence);
            }
        }

        $this->newLine();
        $this->info("الأسئلة الفعّالة: {$active} | المستبعدة: {$excluded}");

        return self::SUCCESS;
    }
}