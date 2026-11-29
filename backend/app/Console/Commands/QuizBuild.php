<?php

namespace App\Console\Commands;

use App\Models\Lecture;
use App\Services\QuizBuilder;
use Illuminate\Console\Command;

class QuizBuild extends Command
{
    protected $signature = 'quiz:build {lecture : Lecture id} {--limit= : Only the first N concepts}';

    protected $description = 'Build the question bank of a lecture (runs synchronously)';

    public function handle(QuizBuilder $builder): int
    {
        $lecture = Lecture::with('concepts')->find($this->argument('lecture'));

        if (! $lecture) {
            $this->error('Lecture not found.');

            return self::FAILURE;
        }

        $limit = $this->option('limit') !== null ? max(1, (int) $this->option('limit')) : null;

        $start = microtime(true);
        $log = $builder->build($lecture, $limit);

        foreach ($log as $line) {
            $this->line($line);
        }

        $this->newLine();
        $this->info(sprintf(
            'انتهى في %.0f ثانية. استخدم quiz:show %d لمراجعة الأسئلة.',
            microtime(true) - $start,
            $lecture->id,
        ));

        return self::SUCCESS;
    }
}