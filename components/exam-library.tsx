/*
 * Interface / provas coletivas
 * Filtra provas por turma e situação e organiza as coletivas em pastas por dia. A seleção para download
 * considera as provas aprovadas; a revisão é aberta pelo callback do componente pai.
 */
'use client';
import {useEffect, useState} from 'react';
import {ArrowLeft, ArrowRight, CheckCircle2, Clock, Download, FileText, FolderOpen, Search, Sparkles, Trash2} from './animated-icons';
import type {ClassRoom, Exam} from '@/lib/model';
import {matchesSearch, regularExams, examMonths, examDays, examDate} from '@/lib/exam-library';
import {Empty} from './workspace-ui';

type ExamListProps = {
  exams: Exam[]; pending: string[]; onReview: (exam: Exam) => void;
  selection?: string[]; onSelect?: (id: string, checked: boolean) => void;
  onDelete?: (exam: Exam) => void; busy?: boolean;
};

function ExamList({exams, pending, onReview, selection, onSelect, onDelete, busy}: ExamListProps) {
  return <div className="exam-list">{exams.map(exam => <div className="exam-row" key={exam.id}>
    {onSelect && <input type="checkbox" aria-label={`Selecionar ${exam.title} de ${exam.profile_snapshot.name}`}
      disabled={pending.includes(exam.id)} checked={selection?.includes(exam.id) ?? false}
      onChange={event => onSelect(exam.id,event.target.checked)} />}
    <span className="file-icon"><FileText size={22}/></span>
    <div className="exam-row-info"><h3>{exam.title}</h3><p>{exam.profile_snapshot.name} · {exam.profile_snapshot.code}</p>
      <small>{examDate(exam.created_at)} · {exam.content.questions.length} questões</small></div>
    <span className={`status ${exam.status === 'approved' ? 'good' : 'pending'}`}>
      {exam.status === 'approved' ? <CheckCircle2 size={14}/> : <Clock size={14}/>}
      {pending.includes(exam.id) ? 'Gerando…' : exam.status === 'approved' ? 'Aprovada' : 'Em revisão'}
    </span>
    <div className="exam-row-actions"><button className="button secondary small-button" disabled={pending.includes(exam.id)}
      onClick={() => onReview(exam)}>Revisar <ArrowRight size={15}/></button>
      {onDelete && <button type="button" className="icon-button exam-delete" disabled={busy || pending.includes(exam.id)}
        aria-label={`Excluir ${exam.title} de ${exam.profile_snapshot.name}`} title="Excluir prova" onClick={() => onDelete(exam)}><Trash2 size={17}/></button>}</div>
  </div>)}</div>;
}

export function ExamRows(props: ExamListProps) {
  return <div className="exam-months">{examMonths(props.exams).map(group => {
    const count = `${group.exams.length} ${group.exams.length === 1 ? 'prova' : 'provas'}`;
    return <section className="exam-month" key={group.key} aria-label={group.label}>
      <h2 className="exam-month-heading">{group.label}<span>{count}</span></h2><ExamList {...props} exams={group.exams}/>
    </section>;
  })}</div>;
}

function DailyExamFolder({group, pending, busy, onReview, onDelete, onDeleteMany, onDownload}: {
  group: ReturnType<typeof examDays>[number]; pending: string[]; busy: boolean;
  onReview: (exam: Exam) => void; onDelete: (exam: Exam) => void;
  onDeleteMany: (exams: Exam[]) => void;
  onDownload: (exams: Exam[], format: 'pdf'|'docx') => void;
}) {
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('all');
  const [selection, setSelection] = useState<string[]>([]);
  const [format, setFormat] = useState<'pdf'|'docx'>('pdf');
  const visible = group.exams.filter(exam => matchesSearch(`${exam.title} ${exam.profile_snapshot.name} ${exam.profile_snapshot.code}`, query)
    && (status === 'all' || exam.status === status));
  const selectable = visible.filter(exam => !pending.includes(exam.id));
  const selected = selectable.filter(exam => selection.includes(exam.id));
  const downloadReady = selected.length > 0 && selected.every(exam => exam.status === 'approved');
  const eligibleKey = JSON.stringify(selectable.map(exam => exam.id));
  // Remove seleções ocultas pelos filtros, excluídas ou em geração.
  useEffect(() => {
    const eligible = new Set<string>(JSON.parse(eligibleKey));
    setSelection(current => current.some(id => !eligible.has(id)) ? current.filter(id => eligible.has(id)) : current);
  }, [eligibleKey]);
  return <details className="exam-day-folder">
    <summary><span className="exam-folder-icon"><FolderOpen size={24}/></span>
      <span className="exam-folder-info"><strong>{group.label}</strong><span>{group.exams.length} {group.exams.length === 1 ? 'prova' : 'provas'} · {group.exams.filter(exam => exam.status !== 'approved').length} em revisão</span></span>
      {!!selected.length && <span className="exam-folder-selected">{selected.length} {selected.length === 1 ? 'selecionada' : 'selecionadas'}</span>}
      <span className="exam-folder-chevron" aria-hidden="true">›</span>
    </summary>
    <div className="exam-folder-content" role="group" aria-label={`Provas de ${group.label}`}>
      <div className="library-filters folder-filters"><div className="search"><Search size={17}/><input
        aria-label={`Buscar provas em ${group.label}`} placeholder="Buscar aluno, código ou avaliação nesta pasta…" value={query}
        onChange={event => {setQuery(event.target.value); setSelection([]);}}/></div>
        <select aria-label={`Situação das provas em ${group.label}`} value={status} onChange={event => {setStatus(event.target.value); setSelection([]);}}>
          <option value="all">Todas as provas</option><option value="draft">Em revisão</option><option value="approved">Aprovadas</option>
        </select>
      </div>
      {!!selectable.length && <div className="selection-bar"><label><input type="checkbox" checked={selected.length === selectable.length}
        ref={input => {if (input) input.indeterminate = selected.length > 0 && selected.length < selectable.length;}}
        onChange={event => setSelection(event.target.checked ? selectable.map(exam => exam.id) : [])}/>Selecionar todas desta pasta</label>
        <span>{selected.length} selecionadas</span><select aria-label={`Formato de download de ${group.label}`} value={format} onChange={event => setFormat(event.target.value as 'pdf'|'docx')}><option value="pdf">PDF</option><option value="docx">DOCX</option></select>
        <button className="button secondary small-button" disabled={busy || !downloadReady} onClick={() => onDownload(selected,format)}><Download size={16}/>Baixar {selected.length > 1 ? 'ZIP' : ''}</button>
        <button className="button danger small-button" disabled={busy || !selected.length} onClick={() => onDeleteMany(selected)}><Trash2 size={16}/>Excluir selecionadas</button>
      </div>}
      {!!selected.length && !downloadReady && <p className="helper-note">Você pode excluir provas antes da revisão. Para baixar, selecione apenas provas aprovadas.</p>}
      {downloadReady && selected.length > 1 && <p className="helper-note">O ZIP inclui somente as provas selecionadas nesta pasta, com prova e gabarito por aluno e PDFs agrupados para impressão. {format === 'docx' && 'Os arquivos individuais serão Word.'}</p>}
      <ExamList exams={visible} pending={pending} busy={busy} onReview={onReview} onDelete={onDelete} selection={selection}
        onSelect={(id, checked) => setSelection(current => checked ? [...new Set([...current, id])] : current.filter(value => value !== id))}/>
      {!visible.length && <p className="helper-note" role="status">Nenhuma prova nesta busca. Ajuste os filtros desta pasta.</p>}
    </div>
  </details>;
}

export default function ExamLibrary({classes, exams, pending, busy, generating, onReview, onDelete, onDeleteMany, onPrepare, onDownload, roomId, onRoomChange}: {
  classes: ClassRoom[]; exams: Exam[]; pending: string[]; busy: boolean; generating: boolean;
  onReview: (exam: Exam) => void; onDelete: (exam: Exam) => void; onPrepare: (room: ClassRoom) => void;
  onDeleteMany: (exams: Exam[]) => void;
  onDownload: (exams: Exam[], format: 'pdf'|'docx') => void;
  roomId: string | null; onRoomChange: (id: string | null) => void;
}) {
  const [query,setQuery] = useState('');
  const [status,setStatus] = useState('all');
  const room = classes.find(item => item.id === roomId);
  const all = regularExams(exams);
  const filtered = regularExams(exams,roomId ?? undefined).filter(exam =>
    matchesSearch(`${exam.title} ${exam.profile_snapshot.name} ${exam.profile_snapshot.code} ${exam.subject}`,query) &&
    (status === 'all' || exam.status === status));
  function changeRoom(id: string|null) {onRoomChange(id);setQuery('');setStatus('all');}
  return <section className="exam-library">
    {room && <button className="back-link" onClick={() => changeRoom(null)}><ArrowLeft size={16}/>Todas as turmas</button>}
    <div className="page-heading"><div><span className="eyebrow">PROVAS ORGANIZADAS POR TURMA</span>
      <h1>{room ? room.name : 'Provas coletivas'}<span>.</span></h1>
      <p>{room ? `${room.subject} · ${room.grade}. Revise, aprove e baixe as provas desta turma.` : 'Escolha a turma para preparar avaliações e acompanhar cada revisão.'}</p></div>
      {room && <button className="button primary" disabled={generating || busy || Boolean(room.archived_at)} onClick={() => onPrepare(room)}><Sparkles size={17}/>Preparar provas</button>}
    </div>
    <div className="library-filters"><div className="search"><Search size={17}/><input aria-label="Buscar provas"
      placeholder={room ? 'Buscar por aluno, código ou avaliação…' : 'Buscar turma, aluno ou avaliação…'} value={query}
      onChange={event => setQuery(event.target.value)}/></div>
      {room && <label>Mostrar <select aria-label="Estado das provas" value={status} onChange={event => setStatus(event.target.value)}>
        <option value="all">Todas as provas</option><option value="draft">Em revisão</option><option value="approved">Aprovadas</option>
      </select></label>}
    </div>
    {!room ? <div className="exam-class-grid">{classes.filter(item => matchesSearch(`${item.name} ${item.subject} ${item.grade}`,query) ||
      filtered.some(exam => exam.class_id === item.id)).map(item => {
      const list=all.filter(exam => exam.class_id === item.id), drafts=list.filter(exam => exam.status === 'draft').length;
      return <article className={`exam-class-card ${item.color}`} key={item.id}>
        <span className="eyebrow">{item.subject} · {item.grade}</span><h2>{item.name}</h2>
        <div className="class-exam-counts"><span><strong>{list.length}</strong> provas</span><span><strong>{drafts}</strong> em revisão</span><span><strong>{list.length-drafts}</strong> aprovadas</span></div>
        <div className="actions"><button className="button primary" onClick={() => changeRoom(item.id)}>Abrir provas <ArrowRight size={16}/></button>
          <button className="button secondary" disabled={generating || busy || Boolean(item.archived_at)} onClick={() => onPrepare(item)} aria-label={`Preparar provas de ${item.name}`}><PlusIcon/>Preparar</button></div>
      </article>;
    })}</div> : <>
      <p className="exam-folders-help">Abra uma pasta para buscar, selecionar e baixar as provas daquela data. Cada pasta tem sua própria seleção. Datas no horário de Brasília.</p>
      <div className="exam-day-folders">{examDays(filtered).map(group => <DailyExamFolder key={`${room.id}:${group.key}`} group={group}
        pending={pending} busy={busy} onReview={onReview} onDelete={onDelete} onDeleteMany={onDeleteMany} onDownload={onDownload}/>)}</div>
      {!filtered.length && <Empty title={query || status !== 'all' ? 'Nenhuma prova encontrada' : 'Esta turma ainda não tem provas'} text="Prepare uma avaliação ou ajuste os filtros acima."/>}
    </>}
    {!classes.length && <Empty title="Comece por uma turma" text="Cadastre uma turma e seus alunos em Minhas turmas."/>}
    {!room && !!classes.length && !classes.some(item => matchesSearch(`${item.name} ${item.subject} ${item.grade}`,query) || filtered.some(exam => exam.class_id === item.id)) && <Empty title="Nenhuma turma encontrada" text="Tente outro nome, aluno ou título de avaliação."/>}
  </section>;
}
function PlusIcon() {return <Sparkles size={15}/>;}
