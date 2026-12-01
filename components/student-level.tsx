import type { Student } from '@/lib/model';

/** Uma única associação mantém as cores iguais na listagem, na turma e no formulário. */
const levels = [
  { label: 'Em desenvolvimento', tone: 'developing' },
  { label: 'Intermediário', tone: 'intermediate' },
  { label: 'Avançado', tone: 'advanced' },
] as const;

export const studentLevelTone = (level: Student['level']) => levels.find(item => item.label === level)?.tone;

export function StudentLevelBadge({ level }: { level: Student['level'] }) {
  const tone = studentLevelTone(level);
  return <span className="student-level" data-level={tone}>
    <span className="student-level-dot" aria-hidden="true" />{level}
  </span>;
}

/** Radios nativos mantêm teclado e FormData; as três cores ficam visíveis sem abrir uma lista. */
export function StudentLevelPicker({ defaultValue }: { defaultValue: Student['level'] }) {
  return <fieldset className="student-level-picker">
    <legend>Nível atual</legend>
    <div className="student-level-options">
      {levels.map(({ label }) => <label className="student-level-option" key={label}>
        <StudentLevelBadge level={label}/>
        <input type="radio" name="level" value={label} defaultChecked={defaultValue === label} required />
      </label>)}
    </div>
  </fieldset>;
}
