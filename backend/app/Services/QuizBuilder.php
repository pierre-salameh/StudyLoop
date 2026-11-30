<?php

namespace App\Services;

use App\Models\Concept;
use App\Models\Lecture;
use Throwable;

class QuizBuilder
{
    public function __construct(private QuestionGenerator $generator)
    {
    }

    /**
     * يبني بنك أسئلة المحاضرة: سؤال اختيار من متعدد وسؤال صح/خطأ لكل مفهوم.
     * آمن للتكرار: يتخطى ما بُني سابقاً، ويحفظ كل سؤال فور قبوله.
     *
     * @return list<string>
     */
    public function build(Lecture $lecture, ?int $limit = null): array
    {
        $log = [];
        $concepts = $lecture->concepts;

        if ($limit !== null) {
            $concepts = $concepts->take($limit);
        }

        foreach ($concepts as $concept) {
            foreach (QuestionGenerator::TYPES as $type) {
                $label = "[{$concept->position}] {$concept->title} / {$type}";

                if ($concept->questions()->where('type', $type)->where('reports_count', 0)->exists()) {
                    $log[] = "{$label}: موجود مسبقاً";

                    continue;
                }

                try {
                    $result = $this->generator->generate(
                        $concept,
                        $type,
                        // نبدّل بين الصحيح والخاطئ من مفهوم لآخر
                        $type === 'tf' ? $concept->position % 2 === 1 : null,
                        3,
                        $this->avoidList($concept),
                    );
                } catch (Throwable $e) {
                    $log[] = "{$label}: خطأ (" . mb_substr($e->getMessage(), 0, 120) . ')';

                    continue;
                }

                $question = $result['question'];

                if ($question === null) {
                    $log[] = "{$label}: فشل";

                    foreach ($result['log'] as $line) {
                        $log[] = '      ' . $line;
                    }

                    continue;
                }

                $concept->questions()->create([
                    'type' => $question['type'],
                    'prompt' => $question['prompt'],
                    'options' => $question['options'],
                    'answer' => $question['answer'],
                    'evidence' => $question['evidence'],
                ]);

                $log[] = "{$label}: أُضيف";
            }
        }

        return $log;
    }

    /**
     * نصوص الأسئلة والإجابات الصحيحة السابقة للمفهوم، لتجنب تكرارها
     *
     * @return list<string>
     */
    private function avoidList(Concept $concept): array
    {
        $avoid = [];

        foreach ($concept->questions()->get() as $question) {
            $avoid[] = $question->prompt;

            if ($question->type === 'mcq') {
                $avoid[] = $question->options[$question->answer];
            }
        }

        return $avoid;
    }
}