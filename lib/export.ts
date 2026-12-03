/*
 * Documentos / montagem e downloads
 * Monta provas e gabaritos no layout padrão e organiza downloads individuais ou em ZIP. Para contas
 * reais, a obtenção do arquivo pode ser delegada ao endpoint autenticado.
 */
import type { Exam } from './model.ts';
import type { PdfHeader } from './pdf-header.ts';
import { hasMath } from './math-text.ts';
import { isMathematics, answerRows, answerRowTwips } from './answer-space.ts';
export const safeName = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .slice(0, 70);
export async function examFile(
  exam: Exam,
  format: 'pdf' | 'docx',
  answerKey = false,
  header?: PdfHeader,
): Promise<Blob> {
  if (exam.status !== 'approved')
    throw new Error('Revise e aprove a prova antes de baixar.');
  const lines = [
    ...(answerKey ? ['GABARITO DO PROFESSOR'] : []),
    `${exam.subject} | Aluno: ${exam.profile_snapshot.name}`,
    `Código: ${exam.profile_snapshot.code}     Data: ____/____/________`,
    exam.content.instructions,
  ];
  // Setor Word: usa medidas em twips (1/1440 de polegada) e cabeçalho opcional na primeira página.
  if (format === 'docx') {
    const { Document, Packer, Paragraph, TextRun, HeadingLevel, Header, ImageRun, LineRuleType, TabStopType, LeaderType } = await import(
      'docx'
    );
    const children = lines.map(
      (l, i) =>
        new Paragraph({
          heading: answerKey && i === 0 ? HeadingLevel.TITLE : undefined,
          children: [new TextRun(l)],
          spacing: { after: 180 },
        }),
    );
    exam.content.questions.forEach((q, i) => {
      children.push(
        new Paragraph({
          children: [
            new TextRun({
              text: `${i + 1}. ${q.statement} (${q.points} pontos)`,
              bold: true,
            }),
          ],
          spacing: { before: 240, after: 180 },
          keepNext: true,
          keepLines: true,
        }),
      );
      if (answerKey) children.push(new Paragraph(`Resposta: ${q.answer}`));
      else {
        q.options.forEach((o, j) =>
          children.push(new Paragraph(`${String.fromCharCode(65 + j)}) ${o}`)),
        );
        if (q.type === 'essay')
          for (let n = 0; n < answerRows; n++)
            children.push(
              new Paragraph({
                children: [new TextRun(isMathematics(exam.subject) ? '' : '\t')],
                indent: { left: 0, right: 0 },
                spacing: { before: 0, after: 0, line: answerRowTwips, lineRule: LineRuleType.EXACT },
                keepNext: n < answerRows - 1,
                ...(!isMathematics(exam.subject) ? { tabStops: [{
                  type: TabStopType.RIGHT,
                  position: (header ? Math.round(header.width * 1440 / 25.4) : 11906) - 2000,
                  leader: LeaderType.UNDERSCORE,
                }] } : {}),
              }),
            );
      }
    });
    const blob = await Packer.toBlob(
      new Document({
        sections: [
          {
            properties: {
              titlePage: !!header,
              page: {
                size: header ? {width:Math.round(header.width*1440/25.4),height:Math.round(header.height*1440/25.4)} : {width:11906, height:16838},
                margin: { top: 1000, right: 1000, bottom: 1000, left: 1000, header: 0 },
              },
            },
            ...(header ? {headers:{first:new Header({children:[new Paragraph({indent:{left:-1000},children:[new ImageRun({type:'png',data:header.image,
              transformation:{width:header.width*96/25.4,height:header.headerHeight*96/25.4}})]})]})}} : {}),
            children,
          },
        ],
      }),
    );
    if (!hasMath(lines.join('\n')) && !exam.content.questions.some(q =>
      [q.statement, ...(answerKey ? [q.answer] : q.options)].some(hasMath))) return blob;
    const { formatDocxMath } = await import('./docx-math.ts');
    const bytes = await formatDocxMath(new Uint8Array(await blob.arrayBuffer()));
    return new Blob([bytes as BlobPart], { type: blob.type });
  }
  // Downloads de PDF em produção usam a conversão DOCX → PDF do servidor, incluindo equações.
  // O gerador simples de PDF da demonstração não diagrama fórmulas; não exporte LaTeX bruto sem avisar.
  if (hasMath(lines.join('\n')) || exam.content.questions.some(q =>
    [q.statement, ...(answerKey ? [q.answer] : q.options)].some(hasMath))) {
    throw new Error('Para baixar esta prova com fórmulas em PDF, use sua conta. Na demonstração, baixe o DOCX.');
  }
  const { jsPDF } = await import('jspdf');
  const pdf = new jsPDF(header ? {orientation: header.width > header.height ? 'landscape' : 'portrait', format:[header.width, header.height]} : {});
  const width = pdf.internal.pageSize.getWidth(), height = pdf.internal.pageSize.getHeight();
  const start = header ? header.headerHeight + 10 : 20;
  const drawHeader = () => { if (header) pdf.addImage(header.image,'PNG',0,0,header.width,header.headerHeight); };
  drawHeader();
  let y = start;
  const write = (s: string, size = 11) => {
    pdf.setFontSize(size);
    for (const row of pdf.splitTextToSize(s, width - 40)) {
      if (y > height - 22) {
        pdf.addPage();
        y = 20;
      }
      pdf.text(row, 20, y);
      y += size * 0.48;
    }
    y += 4;
  };
  lines.forEach((l, i) => write(l, answerKey && i === 0 ? 18 : 11));
  exam.content.questions.forEach((q, i) => {
    write(`${i + 1}. ${q.statement} (${q.points} pontos)`);
    if (answerKey) write(`Resposta: ${q.answer}`);
    else {
      q.options.forEach((o, j) =>
        write(`${String.fromCharCode(65 + j)}) ${o}`),
      );
      if (q.type === 'essay') {
        const rowHeight = answerRowTwips * 25.4 / 1440;
        if (y + rowHeight * answerRows > height - 22) { pdf.addPage(); y = 20; }
        for (let n = 0; n < answerRows; n++) {
          y += rowHeight;
          if (!isMathematics(exam.subject)) {
            pdf.setDrawColor(115); pdf.setLineWidth(0.18);
            pdf.line(20, y, width - 20, y);
          }
        }
      }
    }
    y += 5;
  });
  for (let i = 1; i <= pdf.getNumberOfPages(); i++) {
    pdf.setPage(i);
    pdf.setFontSize(9);
    pdf.text(`${i} / ${pdf.getNumberOfPages()}`, width - 20, height - 10, {align:'right'});
  }
  return pdf.output('blob');
}
// Entrega uma URL temporária ao navegador e libera a referência após iniciar o download.
export function downloadBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
export type FileProgress = (steps: number, label: string) => void;
export type DownloadProgress = { completed: number; total: number; percent: number; label: string };

// Setor de lote: gera arquivos em sequência e acrescenta uma etapa final quando há compactação.
export async function downloadExams(
  exams: Exam[],
  format: 'pdf' | 'docx',
  answerKey = false,
  render: (exam: Exam, format: 'pdf' | 'docx', key: boolean, report: FileProgress) => Promise<Blob> =
    (exam, format, key) => examFile(exam, format, key),
  report: (progress: DownloadProgress) => void = () => {},
  bundle?: { className: string; summary?: (exams: Exam[], className: string) => Promise<Blob> },
) {
  if (!exams.length)
    throw new Error('Selecione pelo menos uma prova aprovada.');
  const total = exams.length;
  if (exams.some(exam => exam.status !== 'approved')) throw new Error('Selecione somente provas aprovadas.');
  const steps = format === 'pdf' ? 4 : 3;
  const allSteps = steps * total + (total > 1 ? 1 : 0);
  const update = (finished: number, completed: number, label: string) => {
    report({ total, completed, percent: Math.min(99, Math.floor(100 * finished / allSteps)), label });
  };
  const renderAt = (index: number) => {
    const prefix = total > 1 ? `Arquivo ${index + 1} de ${total} · ` : '';
    const progress: FileProgress = (n, label) => update(index * steps + n, index, prefix + label);
    progress(0, 'Preparando a prova');
    return render(exams[index], format, answerKey, progress);
  };
  const finish = () => report({ completed: total, total, percent: 100, label: 'Arquivo pronto' });
  if (total === 1) {
    const blob = await renderAt(0);
    downloadBlob(
      blob,
      `${answerKey ? 'gabarito' : 'prova'}_${safeName(exams[0].profile_snapshot.code)}.${format}`,
    );
    finish();
    return;
  }
  if (total > 100) throw new Error('Selecione até 100 provas por download.');
  const { examPackage, mergeExamPdfs } = await import('./exam-package.ts');
  const { default: JSZip } = await import('jszip');
  const className = bundle?.className || 'Turma';
  const { root, entries } = examPackage(exams, className);
  const zip = new JSZip(), pdfs: Uint8Array[] = [];
  // PDF: duas exportações por prova; DOCX: prova, gabarito e PDF para impressão.
  // A versão PDF já recebida é reutilizada na junção, sem nova conversão.
  const workPerExam = format === 'pdf' ? 8 : 10;
  const workTotal = total * workPerExam + 6;
  let finished = 0, percent = 0;
  const progress = (work: number, completed: number, label: string) => {
    percent = Math.max(percent, Math.min(99, Math.floor(work / workTotal * 100)));
    report({ total, completed, percent, label });
  };
  const receive = async (exam: Exam, kind: 'pdf' | 'docx', key: boolean, index: number) => {
    const size = kind === 'pdf' ? 4 : 3;
    const label = `${index + 1} de ${total} · ${exam.profile_snapshot.name} · ${key ? 'Gabarito' : 'Prova'}`;
    progress(finished, index, label);
    const blob = await render(exam, kind, key, (step, stage) => progress(finished + Math.min(size, Math.max(0, step)), index, `${label} · ${stage}`));
    finished += size;
    return new Uint8Array(await blob.arrayBuffer());
  };
  for (const [index, entry] of entries.entries()) {
    const path = `${root}/${entry.folder}/${entry.label}`;
    const proof = await receive(entry.exam, format, false, index);
    zip.file(`${path} - Prova.${format}`, proof);
    zip.file(`${path} - Gabarito.${format}`, await receive(entry.exam, format, true, index));
    pdfs.push(format === 'pdf' ? proof : await receive(entry.exam, 'pdf', false, index));
    progress(finished, index + 1, 'Prova e gabarito preparados');
  }
  progress(finished, total, 'Montando o gabarito consolidado');
  const ordered = entries.map(entry => entry.exam);
  const summary = bundle?.summary
    ? await bundle.summary(ordered, className)
    : await (await import('./answer-summary.ts')).answerSummaryFile(ordered, className, 'pdf');
  zip.file(`${root}/Agrupadas/Gabarito.pdf`, await (await mergeExamPdfs([new Uint8Array(await summary.arrayBuffer())])).arrayBuffer());
  finished += 4;
  progress(finished, total, 'Reunindo as provas para impressão');
  zip.file(`${root}/Agrupadas/Para impressão.pdf`, await (await mergeExamPdfs(pdfs)).arrayBuffer());
  finished++;
  const blob = await zip.generateAsync({ type: 'blob' }, ({ percent }) => progress(finished + percent / 100, total, 'Montando o ZIP'));
  // Nenhum download é iniciado enquanto faltar um arquivo, uma página ou o gabarito.
  downloadBlob(blob, `${root}.zip`);
  finish();
}
