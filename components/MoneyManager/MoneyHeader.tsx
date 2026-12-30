'use client';

import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

interface MoneyHeaderProps {
  monthLabel: string;
  account: string;
  isCustomDateMode: boolean;
  onPrevMonth: () => void;
  onNextMonth: () => void;
}

export const MoneyHeader: React.FC<MoneyHeaderProps> = ({ monthLabel, account, isCustomDateMode, onPrevMonth, onNextMonth }) => (
  <div className="money-toolbar">
    <h2 className="text-base font-semibold">Summary{account !== 'All' ? ' · ' + account : ''}</h2>
    {isCustomDateMode ? <span className="text-xs">{monthLabel}</span> : (
      <div className="workspace-period">
        <button type="button" onClick={onPrevMonth} aria-label="Previous month" title="Previous month" className="workspace-icon-button"><ChevronLeft size={18} /></button>
        <strong>{monthLabel}</strong>
        <button type="button" onClick={onNextMonth} aria-label="Next month" title="Next month" className="workspace-icon-button"><ChevronRight size={18} /></button>
      </div>
    )}
  </div>
);
