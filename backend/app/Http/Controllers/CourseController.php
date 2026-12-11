<?php

namespace App\Http\Controllers;

use App\Models\Course;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use App\Services\ReviewPlanner;

class CourseController extends Controller
{
       public function index(Request $request, ReviewPlanner $planner)
    {
        $userId = $request->user()->id;

        return $request->user()->courses()
            ->with(['lectures' => fn ($q) => $q->select('id', 'course_id', 'status')->orderBy('id')])
            ->withCount('lectures')
            ->latest()
            ->get()
            ->map(function (Course $course) use ($planner, $userId) {
                $ring = [];
                $scores = [];
                $due = 0;

                // قطاع لكل محاضرة: متوسط فهم مفاهيمها، ومؤشر إن كان فيها ما يستحق المراجعة
                foreach ($course->lectures as $lecture) {
                    if ($lecture->status !== 'ready') {
                        $ring[] = ['value' => null, 'due' => false];

                        continue;
                    }

                    $rows = collect($planner->analyze($lecture, $userId));
                    $mastery = $rows->pluck('mastery')->filter(fn ($m) => $m !== null);
                    $dueRows = $rows->filter(fn (array $row) => $row['due'] && $row['answered'] > 0);

                    $scores = array_merge($scores, $mastery->all());
                    $due += $dueRows->count();

                    $ring[] = [
                        'value' => $mastery->isEmpty() ? null : round($mastery->avg(), 1),
                        'due' => $dueRows->isNotEmpty(),
                    ];
                }

                $data = $course->toArray();
                unset($data['lectures']);

                $data['ring'] = $ring;
                $data['due_count'] = $due;
                $data['mastery'] = $scores === [] ? null : round(array_sum($scores) / count($scores), 1);

                return $data;
            });
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'title' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string', 'max:2000'],
        ]);

        $course = $request->user()->courses()->create($data);

        return response()->json($course, 201);
    }

    public function show(Request $request, int $course): Course
    {
        return $this->findOwned($request, $course);
    }

    public function update(Request $request, int $course): Course
    {
        $model = $this->findOwned($request, $course);

        $data = $request->validate([
            'title' => ['sometimes', 'required', 'string', 'max:255'],
            'description' => ['nullable', 'string', 'max:2000'],
        ]);

        $model->update($data);

        return $model;
    }

    public function destroy(Request $request, int $course): JsonResponse
    {
        $this->findOwned($request, $course)->delete();

        return response()->json(['message' => 'تم حذف المقرر.']);
    }

    // نبحث داخل مقررات المستخدم الحالي فقط، فإن لم يكن المقرر له نحصل على 404
    private function findOwned(Request $request, int $id): Course
    {
        return $request->user()->courses()->findOrFail($id);
    }
}