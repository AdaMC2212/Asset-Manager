require('./register.cjs');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const { AccountList } = require('../components/MoneyManager/AccountList.tsx');
const { groupAccounts, formatBalance } = require('../lib/accountBalances.ts');

const account = (name, category, currentBalance) => ({
  name, category, currentBalance, initialBalance: 9999, logoUrl: '',
});
const wallet = account('Alfa', 'eWallet', 50);
const bank = account('Zenith', 'Bank', 150);
const debit = account('Debit', 'Debit Card', 0);
const card = account('Visa', ' Credit CARD ', -70);
const other = account('Deposit', 'Other', 100);
const render = (accounts, hideValues = false) => renderToStaticMarkup(React.createElement(AccountList, {
  accounts, totalBalance: accounts.reduce((sum, row) => sum + row.currentBalance, 0), hideValues,
}));

test('groups current MYR balances without counting credit cards or other accounts as cash', () => {
  const accounts = [wallet, card, bank, other, debit];
  const groups = groupAccounts(accounts);
  assert.deepEqual(groups.map(group => [group.key, group.total]), [['cash', 200], ['other', 100], ['cards', -70]]);
  assert.deepEqual(groups[0].rows, [bank, wallet, debit]);
  assert.deepEqual(accounts, [wallet, card, bank, other, debit], 'the source order is preserved');
  const html = render(accounts);
  assert.match(html, /Net balance.*RM 230\.00/);
  assert.match(html, /Zenith.*75\.0%.*Alfa.*25\.0%/);
  assert.match(html, /Amount owed.*−RM 70\.00/);
  assert.doesNotMatch(html, /9,999/);
});

test('overdraft and empty cash accounts keep signed amounts and omit misleading percentages', () => {
  const overdrawn = account('Current', 'Bank', -10);
  const html = render([bank, overdrawn, debit]);
  assert.match(html, /RM 140\.00/);
  assert.match(html, /−RM 10\.00/);
  assert.doesNotMatch(html, /account-share|%/);
  assert.doesNotMatch(render([debit, account('Empty', 'Cash', 0)]), /NaN|Infinity|%/);
  assert.match(render([]), /No accounts available/);
});

test('credits and cleared cards remain distinct from debt and contribute their signed amounts once', () => {
  const credit = account('Refund', 'Credit Card', 30.15);
  const cleared = account('Cleared', 'Credit Card', 0);
  const html = render([bank, card, credit, cleared]);
  assert.match(html, /Net balance.*RM 110\.15/);
  assert.match(html, /Credit cards.*−RM 39\.85/);
  assert.match(html, /In credit.*RM 30\.15/);
  assert.match(html, /No balance.*RM 0\.00/);
  assert.equal(formatBalance(-1200.1), '−RM 1,200.10');
});

test('privacy removes amount, share, status, color and value-based ordering', () => {
  const html = render([bank, wallet, card], true);
  assert.match(html, /RM \*\*\*\*/);
  assert.match(html, /Alfa.*Zenith/);
  assert.doesNotMatch(html, /RM \d|%|account-share|overview-negative|Amount owed|In credit|−/);
});

test('currency subtotals reconcile to the sen, including small shares', () => {
  const accounts = [account('A', 'Cash', 0.10), account('B', 'Wallet', 0.20)];
  assert.equal(groupAccounts(accounts)[0].total, 0.30);
  assert.match(render([bank, accounts[0]]), /&lt;0\.1%/);
});
