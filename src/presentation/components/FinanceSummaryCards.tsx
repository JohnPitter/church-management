import React from 'react';
import { ArrowDownLeft, ArrowUpRight, Hourglass, Wallet } from 'lucide-react';
import { FinancialEntity } from '@modules/financial/church-finance/domain/entities/Financial';
import { ScreenMetrics } from './common/ScreenMetrics';

interface FinanceSummary {
  totalIncome: number;
  totalExpenses: number;
  netIncome: number;
  pendingTransactions: number;
}

export function FinanceSummaryCards({ summary }: { summary: FinanceSummary }) {
  const formatValue = FinancialEntity.formatCurrency;
  return <ScreenMetrics items={[
    { label: 'Receitas', value: formatValue(summary.totalIncome), icon: ArrowDownLeft, tone: 'positive' },
    { label: 'Despesas', value: formatValue(summary.totalExpenses), icon: ArrowUpRight, tone: 'negative' },
    { label: 'Saldo Líquido', value: formatValue(summary.netIncome), icon: Wallet, tone: summary.netIncome >= 0 ? 'positive' : 'negative' },
    { label: 'Pendentes', value: summary.pendingTransactions, icon: Hourglass, tone: 'pending' }
  ]} />;
}

