/* Documentos / gabarito simplificado.
 * Usa respostas já aprovadas, sem consultar IA ou reproduzir enunciados completos.
 * Recebe a mesma sequência de provas usada no PDF de impressão. */
import type { Exam } from './model.ts';
import { hasMath } from './math-text.ts';

export function summarySections(exams: Exam[]) {
  if (!exams.length || exams.some(exam => exam.status !== 'approved')) throw new Error('O gabarito exige provas aprovadas.');
  return exams.map((exam, index) => ({
    heading: `${String(index + 1).padStart(3, '0')} - ${exam.profile_snapshot.name} (${exam.profile_snapshot.code})`,
    title: `${exam.title} - ${exam.subject}`,
    answers: exam.content.questions.map((question, position) => {
      const option = question.type === 'objective' ? question.options.indexOf(question.answer) : -1;
      return `${position + 1}. ${option >= 0 ? String.fromCharCode(65 + option) + ') ' : ''}${question.answer}`;
    }),
  }));
}

export async function answerSummaryFile(exams: Exam[], className: string, format: 'pdf' | 'docx'): Promise<Blob> {
  const sections = summarySections(exams);
  const heading = `Gabarito consolidado - ${className}`;
  const containsMath = [heading, ...sections.flatMap(section => [section.heading, section.title, ...section.answers])].some(hasMath);
  if (format === 'docx') {
    const { Document, Packer, Paragraph, TextRun } = await import('docx');
    const children = [new Paragraph({ children: [new TextRun({ text: heading, bold: true, size: 28 })], spacing: { after: 220 } })];
    for (const section of sections) {
      children.push(new Paragraph({ children: [new TextRun({ text: section.heading, bold: true })], keepNext: true, spacing: { before: 200, after: 80 } }),
        new Paragraph({ text: section.title, keepNext: true, spacing: { after: 100 } }));
      for (const answer of section.answers) children.push(new Paragraph({ text: answer, keepLines: true, spacing: { after: 100 } }));
    }
    const blob = await Packer.toBlob(new Document({ sections: [{ properties: { page: { margin: { top: 900, right: 900, bottom: 900, left: 900 } } }, children }] }));
    if (!containsMath) return blob;
    const { formatDocxMath } = await import('./docx-math.ts');
    return new Blob([await formatDocxMath(new Uint8Array(await blob.arrayBuffer())) as BlobPart], { type: blob.type });
  }
  // A conta autenticada converte o DOCX no servidor; a demonstração usa texto simples.
  if (containsMath) throw new Error('Use sua conta para exportar o gabarito PDF com fórmulas.');
  const { jsPDF } = await import('jspdf');
  const pdf = new jsPDF(); let y = 20;
  const write = (text: string, bold = false) => {
    pdf.setFont('helvetica', bold ? 'bold' : 'normal'); pdf.setFontSize(bold ? 12 : 10);
    for (const line of pdf.splitTextToSize(text, 170)) {
      if (y > 275) { pdf.addPage(); y = 20; }
      pdf.text(line, 20, y); y += 5;
    }
    y += 3;
  };
  write(heading, true);
  for (const section of sections) { if (y > 250) { pdf.addPage(); y = 20; } write(section.heading, true); write(section.title); section.answers.forEach(answer => write(answer)); }
  return pdf.output('blob');
}
