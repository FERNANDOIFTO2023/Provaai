<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('local_ai_tasks', function (Blueprint $t) {
            $t->uuid('id')->primary();
            $t->foreignUuid('user_id')->constrained()->cascadeOnDelete();
            $t->string('request_key', 64)->unique();
            $t->string('stage', 20);
            $t->string('model', 150);
            $t->text('payload');
            $t->text('result')->nullable();
            $t->string('status', 20)->default('pending');
            $t->uuid('lease')->nullable();
            $t->timestamp('lease_until')->nullable();
            $t->unsignedSmallInteger('attempts')->default(0);
            $t->timestamp('expires_at')->index();
            $t->timestamps();
            $t->index(['status', 'created_at']);
        });
    }

    public function down(): void { Schema::dropIfExists('local_ai_tasks'); }
};
