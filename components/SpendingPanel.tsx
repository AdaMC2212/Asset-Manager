'use client';

import React, { useState } from 'react';
import { ChevronRight } from 'lucide-react';
import type { SpendingBasis, SpendingCategory, getSpending } from '../lib/spending';

interface SpendingProps {
  spending: ReturnType<typeof getSpending> | null;
  basis: SpendingBasis;
  onChangeBasis: (value: SpendingBasis) => void;
  onSelect: (name: string) => void;
  hideValues?: boolean;
  overview?: boolean;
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

export function SpendingPanel({ spending, basis, onChangeBasis, onSelect, hideValues, overview, periodLabel }: SpendingProps) {
  const [expanded, setExpanded] = useState(false);
  const categories = spending?.categories ?? [];
  const limit = colors.length;
  const shown = expanded || !overview ? categories : categories.slice(0, limit);
  const description = basis === 'purchase' ? 'Includes unpaid card purchases' : 'Expenses by payment date';
  return (
    <section className={overview ? 'spending spending-feature' : 'spending'} aria-label="Spending by category">
      <div className="spending-heading">
        <h2>Spending by category</h2>
        <div className="spending-switch" role="group" aria-label="When to count spending">
          <button type="button" aria-pressed={basis === 'purchase'} onClick={() => onChangeBasis('purchase')}>Purchases</button>
          <button type="button" aria-pressed={basis === 'paid'} onClick={() => onChangeBasis('paid')}>Paid</button>
        </div>
      </div>
      {!spending ? <p className="spending-message" role="status">Spending data unavailable</p>
        : hideValues ? <p className="spending-message">Spending and category rankings hidden</p>
        : <>
          <div className="spending-summary">
            <strong>RM {money.format(spending.total)}</strong>
            {overview && categories.length > limit &&
              <button type="button" aria-expanded={expanded} className="spending-expand" onClick={() => setExpanded(!expanded)}>
                {expanded ? 'Show top ' + limit : 'Show all ' + categories.length}
              </button>}
            <span>{periodLabel} · {description}</span>
          </div>
          {categories.length > 0 && spending.total > 0 ? (
            <div className="spending-body">
              {overview && <SpendingChart categories={categories} />}
              <div className="spending-list">
                {shown.map((category, index) => (
                  <button key={category.name} type="button" className="spending-row" onClick={() => onSelect(category.name)}>
                    {overview && <i style={{ background: colors[index] ?? remainder }} />}
                    <span className="spending-name">{category.name}</span>
                    <strong>RM {money.format(category.amount)}</strong>
                    <span className="spending-share">{shareText(category.share)}</span>
                    <ChevronRight aria-hidden="true" />
                    {!overview && <span aria-hidden="true" className="spending-track">
                      <i style={{ width: Math.max(0, category.share * 100) + '%' }} />
                    </span>}
                  </button>
                ))}
              </div>
            </div>
          ) : <p className="spending-message">{basis === 'purchase' ? 'No purchases recorded for this period' : 'No paid expenses for this period'}</p>}
        </>}
    </section>
  );
}
