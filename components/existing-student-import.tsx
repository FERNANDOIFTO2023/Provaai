/* Importação interna: cria um perfil independente no destino e preserva a turma de origem. */
import { useId, useRef, useState } from 'react';
import type { ClassRoom, Student } from '@/lib/model';
import { apiFetch } from '@/lib/api-client';
import { matchesSearch } from '@/lib/exam-library';
import { Users } from './animated-icons';

export default function ExistingStudentImport({ students, classes, classRoom, busy, demo, onImported }: {
  students: Student[]; classes: ClassRoom[]; classRoom?: ClassRoom;
  busy: boolean; demo: boolean; onImported: (students: Student[]) => void;
}) {
  const id = useId();
  const [expanded, setExpanded] = useState(false);
  const [classId, setClassId] = useState('');
  const [query, setQuery] = useState('');
  const [studentId, setStudentId] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const inFlight = useRef(false);
  const destination = classRoom ?? classes.find(room => room.id === classId);
  const available = students.filter(student => student.class_id !== destination?.id);
  const selected = available.find(student => student.id === studentId);
  const roomName = (student: Student) => classes.find(room => room.id === student.class_id)?.name ?? 'Turma de origem';
  const filtered = available.filter(student => matchesSearch(`${student.name} ${student.code} ${roomName(student)}`, query));
  const disabled = busy || pending;

  async function submit() {
    if (!selected || !destination || destination.archived_at || disabled || demo || inFlight.current) return;
    inFlight.current = true; setPending(true); setError(''); setMessage('');
    try {
      // Envia somente os identificadores: perfil, propriedade e código são conferidos no servidor.
      const response = await apiFetch('/api/students/import-existing', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ student_id: selected.id, class_id: destination.id }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(response.status === 401 || response.status === 419
        ? 'Sua sessão expirou. Entre novamente para importar o aluno.'
        : result.message || 'Não foi possível importar o aluno. Tente novamente.');
      onImported(result.students);
      setMessage(`${selected.name} foi adicionado a ${destination.name}, com o código ${result.students[0].code}. O cadastro original foi mantido.`);
      setStudentId(''); setQuery('');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Não foi possível confirmar a importação. Confira a lista antes de tentar novamente.');
    } finally { setPending(false); inFlight.current = false; }
  }

  return <section className="student-import existing-student-import" aria-label="Importar aluno já cadastrado" aria-busy={pending}>
    <div className="student-import-heading">
      <span className="overview-symbol"><Users size={24} /></span>
      <div><span className="section-kicker">ALUNOS DA SUA CONTA</span><h2>Aluno já cadastrado</h2>
        <p>Traga um aluno de outra turma sem preencher o cadastro novamente.</p></div>
      <button type="button" className="button secondary" disabled={disabled} aria-expanded={expanded} aria-controls={id}
        onClick={() => setExpanded(value => !value)}>{expanded ? 'Fechar seleção' : 'Importar aluno cadastrado'}</button>
    </div>
    {expanded && <div id={id} className="student-import-body">
      <p className="helper-note">Uma cópia do nome, nível, dificuldades e critérios será adicionada ao destino com um novo código automático. O aluno continua na turma original. Provas não são copiadas e alterações nos perfis são independentes.</p>
      {demo ? <p role="status">Entre na sua conta para importar alunos já cadastrados.</p>
        : classRoom?.archived_at || !classes.some(room => !room.archived_at) ? <p role="status">Crie ou reative uma turma de destino para importar.</p>
        : <>
          <div className="student-import-fields">
            <label>Turma de destino do aluno<select value={destination?.id ?? ''} disabled={disabled || !!classRoom}
              onChange={event => { setClassId(event.target.value); setStudentId(''); setError(''); setMessage(''); }}>
              <option value="">Selecione uma turma</option>
              {classes.filter(room => !room.archived_at).map(room => <option key={room.id} value={room.id}>{room.name} · {room.subject}</option>)}
            </select></label>
            <label>Buscar aluno cadastrado<input type="search" value={query} disabled={disabled} placeholder="Nome, código ou turma de origem"
              onChange={event => { setQuery(event.target.value); setStudentId(''); setError(''); setMessage(''); }} /></label>
          </div>
          <div className="student-import-fields"><label>Aluno de origem<select value={studentId} disabled={disabled || !destination} onChange={event => { setStudentId(event.target.value); setError(''); setMessage(''); }}>
            <option value="">Selecione um aluno</option>
            {filtered.map(student => <option key={student.id} value={student.id}>{student.name} · {student.code} · {roomName(student)}{student.archived_at ? ' · Inativo na origem' : ''}</option>)}
          </select></label></div>
          {destination && !filtered.length && <p role="status">Nenhum aluno de outra turma encontrado. Ajuste a busca ou cadastre um aluno.</p>}
          {selected && <div className="student-import-preview">
            <h3>Confira o perfil de {selected.name}</h3>
            <dl className="student-profile"><dt>Nível</dt><dd>{selected.level}</dd><dt>Dificuldades e objetivos</dt><dd>{selected.difficulties || 'Não informados'}</dd><dt>Critérios</dt><dd>{selected.criteria || 'Não informados'}</dd></dl>
            <p className="helper-note">O aluno ficará ativo em {destination?.name}, mesmo se estiver inativo na origem.</p>
          </div>}
          <div className="student-import-actions"><button type="button" className="button primary" disabled={disabled || !selected || !destination}
            onClick={() => void submit()}>{pending ? 'Importando aluno…' : 'Confirmar importação do aluno'}</button></div>
        </>}
      {error && <p className="error" role="alert">{error}</p>}
      {message && <p className="student-import-success" role="status">{message}</p>}
    </div>}
  </section>;
}
