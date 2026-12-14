<?php

namespace Tests\Unit;

use App\Services\ReviewPlanner;
use PHPUnit\Framework\TestCase;
use ReflectionMethod;

class ReviewIntervalTest extends TestCase
{
    private function interval(?float $mastery): int
    {
        return (int) (new ReflectionMethod(ReviewPlanner::class, 'intervalHours'))
            ->invoke(new ReviewPlanner, $mastery);
    }

    public function test_untested_and_weak_concepts_are_due_immediately(): void
    {
        $this->assertSame(0, $this->interval(null));
        $this->assertSame(0, $this->interval(0.0));
        $this->assertSame(0, $this->interval(39.9));
    }

    public function test_interval_grows_with_mastery(): void
    {
        $this->assertSame(24, $this->interval(40.0));
        $this->assertSame(24, $this->interval(69.9));
        $this->assertSame(72, $this->interval(70.0));
        $this->assertSame(72, $this->interval(84.9));
        $this->assertSame(168, $this->interval(85.0));
        $this->assertSame(168, $this->interval(100.0));
    }
}