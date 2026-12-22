import React from 'react';
import { Enrollment } from './contracts';

interface Props { enrollments: Enrollment[]; canEdit: boolean; onDetails: (person: Enrollment) => void; onWithdraw: (person: Enrollment) => void }

export function EnrollmentHistory({ enrollments, canEdit, onDetails, onWithdraw }: Props) {
  if (!enrollments.length) return <p>Nenhuma matrícula de assistido neste projeto.</p>;
  return <ul className="space-y-3">{enrollments.map(person => <li key={`${person.familyId}:${person.personId}`} className="rounded border p-3">
    <div className="flex flex-wrap items-center gap-3"><strong>{person.name}</strong>
      <span>{person.status === 'active' ? 'Ativa' : 'Desligada'}</span>
      {person.removed && <span className="text-amber-800">Não consta mais na ficha</span>}
      <button type="button" className="underline" onClick={() => onDetails(person)}>Ver ficha</button>
      {canEdit && person.status === 'active' && <button type="button" className="underline text-red-700" onClick={() => onWithdraw(person)}>Desligar</button>}
    </div>
    <ul className="mt-2 text-sm">{person.periods.map((period, index) => <li key={index}>
      Matrícula: {new Date(period.startedAt).toLocaleDateString('pt-BR')}
      {period.endedAt && <> · Desligamento: {new Date(period.endedAt).toLocaleDateString('pt-BR')}</>}
    </li>)}</ul>
  </li>)}</ul>;
}
