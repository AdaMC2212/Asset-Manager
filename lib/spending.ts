import type { MoneyTransaction } from '../types';
import { localISODate } from './dates';
import { getRecognitionDate, isRecognizedExpense } from './money';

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

// Match the original expense against both dates. The separate repayment
// transfer never enters either sum. Cash flow includes the full period,
// while spending stops at today. Accumulate in sen for an exact breakdown.
export function getSpending(transactions: MoneyTransaction[], period: SpendingPeriod, today = localISODate()) {
  const groups = new Map<string, { cents: number; transactions: MoneyTransaction[] }>();
  let total = 0;
  let moneyOut = 0;
  let unpaid = 0;
  let paidLater = 0;
  let earlierPurchases = 0;
  let futureExpenses = 0;
  for (const tx of transactions) {
    if (tx.type !== 'Expense' || !inAccount(tx, period.account)) continue;
    const purchased = tx.date <= today && inPeriod(tx.date, period);
    const settled = isRecognizedExpense(tx);
    const paid = settled && inPeriod(getRecognitionDate(tx), period);
    const cents = Math.round(tx.amount * 100);
    if (paid) moneyOut += cents;

    if (!purchased) {
      if (paid && tx.date > today) futureExpenses += cents;
      else if (paid) earlierPurchases += cents;
      continue;
    }
    if (!settled) unpaid += cents;
    else if (!paid) paidLater += cents;

    const name = tx.category?.trim() || 'Uncategorized';
    const group = groups.get(name) ?? { cents: 0, transactions: [] };
    group.cents += cents;
    group.transactions.push(tx);
    groups.set(name, group);
    total += cents;
  }
  const categories: SpendingCategory[] = Array.from(groups, ([name, group]) => ({
    name, amount: group.cents / 100, share: total > 0 ? group.cents / total : 0,
    transactions: group.transactions,
  })).sort((a, b) => b.amount - a.amount || a.name.localeCompare(b.name));
  return {
    total: total / 100,
    categories,
    moneyOut: moneyOut / 100,
    unpaid: unpaid / 100,
    paidLater: paidLater / 100,
    earlierPurchases: earlierPurchases / 100,
    futureExpenses: futureExpenses / 100,
  };
}
