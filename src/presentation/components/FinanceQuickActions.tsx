import React from 'react';
import { HandCoins, Tags, Wallet } from 'lucide-react';

interface FinanceQuickActionsProps {
  organization: 'igreja' | 'ONG';
  onTransaction?: () => void;
  onDonation?: () => void;
  onCategory?: () => void;
}

export function FinanceQuickActions({ organization, onTransaction, onDonation, onCategory }: FinanceQuickActionsProps) {
  const actions = [
    { label: 'Nova Transação', icon: Wallet, onClick: onTransaction },
    { label: 'Nova Doação', icon: HandCoins, onClick: onDonation },
    { label: 'Nova Categoria', icon: Tags, onClick: onCategory }
  ];

  return (
    <section className="finance-quick" aria-label="Ações financeiras">
      <div>
        <h3>Ações Rápidas</h3>
        <p>Gerencie as finanças da {organization} de forma eficiente</p>
      </div>
      <div className="finance-quick-actions">
        {actions.map(({ label, icon: Icon, onClick }) => onClick && (
          <button key={label} type="button" onClick={onClick}>
            <Icon size={18} aria-hidden="true" />
            {label}
          </button>
        ))}
      </div>
    </section>
  );
}
