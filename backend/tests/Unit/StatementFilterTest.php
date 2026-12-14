<?php

namespace Tests\Unit;

use App\Services\QuestionGenerator;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * يحمي من عودة خلل «بند التمرين الذي صار سؤالاً»:
 * كل ما ليس عبارة تقريرية يجب أن يُرفض، وكل جملة سليمة يجب أن تمر.
 */
class StatementFilterTest extends TestCase
{
    /** @return array<string, array{string}> */
    public static function nonStatements(): array
    {
        return [
            'numbered exercise with ellipsis' => ['4- اشرح useEffect ولماذا نستخدمها ...'],
            'question mark' => ['ما هو الفرق بين الحالة والخصائص في React؟'],
            'imperative verb' => ['اشرح الفرق بين useState و useReducer في المكونات'],
            'interrogative without mark' => ['لماذا نستخدم الـ Hooks في المكونات الدالية'],
            'code line' => ['useEffect(() => { fetchData(); }, []);'],
            'fill-in-the-blank code' => ['const [users, ______ ] = useState([])'],
            'exercise heading' => ['تمرين: أنشئ مكوناً يعرض عداداً ويزيد عند الضغط'],
            'short heading' => ['أولاً: مفهوم الـ Hooks'],
            'numbered with parenthesis' => ['1) اذكر ثلاث مزايا للـ Hooks في React'],
            'ends with a colon' => ['من أنواع الـ Hooks التي سنتعرف عليها في هذه المحاضرة:'],
            'fragment starting with punctuation' => ['.(min-heapمن نوع ) باستخدام كومة وذلك .'],
            'fragment with stray symbols' => [', Cn أولاد العقدة فإن P ≥ Ci من أجل .'],
            'table of numbers' => ['9 9 9 2 2 1 2 6 3 6 22 5 2 5 9 5 3 3 4 5 6 5 8 2'],
            'too short' => ['الـ Hooks دوال خاصة'],
            'empty' => [''],
            'whitespace only' => ['   '],
        ];
    }

    /** @return array<string, array{string}> */
    public static function statements(): array
    {
        return [
            'plain definition' => ['تُستخدم الدالة useState لإضافة حالة محلية إلى المكوّن.'],
            'with version number' => ['الـ Hooks هي دوال خاصة أُضيفت إلى React في الإصدار 16.8، وتسمح لنا باستخدام الحالة.'],
            'conditional rule' => ['إذا مررنا مصفوفة فارغة فإن التأثير يُنفَّذ مرة واحدة فقط بعد أول رسم للمكوّن.'],
            'starts with the word min' => ['من أهم مزايا الـ Hooks أنها تتيح إعادة استخدام المنطق بين المكونات.'],
            'word starting with waw as a root' => ['واجهة REST هي أسلوب لتصميم الواجهات البرمجية يعتمد على بروتوكول HTTP.'],
            'status codes' => ['الرمز 200 يعني أن الطلب نجح، والرمز 201 يعني أن مورداً جديداً أُنشئ.'],
            'leading connective' => ['ويدل الرمز 404 على أن المورد المطلوب غير موجود.'],
            'heading residue before the sentence' => [': Heapsort تحلیل الخوارزمیة إن دراسة مراحل تنفیذ ھذه الخوارزمیة تبین أن التعقید الزمني ھو من مرتبة O(n log(n)) في أسوأ الأحوال.'],
        ];
    }

    #[DataProvider('nonStatements')]
    public function test_rejects_what_is_not_a_declarative_statement(string $sentence): void
    {
        $this->assertFalse(QuestionGenerator::isStatement($sentence), "Should be rejected: {$sentence}");
    }

    #[DataProvider('statements')]
    public function test_accepts_declarative_statements(string $sentence): void
    {
        $this->assertTrue(QuestionGenerator::isStatement($sentence), "Should be accepted: {$sentence}");
    }
}