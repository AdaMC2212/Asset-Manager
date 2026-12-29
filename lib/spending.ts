import type { MoneyTransaction } from '../types';
import { localISODate } from './dates';
import { getRecognitionDate, isRecognizedExpense } from './money';

export type SpendingBasis = 'purchase' | 'paid';

export interface SpendingPeriod {
  month: string;
  startDate?: string;
  endDate?: string;
  account?: string;
}

export const inPeriod = (date: string, period: SpendingPeriod) =>
  period.startDate && period.endDate
    ? date >= period.startDate && date <= period.endDate
    : date.slice(0, 7) === period.month;

export const inAccount = (tx: MoneyTransaction, account?: string) =>
  !account || account === 'All' || tx.fromAccount === account || tx.toAccount === account;

export interface SpendingCategory {
  name: string;
  amount: number;
  share: number;
  transactions: MoneyTransaction[];
}

// Keep purchase behavior separate from cash flow. A card payment is a transfer,
// so both views count only the original charge, each on its own date.
export function getSpending(transactions: MoneyTransaction[], period: SpendingPeriod, basis: SpendingBasis, today = localISODate()) {
  const groups = new Map<string, { cents: number; transactions: MoneyTransaction[] }>();
  let total = 0;
  for (const tx of transactions) {
    if (tx.type !== 'Expense' || !inAccount(tx, period.account)) continue;
    if (basis === 'paid' ? !isRecognizedExpense(tx) : tx.date > today) continue;
    const date = basis === 'paid' ? getRecognitionDate(tx) : tx.date;
    if (!inPeriod(date, period)) continue;
    const name = tx.category?.trim() || 'Uncategorized';
    const group = groups.get(name) ?? { cents: 0, transactions: [] };
    const cents = Math.round(tx.amount * 100);
    group.cents += cents;
    group.transactions.push(tx);
    groups.set(name, group);
    total += cents;
  }
  const categories: SpendingCategory[] = Array.from(groups, ([name, group]) => ({
    name, amount: group.cents / 100, share: total > 0 ? group.cents / total : 0,
    transactions: group.transactions,
  })).sort((a, b) => b.amount - a.amount || a.name.localeCompare(b.name));
  return { total: total / 100, categories };
}
