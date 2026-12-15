<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * The web app is a call now, with no score: a participant's call is logged with its talking measures only
     * (minutes, fillers per minute, pace), so the band and the criteria may be empty.
     */
    public function up(): void
    {
        Schema::table('study_attempts', function (Blueprint $table) {
            $table->decimal('overall_band', 3, 1)->nullable()->change();
            $table->json('criteria')->nullable()->change();
        });
    }

    public function down(): void
    {
        Schema::table('study_attempts', function (Blueprint $table) {
            $table->decimal('overall_band', 3, 1)->nullable(false)->change();
            $table->json('criteria')->nullable(false)->change();
        });
    }
};
