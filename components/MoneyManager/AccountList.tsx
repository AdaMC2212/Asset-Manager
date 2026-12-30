import React, { useState } from 'react';
import { Banknote, CreditCard, Landmark, Wallet } from 'lucide-react';
import type { MoneyAccount } from '../../types';
import { formatBalance, groupAccounts } from '../../lib/accountBalances';

function AccountMark({ account }: { account: MoneyAccount }) {
  const [failedUrl, setFailedUrl] = useState('');
  const Icon = /card/i.test(account.category) ? CreditCard
    : /bank/i.test(account.category) ? Landmark
    : /cash/i.test(account.category) ? Banknote : Wallet;
  return (
    <span className="account-mark" aria-hidden="true">
      {account.logoUrl && failedUrl !== account.logoUrl
        ? <img src={account.logoUrl} alt="" width={24} height={24} referrerPolicy="no-referrer"
            onError={() => setFailedUrl(account.logoUrl)} />
        : <Icon size={16} />}
    </span>
  );
}

function CashShare({ share }: { share: number }) {
  const label = share > 0 && share < 0.001 ? '<0.1%' : (share * 100).toFixed(1) + '%';
  return (
    <span className="account-share">
      <span aria-hidden="true"><i style={{ width: (share * 100) + '%' }} /></span>
      {label}<span className="sr-only"> of cash and wallets</span>
    </span>
  );
}

type AccountListProps = {
  accounts: MoneyAccount[];
  totalBalance: number;
  hideValues?: boolean;
};

export function AccountList({ accounts, totalBalance, hideValues }: AccountListProps) {
  const groups = groupAccounts(accounts, hideValues);
  if (!accounts.length) return <p className="workspace-empty">No accounts available</p>;

  return (
    <div className="account-ledger">
      <div className="account-overview">
        <div><span>Net balance</span><span>{accounts.length} {accounts.length === 1 ? 'account' : 'accounts'} · MYR</span></div>
        <strong className={!hideValues && totalBalance < 0 ? 'overview-negative' : ''}>
          {formatBalance(totalBalance, hideValues)}
        </strong>
      </div>
      {groups.map(group => (
        <section key={group.key} className="account-group" aria-label={group.label}>
          <div className="account-subtotal">
            <h4>{group.label}</h4>
            {groups.length > 1 && group.rows.length > 1 && <strong className={!hideValues && group.total < 0 ? 'overview-negative' : ''}>
              {formatBalance(group.total, hideValues)}
            </strong>}
          </div>
          <ul>
            {group.rows.map(account => {
              const balance = account.currentBalance;
              const description = group.key !== 'cards' || hideValues ? account.category
                : balance < 0 ? 'Amount owed' : balance > 0 ? 'In credit' : 'No balance';
              return (
                <li className="workspace-account-row" key={account.name}>
                  <AccountMark account={account} />
                  <div className="account-identity">
                    <strong>{account.name}</strong>
                    <small>{description}</small>
                  </div>
                  <div className="account-amount">
                    <strong className={!hideValues && balance < 0 ? 'overview-negative' : ''}>
                      {formatBalance(balance, hideValues)}
                    </strong>
                    {group.showShares && <CashShare share={Math.round(balance * 100) / Math.round(group.total * 100)} />}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
