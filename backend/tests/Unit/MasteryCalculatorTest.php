<?php

namespace Tests\Unit;

use App\Services\MasteryCalculator;
use PHPUnit\Framework\TestCase;

class MasteryCalculatorTest extends TestCase
{
    public function test_no_answers_gives_null(): void
    {
        $this->assertNull(MasteryCalculator::score([]));
    }

    public function test_all_correct_is_one_hundred(): void
    {
        $this->assertSame(100.0, MasteryCalculator::score([true]));
        $this->assertSame(100.0, MasteryCalculator::score([true, true, true]));
    }

    public function test_all_wrong_is_zero(): void
    {
        $this->assertSame(0.0, MasteryCalculator::score([false]));
        $this->assertSame(0.0, MasteryCalculator::score([false, false, false]));
    }

    public function test_recent_answers_weigh_more(): void
    {
        // النتائج مرتبة من الأحدث إلى الأقدم، والوزن 1 ثم 0.7
        $this->assertEqualsWithDelta(58.8, MasteryCalculator::score([true, false]), 0.01);
        $this->assertEqualsWithDelta(41.2, MasteryCalculator::score([false, true]), 0.01);
    }

    public function test_a_recent_success_beats_an_old_one(): void
    {
        $this->assertGreaterThan(
            MasteryCalculator::score([false, true]),
            MasteryCalculator::score([true, false]),
        );
    }
}