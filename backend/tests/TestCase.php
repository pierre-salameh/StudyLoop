<?php

namespace Tests;

use Illuminate\Foundation\Testing\TestCase as BaseTestCase;
use RuntimeException;

abstract class TestCase extends BaseTestCase
{
    /**
     * يمنع تشغيل أي اختبار قاعدة بيانات على قاعدة غير مخصصة للاختبار.
     * يعمل قبل أن تبدأ الاختبارات (وقبل RefreshDatabase)، فلا تُمسح بياناتك الحقيقية أبداً.
     */
    protected function setUpTraits()
    {
        $this->guardAgainstRealDatabase();

        return parent::setUpTraits();
    }

    private function guardAgainstRealDatabase(): void
    {
        $connection = (string) config('database.default');
        $database = (string) config("database.connections.{$connection}.database");

        $isMemory = $connection === 'sqlite' && $database === ':memory:';
        $isTestDatabase = str_ends_with($database, '_test');

        if (! $this->app->environment('testing') || ! ($isMemory || $isTestDatabase)) {
            throw new RuntimeException(
                "تم إيقاف الاختبارات لحمايتك: الاتصال '{$connection}' بقاعدة '{$database}' ليس قاعدة اختبار.",
            );
        }
    }
}