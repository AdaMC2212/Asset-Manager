import type { MoneyAccount } from '../types';

export type AccountGroup = 'cash' | 'other' | 'cards';

const labels = { cash: 'Cash and wallets', other: 'Other accounts', cards: 'Credit cards' };

export function accountGroup(category: string): AccountGroup {
  const type = category.trim().toLowerCase();
  if (type === 'credit card') return 'cards';
  if (type === 'debit card' || /bank|wallet|cash/.test(type)) return 'cash';
  return 'other';
}

// Only current balances belong here. Unpaid transactions are already reflected
// in the card account and must never be deducted a second time.
export function groupAccounts(accounts: MoneyAccount[], hidden = false) {
  const groups: Record<AccountGroup, MoneyAccount[]> = { cash: [], other: [], cards: [] };
  for (const account of accounts) groups[accountGroup(account.category)].push(account);

  return (['cash', 'other', 'cards'] as const).filter(key => groups[key].length).map(key => {
    const rows = groups[key];
    rows.sort((a, b) => {
      const byName = () => a.name.localeCompare(b.name);
      if (hidden) return byName();
      return (key === 'cards' ? a.currentBalance - b.currentBalance : b.currentBalance - a.currentBalance) || byName();
    });
    const cents = rows.reduce((sum, row) => sum + Math.round(row.currentBalance * 100), 0);
    // With an overdraft the positive balances can add up to more than 100%.
    const showShares = !hidden && key === 'cash' && rows.length > 1 && cents > 0 &&
      rows.every(row => row.currentBalance >= 0);
    return { key, label: labels[key], rows, total: cents / 100, showShares };
  });
}

const amount = new Intl.NumberFormat('en-MY', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function formatBalance(value: number, hidden?: boolean) {
  if (hidden) return 'RM ****';
  return (value < 0 ? '−RM ' : 'RM ') + amount.format(Math.abs(value));
}
