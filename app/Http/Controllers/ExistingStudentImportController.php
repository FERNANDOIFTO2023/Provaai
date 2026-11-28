<?php

namespace App\Http\Controllers;

use App\Models\ClassRoom;
use App\Models\Student;
use App\Services\StudentSpreadsheet;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/** Copia apenas o perfil pedagógico entre turmas do professor autenticado. */
class ExistingStudentImportController extends Controller
{
    public function __invoke(Request $request, RecordsController $records)
    {
        $input = $request->validate(['student_id' => 'required|uuid', 'class_id' => 'required|uuid']);
        $uid = $request->user()->id;

        return DB::transaction(function () use ($input, $uid, $records) {
            // Compartilha o bloqueio com o cadastro manual e o Excel para reservar um código livre.
            DB::table('users')->where('id', $uid)->lockForUpdate()->first();
            $source = Student::ownedBy($uid)->findOrFail($input['student_id']);
            ClassRoom::ownedBy($uid)->findOrFail($source->class_id);
            $destination = ClassRoom::ownedBy($uid)->findOrFail($input['class_id']);
            abort_if($destination->archived_at, 409, 'Reative a turma de destino antes de importar alunos.');
            abort_if($source->class_id === $destination->id, 422, 'O aluno já pertence a esta turma. Escolha outra turma.');

            // Inclui inativos: reenvios não criam cópias duplicadas. Homônimos exigem cadastro manual.
            $name = StudentSpreadsheet::nameKey($source->name);
            $duplicate = Student::where('class_id', $destination->id)->pluck('name')
                ->contains(fn ($existing) => StudentSpreadsheet::nameKey($existing) === $name);
            abort_if($duplicate, 409, 'Já existe um aluno com esse nome na turma, ativo ou inativo. Confira o cadastro; para homônimos, use o cadastro manual.');

            $copy = new Student;
            $copy->forceFill([
                ...$source->only(['name', 'level', 'difficulties', 'criteria']),
                'user_id' => $uid, 'class_id' => $destination->id,
                'code' => $records->nextCode($destination->id), 'archived_at' => null,
            ])->save();

            // Não copia provas, vínculos de recuperação ou arquivos; o original permanece intacto.
            return response()->json(['students' => [$copy], 'count' => 1], 201);
        });
    }
}
