/*
 * Testes / classroom
 * Verifica arquivamento, prazos e filtros do diretório de alunos.
 * Os cenários documentam comportamentos esperados. Ao mudar uma regra, confira primeiro se a
 * expectativa representa uma garantia que deve ser preservada.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { deletionDate, classExpired, filterStudents } from '../lib/classroom.ts';
import { demoData } from '../lib/model.ts';
import { matchesStudentName, searchStudents, individualStudents } from '../lib/exam-library.ts';

test('one calendar year includes leap-day boundaries and expires at the deadline', () => {
  assert.equal(deletionDate('2024-02-29T10:30:00.000Z'), '2025-02-28T10:30:00.000Z');
  assert.equal(deletionDate('2026-11-06T12:00:00.000Z'), '2027-11-06T12:00:00.000Z');
  const room = { ...demoData().classes[0], archived_at: '2026-11-06T12:00:00Z', deletion_due_at: '2027-11-06T12:00:00Z' };
  assert.equal(classExpired(room, Date.parse('2027-11-06T11:59:59Z')), false);
  assert.equal(classExpired(room, Date.parse('2027-11-06T12:00:00Z')), true);
});
test('busca por início do nome respeita turma, status e acentos', () => {
  const data = demoData();
  data.students[0].archived_at = '2026-11-06T12:00:00Z';
  assert.equal(filterStudents(data.students, data.classes, 'ana', 'active', '').length, 0);
  assert.equal(filterStudents(data.students, data.classes, 'a', 'inactive', 'c1').length, 1);
  assert.equal(filterStudents(data.students, data.classes, '', 'inactive', 'c2').length, 0);
  assert.equal(filterStudents(data.students, data.classes, 'ciencias', 'all', '').length, 0);
  assert.equal(filterStudents(data.students, data.classes, '', 'all', '').length, data.students.length);
  assert.equal(matchesStudentName('  Ána   Clara', ' ANA c '), true);
  assert.equal(matchesStudentName('Mariana Silva', 'ana'), false);
  assert.equal(matchesStudentName('Ana Clara', 'clara'), false);
  assert.equal(matchesStudentName('Ana Clara', '   '), true);
  const pupils = ['Ána Clara', 'Ana Luiza', 'Mariana'].map((name, i) => ({...data.students[1], id: String(i), name}));
  assert.equal(searchStudents(pupils, data.classes, '').length, 3);
  assert.deepEqual(searchStudents(pupils, data.classes, 'a').map(s => s.id), ['0', '1']);
  assert.deepEqual(individualStudents(pupils, data.classes, ['1', '2'], false, 'a').map(s => s.id), ['1']);
});
