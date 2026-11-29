<?php

namespace App\Jobs;

use App\Models\Lecture;
use App\Services\QuizBuilder;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\Log;
use Throwable;

class GenerateLectureQuiz implements ShouldQueue
{
    use Queueable;

    // بنك محاضرة كاملة قد يأخذ ساعة أو أكثر على هذا الجهاز
    public int $timeout = 10800;

    public int $tries = 1;

    public function __construct(public int $lectureId)
    {
    }

    public function handle(QuizBuilder $builder): void
    {
        $lecture = Lecture::with('concepts')->find($this->lectureId);

        if (! $lecture) {
            return;
        }

        $lecture->quiz_status = 'processing';
        $lecture->save();

        $log = $builder->build($lecture);

        Log::info("Quiz build for lecture {$lecture->id}\n" . implode("\n", $log));

        $lecture->quiz_status = $lecture->questions()->exists() ? 'ready' : 'failed';
        $lecture->save();
    }

    public function failed(?Throwable $exception): void
    {
        Lecture::whereKey($this->lectureId)->update(['quiz_status' => 'failed']);
    }
}