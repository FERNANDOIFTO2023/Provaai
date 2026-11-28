<?php

namespace Tests\Feature;

use App\Models\ClassRoom;
use App\Models\Student;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/** Exercita a rota real com banco isolado, inclusive tentativas de acesso entre professores. */
class ExistingStudentImportTest extends TestCase
{
    use RefreshDatabase;

    private function room(User $user): ClassRoom
    {
        $room = new ClassRoom;
        $room->forceFill(['user_id' => $user->id, 'name' => 'Turma', 'grade' => '7º ano', 'subject' => 'Ciências'])->save();
        return $room;
    }

    private function student(ClassRoom $room, array $attributes = []): Student
    {
        $student = new Student;
        $student->forceFill([...['user_id' => $room->user_id, 'class_id' => $room->id, 'name' => 'Ana Silva',
            'code' => 'A007', 'level' => 'Avançado', 'difficulties' => 'Frações', 'criteria' => 'Enunciados curtos'], ...$attributes])->save();
        return $student;
    }

    private function send(Student $student, ClassRoom $room, array $extra = [])
    {
        return $this->postJson('/api/students/import-existing', ['student_id' => $student->id, 'class_id' => $room->id, ...$extra]);
    }

    public function test_copies_profile_with_new_code_preserves_original_and_rejects_replay(): void
    {
        $user = User::factory()->create();
        $source = $this->room($user);
        $destination = $this->room($user);
        $original = $this->student($source, ['archived_at' => now()]);
        $before = $original->fresh()->toArray();
        $this->student($destination, ['name' => 'Anterior', 'code' => 'A099', 'archived_at' => now()]);
        $this->actingAs($user);
        $response = $this->send($original, $destination, ['name' => 'Perfil adulterado', 'code' => 'A001', 'user_id' => 'outro'])
            ->assertCreated()->assertJsonPath('count', 1)->assertJsonPath('students.0.code', 'A100')
            ->assertJsonPath('students.0.user_id', $user->id)->assertJsonPath('students.0.class_id', $destination->id)
            ->assertJsonPath('students.0.name', 'Ana Silva')->assertJsonPath('students.0.level', 'Avançado')
            ->assertJsonPath('students.0.difficulties', 'Frações')->assertJsonPath('students.0.criteria', 'Enunciados curtos')
            ->assertJsonPath('students.0.archived_at', null);
        $this->assertNotSame($original->id, $response->json('students.0.id'));
        $this->assertSame($before, $original->fresh()->toArray());
        $this->send($original, $destination)->assertConflict();
        $this->assertDatabaseCount('sala_students', 3);
        $this->assertDatabaseCount('sala_exams', 0);
    }

    public function test_rejects_own_class_archived_destination_and_normalized_duplicate(): void
    {
        $user = User::factory()->create();
        $source = $this->room($user);
        $destination = $this->room($user);
        $student = $this->student($source);
        $this->actingAs($user);
        $this->send($student, $source)->assertUnprocessable();
        $destination->update(['archived_at' => now()]);
        $this->send($student, $destination)->assertConflict();
        $destination->update(['archived_at' => null]);
        $this->student($destination, ['name' => ' ANA   SILVA ', 'archived_at' => now()]);
        $this->send($student, $destination)->assertConflict();
        $this->assertDatabaseCount('sala_students', 2);
    }

    public function test_requires_authentication_valid_ids_and_ownership_of_both_sides(): void
    {
        $owner = User::factory()->create();
        $other = User::factory()->create();
        $mine = $this->room($owner);
        $theirs = $this->room($other);
        $student = $this->student($mine);
        $foreignStudent = $this->student($theirs);
        $this->send($student, $mine)->assertUnauthorized();
        $this->actingAs($owner);
        $this->send($student, $theirs)->assertNotFound();
        $this->send($foreignStudent, $mine)->assertNotFound();
        $this->postJson('/api/students/import-existing', [])->assertUnprocessable()->assertJsonValidationErrors(['student_id', 'class_id']);
        $this->send($student, $mine, ['student_id' => 'invalid'])->assertUnprocessable();
        $this->assertDatabaseCount('sala_students', 2);
    }
}
