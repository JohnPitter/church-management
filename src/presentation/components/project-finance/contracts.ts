import { httpsCallable } from 'firebase/functions';
import { functions } from '../../../config/firebase';

export type ScopeType = 'program' | 'project';
export interface Scope { type: ScopeType; id: string }
export interface Option { id: string; name: string }
export interface Category extends Option { type: 'income' | 'expense' }
export interface FinanceTransaction {
  revision: string;
  id: string; date: string; type: 'income' | 'expense'; description: string;
  categoryId: string; categoryName: string; amountCents: number; scope: Scope; evidenceCount: number;
  reversed?: boolean;
}
export interface FinanceSummary { incomeCents: number; expenseCents: number; balanceCents: number }
export interface Evidence { kind: string; retainUntil: string; previous: boolean; id: string; name: string; contentType: string; size: number }
export const currency = (cents: number) => (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
export const financeCall = <T,>(data: object) => httpsCallable<object, T>(functions, 'projectFinance')(data);
export const evidenceCall = <T,>(target: DocumentTarget, data: object) =>
  httpsCallable<object, T>(functions, 'transactionId' in target ? 'projectFinanceDocuments' : 'participantDocuments')({ ...target, ...data });
export type DocumentTarget = { transactionId: string } | { familyId: string; personId: string };
