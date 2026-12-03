import test from 'node:test';
import assert from 'node:assert/strict';
import JSZip from 'jszip';
import { PDFDocument } from 'pdf-lib';
import { demoData, type Exam } from '../lib/model.ts';
import { examPackage, packageName, mergeExamPdfs } from '../lib/exam-package.ts';
import { summarySections, answerSummaryFile } from '../lib/answer-summary.ts';
import { downloadExams } from '../lib/export.ts';

function exam(id: string, name: string, date = '2026-12-04T02:00:00Z'): Exam {
  const source = demoData().exams[0];
  return { ...source, id, student_id: 's' + id, title: 'Prova ' + id, status: 'approved', created_at: date,
    profile_snapshot: { ...source.profile_snapshot, name, code: 'A' + id },
    content: { ...source.content, questions: [{ type: 'objective', statement: 'Enunciado reservado ' + id, options: ['Um', 'Dois', 'Três', 'Quatro'], answer: 'Dois', objective: 'Contar', points: 10 }] } };
}
async function pdf(width: number, pages = 1) {
  const document = await PDFDocument.create();
  for (let i = 0; i < pages; i++) document.addPage([width, 400 + i]);
  return new Blob([await document.save() as BlobPart], { type: 'application/pdf' });
}

test('pacote ordena nomes com acentos, usa criação em Brasília e não sobrescreve homônimos ou nomes reservados', () => {
  const input = [exam('3', 'Zélia'), exam('2', 'Álvaro'), exam('1', 'Ana'), exam('4', 'ana'), exam('5', 'Agrupadas')];
  const plan = examPackage(input, '7º A');
  assert.equal(plan.root, 'Provas da 7º A 03-12-2026');
  assert.deepEqual(plan.entries.map(entry => entry.exam.id), ['5', '2', '1', '4', '3']);
  assert.equal(new Set(plan.entries.map(entry => entry.folder.toLowerCase())).size, 5);
  assert.ok(!plan.entries.some(entry => entry.folder.toLowerCase() === 'agrupadas'));
  assert.equal(input[0].id, '3');
  assert.equal(packageName('../CON: / <teste>'), '-CON- - -teste-');
  assert.equal(packageName('CON'), '_CON');
  assert.equal(packageName('...'), 'Sem nome');
  const repeated = exam('6', 'Ana', '2026-12-05T12:00:00Z'); repeated.student_id = 's1';
  const multiple = examPackage([input[2], repeated], '7/A');
  assert.equal(multiple.entries[0].folder, multiple.entries[1].folder);
  assert.match(multiple.root, /03-12-2026 a 05-12-2026$/);
  assert.notEqual(multiple.entries[0].label, multiple.entries[1].label);
  assert.throws(() => examPackage([input[0], { ...input[1], status: 'draft' }], 'A'), /aprovadas/);
  assert.throws(() => examPackage([input[0], { ...input[1], class_id: 'outra' }], 'A'), /turma por vez/);
  assert.throws(() => examPackage([input[0], input[0]], 'A'), /repetidas/);
});

test('junção preserva ordem, quantidade e dimensões das páginas; PDF inválido interrompe o pacote', async () => {
  const merged = await mergeExamPdfs([new Uint8Array(await (await pdf(300, 2)).arrayBuffer()), new Uint8Array(await (await pdf(600)).arrayBuffer())]);
  const document = await PDFDocument.load(await merged.arrayBuffer());
  assert.deepEqual(document.getPages().map(page => [page.getWidth(), page.getHeight()]), [[300, 400], [300, 401], [600, 400]]);
  await assert.rejects(mergeExamPdfs([new Uint8Array([1, 2])]));
});

test('gabarito compacto mantém respostas, letras, fórmulas e sequência, sem enunciados', async () => {
  const exams = [exam('1', 'Ana'), exam('2', 'Zélia')];
  exams[1].content.questions[0] = { ...exams[1].content.questions[0], type: 'essay', options: [], answer: '\\(\\frac{1}{2}\\)' };
  const sections = summarySections(exams);
  assert.equal(sections[0].answers[0], '1. B) Dois');
  assert.match(sections[1].heading, /002 - Zélia/);
  const docx = await answerSummaryFile(exams, 'Turma A', 'docx');
  const zip = await JSZip.loadAsync(await docx.arrayBuffer());
  const xml = await zip.file('word/document.xml')!.async('string');
  assert.ok(xml.indexOf('Ana') < xml.indexOf('Zélia'));
  assert.match(xml, /m:oMath/);
  assert.ok(!xml.includes('Enunciado reservado'));
  assert.ok(!xml.includes('frac'));
});

test('ZIP Word contém provas e gabaritos por aluno e PDFs agrupados; falha não entrega pacote parcial', async () => {
  const exams = [exam('2', 'Zélia'), exam('1', 'Ana')];
  const original = Object.getOwnPropertyDescriptor(globalThis, 'document');
  const create = URL.createObjectURL, revoke = URL.revokeObjectURL;
  let clicked = 0, saved: Blob | undefined, filename = '';
  Object.defineProperty(globalThis, 'document', { configurable: true, value: { createElement: () => ({ href: '', set download(name: string) { filename = name; }, click: () => clicked++ }) } });
  URL.createObjectURL = blob => { saved = blob as Blob; return 'blob:test'; }; URL.revokeObjectURL = () => {};
  const calls: string[] = [], progress: number[] = [];
  const render = async (item: Exam, format: 'pdf' | 'docx', key: boolean) => {
    calls.push(`${item.id}:${format}:${key}`);
    return format === 'pdf' ? pdf(item.id === '1' ? 300 : 600) : new Blob([item.id + (key ? '-respostas' : '-prova')]);
  };
  try {
    await downloadExams(exams, 'docx', false, render, state => progress.push(state.percent), {
      className: '7º A', summary: async ordered => { assert.deepEqual(ordered.map(exam => exam.id), ['1', '2']); return pdf(500); },
    });
    assert.equal(filename, 'Provas da 7º A 03-12-2026.zip');
    assert.equal(clicked, 1);
    assert.deepEqual(calls, ['1:docx:false', '1:docx:true', '1:pdf:false', '2:docx:false', '2:docx:true', '2:pdf:false']);
    const zip = await JSZip.loadAsync(await saved!.arrayBuffer());
    const root = 'Provas da 7º A 03-12-2026/';
    assert.equal(await zip.file(root + 'Ana/001 - Prova 1 - Prova.docx')!.async('string'), '1-prova');
    assert.equal(await zip.file(root + 'Zélia/002 - Prova 2 - Gabarito.docx')!.async('string'), '2-respostas');
    assert.ok(zip.file(root + 'Agrupadas/Gabarito.pdf'));
    const merged = await PDFDocument.load(await zip.file(root + 'Agrupadas/Para impressão.pdf')!.async('uint8array'));
    assert.deepEqual(merged.getPages().map(page => page.getWidth()), [300, 600]);
    assert.deepEqual(progress, [...progress].sort((a, b) => a - b)); assert.equal(progress.at(-1), 100);
    await assert.rejects(downloadExams(exams, 'pdf', false, render, () => {}, { className: '7º A', summary: async () => { throw Error('Falha no resumo'); } }), /Falha no resumo/);
    assert.equal(clicked, 1);
    await assert.rejects(downloadExams([{ ...exams[0], status: 'draft' }, exams[1]], 'pdf', false, render), /aprovadas/);
    assert.equal(clicked, 1);
  } finally {
    URL.createObjectURL = create; URL.revokeObjectURL = revoke;
    if (original) Object.defineProperty(globalThis, 'document', original); else Reflect.deleteProperty(globalThis, 'document');
  }
});
