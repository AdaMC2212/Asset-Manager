'use client';

import React from 'react';
import { SpendingPanel } from '../SpendingPanel';

interface MoneyBreakdownPanelProps extends React.ComponentProps<typeof SpendingPanel> {
  fullBreakdown: { name: string; value: number }[];
  onSelectNet: (name: string) => void;
  displayValue: (value: number) => string;
}

export function MoneyBreakdownPanel({ fullBreakdown, onSelectNet, displayValue, ...props }: MoneyBreakdownPanelProps) {
  return (
    <div className="workspace-section">
      <SpendingPanel {...props} />
      {!props.hideValues && fullBreakdown.length > 0 && <details className="net-categories">
        <summary>Net cash flow by category</summary>
        {fullBreakdown.map(entry => (
          <button type="button" key={entry.name} onClick={() => onSelectNet(entry.name)}>
            <span>{entry.name}</span>
            <span className={entry.value < 0 ? 'overview-positive' : ''}>
              {entry.value < 0 ? '+' : entry.value > 0 ? '−' : ''}{displayValue(Math.abs(entry.value))}
            </span>
          </button>
        ))}
      </details>}
    </div>
  );
}
