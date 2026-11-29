<?php

namespace App\Services;

class MasteryCalculator
{
    // كل إجابة أقدم يقل وزنها بهذه النسبة، فيتغلّب أحدث أداء للطالب
    private const DECAY = 0.7;

    /**
     * نسبة الفهم (0 إلى 100) من نتائج الإجابات مرتبة من الأحدث إلى الأقدم.
     * تعيد null إن لم تكن هناك إجابات.
     *
     * @param  list<bool>  $results
     */
    public static function score(array $results): ?float
    {
        if ($results === []) {
            return null;
        }

        $earned = 0.0;
        $total = 0.0;

        foreach (array_values($results) as $i => $correct) {
            $weight = self::DECAY ** $i;
            $total += $weight;
            $earned += $correct ? $weight : 0.0;
        }

        return round(100 * $earned / $total, 1);
    }
}