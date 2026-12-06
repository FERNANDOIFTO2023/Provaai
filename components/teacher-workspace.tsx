/*
 * Interface / área do professor
 * Coordena turmas, alunos, provas, modelos e compartilhamentos. Os componentes de tela recebem
 * dados e callbacks daqui; a persistência passa pelo cliente HTTP.
 * O modo de demonstração usa dados em memória. Validações locais orientam o usuário, mas permissões
 * e integridade continuam sendo responsabilidade do Laravel.
 */
'use client';
import { apiFetch } from '@/lib/api-client';
import PdfHeaderSettings from './pdf-header-settings';
import TemplateLibrary from './template-library';
import MathPreview from './math-preview';
import MathReview from './math-review';
import { hasMath } from '@/lib/math-text';
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type FormEvent,
} from 'react';
import {
  ArrowUpRight,
  ArrowRight,
  ArrowLeft,
  BookOpen,
  Users,
  Plus,
  Search,
  FileText,
  LayoutGrid,
  LogOut,
  Check,
  CheckCircle2,
  Download,
  Upload,
  SlidersHorizontal,
  Sparkles,
  X,
  GraduationCap,
  Clock,
  FolderOpen,
  Printer,
  Loader2,
  Leaf,
  AlertCircle,
  Pencil,
  Trash2,
} from './animated-icons';
import { apiClient } from '@/lib/api-client';
import { nextStudentCode, saveWithStudentCode } from '@/lib/student-code';
import ExamLibrary from './exam-library';
import { matchesStudentName } from '@/lib/exam-library';
import RecoveryWorkspace from './recovery-workspace';
import QuestionCounts from './question-counts';
import TemplateFilePicker from './template-file-picker';
import { useTemplateQueue } from './use-template-queue';
import { useExamBatch } from './use-exam-batch';
import { useExamDownload } from './use-exam-download';
import { questionMix } from '@/lib/question-mix';
import { BloubMood } from './motion';
import {
  classSchema,
  studentSchema,
  cleanError,
  demoData,
  examContentSchema,
  duplicateQuestions,
  type DataSet,
  type ClassRoom,
  type Student,
  type Exam,
  type Template,
} from '@/lib/model';
import { downloadExams } from '@/lib/export';
import { fetchExamFile, fetchAnswerSummary } from '@/lib/download-file';
import { approveSavedExam } from '@/lib/exam-approval';
import { ProgressMeter } from './progress-meter';
import { Dialog, Field, Empty } from './workspace-ui';
import StudentsWorkspace from './students-workspace';
import StudentImport from './student-import';
import { StudentLevelBadge, StudentLevelPicker } from './student-level';
import ClassMaterials from './class-materials';
import ExternalResearch from './external-research';
import CopySharing, { ShareCopyForm } from './copy-sharing';
import { ClassIcon } from './class-icon';
import { ClassCover } from './class-cover';
import ClassSettings, { type BannerDraft } from './class-settings';
import WorkspaceHeader from './workspace-header';
import TeacherDashboard from './teacher-dashboard';
import { classColor } from '@/lib/class-appearance';
import { useWorkspaceHistory } from './use-workspace-history';
import { classExpired, deletionDate, type CopyInvitation, type ShareTarget } from '@/lib/classroom';
type Modal = 'class' | 'edit-class' | 'delete-class' | 'delete-exam' | 'reactivate' | 'share' | 'student' | 'import-students' | 'generate' | 'template' | 'uploads' | 'downloads' | 'exam' | 'exam-ready' | null;
const uploadStages = { queued: 'Na fila', uploading: 'Enviando arquivo', reading: 'Lendo conteúdo', ready: 'Pronto', failed: 'Não concluído' };
const empty: DataSet = { classes: [], students: [], exams: [], templates: [] };
const initials = (name: string) =>
  name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((n) => n[0])
    .join('')
    .toUpperCase();
export type Teacher = { id: string; email?: string };
const sections = [
  { id: 'classes', short: 'Turmas', name: 'Minhas turmas', icon: LayoutGrid },
  { id: 'students', short: 'Alunos', name: 'Alunos', icon: Users },
  { id: 'dashboard', short: 'Meu espaço', name: 'Área do professor', icon: GraduationCap },
  { id: 'exams', short: 'Provas coletivas', name: 'Provas coletivas', icon: FileText },
  { id: 'recovery', short: 'Provas individuais', name: 'Provas individuais', icon: GraduationCap },
  {
    id: 'templates',
    short: 'Modelos',
    name: 'Modelos de prova',
    icon: FolderOpen,
  },
  { id: 'about', short: 'Sobre', name: 'Sobre', icon: BookOpen },
  { id: 'sharing', short: 'Compartilhamentos', name: 'Compartilhamentos', icon: ArrowUpRight },
];

export default function TeacherWorkspace({
  user,
  demo,
  leaveDemo,
  onPendingChange,
  onWorkChange,
  startNavigation,
}: {
  user: Teacher | null;
  demo: boolean;
  leaveDemo: () => void;
  onPendingChange: (pending: boolean) => void;
  onWorkChange: (working: boolean) => void;
  startNavigation: (change: () => void) => void;
}) {
  // SETOR 1 — estado da área de trabalho.
  // Separa dados persistidos de busca, seleção e rascunhos transitórios dos diálogos.
  const [data, setData] = useState<DataSet>(() => (demo ? demoData() : empty)),
    [teacherTemplate, setTeacherTemplate] = useState<string | null>(null),
    [view, setView] = useState('classes'),
    [current, setCurrent] = useState<string | null>(null),
    [search, setSearch] = useState(''),
    [modal, setModal] = useState<Modal>(null),
    [editing, setEditing] = useState<Student | null>(null),
    [generatedStudentCode, setGeneratedStudentCode] = useState(''),
    [studentCodePending, setStudentCodePending] = useState(false),
    [exam, setExam] = useState<Exam | null>(null),
    [busy, setBusy] = useState(false),
    [reviewStage, setReviewStage] = useState(''),
    [message, setMessage] = useState(''),
    [error, setError] = useState(''),
    [dbError, setDbError] = useState(''),
    [recoveryMembers, setRecoveryMembers] = useState<string[]>([]),
    [recoveryStudent, setRecoveryStudent] = useState<Student | null>(null),
    [showArchived, setShowArchived] = useState(false),
    [ai, setAi] = useState(false),
    [mobile, setMobile] = useState(false),
    [progress, setProgress] = useState(''),
    [templateText, setTemplateText] = useState(''),
    [templateFiles, setTemplateFiles] = useState<File[]>([]),
    [generationChoice, setGenerationChoice] = useState('inherit');
  const [classStatus, setClassStatus] = useState('active');
  const [examDeletionConfirmation, setExamDeletionConfirmation] = useState('');
  const [examsToDelete, setExamsToDelete] = useState<Exam[]>([]);
  const [materialsBusy, setMaterialsBusy] = useState(false);
  const [shareTarget, setShareTarget] = useState<ShareTarget | null>(null);
  const [invitations, setInvitations] = useState<CopyInvitation[]>([]);
  const active = data.classes.find((c) => c.id === current),
    students = data.students.filter((s) => s.class_id === current && !s.archived_at),
    visibleStudents = data.students.filter(s => s.class_id === current && Boolean(s.archived_at) === showArchived)
      .filter(s => matchesStudentName(s.name, search)),
    totalProfiles = data.students.filter(
      (s) => !s.archived_at && (s.difficulties || s.criteria),
    ).length;
  const classListHeading = useRef<HTMLHeadingElement>(null);
  const dialogError = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (error && modal) dialogError.current?.focus();
  }, [error, modal]);
  // Lê todas as páginas de códigos antes de sugerir o próximo.
  // O servidor ainda atribui e protege a numeração no momento da gravação.
  async function readStudentCodes(classId: string): Promise<string[]> {
    if (demo) return data.students.filter(student => student.class_id === classId).map(student => student.code);
    if (!user) throw new Error('Entre novamente para cadastrar o aluno.');
    const codes: string[] = [];
    for (let offset = 0; ; offset += 1000) {
      const { data: rows, error } = await apiClient.from('sala_students')
        .select('code').eq('class_id', classId).eq('user_id', user.id)
        .order('id').range(offset, offset + 999);
      if (error) throw error;
      codes.push(...rows.map((row: {code:string}) => row.code));
      if (rows.length < 1000) return codes;
    }
  }
  useEffect(() => {
    if (modal !== 'student' || editing || !current) return;
    let cancelled = false;
    setStudentCodePending(true);
    readStudentCodes(current).then(codes => {
      if (!cancelled) setGeneratedStudentCode(nextStudentCode(codes));
    }).catch(error => {
      if (!cancelled) { setGeneratedStudentCode(''); setError(cleanError(error)); }
    }).finally(() => { if (!cancelled) setStudentCodePending(false); });
    // SETOR 7 — composição visual.
  // O JSX reúne navegação, telas e diálogos; as regras das ações estão nos setores acima.
  return () => { cancelled = true; };
  }, [modal, current, editing?.id, user?.id, demo]);
  const [initialLoad, setInitialLoad] = useState(!demo);
  // SETOR 2 — navegação e operações em andamento.
  // O histórico guarda páginas, sem restaurar rascunhos de edição ao usar Voltar.
  const closeModal = useWorkspaceHistory(user?.id ?? 'demo', { view, current, modal }, location => {
    const restoredView = location.view === 'settings' ? 'about' : location.view;
    setView(sections.some(section => section.id === restoredView) ? restoredView : 'classes');
    setCurrent(location.current);
    setEditing(null);
    setExam(null);
    setRecoveryStudent(null);
    setShareTarget(null);
    setModal(null);
    setSearch(''); setError(''); setMobile(false);
  }, !initialLoad);
  const screenPending = initialLoad;
  useLayoutEffect(() => {
    onPendingChange(screenPending);
    return () => onPendingChange(false);
  }, [screenPending, onPendingChange]);
  const downloads = useExamDownload();
  const uploads = useTemplateQueue();
  const uploading = uploads.active.length > 0;
  const uploadFailed = uploads.tasks.some(task => task.stage === 'failed');
  useEffect(() => {
    if (!uploads.tasks.length || uploading || uploadFailed) return;
    setModal(current => current === 'uploads' ? null : current);
    setMessage(uploads.tasks.length === 1 ? 'Modelo pronto para usar.' : 'Modelos prontos para usar.');
    uploads.dismiss();
  }, [uploads.tasks, uploading, uploadFailed]);
  const approved = data.exams.filter((e) => e.status === 'approved');
  // Congela os dados selecionados para que edições posteriores não mudem o lote de download.
  function startDownload(items: Exam[], format: 'pdf'|'docx', answerKey = false) {
    if (busy || downloads.running.current || generation.busy) return;
    const snapshot = structuredClone(items);
    setError('');
    setModal('downloads');
    void downloads.start(snapshot.length, report =>
      downloadExams(snapshot, format, answerKey, demo ? undefined : fetchExamFile, report, {
        className: data.classes.find(room => room.id === snapshot[0]?.class_id)?.name || 'Turma',
        summary: demo ? undefined : fetchAnswerSummary,
      }));
  }
  // Carrega os dados da conta e só substitui o conjunto após conferir as respostas.
  // Modelos são opcionais para evitar recarregá-los em toda atualização de provas.
  async function load(includeTemplates = false) {
    if (!user) return;
    const tables = ['sala_classes', 'sala_students', 'sala_exams', 'sala_recovery_students'];
    if (includeTemplates) tables.push('sala_templates');
    const [results, preference] = await Promise.all([
      Promise.all(tables.map(table => apiClient.from(table).select('*')
        .order('created_at', { ascending: false }).limit(1000))),
      apiClient.from('sala_teacher_template_defaults').select('template_id')
        .eq('user_id', user.id).maybeSingle(),
    ]);
    const failed = [preference, ...results].find((r) => r.error);
    if (failed) {
      setDbError(cleanError(failed.error));
      return;
    }
    setDbError('');
    setRecoveryMembers((results[3].data as {student_id:string}[]).map(row => row.student_id));
    setTeacherTemplate(preference.data?.template_id ?? null);
    setData(previous => ({
      classes: results[0].data as ClassRoom[],
      students: results[1].data as Student[],
      exams: results[2].data as Exam[],
      templates: includeTemplates ? results[4].data as Template[] : previous.templates,
    }));
    await loadInvitations();
  }
  // Recarrega convites visíveis para a conta; o servidor filtra remetente e destinatário.
  async function loadInvitations() {
    if (!user || demo) return;
    const { data: rows, error } = await apiClient.from('sala_copy_invitations')
      .select('id,owner_id,sender_email,recipient_email,kind,resource_name,student_count,created_at,accepted_at,revoked_at')
      .order('created_at', { ascending: false }).limit(1000);
    if (error) throw error;
    setInvitations(rows as CopyInvitation[]);
  }
  useEffect(() => {
    if (view === 'sharing' && user && !demo) void loadInvitations().catch(error => setError(cleanError(error)));
  }, [view, user?.id, demo]);
  useEffect(() => {
    apiFetch('/api/config')
      .then((r) => r.json() as Promise<{ aiConfigured: boolean }>)
      .then((v) => setAi(v.aiConfigured))
      .catch(() => {});
  }, []);
  const userId = user?.id;
  const generation = useExamBatch(userId, async () => {
    const {data: exams,error} = await apiClient.from('sala_exams').select('*')
      .order('created_at',{ascending:false}).limit(1000);
    if (error) throw error;
    setData(previous => ({...previous,exams:exams as Exam[]}));
  });
  const workInProgress = busy || uploading || downloads.busy || generation.busy || materialsBusy;
  useEffect(() => { onWorkChange(workInProgress); }, [workInProgress, onWorkChange]);
  useEffect(() => () => onWorkChange(false), [onWorkChange]);
  useEffect(() => {
    if (!userId || demo) return;
    let mounted = true;
    load(true)
      .catch((error) => {
        if (mounted) setDbError(cleanError(error));
      })
      .finally(() => {
        if (mounted) setInitialLoad(false);
      });
    return () => {
      mounted = false;
    };
  }, [userId, demo]);
  useEffect(() => {
    if (!message) return;
    const id = setTimeout(() => setMessage(''), 5000);
    return () => clearTimeout(id);
  }, [message]);
  // Troca de seção e limpa o contexto transitório da tela anterior.
  function navigate(next: string) {
    startNavigation(() => {
      setView(next);
      setCurrent(null);
      setSearch('');
      setRecoveryStudent(null);
      setShowArchived(false);
      setMobile(false);
      setModal(null);
    });
  }
  // Inicializa o diálogo e seus avisos sem tratá-lo como página navegável.
  function open(m: Modal) {
    setError('');
    if (m === 'generate' && active?.archived_at) { setError('Reative a turma antes de preparar provas.'); return; }
    if (m === 'student') {
      setGeneratedStudentCode(nextStudentCode(data.students.filter(student => student.class_id === current).map(student => student.code)));
      setStudentCodePending(!demo);
    }
    if (m === 'generate' && downloads.running.current) return;
    if (m === 'generate') {setGenerationChoice(classTemplateChoice);setRecoveryStudent(null);}
    setModal(m);
  }
  // Centraliza estado ocupado e apresentação de falhas das ações assíncronas.
  async function action(fn: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await fn();
    } catch (e) {
      setError(cleanError(e));
    } finally {
      setBusy(false);
    }
  }
  // SETOR 3 — persistência e cadastros.
  // Na demonstração altera apenas memória; com sessão, utiliza a resposta confirmada pelo backend.
  async function persist(
    kind: keyof DataSet,
    table: string,
    value: Record<string, unknown>,
    update = false,
  ) {
    if (demo) {
      setData((d) => ({
        ...d,
        [kind]: update
          ? (d[kind] as { id: string }[]).map((r) =>
              r.id === value.id ? { ...r, ...value } : r,
            )
          : [value, ...d[kind]],
      }));
      return value;
    }
    let query = update
      ? apiClient.from(table).update(Object.fromEntries(Object.entries(value).filter(([key]) => !['id','user_id','created_at'].includes(key)))).eq('id', value.id)
      : apiClient.from(table).insert(value);
    if (kind === 'exams') query = query.timeout(60_000);
    const { data: saved, error } = await query.select().single();
    if (error) throw error;
    if (kind === 'exams') {
      // A resposta já contém a prova validada. Não atrase a revisão recarregando a conta.
      setData(previous => ({ ...previous, exams: update
        ? previous.exams.map(item => item.id === saved.id ? saved as Exam : item)
        : [saved as Exam, ...previous.exams] }));
    } else await load();
    return saved;
  }
  const uid = demo ? 'demo' : user?.id;
  const now = () => new Date().toISOString();
  const teacherTemplateName = teacherTemplate
    ? data.templates.find(t => t.id === teacherTemplate)?.name ?? 'Modelo salvo'
    : 'Modelo Provaai';
  const classTemplateChoice = active?.template_override_id ?? (active?.use_provaai_template ? 'builtin' : 'inherit');
  const generationTemplate = generationChoice === 'inherit' ? teacherTemplate
    : generationChoice === 'builtin' ? null : generationChoice;
  function templateReady(id: string | null | undefined) {
    return !id || (!uploads.active.some(t => t.id === id) &&
      data.templates.some(t => t.id === id && t.processing_status === 'ready'));
  }

  // Atualiza a preferência do professor, usada pelas turmas que herdam o modelo padrão.
  async function setDefaultTemplate(id: string | null) {
    if (!demo) {
      const { error } = await apiClient.from('sala_teacher_template_defaults')
        .upsert({ user_id: uid, template_id: id }, { onConflict: 'user_id' });
      if (error) throw error;
    }
    setTeacherTemplate(id);
    setMessage('Modelo padrão atualizado.');
  }
  function defaultControl(id: string | null, ready = true) {
    if (id === teacherTemplate)
      return <span className="status good"><Check size={14} /> Meu padrão</span>;
    return <button type="button" className="button secondary" disabled={busy || !ready}
      onClick={() => void action(() => setDefaultTemplate(id))}>Definir como padrão</button>;
  }
  // Valida dados e prepara o caminho da capa antes de salvar a turma.
  // A imagem e o recorte precisam permanecer coerentes entre editor e cartão.
  async function saveClass(form: Record<string, FormDataEntryValue>, banner: BannerDraft) {
    await action(async () => {
      const parsed = classSchema.safeParse(form);
      if (!parsed.success)
        throw new Error('Preencha nome, série e matéria da turma.');
      const updating = modal === 'edit-class';
      if (updating && !active) throw new Error('Turma não encontrada.');
      const id = updating ? active!.id : crypto.randomUUID();
      let bannerPath = banner.path;
      let uploadedPath: string | null = null;
      if (banner.file) {
        if (demo) {
          bannerPath = await new Promise<string>((resolve,reject)=>{
            const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=()=>reject(new Error('Não foi possível preparar a foto.'));reader.readAsDataURL(banner.file!);
          });
        } else {
          uploadedPath = `${uid}/${id}/${crypto.randomUUID()}.jpg`;
          const {error}=await apiClient.storage.from('class-banners').upload(uploadedPath,banner.file,{contentType:'image/jpeg',upsert:false});
          if(error)throw new Error('Não foi possível enviar a foto. Tente novamente.');
          bannerPath=uploadedPath;
        }
      }
      const appearance={...parsed.data,banner_path:bannerPath,banner_crop:banner.crop};
      let saved: ClassRoom;
      try {
        if(demo) saved={...(updating?active!:{}),...appearance,id,user_id:uid!,created_at:updating?active!.created_at:now()};
        else {
          const query=updating
            ? apiClient.from('sala_classes').update(appearance).eq('id',id).eq('user_id',uid!)
            : apiClient.from('sala_classes').insert({...appearance,id,user_id:uid});
          const {data:result,error}=await query.select().single();
          if(error)throw error;saved=result as ClassRoom;
        }
      } catch(error) {
        if(uploadedPath)await apiClient.storage.from('class-banners').remove([uploadedPath]);
        throw error;
      }
      setData(previous=>({...previous,classes:updating?previous.classes.map(room=>room.id===id?saved:room):[saved,...previous.classes]}));
      if(!demo&&active?.banner_path&&active.banner_path!==bannerPath&&updating) {
        // Uma falha de limpeza não invalida a turma que já foi salva.
        void apiClient.storage.from('class-banners').remove([active.banner_path]).catch(()=>{});
      }
      navigate('classes');
      setCurrent(id);
      setModal(null);
      setMessage(updating ? 'Configurações da turma salvas.' : 'Turma criada. Agora você pode cadastrar os alunos.');
    });
  }
  // Valida o perfil e trata cadastro ou edição; a geração de código só se aplica ao novo aluno.
  async function saveStudent(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = Object.fromEntries(new FormData(e.currentTarget));
    await action(async () => {
      if (!current) throw new Error('Abra uma turma para cadastrar o aluno.');
      if (active?.archived_at) throw new Error('Reative a turma antes de cadastrar ou editar alunos.');
      if (!editing && (studentCodePending || !generatedStudentCode)) {
        throw new Error('Aguarde a confirmação do código automático.');
      }
      const parsed = studentSchema.safeParse({ ...form, code: editing?.code || generatedStudentCode });
      if (!parsed.success)
        throw new Error('Confira os campos do aluno e o tamanho dos textos.');
      const record = {
          ...(editing ?? {}),
          ...parsed.data,
          id: editing?.id || crypto.randomUUID(),
          class_id: current,
          user_id: uid,
          created_at: editing?.created_at || now(),
      };
      let savedCode = editing?.code;
      if (editing) {
        await persist('students', 'sala_students', record, true);
      } else {
        const saved = await saveWithStudentCode(generatedStudentCode,
          () => readStudentCodes(record.class_id),
          async code => {
            if (demo) return { ...record, code };
            const { data: student, error } = await apiClient.from('sala_students')
              .insert({ ...record, code }).select().single();
            if (error) throw error;
            return student as Student;
          });
        savedCode = saved.code;
        setData(previous => ({ ...previous, students: [saved.student as Student, ...previous.students] }));
      }
      closeModal();
      setMessage(editing ? 'Perfil do aluno salvo.' : `Aluno cadastrado com o código ${savedCode}.`);
    });
  }
  // SETOR 4 — preparação e revisão de provas.
  // Distingue lote com IA de rascunhos manuais e exige alunos e modelo elegíveis.
  // Provas individuais usam o mesmo cadastro do aluno, com purpose específico.
  async function createExams(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    await action(async () => {
      const room = active;
      if (!room)
        throw new Error('Abra uma turma para preparar as provas.');
      const ids = new Set(recoveryStudent ? [recoveryStudent.id] : f.getAll('student').map(String));
      const purpose = recoveryStudent ? 'recovery' : 'regular';
      if (recoveryStudent && !recoveryMembers.includes(recoveryStudent.id)) throw new Error('Adicione o aluno a Provas individuais primeiro.');
      const selected = students.filter((student) => ids.has(student.id));
      if (!selected.length || selected.length !== ids.size)
        throw new Error('Selecione pelo menos um aluno desta turma.');
      const title = String(f.get('title')).trim(),
        subject = String(f.get('subject') ?? '').trim(),
        topics = String(f.get('topics')).trim(),
        count = Number(f.get('count'));
      if (!title || !subject || subject.length > 80 || !topics || count < 1 || count > 30)
        throw new Error('Informe título, matéria, tópicos e de 1 a 30 questões.');
      const objectiveCount = questionMix(
        count,
        Number(f.get('objectiveCount')),
      ).objective;
      const aiMode = f.get('mode') === 'ai';
      if (demo && aiMode)
        throw new Error(
          'A demonstração não envia dados à IA. Use uma conta para gerar provas reais.',
        );
      if (aiMode && !ai)
        throw new Error('A IA ainda não está configurada no servidor.');
      const choice = String(f.get('template_choice'));
      const templateId = choice === 'inherit' ? teacherTemplate : choice === 'builtin' ? null : choice;
      if (!templateReady(templateId))
        throw new Error('Escolha um modelo com leitura concluída antes de preparar as provas.');
      if (generation.busy) throw new Error('Aguarde o lote de provas em andamento.');
      if (downloads.running.current) throw new Error('Aguarde o download terminar antes de gerar outras provas.');
      if (aiMode) {
        await generation.start({classId:room.id,students:[...ids],title,subject,topics,count,objectiveCount,choice,expectedTemplateId:templateId,purpose});
        if (!recoveryStudent) setData(d => ({...d,classes:d.classes.map(c => c.id===room.id ? {...c,
          template_override_id:choice==='inherit'||choice==='builtin'?null:choice,
          use_provaai_template:choice==='builtin'} : c)}));
        setModal(null);
        return;
      }
      if (!recoveryStudent && choice !== classTemplateChoice) {
        const preference = {
          template_override_id: choice === 'inherit' || choice === 'builtin' ? null : choice,
          use_provaai_template: choice === 'builtin',
        };
        if (!demo) {
          const { error } = await apiClient.from('sala_classes').update(preference)
            .eq('id', room.id).eq('user_id', uid).select('id').single();
          if (error) throw error;
        }
        setData(d => ({ ...d, classes: d.classes.map(c => c.id === room.id ? { ...c, ...preference } : c) }));
      }
      for (let i = 0; i < selected.length; i++) {
        const s = selected[i];
        setProgress(`Preparando ${i + 1} de ${selected.length}: ${s.name}`);
        const item: Exam = {
          id: crypto.randomUUID(),
          user_id: uid!,
          class_id: room.id,
          student_id: s.id,
          purpose,
          title,
          subject,
          topics,
          question_count: count,
          template_id: templateId,
          status: 'draft',
          content: {
            objectiveCount,
            instructions:
              'Leia as questões com atenção. Apresente o desenvolvimento das respostas.',
            questions: [],
          },
          profile_snapshot: {
            name: s.name,
            code: s.code,
            difficulties: s.difficulties,
            criteria: s.criteria,
            level: s.level,
          },
          created_at: now(),
          updated_at: now(),
        };
        await persist('exams', 'sala_exams', item);
      }
      if (!demo) await load();
      setProgress('');
      setModal(null);
      if (!recoveryStudent) {setView('exams');setSearch('');}
      else setView('recovery');
      setMessage('Provas criadas. Revise o conteúdo antes de aprovar.');
    });
    setProgress('');
  }
  // Salva primeiro o conteúdo como rascunho e só depois solicita aprovação explícita.
  // Assim, alterações na questão não carregam automaticamente uma aprovação anterior.
  async function saveExam(approve = false) {
    if (!exam || busy) return;
    try { await action(async () => {
      setMessage('');
      const parsed = examContentSchema.safeParse(exam.content);
      if (!parsed.success)
        throw new Error(
          'Confira as questões: enunciado, objetivo, resposta e quatro alternativas nas objetivas são obrigatórios.',
        );
      if (
        duplicateQuestions(
          parsed.data,
          data.exams
            .filter(
              (e) =>
                e.id !== exam.id &&
                e.class_id === exam.class_id &&
                e.title === exam.title,
            )
            .map((e) => e.content),
        )
      )
        throw new Error(
          'Há uma questão idêntica nesta avaliação. Edite-a antes de continuar.',
        );
      setReviewStage('Salvando a revisão…');
      const saved = (await persist(
        'exams',
        'sala_exams',
        { ...exam, content: parsed.data, status: 'draft', updated_at: now() },
        true,
      )) as Exam;
      setExam(saved);
      if (approve) {
        setReviewStage('Confirmando a aprovação…');
        const approved = await approveSavedExam(saved, approval => persist(
          'exams', 'sala_exams', demo ? { ...saved, ...approval } : approval, true,
        ) as Promise<Exam>);
        setExam(approved);
        setModal('exam-ready');
      }
      setMessage(
        approve
          ? 'Prova aprovada! Escolha PDF ou DOCX para baixar.'
          : 'Rascunho salvo.',
      );
    }); } finally { setReviewStage(''); }
  }
  // SETOR 5 — modelos, envio e leitura.
  // Incorpora a versão confirmada de um modelo sem duplicá-lo na coleção.
  function mergeTemplate(template: Template) {
    setData(previous => ({
      ...previous,
      templates: previous.templates.some(t => t.id === template.id)
        ? previous.templates.map(t => t.id === template.id ? template : t)
        : [template, ...previous.templates],
    }));
  }
  // Confere a sessão e aguarda a confirmação de leitura do modelo pelo servidor.
  async function processTemplate(id: string, signal: AbortSignal) {
    const {
      data: { session },
    } = await apiClient.auth.getSession();
    signal.throwIfAborted();
    if (!session || session.user.id !== uid) throw new Error('Entre novamente para ler o arquivo.');
    const r = await apiFetch('/api/template/process', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ templateId: id }),
      signal,
    });
    const result = (await r.json()) as { template?: Template; error?: { message: string } };
    if (!r.ok || result.template?.id !== id || result.template.processing_status !== 'ready')
      throw new Error(result.error?.message || 'Falha ao ler o modelo.');
    mergeTemplate(result.template);
  }
  // Mantém o arquivo salvo quando a leitura falha, permitindo tentar novamente sem reenviar.
  async function readSavedTemplate(id: string, signal: AbortSignal) {
    try {
      await processTemplate(id, signal);
    } catch (err) {
      signal.throwIfAborted();
      const reason = cleanError(err);
      setData(d => ({ ...d, templates: d.templates.map(t => t.id === id
        ? { ...t, processing_status: 'error', processing_error: reason } : t) }));
      throw new Error(`Arquivo salvo. ${reason} Use “Ler arquivo novamente” em Modelos.`);
    }
  }
  // Cria um trabalho independente por arquivo com etapas de envio e leitura.
  function uploadTemplate(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const names = f.getAll('template_name').map(value => String(value).trim());
    if (!templateFiles.length || templateFiles.some((_, index) => !names[index])) {
      setError('Selecione um arquivo e informe um nome para cada modelo.');
      return;
    }
    uploads.enqueue(templateFiles.map((file, index) => {
      const id = crypto.randomUUID();
      const name = names[index];
      return { id, name, run: async (report, signal) => {
        report('uploading');
        await validateTemplateFile(file);
        signal.throwIfAborted();
        await storeTemplateFile(id, file, name, signal);
        if (!demo) {
          report('reading');
          await readSavedTemplate(id, signal);
        }
      }};
    }));
    setTemplateFiles([]);
    open('uploads');
  }
  // Dá retorno antecipado sobre formato e tamanho; o backend repete a conferência do arquivo.
  async function validateTemplateFile(file: File) {
    if (!file?.size || file.size > 20 * 1024 * 1024)
      throw new Error('Escolha um arquivo de até 20 MB.');
    const ext = file.name.split('.').pop()?.toLowerCase();
    if (!['pdf', 'doc', 'docx'].includes(ext || ''))
      throw new Error('Use PDF, DOC ou DOCX.');
    const bytes = new Uint8Array(await file.slice(0, 8).arrayBuffer());
    const valid =
      ext === 'pdf'
        ? new TextDecoder().decode(bytes).startsWith('%PDF-')
        : ext === 'docx'
          ? bytes[0] === 80 && bytes[1] === 75
          : bytes[0] === 208 && bytes[1] === 207;
    if (!valid)
      throw new Error(
        'O conteúdo do arquivo não corresponde ao formato informado.',
      );
  }
  // Envia o arquivo antes dos metadados e tenta remover o arquivo se o cadastro falhar.
  async function storeTemplateFile(id: string, file: File, name: string, signal: AbortSignal) {
    const ext = file.name.split('.').pop()!.toLowerCase();
    const path = `${uid}/${id}.${ext}`;
    if (!demo) {
      const { error } = await apiClient.storage
        .from('sala-templates')
        .upload(path, file, {
          contentType:
            ext === 'pdf'
              ? 'application/pdf'
              : ext === 'doc'
                ? 'application/msword'
                : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        });
      if (error) throw error;
    }
    try {
      signal.throwIfAborted();
      const template: Template = {
        id,
        user_id: uid!,
        name,
        filename: file.name,
        path,
        reference_text: templateText,
        processing_status: demo ? 'ready' : 'pending',
        created_at: now(),
      };
      if (!demo) {
        const { error } = await apiClient.from('sala_templates').insert(template);
        if (error) throw error;
      }
      mergeTemplate(template);
    } catch (e) {
      if (!demo) await apiClient.storage.from('sala-templates').remove([path]);
      throw e;
    }
  }
  // Evita encerrar a tela durante um download e diferencia saída da demonstração de logout real.
  async function signout() {
    if (downloads.running.current) { setModal('downloads'); return; }
    if (busy) return;
    if (demo) {
      leaveDemo();
      return;
    }
    await action(async () => {
      const { error } = await apiClient.auth.signOut({ scope: 'local' });
      if (error) throw error;
    });
  }
  // Seleciona o contexto da preparação sem navegar para outra página só para abrir o formulário.
  function prepareForClass(room: ClassRoom, student: Student | null = null) {
    if (room.archived_at) { setError('Reative a turma antes de preparar provas.'); return; }
    if (downloads.running.current) return;
    setCurrent(room.id);
    setRecoveryStudent(student);
    setGenerationChoice(room.template_override_id ?? (room.use_provaai_template ? 'builtin' : 'inherit'));
    setError('');
    setModal('generate');
  }
  // Clona a prova para que digitar no editor não altere a lista antes do salvamento.
  function reviewExam(item: Exam) {setExam(structuredClone(item));open(item.status === 'approved' ? 'exam-ready' : 'exam');}
  // SETOR 6 — ciclo dos alunos e compartilhamentos.
  // Inclui o aluno no acompanhamento individual sem removê-lo da turma de origem.
  async function addRecovery(student: Student, goToPage = false) {
    await action(async () => {
      if (data.classes.find(room => room.id === student.class_id)?.archived_at) throw new Error('Reative a turma antes de adicionar o aluno a Provas individuais.');
      if (student.archived_at) throw new Error('Restaure o aluno na turma antes de adicioná-lo.');
      if (!demo) {
        const {error} = await apiClient.from('sala_recovery_students').upsert(
          {user_id:uid,student_id:student.id},{onConflict:'user_id,student_id',ignoreDuplicates:true});
        if (error) throw error;
      }
      setRecoveryMembers(ids => ids.includes(student.id) ? ids : [...ids,student.id]);
      if (goToPage) navigate('recovery');
      setMessage(student.name + ' adicionado a Provas individuais. O vínculo com a turma foi mantido.');
    });
  }
  // Arquiva ou restaura sem apagar provas e histórico do aluno.
  async function archiveStudent(student: Student, restore = false) {
    if (data.classes.find(room => room.id === student.class_id)?.archived_at) {
      setError('Reative a turma antes de retirar ou restaurar alunos.'); return;
    }
    if (!restore && !window.confirm(`Retirar ${student.name} da turma? As provas e o histórico serão preservados. Você poderá restaurar o aluno depois.`)) return;
    await action(async () => {
      const archived_at = restore ? null : now();
      if (!demo) {
        const {error} = await apiClient.from('sala_students').update({archived_at}).eq('id',student.id).eq('user_id',uid).select('id').single();
        if (error) throw error;
      }
      setData(previous => ({...previous,students:previous.students.map(item => item.id === student.id ? {...item,archived_at} : item)}));
      setMessage(restore ? 'Aluno restaurado na turma.' : 'Aluno retirado. O histórico foi preservado.');
    });
  }
  // Valida a turma de destino e incorpora o registro retornado após reativação ou transferência.
  async function reactivateStudent(student: Student, classId: string) {
    if (busy || generation.busy || downloads.running.current) throw new Error('Aguarde a operação em andamento terminar.');
    const currentStudent = data.students.find(item => item.id === student.id);
    const room = data.classes.find(item => item.id === classId);
    if (!currentStudent?.archived_at) throw new Error('Este aluno já está ativo. Atualize a lista.');
    if (!room || room.archived_at) throw new Error('Escolha uma turma ativa da sua conta.');
    setBusy(true);
    try {
      let restored: Student;
      if (demo) {
        restored = {...currentStudent,class_id:classId,archived_at:null,
          code:classId === currentStudent.class_id ? currentStudent.code
            : nextStudentCode(data.students.filter(item => item.class_id === classId).map(item => item.code))};
      } else {
        const {data: saved,error} = await apiClient.rpc('sala_reactivate_student',{p_student:student.id,p_class:classId});
        if (error) throw new Error(cleanError(error));
        restored = saved as Student;
        if (!restored?.id) throw new Error('Não foi possível confirmar a reativação. Atualize a lista.');
      }
      setData(previous => ({...previous,students:previous.students.map(item => item.id === restored.id ? restored : item)}));
      setRecoveryMembers(ids => ids.includes(restored.id) ? ids : [...ids,restored.id]);
      setMessage(`${restored.name} reativado em ${room.name}. Código: ${restored.code}.`);
    } finally {setBusy(false);}
  }
  const pendingExamIds = generation.batch?.exam_ids.slice(generation.batch.completed) ?? [];
  function share(kind: 'class' | 'student', resource: ClassRoom | Student) {
    setShareTarget({ kind, id: resource.id, name: resource.name });
    open('share');
  }
  // Envia um convite com identificador estável; o backend captura os dados a serem copiados.
  async function sendCopy(id: string, email: string) {
    await action(async () => {
      if (!shareTarget || demo) throw new Error('Entre na sua conta para compartilhar.');
      const { error } = await apiClient.rpc('sala_send_copy', { p_id: id, p_kind: shareTarget.kind, p_resource: shareTarget.id, p_email: email });
      if (error) throw error;
      await loadInvitations();
      setModal(null);
      setMessage('Cópia disponível para o professor receber em Compartilhamentos.');
    });
  }
  // Solicita o aceite e recarrega os registros criados para a conta destinatária.
  async function acceptCopy(invitation: CopyInvitation, classId: string) {
    await action(async () => {
      const { data: destination, error } = await apiClient.rpc('sala_accept_copy', { p_invitation: invitation.id, p_class: classId || null });
      if (error) throw error;
      await load(); navigate('classes'); setCurrent(destination as string);
      setMessage('Cópia recebida. Você pode editá-la sem alterar a original.');
    });
  }
  // Revoga o convite elegível e atualiza a listagem de compartilhamentos.
  async function cancelCopy(invitation: CopyInvitation) {
    await action(async () => {
      const { error } = await apiClient.rpc('sala_cancel_copy', { p_invitation: invitation.id });
      if (error) throw error;
      await loadInvitations(); setMessage('Convite cancelado.');
    });
  }
  // Alterna arquivamento e reativação respeitando o prazo de retenção da turma.
  async function changeClassStatus(room: ClassRoom) {
    await action(async () => {
      if (classExpired(room)) throw new Error('O prazo de um ano para reativação terminou.');
      const archived_at = room.archived_at ? null : now();
      let saved: ClassRoom = { ...room, archived_at, deletion_due_at: archived_at ? deletionDate(archived_at) : null };
      if (!demo) {
        const result = await apiClient.rpc('sala_set_class_active', { p_class: room.id, p_active: Boolean(room.archived_at) });
        if (result.error) throw result.error;
        saved = result.data as ClassRoom;
      }
      setData(previous => ({ ...previous, classes: previous.classes.map(item => item.id === room.id ? saved : item) }));
      setMessage(archived_at ? 'Turma inativada. Você poderá reativá-la em até um ano.' : 'Turma reativada.');
    });
  }
  function requestDeleteExam(target: Exam) {
    requestDeleteExams([target]);
  }

  function requestDeleteExams(targets: Exam[]) {
    if (!targets.length || busy || generation.busy || downloads.running.current) return;
    setExamDeletionConfirmation('');
    setExamsToDelete([...targets]);
    open('delete-exam');
  }

  async function deleteExam() {
    if (!examsToDelete.length || !['Excluir', 'excluir'].includes(examDeletionConfirmation.trim())) return;
    const ids = new Set(examsToDelete.map(item => item.id));
    await action(async () => {
      if (generation.busy || downloads.running.current) throw new Error('Aguarde a geração ou o download terminar antes de excluir.');
      if (!demo) {
        const result = ids.size === 1
          ? await apiClient.rpc('sala_delete_exam', {p_exam: examsToDelete[0].id, p_confirmation: examDeletionConfirmation.trim()})
          : await apiClient.rpc('sala_delete_exams', {p_exams: [...ids], p_confirmation: examDeletionConfirmation.trim()});
        if (result.error) throw result.error;
      }
      setData(previous => ({...previous, exams: previous.exams.filter(item => !ids.has(item.id))}));
      closeModal();
      setExamsToDelete([]);
      setMessage(ids.size === 1 ? 'Prova excluída. O aluno e as demais provas foram mantidos.' : `${ids.size} provas excluídas. Os alunos e as demais provas foram mantidos.`);
    });
  }

  // Exige justificativa para a exclusão definitiva e remove o contexto da turma após confirmação.
  async function deleteClass(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    await action(async () => {
      if (!active || String(form.get('confirmation')).trim() !== active.name) throw new Error('Digite o nome da turma para confirmar.');
      const reason = String(form.get('reason') ?? '').trim();
      if (reason.length < 5 || reason.length > 1000) throw new Error('Descreva o motivo da exclusão (5 a 1000 caracteres).');
      if (!demo) {
        const { error } = await apiClient.rpc('sala_delete_class', { p_class: active.id, p_reason: reason });
        if (error) throw error;
        await load();
      } else {
        const ids = new Set(data.students.filter(student => student.class_id === active.id).map(student => student.id));
        setData(previous => ({ ...previous, classes: previous.classes.filter(room => room.id !== active.id),
          students: previous.students.filter(student => !ids.has(student.id)),
          exams: previous.exams.filter(exam => exam.class_id !== active.id && !ids.has(exam.student_id)) }));
        setRecoveryMembers(previous => previous.filter(id => !ids.has(id)));
      }
      navigate('classes'); setMessage('Turma excluída.');
    });
  }
  return (
    <div className="app-shell">
      {mobile && <button className="sidebar-backdrop" aria-label="Fechar navegação" tabIndex={-1} onClick={() => setMobile(false)} />}
      <aside id="teacher-sidebar" role={mobile ? 'dialog' : undefined} aria-modal={mobile || undefined} aria-label="Menu principal" className={`sidebar ${mobile ? 'is-open' : ''}`}>
        <button className="sidebar-close" onClick={() => setMobile(false)} aria-label="Fechar menu principal"><X size={18} /> Fechar</button>
        <button
          type="button"
          className="brand brand-button"
          onClick={() => navigate('classes')}
          aria-label="Provaai, minhas turmas"
        >
          <img src="/bloub/bloub-symbol.svg" alt="" width="40" height="40" />
          Provaai<span className="brand-dot">.</span>
        </button>
        <button type="button" className={`workspace workspace-dashboard-link${view === 'dashboard' ? ' is-active' : ''}`}
          aria-label="Área do professor" aria-current={view === 'dashboard' ? 'page' : undefined} onClick={() => navigate('dashboard')}>
          <span className="workspace-avatar">
            <GraduationCap size={19} />
          </span>
          <div>
            <strong>Meu espaço</strong>
            <small>Área do professor</small>
          </div>
        </button>
        <nav aria-label="Menu lateral" className="sidebar-groups">
          {[{ name: 'Organização', ids: ['classes', 'students'] }, { name: 'Avaliações', ids: ['exams', 'recovery', 'templates'] }, { name: 'Colaboração', ids: ['sharing'] }].map(group => (
            <div className="sidebar-group" key={group.name}>
              <span className="nav-caption">{group.name}</span>
              {sections.filter(section => group.ids.includes(section.id)).map(n => <button key={n.id}
                className={view === n.id ? 'active' : ''} aria-current={view === n.id ? 'page' : undefined} onClick={() => navigate(n.id)}>
                <n.icon size={19} />{n.name}
                {n.id === 'exams' && data.exams.some(item => item.purpose !== 'recovery') && <span className="nav-count">{data.exams.filter(item => item.purpose !== 'recovery').length}</span>}
              </button>)}
            </div>
          ))}
        </nav>
        <nav className="bottom-nav">
          <button
            className={view === 'about' ? 'active' : ''}
            onClick={() => navigate('about')}
          >
            <BookOpen size={19} />
            Sobre
          </button>
        </nav>
        <button
          type="button"
          className="profile"
          disabled={busy}
          onClick={() => void signout()}
          aria-label="Sair da conta"
          title="Sair da conta"
        >
          <span className="avatar">
            {demo ? 'PR' : initials(user?.email || 'Professor')}
          </span>
          <span>
            <strong>
              {demo ? 'Professor visitante' : user?.email?.split('@')[0]}
            </strong>
            <small>{demo ? 'Modo demonstração' : 'Conta do professor'}</small>
          </span>
          <LogOut size={17} aria-hidden="true" />
        </button>
      </aside>
      <div className="app-body" inert={mobile}>
        <WorkspaceHeader menuOpen={mobile}
          onMenu={() => setMobile(value => !value)} />
        <main className="main-content" data-view={view} key={view === 'classes' ? view + String(current) : view}>
          {(downloads.busy || downloads.notice || downloads.error) && <div className="generation-notice download-notice" role="status">
            <BloubMood mood={downloads.error ? 'frustrado' : downloads.busy ? 'sonolento' : 'feliz'} />
            <div><strong>{downloads.busy ? 'Preparando seu download em segundo plano…' : downloads.error || downloads.notice}</strong>
              {downloads.status && <ProgressMeter name="Progresso do download" percent={downloads.status.percent} label={downloads.status.label} />}</div>
            {downloads.busy ? <button className="text-button" onClick={() => setModal('downloads')}>Acompanhar</button>
              : <button className="icon-button" aria-label="Fechar aviso de download" onClick={downloads.dismiss}><X size={16}/></button>}
          </div>}
          {(generation.busy || generation.notice) && <div className="generation-notice" role="status">
            <BloubMood mood={generation.busy ? 'curioso' : generation.batch?.failed ? 'frustrado' : 'feliz'} />
            <div><strong>{generation.busy ? 'Gerando provas com IA em segundo plano…' : generation.notice}</strong>
              {(generation.busy || !generation.batch?.failed) &&
                <ProgressMeter name="Progresso da geração de provas" {...generation.progress} />}
              {generation.busy && <p>Você pode continuar usando a Provaai.</p>}
              {generation.busy && Boolean(generation.batch?.failed) && <p>Provas com falha neste lote: {generation.batch?.failed}.</p>}
            </div>
            {!generation.busy && <>
              <button className="text-button" onClick={()=>{generation.dismiss();navigate('exams');}}>Ver provas</button>
              <button className="icon-button" aria-label="Fechar aviso de geração" onClick={generation.dismiss}><X size={16}/></button>
            </>}
          </div>}
          {generation.syncError && <p role="status">{generation.syncError}</p>}
          {uploads.tasks.length > 0 && (uploading || uploadFailed) && (
            <button type="button" className="upload-notice" onClick={() => open('uploads')}>
              {uploading ? <Loader2 size={17} className="spin" /> : <AlertCircle size={17} />}
              <span>{uploading ? 'Anexando modelos em segundo plano' : 'Verificar modelos com falha'}</span>
              <ArrowRight size={16} />
            </button>
          )}
          {dbError && (
            <div className="notice">
              <AlertCircle size={19} />
              <span>{dbError}</span>
            </div>
          )}
          {error && !modal && (
            <div className="error" role="alert">
              {error}
              <button onClick={() => setError('')} aria-label="Fechar aviso">
                <X size={16} />
              </button>
            </div>
          )}
          {view === 'dashboard' && <TeacherDashboard demo={demo} name={demo ? 'professor' : user?.email?.split('@')[0] || 'professor'} onNavigate={navigate} exams={data.exams} onReview={reviewExam} />}
          {view === 'classes' && !active && (
            <>
              <div className="page-heading">
                <div>
                  <span className="eyebrow">SEU DIA COMEÇA AQUI</span>
                  <h1>
                    Minhas turmas<span>.</span>
                  </h1>
                  <p>
                    Cada turma tem uma história. Cada aluno, seu próprio ritmo.
                  </p>
                </div>
                <button
                  className="button primary"
                  onClick={() => open('class')}
                >
                  <Plus size={18} />
                  Nova turma
                </button>
              </div>
              <div className="classes-overview">
              <section className="welcome-banner">
                <div>
                  <span className="tag">MAIS TEMPO PARA ENSINAR</span>
                  <h2>
                    Uma avaliação que faz sentido
                    <br />
                    para <em>cada aluno.</em>
                  </h2>
                  <p>
                    Crie uma turma e cadastre os alunos. Depois, abra a turma
                    para preparar as provas individuais.
                  </p>
                  <button
                    className="text-button"
                    onClick={() => open('class')}
                  >
                    {data.classes.length
                      ? 'Criar nova turma'
                      : 'Criar primeira turma'}{' '}
                    <ArrowRight size={17} />
                  </button>
                </div>
                <div className="banner-art" aria-hidden="true">
                  <div className="banner-circle" />
                  <BloubMood mood="feliz" />
                  <span className="banner-star">✦</span>
                </div>
              </section>
              <div className="stats">
                <div>
                  <span className="stat-icon sage">
                    <LayoutGrid size={20} />
                  </span>
                  <strong>
                    {data.classes.length}
                    <small>Turmas criadas</small>
                  </strong>
                </div>
                <div>
                  <span className="stat-icon peach">
                    <Users size={20} />
                  </span>
                  <strong>
                    {data.students.filter(s => !s.archived_at).length}
                    <small>Alunos cadastrados</small>
                  </strong>
                </div>
                <div>
                  <span className="stat-icon blue">
                    <SlidersHorizontal size={20} />
                  </span>
                  <strong>
                    {totalProfiles}
                    <small>Perfis personalizados</small>
                  </strong>
                </div>
                <div>
                  <span className="stat-icon lilac">
                    <FileText size={20} />
                  </span>
                  <strong>
                    {data.exams.length}
                    <small>Provas preparadas</small>
                  </strong>
                </div>
              </div>
              </div>
              <div className="section-heading class-list-toolbar">
                <h2 ref={classListHeading} tabIndex={-1}>
                  Suas turmas <span>{data.classes.length}</span>
                </h2>
                <div className="class-list-filters">
                {/* Opções sempre visíveis; radios nativos mantêm navegação por setas e seleção única. */}
                <fieldset className="class-status-filter" aria-label="Status das turmas">
                  {([{ value: 'active', label: 'Ativas' }, { value: 'inactive', label: 'Inativas' }, { value: 'all', label: 'Todas' }] as const).map(option => (
                    <label className="class-status-choice" key={option.value}>
                      <input type="radio" name="class-status" value={option.value} checked={classStatus === option.value}
                        onChange={() => setClassStatus(option.value)} />
                      <span>{option.label}</span>
                    </label>
                  ))}
                </fieldset>
                <div className="search">
                  <Search size={17} />
                  <input
                    aria-label="Buscar turma"
                    placeholder="Buscar turma ou matéria…"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </div>
              </div>
              </div>
              <div className="class-grid">
                {data.classes
                  .filter(c => classStatus === 'all' || Boolean(c.archived_at) === (classStatus === 'inactive'))
                  .filter((c) =>
                    `${c.name} ${c.subject}`
                      .toLowerCase()
                      .includes(search.toLowerCase()),
                  )
                  .map((c) => {
                    const list = data.students.filter(
                        (s) => s.class_id === c.id && !s.archived_at,
                      ),
                      n = list.filter(
                        (s) => s.criteria || s.difficulties,
                      ).length;
                    return (
                      <article key={c.id} className="class-card" style={{borderColor:classColor(c.color)}}>
                      <button type="button" className="class-card-open" aria-label={`Abrir turma ${c.name}`}
                        onClick={() =>
                          startNavigation(() => {
                            setCurrent(c.id);
                            setSearch('');
                          })
                        }
                      >
                        <ClassCover room={c}/>
                        <div className="class-content">
                          <span className="class-subject">{c.subject}</span>
                          <h3>{c.name}</h3>
                          <span className={`status ${c.archived_at ? 'pending' : 'good'}`}>{c.archived_at ? 'Inativa' : 'Ativa'}</span>
                          <div className="class-count">
                            <Users size={15} />
                            {list.length}{' '}
                            {list.length === 1 ? 'aluno' : 'alunos'}
                            <span>•</span>
                            {c.grade}
                          </div>
                          <div className="profile-progress">
                            <span
                              style={{
                                width: `${list.length ? (n / list.length) * 100 : 0}%`,
                              }}
                            />
                          </div>
                          <p>
                            {n} de {list.length} perfis personalizados
                          </p>
                          <div className="class-footer">
                            <div className="avatar-stack">
                              {list.slice(0, 3).map((s) => (
                                <span key={s.id}>{initials(s.name)}</span>
                              ))}
                              {!list.length && <span>+</span>}
                            </div>
                            <span>
                              Ver turma <ArrowUpRight size={16} />
                            </span>
                          </div>
                        </div>
                      </button>
                      <button type="button" className="class-card-edit" title="Editar turma" aria-label={`Editar turma ${c.name}`}
                        disabled={busy} onClick={()=>{setCurrent(c.id);setError('');setModal('edit-class');}}><Pencil size={19}/></button>
                      <div className="class-card-actions">
                        <button type="button" className="button secondary small-button" aria-label={`Importar alunos para ${c.name}`}
                          disabled={busy || generation.busy || Boolean(c.archived_at)}
                          title={c.archived_at ? 'Reative a turma para importar alunos' : undefined}
                          onClick={() => { setCurrent(c.id); setError(''); setModal('import-students'); }}>
                          <Upload size={16} />Importar alunos
                        </button>
                      </div>
                      </article>
                    );
                  })}
                <button
                  className="new-class-card"
                  onClick={() => open('class')}
                >
                  <span>
                    <Plus size={24} />
                  </span>
                  <strong>Uma nova turma</strong>
                  <p>
                    Abra espaço para
                    <br />
                    novas possibilidades.
                  </p>
                </button>
              </div>
              <div className="bottom-tip">
                <Leaf size={18} />
                <span>
                  Um bom começo: registre as dificuldades de cada aluno antes de
                  gerar a primeira prova.
                </span>
              </div>
            </>
          )}
          {view === 'classes' && active && (
            <>
              <div className="class-page-cover"><ClassCover room={active}/></div>
              <button
                className="back-link"
                onClick={() => startNavigation(() => setCurrent(null))}
              >
                <ArrowLeft size={16} />
                Todas as turmas
              </button>
              <div className="page-heading class-page-heading">
                <div>
                  <span className="eyebrow"><ClassIcon icon={active.icon} size={20} /> {active.subject}{active.period ? ` · ${active.period}` : ''}</span>
                  <h1>
                    {active.name}
                    <span>.</span>
                  </h1>
                  <p>
                    Conheça os caminhos e prepare o próximo passo de cada aluno.
                  </p>
                </div>
                <div className="actions">
                  <button className="button secondary" disabled={busy} onClick={() => open('edit-class')}><Pencil size={17} />Editar turma</button>
                  <button className="button secondary" disabled={busy} onClick={() => share('class', active)}>Compartilhar cópia</button>
                  <button className="button secondary" disabled={busy || generation.busy || Boolean(active.archived_at)}
                    onClick={() => open('import-students')}><Upload size={17} />Importar alunos</button>
                  <button
                    className="button secondary"
                    disabled={Boolean(active.archived_at) || busy}
                    onClick={() => {
                      setEditing(null);
                      open('student');
                    }}
                  >
                    <Plus size={17} />
                    Adicionar aluno
                  </button>
                  <button
                    className="button primary"
                    disabled={Boolean(active.archived_at) || !students.length || generation.busy || downloads.busy || materialsBusy}
                    title={
                      !students.length
                        ? 'Adicione um aluno à turma primeiro'
                        : undefined
                    }
                    onClick={() => open('generate')}
                  >
                    <Sparkles size={17} />
                    Preparar provas
                  </button>
                </div>
              </div>
              {active.archived_at && <div className="class-archive-notice" role="status">
                <strong>Turma inativa</strong><p>Você pode reativá-la até {new Date(active.deletion_due_at!).toLocaleDateString('pt-BR')}. Após esse prazo, a turma, seus alunos vinculados e suas provas serão excluídos automaticamente.</p>
                <button className="button secondary" disabled={busy || generation.busy || classExpired(active)} onClick={() => void changeClassStatus(active)}>Reativar turma</button>
              </div>}
              <div className="class-summary">
                <span>
                  <Users size={18} />
                  <strong>{students.length}</strong> alunos
                </span>
                <span>
                  <SlidersHorizontal size={18} />
                  <strong>
                    {
                      students.filter((s) => s.criteria || s.difficulties)
                        .length
                    }
                  </strong>{' '}
                  perfis personalizados
                </span>
                <span>
                  <FileText size={18} />
                  <strong>
                    {data.exams.filter((e) => e.class_id === current).length}
                  </strong>{' '}
                  provas
                </span>
              </div>
              <ClassMaterials key={active.id} room={active} demo={demo} busy={busy || generation.busy} onBusy={setMaterialsBusy} />
              <div className="section-heading">
                <h2>Alunos da turma</h2>
                <button className="button secondary small-button" onClick={() => setShowArchived(value => !value)}>
                  {showArchived ? 'Ver alunos ativos' : `Alunos retirados (${data.students.filter(s => s.class_id === current && s.archived_at).length})`}
                </button>
                <div className="search">
                  <Search size={17} />
                  <input
                    placeholder="Buscar aluno…"
                    aria-label="Buscar aluno"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </div>
              </div>
              {active.archived_at && <p className="helper-note">Reative a turma para editar alunos ou adicioná-los a Provas individuais. O histórico e o compartilhamento continuam disponíveis.</p>}
              {!students.length && !showArchived && !search.trim() ? (
                <Empty
                  title="Vamos conhecer sua turma?"
                  text="Cadastre o primeiro aluno e registre o que ele precisa praticar."
                  action={
                    <button
                      className="button primary"
                      disabled={Boolean(active.archived_at)}
                      onClick={() => {
                        setEditing(null);
                        open('student');
                      }}
                    >
                      Adicionar aluno
                    </button>
                  }
                />
              ) : !visibleStudents.length ? (
                <div role="status"><Empty title={search.trim() ? 'Nenhum aluno encontrado' : 'Nenhum aluno retirado'}
                  text={search.trim() ? 'Tente outro nome ou limpe a busca para ver os alunos deste filtro.' : 'Os alunos retirados desta turma aparecerão aqui. Use “Ver alunos ativos” para voltar à lista.'} /></div>
              ) : (
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Aluno</th>
                        <th>Dificuldades e objetivos</th>
                        <th>Nível</th>
                        <th>Perfil</th>
                        <th />
                      </tr>
                    </thead>
                    <tbody>
                      {visibleStudents.map((s) => (
                          <tr key={s.id}>
                            <td>
                              <div className="student-name">
                                <span className="avatar pastel">
                                  {initials(s.name)}
                                </span>
                                <span>
                                  <strong>{s.name}</strong>
                                  <small>{s.code}</small>
                                </span>
                              </div>
                            </td>
                            <td className="difficulty">
                              {s.difficulties || 'Ainda não informado'}
                            </td>
                            <td>
                              <StudentLevelBadge level={s.level}/>
                            </td>
                            <td>
                              <span
                                className={`status ${s.difficulties || s.criteria ? 'good' : 'pending'}`}
                              >
                                {s.difficulties || s.criteria
                                  ? 'Personalizado'
                                  : 'A completar'}
                              </span>
                            </td>
                            <td>
                              <button
                                className="icon-button"
                                disabled={busy || Boolean(s.archived_at) || Boolean(active.archived_at)}
                                aria-label={`Editar ${s.name}`}
                                onClick={() => {
                                  setEditing(s);
                                  open('student');
                                }}
                              >
                                <Pencil size={17} />
                              </button>
                              {!s.archived_at && <button className="button secondary small-button" disabled={busy || Boolean(active.archived_at) || recoveryMembers.includes(s.id)}
                                onClick={() => void addRecovery(s,true)} aria-label={`Adicionar ${s.name} a Provas individuais`}>
                                {recoveryMembers.includes(s.id) ? 'Em Provas individuais' : 'Prova individual'}
                              </button>}
                              <button className="button secondary small-button" disabled={busy} onClick={() => share('student', s)}>Compartilhar cópia</button>
                              <button className="button secondary small-button" disabled={busy || generation.busy || Boolean(active.archived_at)}
                                onClick={() => void archiveStudent(s,Boolean(s.archived_at))} aria-label={`${s.archived_at ? 'Restaurar' : 'Retirar'} ${s.name} ${s.archived_at ? 'na' : 'da'} turma`}>
                                {s.archived_at ? 'Restaurar' : 'Retirar'}
                              </button>
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}
          {view === 'students' && <StudentsWorkspace students={data.students} classes={data.classes} exams={data.exams}
            demo={demo} onImported={students => setData(previous => ({ ...previous, students: [...students, ...previous.students] }))}
            busy={busy || generation.busy} onEdit={student => { setEditing(student); setCurrent(student.class_id); open('student'); }}
            onShare={student => share('student', student)} onArchive={student => void archiveStudent(student)}
            onReactivate={student => { setEditing(student); open('reactivate'); }}
            onClass={id => { navigate('classes'); setCurrent(id); }} />}
          {view === 'sharing' && <CopySharing invitations={invitations} userId={uid} classes={data.classes} demo={demo}
            busy={busy || generation.busy} onAccept={(item, classId) => void acceptCopy(item, classId)}
            onCancel={item => void cancelCopy(item)} onRefresh={() => void action(loadInvitations)} />}
          {view === 'exams' && <ExamLibrary classes={data.classes} exams={data.exams} pending={pendingExamIds}
            roomId={current} onRoomChange={setCurrent}
            busy={busy || downloads.busy || generation.busy} generating={generation.busy || downloads.busy} onReview={reviewExam} onPrepare={prepareForClass}
            onDownload={startDownload} onDelete={requestDeleteExam} onDeleteMany={requestDeleteExams}/>}
          {view === 'recovery' && <RecoveryWorkspace classes={data.classes} students={data.students}
            exams={data.exams} members={recoveryMembers} pending={pendingExamIds} busy={busy} generating={generation.busy || downloads.busy}
            onReview={reviewExam} onDelete={requestDeleteExam} deleteBusy={busy || generation.busy || downloads.busy} onReactivate={student => { setEditing(student); open('reactivate'); }} onAdd={student => void addRecovery(student)} onPrepare={student => {
              const room=data.classes.find(item => item.id === student.class_id);
              if (room) prepareForClass(room,student);
            }}/>}
          {view === 'templates' && (
            <>
              <div className="page-heading">
                <div>
                  <span className="eyebrow">O SEU JEITO DE AVALIAR</span>
                  <h1>
                    Modelos de prova<span>.</span>
                  </h1>
                  <p>
                    Adicione seus modelos e escolha qual a IA deve usar por padrão nas suas turmas.
                  </p>
                </div>
                <button
                  className="button primary"
                  onClick={() => {
                    setTemplateText('');
                    setTemplateFiles([]);
                    open('template');
                  }}
                >
                  <Upload size={18} />
                  Adicionar modelos
                </button>
              </div>
              <TemplateLibrary templates={data.templates} selected={teacherTemplate}
                renderDefault={() => defaultControl(null)} renderActions={t => <>
                    <div className="model-primary-action">{defaultControl(t.id, templateReady(t.id))}</div>
                    <p className={`model-processing ${templateReady(t.id) ? 'is-ready' : 'is-pending'}`} role="status">
                      {uploads.active.some(task => task.id === t.id) ? 'Anexando modelo…' : t.processing_status === 'ready'
                        ? /\.pdf$/i.test(t.filename) ? 'Modelo visual pronto' : 'Leitura concluída'
                        : t.processing_error || 'Leitura pendente'}
                    </p>
                    <details className="model-tools"><summary>Revisão e opções <SlidersHorizontal size={16} /></summary><div className="model-tools-content">
                    {!demo && (
                      <button
                        disabled={busy || uploads.active.some(task => task.id === t.id)}
                        className="text-button"
                        onClick={() => {
                          uploads.enqueue([{ id: t.id, name: t.name, run: async (report, signal) => {
                            report('reading');
                            await readSavedTemplate(t.id, signal);
                          }}]);
                          open('uploads');
                        }}
                      >
                        {/\.pdf$/i.test(t.filename) ? 'Validar PDF novamente' : 'Ler arquivo novamente'}
                      </button>
                    )}
                    {!demo && /\.pdf$/i.test(t.filename) && <PdfHeaderSettings template={t} onSaved={mergeTemplate}/>}
                    {t.extracted_text && !/\.pdf$/i.test(t.filename) && (
                      <details>
                        <summary>Revisar texto extraído</summary>
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            const f = new FormData(e.currentTarget);
                            void action(async () => {
                              const { error } = await apiClient
                                .from('sala_templates')
                                .update({
                                  extracted_text: String(f.get('text')),
                                })
                                .eq('id', t.id);
                              if (error) throw error;
                              setData(d => ({ ...d, templates: d.templates.map(row => row.id === t.id
                                ? { ...row, extracted_text: String(f.get('text')) } : row) }));
                              setMessage('Texto revisado salvo.');
                            });
                          }}
                        >
                          <textarea
                            aria-label={`Texto extraído de ${t.name}`}
                            name="text"
                            rows={12}
                            defaultValue={t.extracted_text}
                            maxLength={60000}
                            required
                          />
                          <button className="button secondary" disabled={busy}>
                            Salvar revisão
                          </button>
                        </form>
                      </details>
                    )}
                    {!demo && (
                      <button
                        className="text-button"
                        onClick={() =>
                          void action(async () => {
                            const { data: s, error } = await apiClient.storage
                              .from('sala-templates')
                              .createSignedUrl(t.path, 60);
                            if (error) throw error;
                            window.open(s.signedUrl, '_blank', 'noopener');
                          })
                        }
                      >
                        Abrir original <ArrowUpRight size={15} />
                      </button>
                    )}
                    </div></details>
                  </>} />
            </>
          )}
          {view === 'about' && (
            <>
              <div className="page-heading">
                <div>
                  <span className="eyebrow">FEITA PARA QUEM ENSINA</span>
                  <h1>
                    Sobre<span>.</span>
                  </h1>
                  <p>Conheça o Provaai e o que ajuda a transformar seu planejamento em avaliações.</p>
                </div>
              </div>
              <div className="settings-grid">
                <section className="settings-card">
                  <span className="stat-icon peach">
                    <Users size={21} />
                  </span>
                  <h2>Turmas e alunos</h2>
                  <p>
                    Organize suas turmas e registre os objetivos e as dificuldades
                    de cada aluno para preparar avaliações coletivas ou individuais.
                  </p>
                </section>
                <section className="settings-card">
                  <span className="stat-icon peach">
                    <Sparkles size={21} />
                  </span>
                  <h2>IA como apoio</h2>
                  <p>
                    O Gemini ajuda a criar questões a partir da matéria, dos
                    conteúdos e dos critérios pedagógicos. Você também pode
                    escrever as questões: a revisão e a aprovação são sempre suas.
                  </p>
                </section>
                <section className="settings-card">
                  <span className="stat-icon peach">
                    <FileText size={21} />
                  </span>
                  <h2>Da revisão à impressão</h2>
                  <p>
                    Use modelos da escola, revise enunciados e gabaritos e aprove
                    as avaliações. Depois, baixe as provas em PDF ou Word,
                    individualmente ou em lote.
                  </p>
                </section>
                <section className="settings-card">
                  <span className="stat-icon peach">
                    <BookOpen size={21} />
                  </span>
                  <h2>Por dentro do Provaai</h2>
                  <p>
                    React e TypeScript dão vida à interface. Laravel e PHP
                    cuidam do acesso, dos dados e da geração em segundo plano.
                    KaTeX exibe fórmulas e SymPy auxilia na conferência de
                    cálculos matemáticos, com revisão final do professor.
                  </p>
                  {demo && (
                    <button
                      className="button secondary"
                      onClick={() => {
                        setData(demoData());
                        setTeacherTemplate(null);
                        setMessage('Demonstração restaurada.');
                      }}
                    >
                      Restaurar dados fictícios
                    </button>
                  )}
                </section>
              </div>
            </>
          )}
        </main>
        <footer className="app-footer">
          <span>
            Provaai. <span>Feita para quem ensina.</span>
          </span>
          <span>Um aluno por vez. Uma possibilidade a mais.</span>
        </footer>
      </div>
      {message && (
        <div className="toast" role="status">
          <CheckCircle2 size={19} />
          {message}
          <button onClick={() => setMessage('')} aria-label="Fechar">
            <X size={15} />
          </button>
        </div>
      )}
      {modal && (
        <Dialog
          key={modal === 'exam-ready' ? 'exam-ready' : modal === 'exam' ? 'exam' : 'workspace'}
          title={
            modal === 'exam-ready' ? 'Baixar prova aprovada'
              : modal === 'edit-class' ? 'Configurações da turma'
              : modal === 'import-students' ? 'Importar alunos'
              : modal === 'delete-class' ? 'Excluir turma'
              : modal === 'delete-exam' ? (examsToDelete.length > 1 ? 'Excluir provas selecionadas' : 'Excluir prova')
              : modal === 'share' ? 'Compartilhar uma cópia'
              : modal === 'reactivate' ? 'Reativar aluno'
              : modal === 'class'
              ? 'Uma nova turma'
              : modal === 'student'
                ? editing
                  ? 'Perfil do aluno'
                  : 'Conheça mais um aluno'
                : modal === 'generate'
                  ? recoveryStudent ? 'Preparar prova individual' : 'Preparar provas coletivas'
                  : modal === 'downloads' ? 'Download de provas'
                  : modal === 'uploads' ? 'Envio de modelos'
                  : modal === 'template'
                    ? 'Adicionar modelos de referência'
                    : 'Revisar prova'
          }
          wide={modal === 'exam' || modal === 'generate' || modal === 'class' || modal === 'edit-class' || modal === 'import-students'}
          onClose={() => {
            if (!busy) closeModal();
          }}
        >
          {error && (
            <p ref={dialogError} className="error" role="alert" tabIndex={-1}>
              {error}
            </p>
          )}
          {modal === 'import-students' && active && <StudentImport key={active.id}
            students={data.students}
            classes={data.classes} classRoom={active} busy={busy || generation.busy} demo={demo}
            onImported={students => {
              setData(previous => ({ ...previous, students: [...students, ...previous.students] }));
              setSearch(''); setShowArchived(false);
            }} />}
          {modal === 'downloads' && <section className="upload-wait">
            <BloubMood mood={downloads.error ? 'frustrado' : downloads.busy ? 'sonolento' : 'feliz'} />
            <h3 role="status">{downloads.busy ? 'Preparando suas provas! Aguarde um pouquinho.' : downloads.error ? 'Não foi possível concluir o download.' : 'Arquivo pronto!'}</h3>
            <p>{downloads.error || (downloads.busy ? 'Você pode continuar explorando o site. Mantenha esta aba aberta até o download terminar.' : downloads.notice)}</p>
            {(downloads.status || downloads.notice) && <ProgressMeter name="Progresso do download"
              percent={downloads.status?.percent ?? 100} label={downloads.status?.label ?? 'Arquivo pronto'} />}
            <button className="button primary" onClick={closeModal}>{downloads.busy ? 'Continuar navegando' : 'Concluir'}</button>
          </section>}
          {modal === 'uploads' && (
            <section className="upload-wait">
              <BloubMood mood={uploading ? 'sonolento' : 'curioso'} />
              <h3 role="status">{uploading ? 'Anexando modelo de prova! Aguarde um pouquinho.' : 'Confira o resultado do envio.'}</h3>
              {uploading && <p>Pode continuar usando a Provaai. Mantenha esta aba aberta até o envio e a leitura terminarem.</p>}
              <ul>
                {uploads.tasks.map(task => <li key={task.id}>
                  <strong>{task.name}</strong>
                  <span>{task.error || uploadStages[task.stage]}</span>
                </li>)}
              </ul>
              <button className="button primary" type="button" onClick={() => {
                if (!uploading) uploads.dismiss();
                closeModal();
              }}>{uploading ? 'Continuar em segundo plano' : 'Concluir'}</button>
            </section>
          )}
          {modal === 'share' && shareTarget && <ShareCopyForm key={`${shareTarget.kind}:${shareTarget.id}`} target={shareTarget} demo={demo} busy={busy} onSend={sendCopy} onCancel={closeModal} />}
          {modal === 'delete-exam' && !!examsToDelete.length && <section className="exam-delete-confirmation">
            {examsToDelete.length === 1 ? <p>Excluir a prova <strong>{examsToDelete[0].title}</strong> de <strong>{examsToDelete[0].profile_snapshot.name}</strong>?</p>
              : <><p>Excluir as <strong>{examsToDelete.length} provas selecionadas</strong> desta pasta?</p><ul className="exam-delete-list">{examsToDelete.map(item => <li key={item.id}><strong>{item.title}</strong> · {item.profile_snapshot.name}</li>)}</ul></>}
            <p>Esta ação é definitiva. Os alunos, a turma e as outras provas serão mantidos.</p>
            <Field label="Digite Excluir ou excluir para confirmar"><input value={examDeletionConfirmation} onChange={event => setExamDeletionConfirmation(event.target.value)} autoComplete="off" spellCheck={false} disabled={busy} /></Field>
            <div className="dialog-actions"><button type="button" className="button secondary" disabled={busy} onClick={closeModal}>Cancelar</button>
              <button type="button" className="button danger" disabled={busy || generation.busy || downloads.busy || !['Excluir', 'excluir'].includes(examDeletionConfirmation.trim())} onClick={() => void deleteExam()}><Trash2 size={16}/>{busy ? 'Excluindo…' : examsToDelete.length > 1 ? `Excluir ${examsToDelete.length} provas` : 'Excluir prova'}</button></div>
          </section>}
          {modal === 'delete-class' && active && <form onSubmit={deleteClass}>
            <p>A exclusão de <strong>{active.name}</strong> é permanente. Remove os alunos ainda vinculados, todas as provas desses alunos e as provas desta turma. Convites pendentes também serão cancelados. Cópias já recebidas por outros professores são independentes.</p>
            <p className="helper-note">Para manter os dados e poder voltar depois, use Inativar turma.</p>
            <Field label="Motivo da exclusão"><textarea name="reason" required minLength={5} maxLength={1000} rows={3} disabled={busy} /></Field>
            <Field label={`Digite ${active.name} para confirmar`}><input name="confirmation" required autoComplete="off" disabled={busy} /></Field>
            <div className="dialog-actions"><button type="button" className="button secondary" disabled={busy} onClick={() => setModal('edit-class')}>Cancelar</button>
              <button className="button danger" disabled={busy || generation.busy}>{busy ? 'Excluindo…' : 'Excluir definitivamente'}</button></div>
          </form>}
          {modal === 'reactivate' && editing && <form onSubmit={event => {
            event.preventDefault(); const classId = String(new FormData(event.currentTarget).get('classId'));
            void reactivateStudent(editing, classId).then(closeModal).catch(error => setError(cleanError(error)));
          }}><p>Escolha a turma para reativar <strong>{editing.name}</strong>. O histórico de provas será mantido.</p>
            <p className="helper-note">Na turma de origem, o código será mantido. Em outra turma, um novo código será gerado automaticamente.</p>
            <Field label="Turma de destino"><select name="classId" required defaultValue={data.classes.some(room => room.id === editing.class_id && !room.archived_at) ? editing.class_id : ''} disabled={busy}>
              <option value="" disabled>Selecione uma turma ativa</option>{data.classes.filter(room => !room.archived_at).map(room => <option value={room.id} key={room.id}>{room.name} · {room.subject}</option>)}
            </select></Field><div className="dialog-actions"><button type="button" className="button secondary" disabled={busy} onClick={closeModal}>Cancelar</button>
              <button className="button primary" disabled={busy || generation.busy}>{busy ? 'Reativando…' : 'Reativar aluno'}</button></div></form>}
          {(modal === 'class' || modal === 'edit-class') && (
            <ClassSettings key={modal === 'edit-class' ? active?.id : 'new'} room={modal === 'edit-class' ? active ?? undefined : undefined}
              busy={busy} onSave={saveClass} onCancel={closeModal}>
              {modal === 'edit-class' && active && <section className="class-lifecycle">
                <h3>Status da turma: {active.archived_at ? 'inativa' : 'ativa'}</h3>
                <p className="helper-note">Inativar preserva os dados por um ano. Você pode reativar nesse período. Ao completar um ano de inatividade, a turma, os alunos vinculados e suas provas serão excluídos pela rotina automática diária.</p>
                <div className="actions"><button type="button" className="button secondary" disabled={busy || generation.busy || classExpired(active)} onClick={() => void changeClassStatus(active)}>
                  {active.archived_at ? 'Reativar turma' : 'Inativar turma'}</button>
                  <button type="button" className="button danger" disabled={busy || generation.busy} onClick={() => open('delete-class')}><Trash2 size={16} />Excluir turma</button></div>
              </section>}
            </ClassSettings>
          )}
          {modal === 'student' && (
            <form onSubmit={saveStudent}>
              <p className="muted">
                {active?.name} · {active?.subject}. Os critérios ficam
                vinculados ao aluno nesta turma.
              </p>
              <Field label="Nome do aluno">
                <input
                  name="name"
                  defaultValue={editing?.name}
                  placeholder="Nome completo"
                  required
                  maxLength={100}
                />
              </Field>
                <Field label="Código na turma">
                  <input
                    name="code"
                    value={editing?.code || generatedStudentCode}
                    readOnly
                    aria-describedby="student-code-help"
                    required
                    maxLength={30}
                  />
                  <small id="student-code-help" className="muted">
                    {editing ? 'Código vinculado a este aluno.' : studentCodePending ? 'Confirmando código disponível…' : 'Gerado automaticamente e confirmado ao salvar.'}
                  </small>
                </Field>
              <StudentLevelPicker defaultValue={editing?.level || 'Intermediário'}/>
              <Field label="Dificuldades e objetivos de aprendizagem">
                <textarea
                  name="difficulties"
                  rows={3}
                  maxLength={2000}
                  defaultValue={editing?.difficulties}
                  placeholder="Ex.: Somar frações com denominadores diferentes."
                />
              </Field>
              <Field label="Critérios específicos para as provas">
                <textarea
                  name="criteria"
                  rows={3}
                  maxLength={2000}
                  defaultValue={editing?.criteria}
                  placeholder="Ex.: Enunciados curtos, exemplos do cotidiano e mais espaço para cálculos."
                />
              </Field>
              <p className="helper-note">
                Descreva necessidades pedagógicas. Evite diagnósticos e
                informações pessoais nos critérios.
              </p>
              <div className="dialog-actions">
                <button
                  type="button"
                  className="button secondary"
                  onClick={closeModal}
                >
                  Cancelar
                </button>
                <button className="button primary" disabled={busy || (!editing && (studentCodePending || !generatedStudentCode))}>
                  {busy ? 'Salvando…' : 'Salvar perfil'}
                  <Check size={17} />
                </button>
              </div>
            </form>
          )}
          {modal === 'generate' && active && (
            <form onSubmit={createExams}>
              <p className="muted">
                {recoveryStudent ? `Uma prova exclusiva para ${recoveryStudent.name}. O aluno permanece na turma de origem.` : 'Uma prova por aluno, orientada pelo que ele precisa aprender.'}
              </p>
              <div className="form-grid">
                <Field label="Turma">
                  <input
                    readOnly
                    value={active.name + ' · ' + active.subject}
                  />
                </Field>
                <Field label="Título da avaliação">
                  <input
                    name="title"
                    defaultValue={recoveryStudent ? `Prova individual · ${active.subject}` : undefined}
                    placeholder="Ex.: Frações no cotidiano"
                    required
                    maxLength={120}
                  />
                </Field>
              </div>
              <Field label="Matéria desta prova">
                <input name="subject" defaultValue={active.subject} required maxLength={80}
                  placeholder="Ex.: Matemática" aria-describedby="exam-subject-help" />
                <small id="exam-subject-help" className="muted">Vale para esta avaliação. Você pode escolher uma matéria diferente da turma.</small>
              </Field>
              <Field label="Conteúdos e objetivos desta prova">
                <textarea
                  name="topics"
                  rows={2}
                  placeholder="Ex.: Frações equivalentes, adição e subtração. Aplicar conceitos em problemas do cotidiano."
                  required
                  maxLength={3000}
                />
              </Field>
              <p className="helper-note">A matéria e os conteúdos acima orientam esta prova. O perfil do aluno e o modelo escolhido serão adaptados a esse pedido.</p>
              <QuestionCounts />
              <Field label="Modelo de referência">
                <select name="template_choice" value={generationChoice}
                  onChange={event => setGenerationChoice(event.target.value)} aria-describedby="class-template-hint">
                  <option value="inherit">Seguir meu padrão · {teacherTemplateName}</option>
                  <option value="builtin">Modelo Provaai</option>
                  {data.templates.map((t) => (
                    <option key={t.id} value={t.id} disabled={!templateReady(t.id)}>
                      {t.name} · {t.filename.split('.').pop()?.toUpperCase()}{!templateReady(t.id) ? ' · leitura pendente' : ''}
                    </option>
                  ))}
                  {uploads.active.filter(task => !data.templates.some(t => t.id === task.id)).map(task => (
                    <option key={task.id} value={task.id} disabled>{task.name} · anexando</option>
                  ))}
                </select>
              </Field>
              <p className="helper-note" id="class-template-hint">
                {generationTemplate && <><strong>{data.templates.find(t => t.id === generationTemplate)?.filename}</strong><br /></>}
                {templateReady(generationTemplate)
                  ? recoveryStudent ? 'Este modelo será usado nesta prova individual. O padrão da turma permanece o mesmo.' : 'Ao preparar as provas, a escolha fica salva só nesta turma. Selecione “Seguir meu padrão” para acompanhar as mudanças feitas em Modelos.'
                  : 'O modelo escolhido ainda não está pronto. Aguarde a leitura ou selecione outro modelo.'}
              </p>
              <h3>Quem vai receber a prova?</h3>
              <div className="student-picks" key={current}>
                {(recoveryStudent ? [recoveryStudent] : students).map((s) => (
                  <label key={s.id}>
                    <input
                      type="checkbox"
                      name="student"
                      disabled={Boolean(recoveryStudent)}
                      value={s.id}
                      defaultChecked
                    />
                    <span>
                      <strong>{s.name}</strong>
                      <small>
                        {s.difficulties ||
                          s.criteria ||
                          'Usar os critérios gerais da turma'}
                      </small>
                    </span>
                  </label>
                ))}
                {!students.length && (
                  <p>
                    Cadastre alunos nesta turma antes de preparar as provas.
                  </p>
                )}
              </div>
              <div className="form-grid">
                <Field label="Como preparar">
                  <select name="mode" defaultValue={demo ? 'manual' : 'ai'}>
                    <option value="ai" disabled={demo}>
                      Gerar rascunhos com IA
                    </option>
                    <option value="manual">
                      Criar rascunhos e escrever questões
                    </option>
                  </select>
                </Field>
                <p className="helper-note">
                  Você revisará todas as questões antes da impressão. Critérios
                  individuais podem mudar a dificuldade.
                </p>
              </div>
              {progress && (
                <div className="notice">
                  <Loader2 className="spin" size={17} />
                  {progress}
                </div>
              )}
              <div className="dialog-actions">
                <button
                  type="button"
                  className="button secondary"
                  disabled={busy}
                  onClick={closeModal}
                >
                  Cancelar
                </button>
                <button
                  className="button primary"
                  disabled={busy || downloads.busy || generation.busy || !students.length || !templateReady(generationTemplate)}
                >
                  {busy ? 'Preparando…' : recoveryStudent ? 'Preparar prova individual' : 'Preparar provas'}
                  <Sparkles size={17} />
                </button>
              </div>
            </form>
          )}
          {modal === 'template' && (
            <form className="template-upload" onSubmit={uploadTemplate}>
              <TemplateFilePicker files={templateFiles} onChange={setTemplateFiles} disabled={busy} />
              <Field label="Orientações adicionais (opcional)">
                <textarea
                  rows={2}
                  value={templateText}
                  onChange={(e) => setTemplateText(e.target.value)}
                  maxLength={12000}
                  placeholder="Ex.: Priorize questões de interpretação."
                />
              </Field>
              <p className="helper-note">
                PDF: usamos somente o cabeçalho e o tamanho da página, sem enviar seu conteúdo à IA.
                Após salvar, ajuste e confira o recorte em Modelos. DOC e DOCX: confira o texto extraído.
              </p>
              <div className="dialog-actions">
                <button className="button primary" disabled={busy || !templateFiles.length}>
                  {busy ? progress || 'Enviando…' : templateFiles.length > 1 ? 'Salvar modelos' : 'Salvar modelo'}
                  <Upload size={17} />
                </button>
              </div>
            </form>
          )}
          {modal === 'exam-ready' && exam?.status === 'approved' && (
            <section className="exam-ready" aria-label="Downloads da prova aprovada">
              <span className="status good"><CheckCircle2 size={16} />Revisão concluída</span>
              <h3>{exam.title}</h3>
              <p>{exam.profile_snapshot.name} · {exam.profile_snapshot.code}</p>
              <p className="exam-ready-hint">Escolha o formato para baixar sua prova.</p>
              <div className="exam-ready-formats">
                <button type="button" className="button primary" autoFocus
                  disabled={busy || downloads.busy || generation.busy}
                  onClick={() => startDownload([exam], 'pdf')}>
                  <Download size={18} />Baixar PDF
                </button>
                <button type="button" className="button secondary"
                  disabled={busy || downloads.busy || generation.busy}
                  onClick={() => startDownload([exam], 'docx')}>
                  <Download size={18} />DOCX
                </button>
              </div>
              <button type="button" className="button secondary exam-ready-answer"
                disabled={busy || downloads.busy || generation.busy}
                onClick={() => startDownload([exam], 'pdf', true)}>Gabarito</button>
              {(downloads.busy || generation.busy) && <p role="status" className="helper-note">
                {downloads.busy ? 'Há um download em andamento. Aguarde sua conclusão para baixar outro arquivo.'
                  : 'Aguarde a geração em andamento para iniciar um download.'}
              </p>}
              <div className="dialog-actions wrap">
                <button type="button" className="button secondary" disabled={busy}
                  onClick={() => { setMessage(''); setModal('exam'); }}>Editar prova</button>
                <button type="button" className="button secondary" disabled={busy}
                  onClick={closeModal}>Voltar às provas</button>
              </div>
            </section>
          )}
          {modal === 'exam' && exam && <ExternalResearch research={exam.external_research} />}
          {modal === 'exam' && exam && (
            <div className="exam-editor">
              <div className="editor-summary">
                <span className="avatar pastel">
                  {initials(exam.profile_snapshot.name)}
                </span>
                <div>
                  <strong>{exam.profile_snapshot.name}</strong>
                  <small>
                    {exam.subject} · {exam.profile_snapshot.code}
                  </small>
                  <small>Modelo da prova · {exam.template_id
                    ? data.templates.find(t => t.id === exam.template_id)?.filename ?? 'Modelo vinculado'
                    : 'Modelo Provaai'}</small>
                </div>
                <span
                  className={`status ${exam.status === 'approved' ? 'good' : 'pending'}`}
                >
                  {exam.status === 'approved' ? 'Aprovada' : 'Em revisão'}
                </span>
              </div>
              <Field label="Título">
                <input
                  value={exam.title}
                  maxLength={120}
                  onChange={(e) =>
                    setExam({ ...exam, title: e.target.value, status: 'draft' })
                  }
                />
              </Field>
              <Field label="Instruções ao aluno">
                <textarea
                  rows={2}
                  maxLength={2000}
                  value={exam.content.instructions}
                  onChange={(e) =>
                    setExam({
                      ...exam,
                      status: 'draft',
                      content: {
                        ...exam.content,
                        instructions: e.target.value,
                      },
                    })
                  }
                />
              </Field>
              <MathPreview text={exam.content.instructions} label="Prévia das instruções" />
              {!demo && !exam.content.questions.length && (
                <QuestionCounts
                  fixedTotal={exam.question_count}
                  objectives={exam.content.objectiveCount}
                  onChange={(objectiveCount) =>
                    setExam({
                      ...exam,
                      content: { ...exam.content, objectiveCount },
                    })
                  }
                />
              )}
              {exam.content.questions.map((q, i) => (
                <section className="question-editor" key={i}>
                  <div className="question-top">
                    <strong>Questão {i + 1}</strong>
                    <button
                      className="icon-button"
                      aria-label={`Remover questão ${i + 1}`}
                      onClick={() =>
                        setExam({
                          ...exam,
                          status: 'draft',
                          content: {
                            ...exam.content,
                            questions: exam.content.questions.filter(
                              (_, j) => i !== j,
                            ),
                          },
                        })
                      }
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                  <Field label="Enunciado">
                    <textarea
                      rows={3}
                      value={q.statement}
                      maxLength={3000}
                      onChange={(e) =>
                        setExam({
                          ...exam,
                          status: 'draft',
                          content: {
                            ...exam.content,
                            questions: exam.content.questions.map((x, j) =>
                              i === j ? { ...x, statement: e.target.value } : x,
                            ),
                          },
                        })
                      }
                    />
                  </Field>
                  <MathPreview text={q.statement} label={`Prévia do enunciado ${i + 1}`} />
                  <div className="form-grid">
                    <Field label="Habilidade / objetivo">
                      <input
                        value={q.objective}
                        maxLength={500}
                        onChange={(e) =>
                          setExam({
                            ...exam,
                            status: 'draft',
                            content: {
                              ...exam.content,
                              questions: exam.content.questions.map((x, j) =>
                                i === j
                                  ? { ...x, objective: e.target.value }
                                  : x,
                              ),
                            },
                          })
                        }
                      />
                    </Field>
                    <Field label="Pontos">
                      <input
                        type="number"
                        min={0.1}
                        max={100}
                        step={0.1}
                        value={q.points}
                        onChange={(e) =>
                          setExam({
                            ...exam,
                            status: 'draft',
                            content: {
                              ...exam.content,
                              questions: exam.content.questions.map((x, j) =>
                                i === j
                                  ? { ...x, points: Number(e.target.value) }
                                  : x,
                              ),
                            },
                          })
                        }
                      />
                    </Field>
                  </div>
                  {q.options.map((o, k) => (
                    <div key={k}>
                    <Field
                      label={`Alternativa ${String.fromCharCode(65 + k)}`}
                    >
                      <input
                        value={o}
                        maxLength={500}
                        onChange={(e) =>
                          setExam({
                            ...exam,
                            status: 'draft',
                            content: {
                              ...exam.content,
                              questions: exam.content.questions.map((x, j) =>
                                i === j
                                  ? {
                                      ...x,
                                      answer:
                                        x.answer === o
                                          ? e.target.value
                                          : x.answer,
                                      options: x.options.map((v, l) =>
                                        l === k ? e.target.value : v,
                                      ),
                                    }
                                  : x,
                              ),
                            },
                          })
                        }
                      />
                    </Field>
                    <MathPreview text={o} label={`Prévia da alternativa ${String.fromCharCode(65 + k)}`} />
                    </div>
                  ))}
                  <Field label="Resposta esperada · apenas para o professor">
                    {q.type === 'objective' ? (
                      <select
                        value={q.answer}
                        onChange={(e) =>
                          setExam({
                            ...exam,
                            status: 'draft',
                            content: {
                              ...exam.content,
                              questions: exam.content.questions.map((x, j) =>
                                i === j ? { ...x, answer: e.target.value } : x,
                              ),
                            },
                          })
                        }
                      >
                        {q.options.map((o, k) => (
                          <option key={k} value={o}>{hasMath(o) ? `Alternativa ${String.fromCharCode(65 + k)}` : o}</option>
                        ))}
                      </select>
                    ) : (
                      <textarea
                        rows={2}
                        maxLength={3000}
                        value={q.answer}
                        onChange={(e) =>
                          setExam({
                            ...exam,
                            status: 'draft',
                            content: {
                              ...exam.content,
                              questions: exam.content.questions.map((x, j) =>
                                i === j ? { ...x, answer: e.target.value } : x,
                              ),
                            },
                          })
                        }
                      />
                    )}
                  </Field>
                  <MathPreview text={q.answer} label="Prévia da resposta · apenas para o professor" />
                  <MathReview content={exam.content} subject={exam.subject} index={i} demo={demo} />
                </section>
              ))}
              <div className="actions">
                <button
                  className="button secondary"
                  disabled={exam.content.questions.length >= 30}
                  onClick={() =>
                    setExam({
                      ...exam,
                      status: 'draft',
                      content: {
                        ...exam.content,
                        questions: [
                          ...exam.content.questions,
                          {
                            statement: '',
                            type: 'essay',
                            options: [],
                            answer: '',
                            objective: '',
                            points: 1,
                          },
                        ],
                      },
                    })
                  }
                >
                  <Plus size={16} />
                  Questão discursiva
                </button>
                {!demo && !exam.content.questions.length && (
                  <button
                    className="button secondary"
                    disabled={busy || downloads.busy || generation.busy || !templateReady(exam.template_id) || !data.students.some(student => student.id === exam.student_id && !student.archived_at && student.class_id === exam.class_id)}
                    title={templateReady(exam.template_id) ? undefined : 'Aguarde a leitura do modelo desta prova.'}
                    onClick={() =>
                      void action(async () => {
                        if (downloads.running.current) return;
                        await generation.start({
                          retry: exam.id,
                          title: exam.title,
                          instructions: exam.content.instructions,
                          objectiveCount: exam.content.objectiveCount,
                        });
                        setModal(null);
                      })
                    }
                  >
                    <Sparkles size={16} />
                    Gerar com IA
                  </button>
                )}
              </div>
              <p className="helper-note">
                Confira correção, adequação e diferenças entre alunos. A
                geração confere repetições, semelhanças e adaptação ao perfil;
                a revisão pedagógica final continua sendo do professor.
              </p>
              <div className="dialog-actions wrap">
                {exam.status === 'approved' ? (
                  <>
                    <button
                      className="button secondary"
                      disabled={busy || downloads.busy || generation.busy}
                      onClick={() => startDownload([exam], 'pdf', true)}
                    >
                      Gabarito
                    </button>
                    <button
                      className="button secondary"
                      disabled={busy || downloads.busy || generation.busy}
                      onClick={() => startDownload([exam], 'docx')}
                    >
                      DOCX <Download size={16} />
                    </button>
                    <button
                      className="button primary"
                      disabled={busy || downloads.busy || generation.busy}
                      onClick={() => startDownload([exam], 'pdf')}
                    >
                      Baixar PDF <Download size={16} />
                    </button>
                  </>
                ) : (
                  <>
                    {reviewStage && <p role="status" className="helper-note">{reviewStage}</p>}
                    <button
                      className="button secondary"
                      disabled={busy}
                      onClick={() => void saveExam()}
                    >
                      Salvar rascunho
                    </button>
                    <button
                      className="button primary"
                      disabled={busy}
                      onClick={() => void saveExam(true)}
                    >
                      <CheckCircle2 size={17} />
                      Revisei e aprovo
                    </button>
                  </>
                )}
              </div>
            </div>
          )}
        </Dialog>
      )}
    </div>
  );
}
