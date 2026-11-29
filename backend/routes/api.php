<?php

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\CourseController;
use App\Http\Controllers\LectureController;
use App\Http\Controllers\ExplanationController;
use App\Http\Controllers\QuizController;

Route::get('/user', function (Request $request) {
    return $request->user();
})->middleware('auth:sanctum');

Route::get('/health', fn () => response()->json([
    'status' => 'ok',
    'app' => 'StudyLoop',
]));

Route::post('/register', [AuthController::class, 'register']);

Route::post('/login', [AuthController::class, 'login']);

Route::post('/logout', [AuthController::class, 'logout'])
    ->middleware('auth:sanctum');


    Route::middleware('auth:sanctum')->group(function () {
    Route::apiResource('courses', CourseController::class);
    Route::apiResource('courses.lectures', LectureController::class)->shallow();
    Route::post('lectures/{lecture}/reprocess', [LectureController::class, 'reprocess']);
    Route::post('concepts/{concept}/explanations', [ExplanationController::class, 'store']);
    Route::post('lectures/{lecture}/quiz', [LectureController::class, 'buildQuiz']);
    Route::post('lectures/{lecture}/attempts', [QuizController::class, 'start']);
    Route::get('lectures/{lecture}/mastery', [QuizController::class, 'mastery']);
    Route::get('attempts/{attempt}', [QuizController::class, 'show']);
    Route::post('attempts/{attempt}/answers', [QuizController::class, 'answer']);
    Route::post('questions/{question}/report', [QuizController::class, 'report']);
});



