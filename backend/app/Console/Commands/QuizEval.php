<?php

namespace App\Console\Commands;

use App\Services\GroundingChecker;
use Illuminate\Console\Command;

class QuizEval extends Command
{
    protected $signature = 'quiz:eval-options';

    protected $description = 'Evaluate the answer-key checker on labelled multiple-choice questions';

    private const EFFECT = 'تُستخدم الدالة useEffect لتنفيذ ما يُسمّى الآثار الجانبية (Side Effects)، مثل جلب البيانات من الخادم أو الاشتراك في حدث أو تعديل عنوان الصفحة. '
        . 'تستقبل الدالة معاملين: دالة التأثير، ومصفوفة الاعتماديات (Dependency Array). '
        . 'يُنفَّذ التأثير بعد رسم المكوّن على الشاشة، ثم يُعاد تنفيذه كلما تغيّرت قيمة من القيم الموجودة في مصفوفة الاعتماديات.' . "\n"
        . 'إذا مررنا مصفوفة فارغة فإن التأثير يُنفَّذ مرة واحدة فقط بعد أول رسم للمكوّن. '
        . 'وإذا لم نمرر مصفوفة أبداً فإن التأثير يُنفَّذ بعد كل عملية رسم، وقد يسبب ذلك حلقة لا نهائية إذا كان التأثير نفسه يغيّر الحالة. '
        . 'أما إذا وضعنا متغيراً داخل المصفوفة فسيُنفَّذ التأثير عند تغيّر ذلك المتغير فقط.';

    private const STATE = 'تُستخدم الدالة useState لإضافة حالة محلية إلى المكوّن. '
        . 'تستقبل القيمة الابتدائية للحالة، وتُرجع مصفوفة من عنصرين: الأول هو القيمة الحالية، والثاني هو دالة لتحديث هذه القيمة. '
        . 'عند استدعاء دالة التحديث يعيد React رسم المكوّن بالقيمة الجديدة. '
        . 'من الأخطاء الشائعة تعديل متغير الحالة مباشرة بدل استخدام دالة التحديث، وهذا لا يؤدي إلى إعادة الرسم أبداً.';

    public function handle(GroundingChecker $checker): int
    {
        // expect = accept: يجب أن يعتبر المدقق الخيار المعلَّم وحده صحيحاً
        // expect = reject: يوجد خيار آخر مكافئ في المعنى، فيجب أن يُرفض السؤال
        $cases = [
            [
                'id' => 'O1', 'group' => 'tuning', 'expect' => 'reject', 'source' => self::EFFECT, 'correct' => 1,
                'question' => 'متى يتم تنفيذ دالة useEffect التي تم تمرير مصفوفة فارغة كمعامل لها؟',
                'options' => [
                    'عندما تتغير قيمة الحالة.',
                    'مرة واحدة فقط بعد أول رسم للمكون.',
                    'عندما يتم تحميل المكون لأول مرة فقط.',
                    'بعد كل عملية رسم للمكون.',
                ],
            ],
            [
                'id' => 'O2', 'group' => 'tuning', 'expect' => 'accept', 'source' => self::EFFECT, 'correct' => 3,
                'question' => 'متى يتم تنفيذ الدالة useEffect عندما تمرر مصفوفة فارغة كمعامل ثانٍ؟',
                'options' => [
                    'يُنفَّذ التأثير فقط إذا كان يغيّر الحالة.',
                    'يُنفَّذ التأثير بعد كل عملية رسم.',
                    'يُنفَّذ التأثير عند تغيّر أي متغير في المكوّن.',
                    'يُنفَّذ التأثير مرة واحدة فقط بعد أول رسم للمكوّن.',
                ],
            ],
            [
                'id' => 'O3', 'group' => 'tuning', 'expect' => 'accept', 'source' => self::STATE, 'correct' => 3,
                'question' => 'ماذا تُرجع الدالة useState؟',
                'options' => [
                    'مصفوفة تحتوي على القيمة الابتدائية فقط.',
                    'قيمة ابتدائية واحدة فقط.',
                    'كائن يحتوي على القيمة الحالية ودالة تحديث.',
                    'مصفوفة تحتوي على القيمة الحالية ودالة تحديث.',
                ],
            ],
            // الحالتان التاليتان محجوبتان: لا نضبط التعليمات بناءً عليهما
            [
                'id' => 'O4', 'group' => 'holdout', 'expect' => 'reject', 'source' => self::EFFECT, 'correct' => 1,
                'question' => 'متى يُنفَّذ التأثير إذا وضعنا متغيراً داخل مصفوفة الاعتماديات؟',
                'options' => [
                    'مرة واحدة فقط بعد أول رسم.',
                    'عند تغيّر ذلك المتغير فقط.',
                    'كلما تغيّرت قيمة ذلك المتغير.',
                    'بعد كل عملية رسم للمكون.',
                ],
            ],
            [
                'id' => 'O5', 'group' => 'holdout', 'expect' => 'accept', 'source' => self::STATE, 'correct' => 1,
                'question' => 'ما الخطأ الشائع عند تعديل الحالة في useState؟',
                'options' => [
                    'استخدام دالة التحديث.',
                    'تعديل متغير الحالة مباشرة بدل استخدام دالة التحديث.',
                    'تمرير قيمة ابتدائية.',
                    'إعادة رسم المكوّن بالقيمة الجديدة.',
                ],
            ],
        ];

        $this->info('النموذج المدقق: ' . config('llm.verifier_model'));

        $score = ['tuning' => [0, 0], 'holdout' => [0, 0]];

        foreach ($cases as $case) {
            $start = microtime(true);

            $flags = $checker->correctOptions($case['source'], $case['question'], $case['options']);
            $trueIndexes = array_keys(array_filter($flags));
            $acceptable = $trueIndexes === [$case['correct']];

            $ok = $case['expect'] === 'accept' ? $acceptable : ! $acceptable;

            $score[$case['group']][0] += $ok ? 1 : 0;
            $score[$case['group']][1]++;

            $this->newLine();
            $line = sprintf(
                '%s [%s] المتوقع: %s | الخيارات التي اعتبرها المدقق صحيحة: %s (المعلَّم: %d) (%.0fs)',
                $case['id'],
                $ok ? 'PASS' : 'FAIL',
                $case['expect'],
                $trueIndexes === [] ? 'لا شيء' : implode('، ', $trueIndexes),
                $case['correct'],
                microtime(true) - $start,
            );
            $ok ? $this->info($line) : $this->error($line);
        }

        $this->newLine();
        $this->info("مجموعة الضبط: {$score['tuning'][0]}/{$score['tuning'][1]}");
        $this->info("المجموعة المحجوبة: {$score['holdout'][0]}/{$score['holdout'][1]}");

        return self::SUCCESS;
    }
}