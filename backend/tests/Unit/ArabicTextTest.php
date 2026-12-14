<?php

namespace Tests\Unit;

use App\Support\ArabicText;
use PHPUnit\Framework\TestCase;

class ArabicTextTest extends TestCase
{
    private const LECTURE = 'الـ Hooks هي دوال خاصة أُضيفت إلى React في الإصدار 16.8، وتسمح لنا باستخدام الحالة داخل المكونات الدالّية.';
    private const SENTENCES = 'الجملة الأولى هنا طويلة بما يكفي. الجملة الثانية في الوسط أيضاً. الجملة الثالثة في النهاية بالتأكيد.';
    public function test_normalize_strips_diacritics_and_collapses_spaces(): void
    {
        $this->assertSame(
            'تستخدم الدالة useState',
            ArabicText::normalize("  تُستخدم   الدالّة \n useState "),
        );
    }

    public function test_fragments_split_on_ellipsis_markers(): void
    {
        $this->assertSame(
            ['الجزء الأول من الاقتباس', 'الجزء الثاني من الاقتباس', 'الجزء الثالث'],
            ArabicText::fragments('الجزء الأول من الاقتباس ... الجزء الثاني من الاقتباس [...] الجزء الثالث'),
        );

        $this->assertSame(
            ['الجزء الأول من الاقتباس', 'الجزء الثاني من الاقتباس'],
            ArabicText::fragments('الجزء الأول من الاقتباس … الجزء الثاني من الاقتباس'),
        );
    }

    public function test_quote_with_fragments_in_order_is_found(): void
    {
        $this->assertTrue(ArabicText::containsInOrder(
            self::LECTURE,
            'دوال خاصة أضيفت إلى React ... باستخدام الحالة داخل المكونات',
        ));
    }

    public function test_diacritics_do_not_block_a_match(): void
    {
        $this->assertTrue(ArabicText::containsInOrder(self::LECTURE, 'دوال خاصة أُضيفت إلى React'));
    }

    public function test_fragments_out_of_order_are_rejected(): void
    {
        $this->assertFalse(ArabicText::containsInOrder(
            self::LECTURE,
            'باستخدام الحالة داخل المكونات ... دوال خاصة أضيفت إلى React',
        ));
    }

     public function test_a_quote_shorter_than_the_minimum_is_rejected(): void
    {
        // الحد الأدنى يُطبَّق على طول الدليل كله بعد ضمّ أجزائه
        $this->assertFalse(ArabicText::containsInOrder(self::LECTURE, 'دوال خاصة'));
        $this->assertTrue(ArabicText::containsInOrder(self::LECTURE, 'دوال خاصة', 5));
    }

    public function test_sentences_need_not_be_adjacent_but_must_keep_their_order(): void
    {
        $this->assertTrue(ArabicText::containsInOrder(
            self::SENTENCES,
            'الجملة الأولى هنا طويلة بما يكفي. الجملة الثالثة في النهاية بالتأكيد.',
        ));

        $this->assertFalse(ArabicText::containsInOrder(
            self::SENTENCES,
            'الجملة الثالثة في النهاية بالتأكيد. الجملة الأولى هنا طويلة بما يكفي.',
        ));
    }

    public function test_a_modified_sentence_is_rejected(): void
    {
        $this->assertFalse(ArabicText::containsInOrder(
            self::SENTENCES,
            'الجملة الأولى هنا قصيرة بما يكفي.',
        ));
    }

    public function test_a_quote_not_in_the_text_is_rejected(): void
    {
        $this->assertFalse(ArabicText::containsInOrder(self::LECTURE, 'هذه جملة غير موجودة في المحاضرة أبداً'));
    }

    public function test_an_empty_quote_is_rejected(): void
    {
        $this->assertFalse(ArabicText::containsInOrder(self::LECTURE, ''));
    }
}