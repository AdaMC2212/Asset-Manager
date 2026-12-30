'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { WorkspaceModeProvider } from '../../components/WorkspaceMode';
import { workspacePages } from '../../lib/navigation';
import { CommandPalette } from '../../components/CommandPalette';
import { AppWorkspace } from '../../components/layout/AppWorkspace';
import { getMoneyManagerData, getPortfolioData } from '../actions';
import { MoneyManagerData, PortfolioSummary } from '../../types';
import { AppModule, CommandSearchItem, QuickActionType } from '../../types/ui';

const fallbackPortfolio: PortfolioSummary = {
  netWorth: 0,
  totalCost: 0,
  totalPL: 0,
  totalPLPercent: 0,
  cashBalance: 0,
  holdings: [],
};

const fallbackMoneyData: MoneyManagerData = {
  accounts: [],
  transactions: [],
  totalBalance: 0,
  monthlyStats: { income: 0, expense: 0, incomeGrowth: 0, expenseGrowth: 0 },
  categorySpending: [],
  graphData: [],
  upcomingBills: [],
  categories: [],
  incomeCategories: [],
  expenseCategories: [],
};

export default function DemoPage() {
  const [data, setData] = useState<PortfolioSummary | null>(null);
  const [moneyData, setMoneyData] = useState<MoneyManagerData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isCommandOpen, setIsCommandOpen] = useState(false);

  const [activeModule, setActiveModule] = useState<AppModule>('manager');
  const [hideBalance, setHideBalance] = useState(false);
  const [hideInvestments, setHideInvestments] = useState(false);

  const searchItems = useMemo<CommandSearchItem[]>(() => {
    const items: CommandSearchItem[] = [
      ...workspacePages,
      { id: 'action-refresh', name: 'Refresh Data', type: 'action', action: 'refresh' },
    ];

    for (const holding of data?.holdings || []) {
      items.push({
        id: `asset-${holding.ticker}`,
        name: holding.ticker,
        type: 'asset',
        module: 'investment',
        action: 'open_asset',
        keywords: [holding.sector, holding.assetClass],
      });
    }

    return items;
  }, [data]);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const [portfolioResult, moneyResult] = await Promise.all([
        getPortfolioData(true).catch(() => null),
        getMoneyManagerData(true).catch(() => null),
      ]);

      setData(portfolioResult || fallbackPortfolio);
      setMoneyData(moneyResult || fallbackMoneyData);
    } catch (err) {
      setError('Failed to load demo dataset.');
      setData(fallbackPortfolio);
      setMoneyData(fallbackMoneyData);
    } finally {
      setLoading(false);
    }
  }, []);

  const handleAction = useCallback(
    (action?: QuickActionType) => {
      if (!action) return;

      if (action === 'refresh') {
        fetchData();
      }
    },
    [fetchData],
  );

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setIsCommandOpen((prev) => !prev);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  return (
    <WorkspaceModeProvider value={true}>
      <AppWorkspace
        isDemo
        data={data}
        moneyData={moneyData}
        loading={loading}
        error={error}
        activeModule={activeModule}
        hideBalance={hideBalance}
        hideInvestments={hideInvestments}
        onSelectModule={setActiveModule}
        onToggleHideBalance={() => setHideBalance((prev) => !prev)}
        onToggleHideInvestments={() => setHideInvestments((prev) => !prev)}
        onOpenSearch={() => setIsCommandOpen(true)}
        onOpenAddTrade={() => {}}
        onRefresh={fetchData}
      />

      <CommandPalette
        isOpen={isCommandOpen}
        onClose={() => setIsCommandOpen(false)}
        onSelectModule={setActiveModule}
        onRunAction={handleAction}
        searchItems={searchItems}
      />
    </WorkspaceModeProvider>
  );
}
