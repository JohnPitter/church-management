import { firestore } from 'firebase-admin';
import { https } from 'firebase-functions/v1';

type Data = Record<string, unknown>;
export interface PersonReference { familyId: string; personId: string }

export function readIdentifier(value: unknown, label: string): string {
  if (typeof value !== 'string' || !value || value.length > 200 || value.includes('/')) {
    throw new https.HttpsError('invalid-argument', `${label} inválido`);
  }
  return value;
}

export function normalizeName(value: string): string {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-BR').trim();
}

export function validFamilyMemberId(value: unknown): value is string {
  return typeof value === 'string' && !!value && value.length <= 200 && !value.includes('/') && value !== 'responsavel';
}

export function memberIdCounts(data: Data): Map<string, number> {
  const counts = new Map<string, number>();
  if (!Array.isArray(data.familiares)) return counts;
  for (const item of data.familiares) {
    if (item && typeof item === 'object' && validFamilyMemberId(item.id)) counts.set(item.id, (counts.get(item.id) || 0) + 1);
  }
  return counts;
}

export function familyPeople(familyId: string, data: Data) {
  const familyName = typeof data.nome === 'string' ? data.nome : '';
  const people = familyName ? [{ familyId, personId: 'responsavel', name: familyName, familyName }] : [];
  if (!Array.isArray(data.familiares)) return people;
  const counts = memberIdCounts(data);
  for (const item of data.familiares) {
    if (item && typeof item === 'object' && validFamilyMemberId(item.id) && counts.get(item.id) === 1
      && typeof item.nome === 'string') {
      people.push({ familyId, personId: item.id, name: item.nome, familyName });
    }
  }
  return people;
}

export function familyIdentificationIssues(familyId: string, data: Data) {
  if (!Array.isArray(data.familiares)) return [];
  const familyName = typeof data.nome === 'string' ? data.nome : '';
  const counts = memberIdCounts(data);
  return data.familiares.flatMap(item => item && typeof item === 'object' && typeof item.nome === 'string'
    && (!validFamilyMemberId(item.id) || counts.get(item.id) !== 1)
    ? [{ familyId, familyName, name: item.nome }] : []);
}

export function findFamilyPerson(familyId: string, personId: string, data: Data) {
  const person = familyPeople(familyId, data).find(item => item.personId === personId);
  if (!person) throw new https.HttpsError('not-found', 'Participante não encontrado na ficha');
  return person;
}

export function leftFamily(personId: string, data: Data) {
  return personId === 'responsavel' ? !data.nome : !memberIdCounts(data).has(personId);
}

export function findEnrolledPerson(familyId: string, personId: string, data: Data, enrollments: firestore.DocumentSnapshot[]) {
  const record = leftFamily(personId, data) ? enrollments.find(doc => doc.get('personId') === personId) : undefined;
  if (!record) return { ...findFamilyPerson(familyId, personId, data), removed: false };
  return { familyId, personId, name: String(record.get('name') || 'Participante'),
    familyName: typeof data.nome === 'string' ? data.nome : '', removed: true };
}

export function enrollmentId(projectId: string, person: PersonReference): string {
  const id = Buffer.from(JSON.stringify([projectId, person.familyId, person.personId])).toString('base64url');
  if (id.length > 1400) throw new https.HttpsError('invalid-argument', 'Identificação muito longa');
  return id;
}

export function familySummary(data: Data) {
  const members = Array.isArray(data.familiares) ? data.familiares : [];
  return {
    responsavel: typeof data.nome === 'string' ? data.nome : '',
    situacaoFamiliar: typeof data.situacaoFamiliar === 'string' ? data.situacaoFamiliar : null,
    escolaridade: typeof data.escolaridade === 'string' ? data.escolaridade : '',
    necessidades: Array.isArray(data.necessidades) ? data.necessidades.filter((item: unknown) => typeof item === 'string') : [],
    rendaFamiliar: typeof data.rendaFamiliar === 'number' ? data.rendaFamiliar : null,
    tipoMoradia: typeof data.tipoMoradia === 'string' ? data.tipoMoradia : null,
    quantidadeComodos: typeof data.quantidadeComodos === 'number' ? data.quantidadeComodos : null,
    possuiCadUnico: typeof data.possuiCadUnico === 'boolean' ? data.possuiCadUnico : null,
    qualBeneficio: typeof data.qualBeneficio === 'string' ? data.qualBeneficio : '',
    familiares: members.filter(item => item && typeof item === 'object').map(item => ({
      nome: typeof item.nome === 'string' ? item.nome : '',
      parentesco: typeof item.parentesco === 'string' ? item.parentesco : ''
    }))
  };
}
