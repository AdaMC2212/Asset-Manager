'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { AlertCircle, ArrowRight, Lock } from 'lucide-react';
import { AddTradeModal } from '../components/AddTradeModal';
import { CommandPalette } from '../components/CommandPalette';
import { AppWorkspace } from '../components/layout/AppWorkspace';
import { getCashFlowData, getMoneyManagerData, getPortfolioData, checkDatabaseStatus } from './actions';
import { CashFlowSummary, MoneyManagerData, PortfolioSummary } from '../types';
import { AppModule, CommandSearchItem, InvestmentTab, QuickActionType } from '../types/ui';
import { WorkspaceModeProvider } from '../components/WorkspaceMode';

const LockScreen = ({ onUnlock }: { onUnlock: () => void }) => {
  const [pin, setPin] = useState('');
  const [error, setError] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const envPin = process.env.NEXT_PUBLIC_APP_PASSWORD;
    const targetPin = envPin || 'admin';

    if (pin === targetPin) {
      onUnlock();
      return;
    }

    setError(true);
    setPin('');
  };

  return (
    <div className="ambient-bg relative flex min-h-screen items-center justify-center p-4">
      <div className="panel-elevated relative w-full max-w-md overflow-hidden rounded-3xl p-8 sm:p-10">

        <div className="relative z-10">
          <div className="mb-6">
            <h1 className="text-2xl font-semibold">AssetManager</h1>
            <p className="mt-2 text-sm text-[var(--text-secondary)]">Enter your PIN to unlock this workspace</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label htmlFor="workspace-pin" className="mb-2 block text-sm font-medium text-[var(--text-secondary)]">PIN</label>
              <div className="relative">
                <input
                  id="workspace-pin"
                  type="password"
                  inputMode={/^\d+$/.test(process.env.NEXT_PUBLIC_APP_PASSWORD || 'admin') ? 'numeric' : 'text'}
                  autoComplete="current-password"
                  value={pin}
                  onChange={(event) => {
                    setPin(event.target.value);
                    setError(false);
                  }}
                  className="focus-ring w-full rounded-lg border border-[var(--border-soft)] bg-[var(--bg-base)] px-4 py-3 text-center text-xl tracking-[0.2em] text-[var(--text-primary)] placeholder:tracking-normal"
                  placeholder="****"
                  autoFocus
                />
                <Lock className="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
              </div>
            </div>

            {error ? (
              <div className="flex items-center justify-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-sm text-rose-300">
                <AlertCircle className="h-4 w-4" />
                Incorrect PIN. Try again.
              </div>
            ) : null}

            <button
              type="submit"
              className="focus-ring w-full rounded-lg bg-[var(--accent-primary)] px-4 py-3 text-sm font-semibold text-white shadow-[var(--shadow-soft)] transition hover:bg-[var(--accent-secondary)]"
            >
              Unlock workspace
            </button>
          </form>

          <div className="mt-8 border-t border-[var(--border-soft)] pt-5 text-center">
            <Link
              href="/demo"
              className="focus-ring inline-flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-[var(--text-secondary)] transition hover:text-[var(--text-primary)]"
            >
              Explore sample data
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export default function Home() {
  const [isLocked, setIsLocked] = useState(true);
  const [data, setData] = useState<PortfolioSummary | null>(null);
  const [cashFlowData, setCashFlowData] = useState<CashFlowSummary | null>(null);
  const [moneyData, setMoneyData] = useState<MoneyManagerData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<Date | null>(null);
  const [isAddTradeOpen, setIsAddTradeOpen] = useState(false);
  const [isCommandOpen, setIsCommandOpen] = useState(false);
  const [addTransactionRequested, setAddTransactionRequested] = useState(false);
  const handleAddTransactionHandled = useCallback(() => setAddTransactionRequested(false), []);
  const [dbStatus, setDbStatus] = useState<{ configured: boolean; initialized: boolean; isDemo?: boolean } | null>(null);
  const fetchInFlight = useRef(false);
  const hasLoaded = useRef(false);
  const readOnly = dbStatus?.isDemo !== false;

  const [activeModule, setActiveModule] = useState<AppModule>('overview');
  const [activeInvTab, setActiveInvTab] = useState<InvestmentTab>('dashboard');
  const [hideBalance, setHideBalance] = useState(false);
  const [hideInvestments, setHideInvestments] = useState(false);

  const searchItems = useMemo<CommandSearchItem[]>(() => {
    const items: CommandSearchItem[] = [
      { id: 'module-overview', name: 'Overview', type: 'module', module: 'overview', keywords: ['home', 'summary'] },
      { id: 'module-manager', name: 'Money Manager', type: 'module', module: 'manager', keywords: ['wallet', 'expenses'] },
      { id: 'module-investment', name: 'Investments', type: 'module', module: 'investment', keywords: ['portfolio', 'holdings'] },
      { id: 'module-funding', name: 'Cash Flow', type: 'module', module: 'investment', keywords: ['funding', 'conversion'] },
      { id: 'action-add-trade', name: 'Add Trade', type: 'action', action: 'add_trade', module: 'investment' },
      { id: 'action-add-transaction', name: 'Add Transaction', type: 'action', action: 'add_transaction', module: 'manager' },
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

    return readOnly ? items.filter((item) => item.action !== 'add_trade' && item.action !== 'add_transaction') : items;
  }, [data, readOnly]);

  const fetchData = useCallback(async (options?: { silent?: boolean }) => {
    if (fetchInFlight.current) return;
    fetchInFlight.current = true;
    const silent = options?.silent ?? false;
    if (!silent && !hasLoaded.current) {
      setLoading(true);
    }

    try {
      const status = await checkDatabaseStatus();
      setDbStatus(status);

      if (!status.configured || !status.initialized || status.error) {
        throw new Error('Database is unavailable.');
      }

      const [portfolioResult, cashFlowResult, moneyResult] = await Promise.allSettled([
        getPortfolioData(),
        getCashFlowData(),
        getMoneyManagerData(),
      ]);

      if (portfolioResult.status === 'fulfilled') setData(portfolioResult.value);
      if (cashFlowResult.status === 'fulfilled') setCashFlowData(cashFlowResult.value);
      if (moneyResult.status === 'fulfilled') setMoneyData(moneyResult.value);
      const failed = [
        portfolioResult.status === 'rejected' ? 'investments' : '',
        cashFlowResult.status === 'rejected' ? 'cash flow' : '',
        moneyResult.status === 'rejected' ? 'money accounts' : '',
      ].filter(Boolean);
      setError(failed.length ? `Sync failed for ${failed.join(', ')}. Last available data is shown; refresh to retry.` : null);
      if (failed.length === 0) setLastSyncedAt(new Date());
      hasLoaded.current = true;
    } catch (err) {
      setError('Sync failed. Last available data is shown; check the connection and refresh to retry.');
    } finally {
      fetchInFlight.current = false;
      setLoading(false);
    }
  }, []);

  const handleAction = useCallback(
    (action?: QuickActionType) => {
      if (!action) return;

      if (action === 'add_trade') {
        if (readOnly) return;
        setActiveModule('investment');
        setIsAddTradeOpen(true);
        return;
      }

      if (action === 'add_transaction') {
        if (readOnly) return;
        setAddTransactionRequested(true);
        setActiveModule('manager');
        return;
      }

      if (action === 'refresh') {
        fetchData();
      }
    },
    [fetchData, readOnly],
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
    if (isLocked) return;

    fetchData();
    const interval = setInterval(() => {
      fetchData({ silent: true });
    }, 60_000);
    return () => clearInterval(interval);
  }, [fetchData, isLocked]);

  if (isLocked) {
    return <LockScreen onUnlock={() => setIsLocked(false)} />;
  }

  return (
    <WorkspaceModeProvider value={readOnly}>
      <AppWorkspace
        isDemo={dbStatus?.isDemo}
        data={data}
        cashFlowData={cashFlowData}
        moneyData={moneyData}
        loading={loading}
        error={error}
        lastSyncedAt={lastSyncedAt}
        activeModule={activeModule}
        activeInvTab={activeInvTab}
        hideBalance={hideBalance}
        hideInvestments={hideInvestments}
        onSelectModule={setActiveModule}
        onSelectInvTab={setActiveInvTab}
        onToggleHideBalance={() => setHideBalance((prev) => !prev)}
        onToggleHideInvestments={() => setHideInvestments((prev) => !prev)}
        onOpenSearch={() => setIsCommandOpen(true)}
        onOpenAddTrade={() => { if (!readOnly) setIsAddTradeOpen(true); }}
        onRefresh={fetchData}
        addTransactionRequested={addTransactionRequested}
        onAddTransactionHandled={handleAddTransactionHandled}
      />

      <AddTradeModal isOpen={isAddTradeOpen} onClose={() => setIsAddTradeOpen(false)} onSuccess={fetchData} />

      <CommandPalette
        isOpen={isCommandOpen}
        onClose={() => setIsCommandOpen(false)}
        onSelectModule={setActiveModule}
        onSelectInvestmentTab={setActiveInvTab}
        onRunAction={handleAction}
        searchItems={searchItems}
      />
    </WorkspaceModeProvider>
  );
}
 
