<?php

namespace Tests\Feature;

use App\Models\{User, ClassRoom, Student, Exam, ExamBatch};
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Str;
use Tests\TestCase;

class ExamDeletionTest extends TestCase
{
    use RefreshDatabase;

    private function fixture(): Exam
    {
        $user = User::factory()->create();
        $room = new ClassRoom;
        $room->forceFill(['user_id' => $user->id, 'name' => '7º A', 'grade' => '7º', 'subject' => 'Ciências'])->save();
        $student = new Student;
        $student->forceFill(['user_id' => $user->id, 'class_id' => $room->id, 'name' => 'Aluno de teste', 'code' => 'A001'])->save();
        $exam = new Exam;
        $exam->forceFill(['user_id' => $user->id, 'class_id' => $room->id, 'student_id' => $student->id,
            'title' => 'Plantas', 'subject' => 'Ciências', 'topics' => 'Fotossíntese', 'question_count' => 1,
            'content' => ['instructions' => 'Responda.', 'questions' => []], 'profile_snapshot' => []])->save();
        return $exam;
    }

    public function test_owner_deletes_only_the_selected_exam_and_it_cannot_be_downloaded(): void
    {
        $exam = $this->fixture();
        $other = $exam->replicate();
        $other->save();
        $exam->forceFill(['status' => 'approved'])->save();
        $this->actingAs(User::findOrFail($exam->user_id))->postJson('/api/actions/sala_delete_exam', ['p_exam' => $exam->id, 'p_confirmation' => 'Excluir'])->assertOk();
        $this->assertDatabaseMissing('sala_exams', ['id' => $exam->id]);
        $this->assertDatabaseHas('sala_exams', ['id' => $other->id]);
        $this->assertDatabaseHas('sala_students', ['id' => $exam->student_id]);
        $this->assertDatabaseHas('sala_classes', ['id' => $exam->class_id]);
        $this->postJson('/api/export/exam', ['id' => $exam->id, 'format' => 'pdf'])->assertNotFound();
    }

    public function test_another_teacher_cannot_delete_or_discover_the_exam(): void
    {
        $exam = $this->fixture();
        $this->actingAs(User::factory()->create())->postJson('/api/actions/sala_delete_exam', ['p_exam' => $exam->id, 'p_confirmation' => 'Excluir'])->assertNotFound();
        $this->assertDatabaseHas('sala_exams', ['id' => $exam->id]);
    }

    public function test_deletion_requires_a_session_and_an_explicit_valid_id(): void
    {
        $exam = $this->fixture();
        $this->postJson('/api/actions/sala_delete_exam', ['p_exam' => $exam->id, 'p_confirmation' => 'Excluir'])->assertUnauthorized();
        $this->actingAs(User::findOrFail($exam->user_id))->postJson('/api/actions/sala_delete_exam', [])->assertUnprocessable();
        $this->postJson('/api/actions/sala_delete_exam', ['p_exam' => 'all'])->assertUnprocessable();
        $this->assertDatabaseHas('sala_exams', ['id' => $exam->id]);
    }

    public function test_generation_blocks_deletion_until_the_batch_finishes(): void
    {
        $exam = $this->fixture();
        $batch = new ExamBatch;
        $batch->forceFill(['user_id' => $exam->user_id, 'batch_id' => (string) Str::uuid(), 'title' => 'Lote',
            'exam_ids' => [$exam->id], 'completed' => 0, 'failed' => 0])->save();
        $this->actingAs(User::findOrFail($exam->user_id))->postJson('/api/actions/sala_delete_exam', ['p_exam' => $exam->id, 'p_confirmation' => 'Excluir'])->assertConflict();
        $batch->completed = 1;
        $batch->save();
        $this->postJson('/api/actions/sala_delete_exam', ['p_exam' => $exam->id, 'p_confirmation' => 'Excluir'])->assertOk();
    }

    public function test_a_manual_generation_lock_also_blocks_deletion(): void
    {
        $exam = $this->fixture();
        $lock = Cache::lock('generate:'.$exam->id, 150);
        $this->assertTrue($lock->get());
        try {
            $this->actingAs(User::findOrFail($exam->user_id))->postJson('/api/actions/sala_delete_exam', ['p_exam' => $exam->id, 'p_confirmation' => 'Excluir'])->assertConflict();
            $this->assertDatabaseHas('sala_exams', ['id' => $exam->id]);
        } finally { $lock->release(); }
    }

    public function test_confirmation_is_required_and_lowercase_is_accepted(): void
    {
        $exam = $this->fixture();
        $this->actingAs(User::findOrFail($exam->user_id));
        foreach ([null, '', 'sim', 'exclui'] as $confirmation) {
            $this->postJson('/api/actions/sala_delete_exam', ['p_exam' => $exam->id, 'p_confirmation' => $confirmation])
                ->assertUnprocessable()->assertJsonValidationErrors('p_confirmation');
            $this->assertDatabaseHas('sala_exams', ['id' => $exam->id]);
        }
        $this->postJson('/api/actions/sala_delete_exam', ['p_exam' => $exam->id, 'p_confirmation' => 'excluir'])->assertOk();
        $this->assertDatabaseMissing('sala_exams', ['id' => $exam->id]);
    }

    public function test_bulk_deletion_accepts_drafts_and_keeps_unselected_exams(): void
    {
        $exam = $this->fixture();
        $second = $exam->replicate(); $second->save();
        $other = $exam->replicate(); $other->save();
        $this->actingAs(User::findOrFail($exam->user_id))->postJson('/api/actions/sala_delete_exams',
            ['p_exams' => [$exam->id, $second->id], 'p_confirmation' => 'excluir'])->assertOk();
        $this->assertDatabaseMissing('sala_exams', ['id' => $exam->id]);
        $this->assertDatabaseMissing('sala_exams', ['id' => $second->id]);
        $this->assertDatabaseHas('sala_exams', ['id' => $other->id]);
        $this->assertDatabaseHas('sala_students', ['id' => $exam->student_id]);
    }

    public function test_bulk_deletion_validates_every_id_and_confirmation_before_removing_anything(): void
    {
        $exam = $this->fixture();
        $foreign = $this->fixture();
        $this->actingAs(User::findOrFail($exam->user_id));
        foreach ([[$exam->id, $foreign->id], [$exam->id, (string) Str::uuid()]] as $ids) {
            $this->postJson('/api/actions/sala_delete_exams', ['p_exams' => $ids, 'p_confirmation' => 'Excluir'])->assertNotFound();
            $this->assertDatabaseHas('sala_exams', ['id' => $exam->id]);
            $this->assertDatabaseHas('sala_exams', ['id' => $foreign->id]);
        }
        foreach ([[], [$exam->id, $exam->id], ['all']] as $ids) {
            $this->postJson('/api/actions/sala_delete_exams', ['p_exams' => $ids, 'p_confirmation' => 'Excluir'])->assertUnprocessable();
        }
        $this->postJson('/api/actions/sala_delete_exams', ['p_exams' => [$exam->id]])->assertUnprocessable();
        $this->assertDatabaseHas('sala_exams', ['id' => $exam->id]);
    }

    public function test_bulk_deletion_preserves_all_exams_and_releases_its_locks_when_one_is_generating(): void
    {
        $exam = $this->fixture();
        $second = $exam->replicate(); $second->save();
        $ids = [$exam->id, $second->id]; sort($ids);
        $lock = Cache::lock('generate:'.$ids[1], 150); $this->assertTrue($lock->get());
        try {
            $this->actingAs(User::findOrFail($exam->user_id))->postJson('/api/actions/sala_delete_exams',
                ['p_exams' => $ids, 'p_confirmation' => 'Excluir'])->assertConflict();
            foreach ($ids as $id) $this->assertDatabaseHas('sala_exams', ['id' => $id]);
            $released = Cache::lock('generate:'.$ids[0], 150);
            $this->assertTrue($released->get()); $released->release();
        } finally { $lock->release(); }
    }
}
