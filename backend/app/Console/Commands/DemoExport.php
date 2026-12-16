<?php

namespace App\Console\Commands;

use App\Models\Question;
use App\Models\User;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\File;

class DemoExport extends Command
{
    protected $signature = 'demo:export {email : بريد الحساب الذي يحمل محتوى العرض} {--out= : مسار الملف الناتج}';

    protected $description = 'يصدّر مقررات حساب ومحاضراته الجاهزة ومفاهيمها وشروحها وأسئلتها (بأجوبتها) إلى JSON لوضع العرض التجريبي';

    public function handle(): int
    {
        $user = User::where('email', $this->argument('email'))->first();

        if (! $user) {
            $this->error('لا يوجد حساب بهذا البريد.');

            return self::FAILURE;
        }

        $courses = $user->courses()
            ->with([
                'lectures' => fn ($q) => $q->where('status', 'ready')->orderBy('id'),
                'lectures.concepts.explanations',
            ])
            ->orderBy('id')
            ->get()
            ->filter(fn ($course) => $course->lectures->isNotEmpty())
            ->values();

        // المفاهيم مرتبة بحسب موضعها داخل كل محاضرة
        foreach ($courses as $course) {
            foreach ($course->lectures as $lecture) {
                $lecture->setRelation('concepts', $lecture->concepts->sortBy('position')->values());
            }
        }

        $conceptIds = $courses
            ->flatMap(fn ($course) => $course->lectures)
            ->flatMap(fn ($lecture) => $lecture->concepts)
            ->pluck('id');

        // الأسئلة بأجوبتها وأدلتها (تُخفيها الواجهة عادةً)، دون المستبعَدة
        $questions = Question::whereIn('concept_id', $conceptIds)
            ->where('reports_count', 0)
            ->orderBy('id')
            ->get()
            ->map(fn (Question $q) => $q->makeVisible(['answer', 'evidence'])->toArray())
            ->values();

        $path = $this->option('out') ?: realpath(base_path('..')) . '/frontend/src/demo/data.json';

        File::ensureDirectoryExists(dirname($path));

        File::put($path, json_encode([
            'generated_at' => now()->toIso8601String(),
            'courses' => $courses->toArray(),
            'questions' => $questions->all(),
        ], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT));

        $this->info('صُدّر إلى: ' . $path);

        foreach ($courses as $course) {
            $this->line("مقرر: {$course->title}");

            foreach ($course->lectures as $lecture) {
                $count = $questions->whereIn('concept_id', $lecture->concepts->pluck('id'))->count();

                $this->line("   محاضرة: {$lecture->title} | مفاهيم: {$lecture->concepts->count()} | أسئلة: {$count}");
            }
        }

        $this->info('الحجم: ' . round(filesize($path) / 1024) . ' ك.ب');

        return self::SUCCESS;
    }
}