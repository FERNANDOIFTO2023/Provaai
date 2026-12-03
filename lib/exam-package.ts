/* Documentos / organização do pacote de impressão.
 * Mantém uma única ordem para arquivos individuais, páginas reunidas e gabarito.
 * Os nomes são seguros para extração no Windows e colisões nunca sobrescrevem alunos. */
import type { Exam } from './model.ts';
import { examDays } from './exam-library.ts';

export function packageName(value: string, fallback = 'Sem nome'): string {
  const name = value.normalize('NFC').replace(/[<>:"/\\|?*\x00-\x1f\x7f]/g, '-').replace(/\s+/g, ' ').trim()
    .replace(/^[. ]+|[. ]+$/g, '').slice(0, 80).replace(/[. ]+$/g, '');
  return !name ? fallback : /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\.|$)/i.test(name) ? '_' + name : name;
}

export function examPackage(exams: Exam[], className: string) {
  if (!exams.length || exams.some(exam => exam.status !== 'approved')) throw new Error('Selecione somente provas aprovadas.');
  if (new Set(exams.map(exam => exam.class_id)).size !== 1) throw new Error('Baixe as provas de uma turma por vez.');
  if (new Set(exams.map(exam => exam.id)).size !== exams.length) throw new Error('A seleção contém provas repetidas.');
  const compare = new Intl.Collator('pt-BR', { sensitivity: 'base', numeric: true }).compare;
  const ordered = [...exams].sort((a, b) => compare(a.profile_snapshot.name.trim(), b.profile_snapshot.name.trim())
    || compare(a.profile_snapshot.code, b.profile_snapshot.code) || compare(a.student_id, b.student_id)
    || (Date.parse(a.created_at) || 0) - (Date.parse(b.created_at) || 0) || compare(a.title, b.title) || a.id.localeCompare(b.id));
  const days = examDays(exams).reverse();
  const dates = days.filter(day => day.key !== 'unknown').map(day => day.label.replaceAll('/', '-'));
  const date = dates.length > 1 ? `${dates[0]} a ${dates.at(-1)}` : dates[0] || 'Data não informada';
  const root = `Provas da ${packageName(className, 'Turma').slice(0, 50).trim()} ${date}${dates.length && days.some(day => day.key === 'unknown') ? ' e data não informada' : ''}`;
  const folders = new Map<string, string>();
  const used = new Set(['agrupadas']);
  const entries = ordered.map((exam, index) => {
    if (!folders.has(exam.student_id)) {
      const base = packageName(exam.profile_snapshot.name, 'Aluno').slice(0, 50).replace(/[. ]+$/g, '');
      let name = base, suffix = 1;
      while (used.has(name.toLocaleLowerCase('pt-BR'))) name = `${base} (${++suffix})`;
      used.add(name.toLocaleLowerCase('pt-BR')); folders.set(exam.student_id, name);
    }
    return { exam, folder: folders.get(exam.student_id)!, label: `${String(index + 1).padStart(3, '0')} - ${packageName(exam.title, 'Avaliação').slice(0, 50).replace(/[. ]+$/g, '')}` };
  });
  return { root, entries };
}

// Copia as páginas originais: preserva texto, imagens, fórmulas e o tamanho de cada prova.
export async function mergeExamPdfs(files: Uint8Array[]): Promise<Blob> {
  const { PDFDocument } = await import('pdf-lib');
  const output = await PDFDocument.create();
  for (const bytes of files) {
    const source = await PDFDocument.load(bytes);
    if (!source.getPageCount()) throw new Error('Uma prova foi exportada sem páginas. Tente novamente.');
    const pages = await output.copyPages(source, source.getPageIndices());
    for (const page of pages) output.addPage(page);
  }
  if (!output.getPageCount()) throw new Error('Não há páginas para impressão.');
  return new Blob([await output.save() as BlobPart], { type: 'application/pdf' });
}
