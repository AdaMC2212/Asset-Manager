require('./register.cjs');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const { SpendingPanel } = require('../components/SpendingPanel.tsx');
const { getSpending } = require('../lib/spending.ts');

const charge = { type: 'Expense', category: 'Food', amount: 50, isCardCharge: true, date: '2026-09-15' };
const settled = { ...charge, settlementStatus: 'Settled', settledAt: '2026-09-28' };
const older = { ...settled, date: '2026-08-25', amount: 120 };
const paidLater = { ...settled, settledAt: '2026-10-01', amount: 40 };
const render = (transactions, hideValues = false) => renderToStaticMarkup(React.createElement(SpendingPanel, {
  periodLabel: 'September 2026',
  spending: getSpending(transactions, { month: '2026-09' }, '2026-09-30'),
  onSelect() {},
  hideValues,
}));

test('spending explains earlier, later and outstanding card charges with signed amounts', () => {
  const markup = render([charge, older, settled, paidLater]);
  assert.match(markup, /RM 140\.00/);
  assert.match(markup, /Unpaid card purchases<\/dt><dd>− RM 50\.00/);
  assert.match(markup, /Card purchases paid later<\/dt><dd>− RM 40\.00/);
  assert.match(markup, /Payments for earlier purchases<\/dt><dd>\+ RM 120\.00/);
  assert.match(markup, /Money out<\/dt><dd>RM 170\.00/);
  assert.doesNotMatch(markup, /<button[^>]+>(Purchases|Paid)<\/button>/);
});

test('a payment-only month explains the expense despite an empty ranking', () => {
  const markup = render([older]);
  assert.match(markup, /No purchases recorded/);
  assert.match(markup, /Payments for earlier purchases/);
  assert.match(markup, /Money out<\/dt><dd>RM 120\.00/);
  assert.doesNotMatch(markup, /spending-row|spending-chart/);
});

test('same-month settlements show one total without redundant payment rows', () => {
  const markup = render([settled]);
  assert.match(markup, /By purchase date/);
  assert.doesNotMatch(markup, /payment-breakdown|Money out/);
});

test('equal and opposite changes explain card timing even if the two totals match', () => {
  const markup = render([charge, { ...older, amount: 50 }]);
  assert.match(markup, /− RM 50\.00/);
  assert.match(markup, /\+ RM 50\.00/);
  assert.match(markup, /Money out<\/dt><dd>RM 50\.00/);
});

test('privacy hides chart shares, rankings, money out and every payment adjustment', () => {
  const markup = render([charge, older, settled, paidLater], true);
  assert.match(markup, /hidden/);
  assert.doesNotMatch(markup, /Food|RM|%|payment-breakdown|spending-chart/);
});
