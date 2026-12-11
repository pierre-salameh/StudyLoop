<?php

namespace App\Services;

use App\Models\Concept;
use App\Support\ArabicText;
use InvalidArgumentException;
use RuntimeException;
use Throwable;

class QuestionGenerator
{
    public const TYPES = ['mcq', 'tf'];

    // تشابه الكلمات (Jaccard) الذي نعتبر بعده النص مكرراً
    private const DUPLICATE_THRESHOLD = 0.7;

    // إن كان 80% أو أكثر من كلمات سؤال أو إجابة سابقة موجوداً في جملة، فالجملة مغطاة بسؤال سابق
    private const COVERED_CONTAINMENT = 0.8;

    // العبارة الخاطئة يجب أن تبقى قريبة من الجملة الأصلية (تغيير معلومة واحدة)
    private const FALSE_MIN_SIMILARITY = 0.5;

        // كلمات تبدأ بها بنود التمارين والأسئلة والعناوين، وليست عبارات تقريرية (بعد توحيد الهمزات)
    private const NON_STATEMENT_STARTS = [
        // أفعال أمر شائعة في التمارين
        'اشرح', 'اذكر', 'عرف', 'قارن', 'وضح', 'بين', 'ناقش', 'علل', 'استنتج', 'حلل', 'لخص',
        'اكتب', 'اعط', 'اجب', 'حدد', 'عدد', 'فسر', 'ارسم', 'صمم', 'طبق', 'جرب', 'استخرج',
        'اختر', 'صحح', 'ضع', 'اربط', 'تاكد', 'لاحظ', 'انظر', 'تذكر', 'فكر',
        // أدوات استفهام
        'ماذا', 'لماذا', 'كيف', 'هل', 'متى', 'اين',
        // عناوين تمارين ومراجع
        'تمرين', 'تمارين', 'سؤال', 'اسئلة', 'الاسئلة', 'واجب', 'الواجب', 'نشاط', 'انشطة',
        'مراجع', 'المراجع', 'مصادر', 'المصادر',
    ];

    private const MCQ_PROMPT = 'أنت معدّ اختبارات دقيق. ستُعطى "جملة مستهدفة" من المحاضرة. '
        . 'اكتب سؤال اختيار من متعدد واحداً يختبر المعلومة الواردة في هذه الجملة تحديداً، '
        . 'اعتماداً على فقرات المحاضرة المعطاة فقط، ولا تستخدم أي معلومة من خارجها. '
        . 'أجب بالحقول التالية وبهذا الترتيب: '
        . '"question": سؤال واضح يمكن الإجابة عنه من الجملة المستهدفة وحدها، ولا يذكر الإجابة في نصه. '
        . '"options": أربعة خيارات قصيرة (كل منها أقل من 15 كلمة): خيار واحد فقط صحيح بحسب الفقرات، '
        . 'وثلاثة خيارات خاطئة ومعقولة تخالف ما في الفقرات. '
        . 'لا تكتب خياراً يمكن اعتباره صحيحاً أيضاً، ولا تكتب خيارين بمعنى واحد. '
        . '"correct_index": رقم الخيار الصحيح (من 0 إلى 3) داخل options.';

    private const MCQ_SCHEMA = [
        'type' => 'object',
        'properties' => [
            'question' => ['type' => 'string'],
            'options' => ['type' => 'array', 'items' => ['type' => 'string']],
            'correct_index' => ['type' => 'integer'],
        ],
        'required' => ['question', 'options', 'correct_index'],
    ];

    private const TF_FALSE_PROMPT = 'أنت معدّ اختبارات دقيق. ستُعطى جملة أصلية من المحاضرة. '
        . 'اكتب نسخة خاطئة منها بتغيير معلومة واحدة محددة فقط (العدد أو التوقيت أو الشرط أو النتيجة أو المصطلح)، '
        . 'وأبقِ بقية الجملة كما هي حرفياً. '
        . 'يجب أن تخالف النسخة ما تقوله الفقرات المعطاة صراحة، لا أن تكون عبارة غير مذكورة فحسب. '
        . 'أجب بحقل واحد: "statement".';

    private const TF_FALSE_SCHEMA = [
        'type' => 'object',
        'properties' => [
            'statement' => ['type' => 'string'],
        ],
        'required' => ['statement'],
    ];

    public function __construct(
        private LlmClient $llm,
        private GroundingChecker $checker,
        private PassageLocator $locator,
    ) {
    }

    /**
     * يولّد سؤالاً واحداً موثوقاً أو يعيد null بعد استنفاد المحاولات
     *
     * @param  list<string>  $avoid  نصوص أسئلة وإجابات سابقة لنفس المفهوم لتجنب تكرارها
     * @return array{question: ?array<string, mixed>, log: list<string>}
     */
    public function generate(Concept $concept, string $type, ?bool $wantTrue = null, int $maxAttempts = 3, array $avoid = []): array
    {
        if (! in_array($type, self::TYPES, true)) {
            throw new InvalidArgumentException("Unknown question type: {$type}");
        }

        $source = $this->locator->locate($concept);

        if ($type === 'tf') {
            return $this->generateTf($source, $wantTrue ?? (bool) random_int(0, 1), $avoid, $maxAttempts);
        }

        return $this->generateMcq($concept, $source, $avoid, $maxAttempts);
    }

    /**
     * صح: جملة منسوخة حرفياً بلا توليد. خطأ: نسخة معدّلة من جملة، يتحقق المدقق أنها تخالف النص.
     *
     * @param  list<string>  $avoid
     * @return array{question: ?array<string, mixed>, log: list<string>}
     */
    private function generateTf(string $source, bool $wantTrue, array $avoid, int $maxAttempts): array
    {
        $candidates = $this->candidateSentences($source, $avoid);

        if ($candidates === []) {
            return [
                'question' => null,
                'log' => ['لا توجد جمل صالحة (بطول مناسب وغير مغطاة بأسئلة سابقة) لإعداد سؤال صح أو خطأ'],
            ];
        }

        shuffle($candidates);

        if ($wantTrue) {
            $sentence = $candidates[0];

            return [
                'question' => [
                    'type' => 'tf',
                    'prompt' => $sentence,
                    'options' => null,
                    'answer' => true,
                    'evidence' => $sentence,
                ],
                'log' => ['عبارة صحيحة: جملة منسوخة حرفياً من المحاضرة (بلا توليد)'],
            ];
        }

        $log = [];

        foreach (array_slice($candidates, 0, $maxAttempts) as $index => $sentence) {
            $attempt = $index + 1;

            try {
                $t0 = microtime(true);
                $raw = $this->llm->chat(
                    self::TF_FALSE_PROMPT,
                    "الجملة الأصلية:\n{$sentence}\n\nفقرات المحاضرة:\n{$source}",
                    self::TF_FALSE_SCHEMA,
                    config('llm.explainer_model'),
                );
                $generationTime = microtime(true) - $t0;

                $data = $this->decode($raw);
                $statement = is_string($data['statement'] ?? null) ? trim($data['statement']) : '';

                $problem = $this->falseStatementProblem($statement, $sentence);

                if ($problem !== null) {
                    $log[] = sprintf('المحاولة %d: رُفضت العبارة الخاطئة: %s [توليد %.0fs]', $attempt, $problem, $generationTime);
                    $log[] = '    الأصل: ' . $sentence;
                    $log[] = '    المسودة: ' . $statement;

                    continue;
                }

                $t1 = microtime(true);
                $conflicts = $this->checker->conflicts($source, $statement);
                $checkTime = microtime(true) - $t1;

                if ($conflicts === []) {
                    $log[] = sprintf(
                        'المحاولة %d: رُفضت العبارة الخاطئة: المدقق لم يجد أنها تخالف النص [توليد %.0fs، تدقيق %.0fs]',
                        $attempt,
                        $generationTime,
                        $checkTime,
                    );
                    $log[] = '    الأصل: ' . $sentence;
                    $log[] = '    المسودة: ' . $statement;

                    continue;
                }

                $log[] = sprintf('المحاولة %d: مقبول [توليد %.0fs، تدقيق %.0fs]', $attempt, $generationTime, $checkTime);

                return [
                    'question' => [
                        'type' => 'tf',
                        'prompt' => $statement,
                        'options' => null,
                        'answer' => false,
                        'evidence' => $sentence,
                    ],
                    'log' => $log,
                ];
            } catch (Throwable $e) {
                $log[] = "المحاولة {$attempt}: خطأ (" . mb_substr($e->getMessage(), 0, 120) . ')';
            }
        }

        return ['question' => null, 'log' => $log];
    }

    /**
     * نختار جملة مستهدفة بالكود (الدليل منسوخ حرفياً بالبناء)، والنموذج يكتب السؤال والخيارات فقط.
     * وإن فشلت جملة ننتقل إلى جملة أخرى.
     *
     * @param  list<string>  $avoid
     * @return array{question: ?array<string, mixed>, log: list<string>}
     */
    private function generateMcq(Concept $concept, string $source, array $avoid, int $maxAttempts): array
    {
        $candidates = $this->candidateSentences($source, $avoid);

        if ($candidates === []) {
            return [
                'question' => null,
                'log' => ['لا توجد جمل صالحة (بطول مناسب وغير مغطاة بأسئلة سابقة) لإعداد سؤال'],
            ];
        }

        shuffle($candidates);

        $log = [];

        foreach (array_slice($candidates, 0, $maxAttempts) as $index => $sentence) {
            $attempt = $index + 1;

            try {
                $t0 = microtime(true);
                $draft = $this->draftMcq($concept, $source, $sentence);
                $generationTime = microtime(true) - $t0;

                $problem = $this->structuralProblem($draft);

                if ($problem !== null) {
                    $log[] = sprintf('المحاولة %d: رُفض السؤال (بنية): %s [توليد %.0fs]', $attempt, $problem, $generationTime);
                    $log[] = '    الجملة المستهدفة: ' . $sentence;
                    $log[] = '    المسودة: ' . mb_substr(json_encode($draft, JSON_UNESCAPED_UNICODE), 0, 700);

                    continue;
                }

                // مانع التكرار: نقارن نص السؤال والإجابة الصحيحة بالأسئلة والإجابات السابقة
                $correctAnswer = $draft['options'][$draft['correct_index']];
                $duplicate = $this->duplicateOf($draft['question'], $avoid)
                    ?? $this->duplicateOf($correctAnswer, $avoid);

                if ($duplicate !== null) {
                    $log[] = sprintf(
                        'المحاولة %d: رُفض السؤال (مكرر، تشابه %.2f مع: %s) [توليد %.0fs]',
                        $attempt,
                        $duplicate['similarity'],
                        $duplicate['text'],
                        $generationTime,
                    );

                    continue;
                }

                $t1 = microtime(true);
                $problem = $this->verifyMcq($draft, $source);
                $checkTime = microtime(true) - $t1;

                if ($problem !== null) {
                    $log[] = sprintf(
                        'المحاولة %d: رُفض السؤال (تدقيق): %s [توليد %.0fs، تدقيق %.0fs]',
                        $attempt,
                        $problem,
                        $generationTime,
                        $checkTime,
                    );
                    $log[] = '    الجملة المستهدفة: ' . $sentence;
                    $log[] = '    ' . $this->describe($draft);

                    continue;
                }

                                // الدليل المعروض للطالب هو الجملة المستهدفة، فيجب أن تدعم وحدها الإجابة الصحيحة
                $t2 = microtime(true);
                $supported = $this->checker->correctOptions(
                    $sentence,
                    $draft['question'],
                    array_values($draft['options']),
                );
                $supportTime = microtime(true) - $t2;

                if (empty($supported[$draft['correct_index']])) {
                    $log[] = sprintf(
                        'المحاولة %d: رُفض السؤال (الجملة المعروضة كدليل لا تدعم الإجابة) [تدقيق إضافي %.0fs]',
                        $attempt,
                        $supportTime,
                    );
                    $log[] = '    الجملة المستهدفة: ' . $sentence;
                    $log[] = '    ' . $this->describe($draft);

                    continue;
                }

                $log[] = sprintf('المحاولة %d: مقبول [توليد %.0fs، تدقيق %.0fs]', $attempt, $generationTime, $checkTime);

                return ['question' => $this->finalizeMcq($draft, $sentence), 'log' => $log];
            } catch (Throwable $e) {
                $log[] = "المحاولة {$attempt}: خطأ (" . mb_substr($e->getMessage(), 0, 120) . ')';
            }
        }

        return ['question' => null, 'log' => $log];
    }

    /**
     * جمل المحاضرة الصالحة لأسئلة: بطول مناسب وغير مغطاة بأسئلة سابقة
     *
     * @param  list<string>  $avoid
     * @return list<string>
     */


    /**
     * يقصّ ما يسبق الجملة من علامات ترقيم وتشكيلة منفصلة (أثر الـPDF).
     * الناتج جزء حرفي من الأصل، فيبقى الدليل منسوخاً بالحرف.
     */
    private static function cleanSentence(string $sentence): string
    {
        return trim((string) preg_replace('/^[\s\p{P}\p{S}\p{M}]+/u', '', $sentence));
    }

    /**
     * هل الجملة عبارة تقريرية صالحة لتكون «صح/خطأ» أو هدفاً لسؤال؟
     * نستبعد: بنود القوائم والتمارين والأسئلة والعناوين والشيفرة والشظايا والجمل المبتورة.
     */
    public static function isStatement(string $sentence): bool
    {
        $text = self::cleanSentence($sentence);

        // جملة مبتورة (...) أو تنتهي بنقطتين أو شرطة، فهي مقدمة لشيء آخر
        if ($text === '' || preg_match('/\.{3,}|…|[:：\-–—]\s*$/u', $text) === 1) {
            return false;
        }

        // سؤال
        if (preg_match('/[?؟]\s*$/u', $text) === 1) {
            return false;
        }

        // بند مرقّم: «4- ...» أو «1) ...» أو «أ- ...»
        if (preg_match('/^\s*(?:[\d٠-٩]+|[A-Za-z]|[أ-ي])\s*[-–—.):](?![\d٠-٩])/u', $text) === 1) {
            return false;
        }

        // شيفرة برمجية
        if (preg_match('/[{}=;<>]/u', $text) === 1) {
            return false;
        }

        $words = preg_split('/\s+/u', $text, -1, PREG_SPLIT_NO_EMPTY);

        if (count($words) < 5) {
            return false;
        }

        // رموز منفصلة كثيرة (مثل «)» و«≥» و«.») تدل على شظية من جدول أو معادلة أو نص مشوّه
        $stray = count(array_filter(
            $words,
            fn (string $word) => preg_match('/[\p{L}\p{N}]/u', $word) !== 1,
        ));

        if ($stray >= 2) {
            return false;
        }

        // أغلب المحارف حروف، وإلا فهو رموز أو أرقام
        $compact = preg_replace('/\s+/u', '', $text);
        $letters = preg_match_all('/[\p{L}\p{M}]/u', $compact);

        if ($compact === '' || $letters / mb_strlen($compact) < 0.7) {
            return false;
        }

        // أفعال الأمر وأدوات الاستفهام وعناوين التمارين في أول الجملة
        $plain = preg_replace('/[\x{064B}-\x{065F}\x{0670}\x{0640}]/u', '', $text);
        $plain = str_replace(['أ', 'إ', 'آ'], 'ا', $plain);
        $first = (string) (preg_split('/\s+/u', $plain, 2)[0] ?? '');
        $first = preg_replace('/^[\p{P}\p{S}]+|[\p{P}\p{S}]+$/u', '', $first);

        return ! in_array(mb_strtolower($first), self::NON_STATEMENT_STARTS, true);
    }

    private function candidateSentences(string $source, array $avoid): array
    {
        $sentences = preg_split('/(?<=[.!؟?])\s+|\R+/u', trim($source), -1, PREG_SPLIT_NO_EMPTY);
        $candidates = [];

        foreach ($sentences as $sentence) {
            $sentence = trim($sentence);
            $length = mb_strlen($sentence);

            if ($length < 35 || $length > 220) {
                continue;
            }

         // نقصّ بقايا الـPDF من أول الجملة، والناتج جزء حرفي من الأصل
            $sentence = self::cleanSentence($sentence);

            if (! self::isStatement($sentence)) {
                continue;
            }

            if ($this->isCovered($sentence, $avoid)) {
                continue;
            }

            $candidates[] = $sentence;
        }

        return $candidates;
    }

    /**
     * هل سبق أن أُعد سؤال عن هذه الجملة؟
     *
     * @param  list<string>  $avoid
     */
    private function isCovered(string $sentence, array $avoid): bool
    {
        if ($this->duplicateOf($sentence, $avoid) !== null) {
            return true;
        }

        $sentenceTokens = $this->tokens($sentence);

        foreach ($avoid as $previous) {
            $tokens = $this->tokens($previous);

            if (count($tokens) < 3) {
                continue;
            }

            if (count(array_intersect($tokens, $sentenceTokens)) / count($tokens) >= self::COVERED_CONTAINMENT) {
                return true;
            }
        }

        return false;
    }

    private function falseStatementProblem(string $statement, string $original): ?string
    {
        if (mb_strlen($statement) < 15) {
            return 'العبارة قصيرة أو مفقودة';
        }

        if ($this->plain($statement) === $this->plain($original)) {
            return 'لم تتغير معلومة فعلاً';
        }

        $similarity = $this->similarity($statement, $original);

        if ($similarity < self::FALSE_MIN_SIMILARITY) {
            return sprintf('ابتعدت العبارة كثيراً عن الجملة الأصلية (تشابه %.2f)', $similarity);
        }

        return null;
    }

    /**
     * @return array<string, mixed>
     */
    private function draftMcq(Concept $concept, string $source, string $sentence): array
    {
        $raw = $this->llm->chat(
            self::MCQ_PROMPT,
            "المفهوم: {$concept->title}\n\nالجملة المستهدفة:\n{$sentence}\n\nفقرات المحاضرة:\n{$source}",
            self::MCQ_SCHEMA,
            config('llm.explainer_model'),
        );

        return $this->decode($raw);
    }

    /**
     * @param  list<string>  $avoid
     * @return array{text: string, similarity: float}|null
     */
    private function duplicateOf(string $text, array $avoid): ?array
    {
        foreach ($avoid as $previous) {
            $similarity = $this->similarity($text, $previous);

            if ($similarity >= self::DUPLICATE_THRESHOLD) {
                return ['text' => $previous, 'similarity' => $similarity];
            }
        }

        return null;
    }

    private function similarity(string $a, string $b): float
    {
        $x = $this->tokens($a);
        $y = $this->tokens($b);
        $union = count(array_unique(array_merge($x, $y)));

        return $union === 0 ? 0.0 : count(array_intersect($x, $y)) / $union;
    }

    /**
     * @return list<string>
     */
    private function tokens(string $text): array
    {
        $words = preg_split(
            '/[^\p{L}\p{N}]+/u',
            mb_strtolower(ArabicText::normalize($text)),
            -1,
            PREG_SPLIT_NO_EMPTY,
        );

        return array_values(array_unique(array_filter($words, fn (string $word) => mb_strlen($word) >= 3)));
    }

    private function plain(string $text): string
    {
        return mb_strtolower(ArabicText::normalize(preg_replace('/[^\p{L}\p{N}\s]+/u', '', $text)));
    }

    /**
     * @return array<string, mixed>
     */
    private function decode(string $raw): array
    {
        $data = json_decode($raw, true);

        if (! is_array($data)) {
            throw new RuntimeException('The model returned invalid JSON.');
        }

        return $data;
    }

    /**
     * @param  array<string, mixed>  $draft
     */
    private function structuralProblem(array $draft): ?string
    {
        $question = $draft['question'] ?? null;

        if (! is_string($question) || mb_strlen(trim($question)) < 10) {
            return 'السؤال قصير أو مفقود';
        }

        $options = $draft['options'] ?? null;

        if (! is_array($options) || count($options) !== 4) {
            return 'عدد الخيارات ليس 4';
        }

        $normalized = [];

        foreach ($options as $option) {
            if (! is_string($option) || trim($option) === '' || mb_strlen($option) > 150) {
                return 'خيار فارغ أو طويل جداً';
            }

            $normalized[] = mb_strtolower(ArabicText::normalize($option));
        }

        if (count(array_unique($normalized)) !== 4) {
            return 'خيارات مكررة';
        }

        $index = $draft['correct_index'] ?? null;

        if (! is_int($index) || $index < 0 || $index > 3) {
            return 'رقم الخيار الصحيح غير صالح';
        }

        return null;
    }

    /**
     * @param  array<string, mixed>  $draft
     */
    private function verifyMcq(array $draft, string $source): ?string
    {
        $flags = $this->checker->correctOptions($source, $draft['question'], array_values($draft['options']));
        $correct = $draft['correct_index'];
        $trueIndexes = array_keys(array_filter($flags));

        if ($trueIndexes === [$correct]) {
            return null;
        }

        return 'المدقق رأى أن الخيارات الصحيحة هي: '
            . ($trueIndexes === [] ? 'لا شيء' : implode('، ', $trueIndexes))
            . " (المتوقع: {$correct})";
    }

    /**
     * @param  array<string, mixed>  $draft
     */
    private function describe(array $draft): string
    {
        $options = [];

        foreach ($draft['options'] as $i => $option) {
            $options[] = "{$i}: {$option}";
        }

        return 'السؤال: ' . $draft['question'] . ' | ' . implode(' | ', $options)
            . ' | الإجابة المقترحة: ' . $draft['correct_index'];
    }

    /**
     * @param  array<string, mixed>  $draft
     * @return array<string, mixed>
     */
    private function finalizeMcq(array $draft, string $sentence): array
    {
        $options = array_map('trim', array_values($draft['options']));
        $correct = $options[$draft['correct_index']];

        // نخلط الخيارات بالكود لأن النماذج تضع الإجابة الصحيحة في المواضع نفسها غالباً
        shuffle($options);

        return [
            'type' => 'mcq',
            'prompt' => trim($draft['question']),
            'options' => $options,
            'answer' => array_search($correct, $options, true),
            'evidence' => $sentence,
        ];
    }
}