import React from 'react';
import { PersonDetails } from './contracts';

export function FamilyDetails({ details }: { details: PersonDetails }) {
  const { person, family } = details;
  return <div className="rounded border p-4 space-y-2">
    <h5 className="font-bold">{person.name}</h5>
    {person.removed && <p role="note" className="text-amber-800">Esta pessoa não consta mais na ficha. O nome vem da matrícula; os dados abaixo são da ficha atual da família.</p>}
    <p>Responsável familiar: {family.responsavel || 'Não informado'}</p>
    <p>Situação familiar: {family.situacaoFamiliar || 'Não informada'}</p>
    <p>Escolaridade: {family.escolaridade || 'Não informada'}; necessidades: {family.necessidades.join(', ') || 'Não informadas'}</p>
    <p>Renda familiar: {family.rendaFamiliar === null ? 'Não informada' : family.rendaFamiliar.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</p>
    <p>Moradia: {family.tipoMoradia || 'Não informada'}; cômodos: {family.quantidadeComodos ?? 'não informado'}</p>
    <p>CadÚnico: {family.possuiCadUnico === null ? 'Não informado' : family.possuiCadUnico ? 'Sim' : 'Não'}; benefício: {family.qualBeneficio || 'Não informado'}</p>
    <p>Composição familiar: {family.familiares.length ? family.familiares.map(member => `${member.nome} (${member.parentesco})`).join(', ') : 'Nenhum familiar registrado'}</p>
    <h6 className="font-semibold">Histórico em projetos</h6>
    {details.history.length ? <ul>{details.history.map(item => <li key={item.projectId}>
      {item.projectName} — {item.status === 'active' ? 'Ativa' : 'Desligada'} ({item.periods.length} {item.periods.length === 1 ? 'período' : 'períodos'})
      {item.activities.length > 0 && <p>Participou de {item.activities.map(a => a.name).join(', ')}</p>}
    </li>)}</ul> : <p>Nenhuma matrícula anterior.</p>}
  </div>;
}
