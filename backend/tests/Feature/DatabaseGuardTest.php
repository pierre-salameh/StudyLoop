<?php

namespace Tests\Feature;

use Tests\TestCase;

class DatabaseGuardTest extends TestCase
{
    public function test_tests_run_on_an_isolated_database(): void
    {
        $connection = config('database.default');
        $database = (string) config("database.connections.{$connection}.database");

        $this->assertSame('testing', app()->environment());
        $this->assertTrue($database === ':memory:' || str_ends_with($database, '_test'));
    }
}