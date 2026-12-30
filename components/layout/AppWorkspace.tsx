'use client';

import React, { useCallback, useRef } from 'react';
import Link from 'next/link';
import { AlertCircle } from 'lucide-react';
import { AllocationChart } from '../AllocationChart';
import { HoldingsTable } from '../HoldingsTable';
import { MoneyManager } from '../MoneyManager';
import { SummaryCards } from '../SummaryCards';
import { TotalBalanceCard } from '../TotalBalanceCard';
import { CardSkeleton, TableSkeleton } from '../ui/Skeleton';
import { MoneyManagerData, PortfolioSummary } from '../../types';
import { AppModule } from '../../types/ui';
import { AppShell } from './AppShell';

interface AppWorkspaceProps {
  isDemo?: boolean;
  data: PortfolioSummary | null;
  moneyData: MoneyManagerData | null;
  loading: boolean;
  error: string | null;
  activeModule: AppModule;
  hideBalance: boolean;
  hideInvestments: boolean;
  onSelectModule: (module: AppModule) => void;
  onToggleHideBalance: () => void;
  onToggleHideInvestments: () => void;
  onOpenSearch: () => void;
  onOpenAddTrade: () => void;
  onRefresh: () => void;
  addTransactionRequested?: boolean;
  onAddTransactionHandled?: () => void;
  lastSyncedAt?: Date | null;
}

export const AppWorkspace: React.FC<AppWorkspaceProps> = ({
  isDemo,
  data,
  moneyData,
  loading,
  error,
  activeModule,
  hideBalance,
  hideInvestments,
  onSelectModule,
  onToggleHideBalance,
  onToggleHideInvestments,
  onOpenSearch,
  onOpenAddTrade,
  onRefresh,
  addTransactionRequested = false,
  onAddTransactionHandled,
  lastSyncedAt,
}) => {
  const addTransactionHandlerRef = useRef<(() => void) | null>(null);
  const registerAddHandler = useCallback((handler: (() => void) | null) => {
    addTransactionHandlerRef.current = handler;
    // A search command can arrive before MoneyManager has mounted or loaded.
    if (handler && addTransactionRequested && !isDemo) {
      handler();
      onAddTransactionHandled?.();
    }
  }, [addTransactionRequested, isDemo, onAddTransactionHandled]);

  const isMoney = activeModule === 'manager';
  const subtitle = isDemo
    ? <Link href="/" className="focus-ring overview-accent">Exit demo</Link>
    : isMoney ? 'Accounts · MYR' : 'Portfolio · USD';
  const syncLabel = error ? 'Sync incomplete' : loading ? 'Syncing...' : isDemo ? 'Demo / Read-only' :
    lastSyncedAt ? `Synced ${lastSyncedAt.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}` : 'Not synced';

  const holdings = data?.holdings ?? [];
  const topHolding = holdings.length > 0 ? [...holdings].sort((a, b) => b.allocation - a.allocation)[0] : null;
  const sectors = holdings.reduce<Record<string, number>>((acc, holding) => {
    acc[holding.sector] = (acc[holding.sector] || 0) + holding.currentValue;
    return acc;
  }, {});
  const leadSector = Object.entries(sectors).sort((a, b) => b[1] - a[1])[0];
  const leadSectorWeight = leadSector && data?.netWorth ? (leadSector[1] / data.netWorth) * 100 : 0;

  return (
    <AppShell
      activeModule={activeModule}
      title={isMoney ? 'Cash Flow' : 'Invest'}
      hideValues={isMoney ? hideBalance : hideInvestments}
      loading={loading}
      primaryActionLabel={isMoney ? 'Add transaction' : 'Add trade'}
      primaryActionDisabled={isMoney ? !moneyData : !data}
      subtitle={subtitle}
      syncLabel={syncLabel}
      syncFailed={Boolean(error)}
      onSelectModule={onSelectModule}
      onOpenSearch={onOpenSearch}
      onRefresh={onRefresh}
      onTogglePrivacy={isMoney ? onToggleHideBalance : onToggleHideInvestments}
      onPrimaryAction={isMoney ? () => addTransactionHandlerRef.current?.() : onOpenAddTrade}
    >
      {isMoney && moneyData ? <TotalBalanceCard
        totalBalance={moneyData.totalBalance}
        accounts={moneyData.accounts}
        hideValues={hideBalance}
        onTogglePrivacy={onToggleHideBalance}
        syncFailed={Boolean(error)}
      /> : null}

      {error ? (
        <div className="panel flex items-center gap-3 border-rose-500/30 bg-rose-500/10 p-4 text-rose-200">
          <AlertCircle className="h-5 w-5" />
          <p className="text-sm font-semibold">{error}</p>
        </div>
      ) : null}

      {loading ? (
        <div className="space-y-8">
          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            <CardSkeleton />
            <CardSkeleton />
            <CardSkeleton />
          </div>
          <TableSkeleton />
        </div>
      ) : (
        <>
          {isMoney && moneyData ? (
            <MoneyManager
              data={moneyData}
              loading={loading}
              onRefresh={onRefresh}
              hideValues={hideBalance}
              registerAddHandler={registerAddHandler}
            />
          ) : null}
          {isMoney && !moneyData ? <p className="workspace-empty" role="status">Cash flow data is unavailable.</p> : null}

          {!isMoney ? (
            <>
              <SummaryCards data={data} loading={loading} hideValues={hideInvestments} />
              <div className="workspace-columns">
                <div className="workspace-section">
                  <HoldingsTable data={data} hideValues={hideInvestments} />
                </div>
                <div className="workspace-stack">
                  <AllocationChart data={data} hideValues={hideInvestments} />
                  <div className="workspace-concentration">
                    <h3>Concentration</h3>
                    <p>
                      {!data ? 'Portfolio data is unavailable.' : holdings.length === 0
                        ? 'No active holdings.'
                        : `${holdings.length} ${holdings.length === 1 ? 'holding' : 'holdings'} across ${Object.keys(sectors).length} ${Object.keys(sectors).length === 1 ? 'sector' : 'sectors'}`}
                    </p>
                    {topHolding ? (
                      <p className="mt-3">
                        {`Largest position · ${topHolding.ticker} ${hideInvestments ? '****' : `${topHolding.allocation.toFixed(1)}%`}`}
                      </p>
                    ) : null}
                    {leadSector ? (
                      <p className="mt-3">
                        {`Largest sector · ${leadSector[0]} ${hideInvestments ? '****' : `${leadSectorWeight.toFixed(1)}%`}`}
                      </p>
                    ) : null}
                  </div>
                </div>
              </div>
            </>
          ) : null}
        </>
      )}
    </AppShell>
  );
};
