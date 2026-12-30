'use client';

import React, { useState } from 'react';
import { ChevronRight } from 'lucide-react';
import type { SpendingCategory, getSpending } from '../lib/spending';

interface SpendingProps {
  spending: ReturnType<typeof getSpending>;
  onSelect: (name: string) => void;
  hideValues?: boolean;
  periodLabel: string;
}

// The same marks identify the top categories on the chart and the ledger.
const colors = ['#83acff', '#70d4cb', '#c5b9ec', '#e5bd85'];
const remainder = '#737e8b';
const money = new Intl.NumberFormat('en-MY', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const shareText = (share: number) => share > 0 && share < 0.001 ? '<0.1%' : (share * 100).toFixed(1) + '%';

function SpendingChart({ categories }: { categories: SpendingCategory[] }) {
  const segments = categories.slice(0, colors.length).map(c => c.share);
  if (categories.length > colors.length) segments.push(categories.slice(colors.length).reduce((sum, c) => sum + c.share, 0));
  let offset = 0;
  return (
    <div className="spending-chart" aria-hidden="true">
      <svg viewBox="0 0 120 120">
        {segments.map((share, index) => {
          const start = offset;
          offset += share * 100;
          const gap = segments.length === 1 ? 0 : Math.min(0.9, share * 20);
          return <circle key={index} cx="60" cy="60" r="51" fill="none" stroke={colors[index] ?? remainder}
            strokeWidth="13" pathLength="100" transform="rotate(-90 60 60)"
            strokeDasharray={Math.max(0, share * 100 - gap) + ' 100'} strokeDashoffset={-start - gap / 2} />;
        })}
      </svg>
      <div><strong>{shareText(categories[0].share)}</strong><span>{categories[0].name}</span></div>
      <div className="spending-strip">
        {segments.map((share, index) => <span key={index} style={{ flex: share, background: colors[index] ?? remainder }} />)}
      </div>
    </div>
  );
}

function PaymentBreakdown({ spending }: Pick<SpendingProps, 'spending'>) {
  const { unpaid, paidLater, earlierPurchases, futureExpenses, moneyOut } = spending;
  const adjustments = [
    { label: 'Unpaid card purchases', value: -unpaid },
    { label: 'Card purchases paid later', value: -paidLater },
    { label: 'Payments for earlier purchases', value: earlierPurchases },
    { label: 'Future-dated expenses', value: futureExpenses },
  ].filter(row => row.value !== 0);
  if (!adjustments.length) return null;

  return (
    <dl className="payment-breakdown" aria-label="How spending adds up to money out">
      {adjustments.map(({ label, value }) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value < 0 ? '−' : '+'} RM {money.format(Math.abs(value))}</dd>
        </div>
      ))}
      <div><dt>Money out</dt><dd>RM {money.format(moneyOut)}</dd></div>
    </dl>
  );
}

export function SpendingPanel({ spending, onSelect, hideValues, periodLabel }: SpendingProps) {
  const [expanded, setExpanded] = useState(false);
  const { categories } = spending;
  const limit = colors.length;
  const shown = expanded ? categories : categories.slice(0, limit);
  return (
    <section className="spending" aria-label="Spending by category">
      <h2>Spending by category</h2>
      {hideValues ? <p className="spending-message">Spending and category rankings hidden</p> : (
        <>
          <div className="spending-summary">
            <strong>RM {money.format(spending.total)}</strong>
            {categories.length > limit &&
              <button type="button" aria-expanded={expanded} className="spending-expand" onClick={() => setExpanded(!expanded)}>
                {expanded ? 'Show top ' + limit : 'Show all ' + categories.length}
              </button>}
            <span>By purchase date · {periodLabel}</span>
          </div>
          <PaymentBreakdown spending={spending} />
          {categories.length > 0 && spending.total > 0 ? (
            <div className="spending-body">
              <SpendingChart categories={categories} />
              <div className="spending-list">
                {shown.map((category, index) => (
                  <button key={category.name} type="button" className="spending-row" onClick={() => onSelect(category.name)}>
                    <i style={{ background: colors[index] ?? remainder }} />
                    <span className="spending-name">{category.name}</span>
                    <strong>RM {money.format(category.amount)}</strong>
                    <span className="spending-share">{shareText(category.share)}</span>
                    <ChevronRight aria-hidden="true" />
                  </button>
                ))}
              </div>
            </div>
          ) : <p className="spending-message">No purchases recorded for this period</p>}
        </>
      )}
    </section>
  );
}
