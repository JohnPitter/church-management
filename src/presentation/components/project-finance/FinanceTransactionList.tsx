import React, { useState } from 'react';
import { EntryTools } from './LedgerTools';
import { Category, currency, FinanceTransaction, Option } from './contracts';
import { EvidencePanel } from './EvidencePanel';

interface Props { categories: Category[]; transactions: FinanceTransaction[]; programs: Option[]; projects: Option[]; canUpload: boolean; onChanged: () => void }

export function FinanceTransactionList({ categories, transactions, programs, projects, canUpload, onChanged }: Props) {
  const [openId, setOpenId] = useState<string>();
  if (!transactions.length) return <p>Nenhum lançamento no período e filtros selecionados.</p>;
  const months = Array.from(new Set(transactions.map(item => item.date.slice(0, 7))));
  return <div className="space-y-4">{months.map(month => <section key={month}>
    <h4 className="font-bold">{month.slice(5, 7)}/{month.slice(0, 4)}</h4>
    <ul className="space-y-3 mt-2">{transactions.filter(item => item.date.startsWith(month)).map(item => {
      const linked = item.scope.type === 'program' ? programs.find(program => program.id === item.scope.id)
        : projects.find(project => project.id === item.scope.id);
      return <li key={item.id} className="rounded border p-3">
        <div className="flex flex-wrap gap-x-4 gap-y-1 items-center">
          <strong>{item.description}</strong>
          <span>{item.date.slice(8, 10)}/{item.date.slice(5, 7)}/{item.date.slice(0, 4)}</span>
          <span>{item.type === 'income' ? 'Entrada' : 'Saída'}: {currency(item.amountCents)}</span>
          <span>{item.categoryName}</span>
          <span>{item.scope.type === 'program' ? 'Programa' : 'Projeto'}: {linked?.name || 'Indisponível'}</span>
          <button type="button" className="underline" onClick={() => setOpenId(openId === item.id ? undefined : item.id)}>
            Comprovantes ({item.evidenceCount})
          </button>
        </div>
        {canUpload && <EntryTools key={item.revision} item={item} categories={categories} refresh={onChanged} />}
        {openId === item.id && <EvidencePanel transactionId={item.id} canUpload={canUpload} onChanged={onChanged} />}
      </li>;
    })}</ul>
  </section>)}</div>;
}
