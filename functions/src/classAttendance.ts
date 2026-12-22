import { isolated } from './smallGroups';

export interface Student { studentId?: string; name?: string; present?: boolean }
export interface Roll { id: string; group: string; day: string; students: Student[] }
export interface Span { group: string; start: string; end: string }

const identity = (student: Student) => student.studentId || String(student.name).trim().toLocaleLowerCase('pt-BR');

export function attendanceSequences(rolls: Roll[]) {
  const attendance = new Map<string, { person: string; label: string; days: Map<string, boolean> }>();
  for (const { group, day, students } of rolls) {
    if (!group || !day || !Array.isArray(students)) continue;
    for (const student of students) {
      if (!student?.name || typeof student.present !== 'boolean') continue;
      const person = identity(student);
      const key = JSON.stringify([group, person]);
      const item = attendance.get(key) || { person, label: group + ' · ' + String(student.name).trim(), days: new Map<string, boolean>() };
      item.days.set(day, Boolean(item.days.get(day)) || student.present);
      attendance.set(key, item);
    }
  }
  return [...attendance.values()].map(({ person, label, days }) => {
    const last = [...days.keys()].sort().slice(-3);
    return { person, label, until: last[2], away: last.length === 3 && last.every(day => !days.get(day)) };
  });
}

// Para parceiros sai apenas a quantidade de participantes distintos, com a regra de grupos pequenos.
export function absenceSummary(rolls: Roll[]) {
  const sequences = attendanceSequences(rolls);
  const total = new Set(sequences.map(item => item.person)).size;
  return total ? { total, value: isolated(new Set(sequences.filter(item => item.away).map(item => item.person)).size, total) } : null;
}

const covers = (span: Span, roll: Pick<Roll, 'group' | 'day'>) => span.group === roll.group && roll.day >= span.start && roll.day <= span.end;

// Chamadas das turmas no período, exceto quando outro vínculo também reivindica a mesma turma e data.
export function automaticRolls(rolls: Pick<Roll, 'id' | 'group' | 'day'>[], own: Span[], others: Span[]) {
  return rolls.filter(roll => roll.day && own.some(span => covers(span, roll))
    && !others.some(span => covers(span, roll))).map(roll => roll.id);
}
