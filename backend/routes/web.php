<?php

use App\Http\Controllers\Web\BoothController;
use App\Http\Controllers\Web\ClassroomController;
use App\Http\Controllers\Web\DashboardController;
use App\Http\Controllers\Web\DemoSessionController;
use App\Http\Controllers\Web\ExamController;
use App\Http\Controllers\Web\OnboardingController;
use App\Http\Controllers\Web\PracticeSessionController;
use App\Http\Controllers\Web\ProfileController;
use Illuminate\Support\Facades\Route;

Route::get('/', function () {
    return view('welcome');
});

Route::get('/dashboard', DashboardController::class)
    ->middleware(['auth', 'verified'])
    ->name('dashboard');

// Public Digital Certificate Verification (Accessible via QR Code scan)
// Signed so certificates cannot be found by guessing sequential session IDs.
Route::get('/verify/{practiceSession}', [PracticeSessionController::class, 'verify'])
    ->middleware(['signed', 'throttle:60,1'])
    ->name('practice.verify');

// Three-part mock exam (interview, thesis defense, startup pitch). Open to guests for the booth.
Route::prefix('latihan')->name('exam.')->controller(ExamController::class)->group(function () {
    Route::get('/', 'index')->name('index');
    Route::get('/status-ai', 'status')->middleware('throttle:voic-30')->name('status');
    Route::get('/sesi/{practiceSession}', 'room')->name('room');
    Route::post('/sesi/{practiceSession}/jawab', 'answer')->middleware('throttle:voic-40')->name('answer');
    Route::post('/sesi/{practiceSession}/jawab-stream', 'answerStream')->middleware('throttle:voic-40')->name('answer.stream');
    Route::get('/audio/{file}', 'audio')->middleware('throttle:voic-240')->name('audio');
    Route::post('/sesi/{practiceSession}/angkat', 'pickUp')->middleware('throttle:voic-30')->name('pickup');
    Route::get('/sesi/{practiceSession}/keadaan', 'state')->middleware('throttle:voic-60')->name('state');
    Route::get('/sesi/{practiceSession}/pembuka/{index}', 'opening')->whereNumber('index')->middleware('throttle:voic-60')->name('opening');
    Route::get('/sesi/{practiceSession}/reaksi', 'backchannels')->middleware('throttle:voic-30')->name('backchannels');
    Route::post('/sesi/{practiceSession}/selesai', 'finish')->name('finish');
    Route::get('/sesi/{practiceSession}/hasil', 'result')->name('result');
    Route::post('/sesi/{practiceSession}/versi-kuat', 'improvements')->middleware('throttle:voic-20')->name('improvements');
    Route::get('/sesi/{practiceSession}/kalimat/{index}', 'phrase')->whereNumber('index')->middleware('throttle:voic-30')->name('phrase');
    Route::get('/hasil/{practiceSession}', 'shared')->middleware(['signed:relative', 'throttle:voic-60'])->name('shared');
    Route::delete('/sesi/{practiceSession}', 'destroy')->name('destroy');
    Route::get('/sesi/{practiceSession}/rekaman/{message}', 'recording')->scopeBindings()->name('recording');
    Route::post('/sesi/{practiceSession}/pesan/{message}/nilai', 'rate')->scopeBindings()->middleware('throttle:voic-60')->name('rate');
    Route::post('/sesi/{practiceSession}/survei', 'survey')->middleware('throttle:voic-60')->name('survey');
    Route::get('/{mode}', 'setup')->whereIn('mode', array_keys(config('exam.modes')))->name('setup');
    Route::post('/{mode}/mulai', 'start')->whereIn('mode', array_keys(config('exam.modes')))->middleware('throttle:voic-10')->name('start');
});

// Booth operator (PIN from VOIC_BOOTH_PIN)
// Booth welcome screen (public, full screen) and "pick up the call" for the next visitor.
Route::get('/sambut', [BoothController::class, 'attract'])->name('attract');
Route::get('/sambut/status', [BoothController::class, 'status'])->middleware('throttle:voic-30')->name('attract.status');
Route::post('/sambut/angkat', [BoothController::class, 'pickUp'])->middleware('throttle:voic-30')->name('attract.pickup');

Route::prefix('booth')->name('booth.')->controller(BoothController::class)->group(function () {
    Route::get('/', 'index')->name('index');
    Route::post('/masuk', 'unlock')->middleware('throttle:10,1')->name('unlock');
    Route::get('/papan', 'board')->name('board');
    Route::get('/kesehatan-ai', 'health')->name('health');
    Route::post('/berikutnya', 'nextVisitor')->name('next');
    Route::post('/kunci', 'lock')->name('lock');
});

// Guest / Demo Mode for Innofest Exhibition Booth (No Registration Required)
Route::prefix('demo')->name('demo.')->group(function () {
    Route::get('/', [DemoSessionController::class, 'create'])->name('create');
    Route::get('/{practiceSession}', [DemoSessionController::class, 'show'])->name('show');
    Route::post('/reset', [DemoSessionController::class, 'reset'])->name('reset');
});

Route::middleware(['auth', 'verified'])->group(function () {
    Route::get('/practice', [PracticeSessionController::class, 'create'])->name('practice.create');
    Route::get('/practice/history', [PracticeSessionController::class, 'index'])->name('practice.history');
    Route::get('/practice/{practiceSession}', [PracticeSessionController::class, 'show'])->name('practice.show');
    Route::delete('/practice/{practiceSession}', [PracticeSessionController::class, 'destroy'])->name('practice.destroy');
    Route::get('/practice-export-csv', [PracticeSessionController::class, 'exportCsv'])->name('practice.export');
});

// Mentor dashboard: lecturers create a class, students join with its code and share their reports (read-only).
Route::middleware(['auth', 'verified'])->prefix('kelas')->name('classrooms.')->controller(ClassroomController::class)->group(function () {
    Route::get('/', 'index')->name('index');
    Route::post('/', 'store')->middleware('throttle:10,1')->name('store');
    Route::get('/gabung/{code?}', 'joinForm')->name('join');
    Route::post('/gabung', 'join')->middleware('throttle:20,1')->name('join.store');
    Route::get('/{classroom}', 'show')->whereNumber('classroom')->name('show');
    Route::delete('/{classroom}', 'destroy')->whereNumber('classroom')->name('destroy');
    Route::delete('/{classroom}/keluar', 'leave')->whereNumber('classroom')->name('leave');
    Route::get('/{classroom}/mahasiswa/{student}', 'member')->whereNumber(['classroom', 'student'])->name('member');
    Route::delete('/{classroom}/mahasiswa/{student}', 'removeMember')->whereNumber(['classroom', 'student'])->name('member.remove');
});

Route::middleware('auth')->group(function () {

    Route::post('/onboarding/complete', [OnboardingController::class, 'complete'])->name('onboarding.complete');
    Route::post('/onboarding/reset', [OnboardingController::class, 'reset'])->name('onboarding.reset');

    Route::get('/profile', [ProfileController::class, 'edit'])->name('profile.edit');
    Route::patch('/profile', [ProfileController::class, 'update'])->name('profile.update');
    Route::delete('/profile', [ProfileController::class, 'destroy'])->name('profile.destroy');
});

require __DIR__.'/auth.php';
