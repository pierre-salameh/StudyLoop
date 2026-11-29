<?php

namespace App\Support;

class ArabicText
{
    // نتجاهل التشكيل والتطويل واختلاف المسافات عند المقارنة فقط
    public static function normalize(string $text): string
    {
        $text = preg_replace('/[\x{064B}-\x{0652}\x{0670}\x{0640}]/u', '', $text);
        $text = preg_replace('/\s+/u', ' ', $text);

        return trim($text);
    }

    /**
     * يقسّم الاقتباس عند علامات الحذف (... أو …) إلى أجزاء منظَّفة
     *
     * @return list<string>
     */
    public static function fragments(string $quote): array
    {
        $parts = preg_split('/\s*(?:\[\.{3}\]|\[…\]|\.{3}|…)\s*/u', $quote);
        $fragments = [];

        foreach ($parts as $part) {
            $part = self::normalize($part);

            if ($part !== '') {
                $fragments[] = $part;
            }
        }

        return $fragments;
    }

      /**
     * هل كل جمل الاقتباس موجودة حرفياً وبنفس ترتيبها في النص؟
     * لا نشترط أن تكون متجاورة، لكن كل جملة يجب أن تكون منسوخة كما هي.
     */
    public static function containsInOrder(string $haystack, string $quote, int $minLength = 15): bool
    {
        $haystack = self::normalize($haystack);
        $pieces = [];

        foreach (self::fragments($quote) as $fragment) {
            $sentences = preg_split('/(?<=[.!؟?])\s+/u', $fragment, -1, PREG_SPLIT_NO_EMPTY);

            foreach ($sentences as $sentence) {
                $sentence = trim($sentence);

                if ($sentence !== '') {
                    $pieces[] = $sentence;
                }
            }
        }

        // دليل قصير جداً لا يثبت شيئاً
        if ($pieces === [] || mb_strlen(implode(' ', $pieces)) < $minLength) {
            return false;
        }

        $offset = 0;

        foreach ($pieces as $piece) {
            $position = mb_strpos($haystack, $piece, $offset);

            if ($position === false) {
                return false;
            }

            $offset = $position + mb_strlen($piece);
        }

        return true;
    }
}