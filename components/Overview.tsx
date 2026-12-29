'use client';

import React, { useState } from 'react';
import { ArrowRight, ArrowUpRight, ChevronRight, CreditCard, Wallet } from 'lucide-react';
import { CashFlowSummary, MoneyManagerData, PortfolioSummary } from '../types';
import { MoneyViewRequest } from '../types/ui';
import { getOverviewSummary } from '../lib/overview';
import { localISODate } from '../lib/dates';
import { SpendingPanel } from './SpendingPanel';
import { getSpending, SpendingBasis } from '../lib/spending';

interface OverviewProps {
  money: MoneyManagerData | null;
  portfolio: PortfolioSummary | null;
  cashFlow: CashFlowSummary | null;
  hideBalance: boolean;
  hideInvestments: boolean;
  onOpenMoney: (request?: MoneyViewRequest) => void;
  onOpenInvestments: () => void;
  onOpenFunding: () => void;
}

const amount = (value: number | undefined, hidden: boolean, decimals = 2) =>
  hidden ? '****' : value === undefined ? 'Unavailable' : value.toLocaleString('en-US', {
    minimumFractionDigits: decimals, maximumFractionDigits: decimals,
  });

const formatDate = (date: string) =>
  new Date(`${date}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

export const Overview: React.FC<OverviewProps> = ({
  money, portfolio, cashFlow, hideBalance, hideInvestments, onOpenMoney,
  onOpenInvestments, onOpenFunding,
}) => {
  const [basis, setBasis] = useState<SpendingBasis>('purchase');
  const date = new Date();
  const today = localISODate(date);
  const month = today.slice(0, 7);
  const spending = React.useMemo(() => money ? getSpending(money.transactions, { month }, basis, today) : null, [money, month, basis, today]);
  const monthLabel = date.toLocaleDateString('en-GB', { month: 'long' });
  const summary = getOverviewSummary(money, portfolio, cashFlow, date);
  const { cashAccounts, latestConversion, recentTransactions } = summary;
  const reverseConversion = latestConversion && latestConversion.amountMYR < 0 && latestConversion.amountUSD < 0;
  const conversionFrom = reverseConversion ? 'USD' : 'MYR';
  const conversionTo = reverseConversion ? 'MYR' : 'USD';
  const moneyValue = (value: number, decimals = 2) => amount(money ? value : undefined, hideBalance, decimals);
  const investmentValue = (value: number, decimals = 2) => amount(portfolio ? value : undefined, hideInvestments, decimals);
  const profit = portfolio && !hideInvestments && summary.unrealizedPL > 0 ? '+' : '';
  const profitClass = hideInvestments || !portfolio ? '' : summary.unrealizedPL >= 0 ? 'overview-positive' : 'overview-negative';
  const recent = recentTransactions[0];
  const maxFlow = Math.max(summary.income, summary.expense, 1);
  const flowRows = [{ label: 'Income', value: summary.income }, { label: 'Paid expenses', value: summary.expense }];
  const transactionAccount = (transaction: NonNullable<typeof recent>) =>
    transaction.type === 'Income' ? transaction.toAccount : transaction.fromAccount;
  const transactionAmount = (transaction: NonNullable<typeof recent>, currency = false) =>
    `${hideBalance ? '' : transaction.type === 'Income' ? '+' : transaction.type === 'Expense' ? '-' : ''}${currency ? 'MYR ' : ''}${amount(transaction.amount, hideBalance)}`;

  return (
    <div className="overview">
      <section className="overview-summaries" aria-label="Currency summaries">
        <button type="button" className="overview-metric" onClick={() => onOpenMoney()}>
          <span className="overview-currency-heading"><Wallet size={20} />Cash &amp; wallets · MYR</span>
          <strong>{moneyValue(summary.cashBalance)}</strong>
          <small>{money ? cashAccounts.length + (cashAccounts.length === 1 ? ' account' : ' accounts') : 'Money data unavailable'}</small>
        </button>
        <button type="button" className="overview-metric overview-desktop-only" onClick={() => onOpenMoney({ kind: 'cards' })}>
          <span>Card outstanding · MYR</span>
          <strong>{moneyValue(summary.outstanding)}</strong>
          <small>Statement {moneyValue(summary.statement)}</small>
        </button>
        <button type="button" className="overview-metric" onClick={onOpenInvestments}>
          <span className="overview-currency-heading"><ArrowUpRight size={20} />Portfolio · USD</span>
          <strong>{amount(portfolio?.netWorth, hideInvestments)}</strong>
          <small className="overview-desktop-only">Holdings and cash</small>
          <small className={'overview-mobile-only ' + profitClass}>{profit}{investmentValue(summary.unrealizedPercent)}{hideInvestments || !portfolio ? '' : '%'} unrealized</small>
        </button>
        <button type="button" className="overview-metric overview-desktop-only" onClick={onOpenInvestments}>
          <span>Unrealized P/L · USD</span>
          <strong className={profitClass}>{profit}{investmentValue(summary.unrealizedPL)}</strong>
          <small>{profit}{investmentValue(summary.unrealizedPercent)}{hideInvestments || !portfolio ? '' : '%'} on open holdings</small>
        </button>
      </section>
      <div className="overview-body">
        <div className="overview-primary">
          <SpendingPanel overview spending={spending} basis={basis} onChangeBasis={setBasis}
            hideValues={hideBalance} periodLabel={monthLabel}
            onSelect={name => onOpenMoney({ kind: 'category', name, basis })} />
          <section className="overview-activity" aria-labelledby="overview-activity-title">
          <div className="overview-section-heading"><h2 id="overview-activity-title">Recent activity</h2><button type="button" className="overview-text-action focus-ring" onClick={() => onOpenMoney({ kind: 'history' })}>View all</button></div>
          {recent ? <>
            <div className="overview-desktop-only overview-table-wrap">
              <table className="overview-activity-table">
                <thead><tr><th>Date</th><th>Transaction</th><th>Account</th><th>Amount · MYR</th><th><span className="sr-only">Open transaction</span></th></tr></thead>
                <tbody>{recentTransactions.map((transaction) => <tr key={transaction.id}>
                  <td>{formatDate(transaction.date)}</td>
                  <td>{transaction.category}</td>
                  <td>{transactionAccount(transaction) || '-'}</td>
                  <td className={!hideBalance && transaction.type === 'Income' ? 'overview-positive' : ''}>{transactionAmount(transaction)}</td>
                  <td><button type="button" className="overview-row-action focus-ring" title={`View ${transaction.category}`} aria-label={`View ${transaction.category} transaction`} onClick={() => onOpenMoney({ kind: 'transaction', transaction })}><ChevronRight size={16} strokeWidth={1.6} /></button></td>
                </tr>)}</tbody>
              </table>
            </div>
            <button type="button" className="overview-finance-row overview-mobile-only focus-ring" onClick={() => onOpenMoney({ kind: 'transaction', transaction: recent })}>
              <span className="overview-account-mark">{recent.category.charAt(0)}</span>
              <span className="overview-row-description"><strong>{recent.category}</strong><small>{recent.date === localISODate(date) ? 'Today' : formatDate(recent.date)} / {transactionAccount(recent)}</small></span>
              <span className="overview-row-amount"><strong className={!hideBalance && recent.type === 'Income' ? 'overview-positive' : ''}>{transactionAmount(recent, true)}</strong><small>{recent.type}</small></span>
            </button>
          </> : <p className="overview-empty">{money ? 'No transactions yet.' : 'Transactions unavailable.'}</p>}
        </section>

        </div>
        <div className="overview-secondary">
          <section className="overview-cash-flow" aria-labelledby="overview-cash-flow-title">
            <div className="overview-section-heading">
              <h2 id="overview-cash-flow-title">{monthLabel} cash flow</h2><span>MYR</span>
            </div>
            <div className="flow-comparison">
              {flowRows.map(({ label, value }) => (
                <div key={label} className="flow-line">
                  <span>{label}</span>
                  <span className="overview-flow-bar" aria-hidden="true">
                    {!hideBalance && money && <span style={{ width: value / maxFlow * 100 + '%' }} />}
                  </span>
                  <strong>{moneyValue(value)}</strong>
                </div>
              ))}
              <div className="flow-net"><span>{!hideBalance && summary.net < 0 ? 'Shortfall' : 'Net cash flow'}</span>
                <strong className={hideBalance || !money ? '' : summary.net < 0 ? 'overview-negative' : 'overview-positive'}>{moneyValue(summary.net)}</strong>
              </div>
            </div>
          </section>
          <section className="overview-attention" aria-label="Card balances">
            {money ? <button type="button" className="overview-statement" onClick={() => onOpenMoney({ kind: 'cards' })}>
              <span className="statement-label"><CreditCard />Card statement<ChevronRight /></span>
              <span className="statement-figures">
                <span>Billed &amp; unpaid<strong className={!hideBalance && summary.statement > 0 ? 'overview-negative' : ''}>RM {moneyValue(summary.statement)}</strong></span>
                <span>Unbilled<strong>RM {moneyValue(summary.outstanding - summary.statement)}</strong></span>
              </span>
            </button> : <p className="overview-empty">Card data unavailable</p>}
          </section>
          <section className="overview-conversion" aria-labelledby="overview-conversion-title">
            <div className="overview-section-heading"><h2 id="overview-conversion-title">Latest conversion</h2>
              <button type="button" className="overview-text-action" onClick={onOpenFunding}>History</button></div>
            {latestConversion ? <button type="button" className="overview-conversion-details" onClick={onOpenFunding}>
              <strong>{conversionFrom} {amount(reverseConversion ? -latestConversion.amountUSD : latestConversion.amountMYR, hideInvestments)}
                <ArrowRight />{conversionTo} {amount(reverseConversion ? -latestConversion.amountMYR : latestConversion.amountUSD, hideInvestments)}
              </strong>
              <small>{formatDate(latestConversion.date)} · {amount(latestConversion.rate, hideInvestments, 4)} MYR / USD</small>
            </button> : <p className="overview-empty">{cashFlow ? 'No conversions recorded' : 'Funding data unavailable'}</p>}
          </section>
          <section className="overview-accounts overview-desktop-only" aria-labelledby="overview-accounts-title">
            <div className="overview-section-heading"><h2 id="overview-accounts-title">Accounts</h2>
              <button type="button" className="overview-text-action" onClick={() => onOpenMoney({ kind: 'accounts' })}>View all</button></div>
            {cashAccounts.length ? cashAccounts.slice(0, 3).map(account => (
              <button key={account.name} type="button" className="overview-finance-row" onClick={() => onOpenMoney({ kind: 'accounts' })}>
                <span className="overview-account-mark">{account.name.charAt(0)}</span>
                <span className="overview-row-description"><strong>{account.name}</strong><small>{account.category}</small></span>
                <strong className="overview-row-amount">RM {amount(account.currentBalance, hideBalance)}</strong>
              </button>
            )) : <p className="overview-empty">{money ? 'No cash accounts yet' : 'Accounts unavailable'}</p>}
          </section>
        </div>
      </div>
    </div>
  );
};
