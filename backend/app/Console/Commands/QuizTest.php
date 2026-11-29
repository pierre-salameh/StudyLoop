<?php

namespace App\Console\Commands;

use App\Models\Concept;
use App\Services\QuestionGenerator;
use Illuminate\Console\Command;
use App\Services\PassageLocator;

class QuizTest extends Command
{
    protected $signature = 'quiz:test {concept : Concept id} {type=mcq : mcq|tf} {count=1 : number of questions (max 5)}';

    protected $description = 'Generate and verify quiz questions for a concept (synchronous)';

 public function handle(QuestionGenerator $generator, PassageLocator $locator): int
    {
        $concept = Concept::with('lecture')->find($this->argument('concept'));

        if (! $concept) {
            $this->error('Concept not found.');

            return self::FAILURE;
        }

        $type = $this->argument('type');

        if (! in_array($type, QuestionGenerator::TYPES, true)) {
            $this->error('Unknown type. Use: ' . implode(', ', QuestionGenerator::TYPES));

            return self::FAILURE;
        }

        $count = max(1, min(5, (int) $this->argument('count')));

        $this->info("المفهوم: {$concept->title}  |  النوع: {$type}");
        $this->line('المصدر المستخدم:');
        $this->line($locator->locate($concept));

        $accepted = 0;
        $start = microtime(true);

        $asked = [];

        for ($i = 1; $i <= $count; $i++) {
            $this->newLine();
            $this->info("— سؤال {$i} —");

            // في صح/خطأ نبدّل بين عبارة صحيحة وخاطئة
            $result = $generator->generate($concept, $type, $type === 'tf' ? $i % 2 === 1 : null, 3, $asked);

            foreach ($result['log'] as $line) {
                $this->line($line);
            }

            $question = $result['question'];

            if ($question === null) {
                $this->error('فشل توليد سؤال موثوق.');

                continue;
            }

            $accepted++;
            $asked[] = $question['prompt'];

            if ($question['type'] === 'mcq') {
                $asked[] = $question['options'][$question['answer']];
            }

            $this->newLine();
            $this->line('السؤال: ' . $question['prompt']);

            if ($question['type'] === 'mcq') {
                foreach ($question['options'] as $index => $option) {
                    $mark = $index === $question['answer'] ? '[✓]' : '[ ]';
                    $this->line("   {$mark} {$option}");
                }
            } else {
                $this->line('   الإجابة: ' . ($question['answer'] ? 'صح' : 'خطأ'));
            }

            $this->line('الدليل من المحاضرة: ' . $question['evidence']);
        }

        $this->newLine();
        $this->info(sprintf('المقبول: %d من %d | %.0f seconds', $accepted, $count, microtime(true) - $start));

        return self::SUCCESS;
    }
}