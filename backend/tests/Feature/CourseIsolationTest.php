<?php

namespace Tests\Feature;

use App\Models\Course;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class CourseIsolationTest extends TestCase
{
    use RefreshDatabase;

    public function test_guests_cannot_list_courses(): void
    {
        $this->getJson('/api/courses')->assertUnauthorized();
    }

    public function test_a_user_sees_only_their_own_courses(): void
    {
        $owner = User::factory()->create();
        $other = User::factory()->create();

        Course::forceCreate(['user_id' => $owner->id, 'title' => 'Mine']);
        Course::forceCreate(['user_id' => $other->id, 'title' => 'Theirs']);

        Sanctum::actingAs($owner);

        $this->getJson('/api/courses')
            ->assertOk()
            ->assertJsonCount(1)
            ->assertJsonPath('0.title', 'Mine');
    }

    public function test_another_users_course_is_not_found(): void
    {
        $owner = User::factory()->create();
        $course = Course::forceCreate(['user_id' => $owner->id, 'title' => 'Private']);

        Sanctum::actingAs(User::factory()->create());

        $this->getJson("/api/courses/{$course->id}")->assertNotFound();
        $this->deleteJson("/api/courses/{$course->id}")->assertNotFound();

        $this->assertDatabaseHas('courses', ['id' => $course->id]);
    }

    public function test_creating_a_course_attaches_it_to_the_current_user(): void
    {
        $user = User::factory()->create();

        Sanctum::actingAs($user);

        $this->postJson('/api/courses', ['title' => 'REST'])->assertSuccessful();

        $this->assertDatabaseHas('courses', ['title' => 'REST', 'user_id' => $user->id]);
    }
}