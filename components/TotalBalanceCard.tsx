'use client';

import React, { useEffect, useRef, useState } from 'react';
import { ChevronRight, Eye, EyeOff, X } from 'lucide-react';
import type { MoneyAccount } from '../types';
import { formatBalance, groupAccounts } from '../lib/accountBalances';
import { ModalPortal } from './ui/ModalPortal';
import { AccountList } from './MoneyManager/AccountList';

interface TotalBalanceCardProps {
  totalBalance: number;
  accounts: MoneyAccount[];
  hideValues: boolean;
  onTogglePrivacy: () => void;
  syncFailed?: boolean;
}

function AccountDialog({ accounts, totalBalance, hideValues, onTogglePrivacy, onClose }:
  TotalBalanceCardProps & { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  const dismiss = () => {
    dialog.current?.close();
    onClose();
  };

  return (
    <dialog role="dialog" ref={dialog} aria-labelledby="account-title" className="dialog-overlay account-dialog"
      onCancel={dismiss} onClick={event => { if (event.target === event.currentTarget) dismiss(); }}>
      <div className="account-panel">
        <header>
          <h2 id="account-title">Account balances</h2>
          <button type="button" onClick={onTogglePrivacy} className="workspace-icon-button"
            aria-label={hideValues ? 'Show account balances' : 'Hide account balances'}>
            {hideValues ? <EyeOff /> : <Eye />}
          </button>
          <button type="button" aria-label="Close account balances" onClick={dismiss} className="workspace-icon-button">
            <X />
          </button>
        </header>
        <div className="account-scroll">
          <AccountList accounts={accounts} totalBalance={totalBalance} hideValues={hideValues} />
        </div>
      </div>
    </dialog>
  );
}

export function TotalBalanceCard(props: TotalBalanceCardProps) {
  const { accounts, totalBalance, hideValues, syncFailed } = props;
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const groups = groupAccounts(accounts, hideValues);
  const close = () => {
    setOpen(false);
    trigger.current?.focus({ preventScroll: true });
  };

  return (
    <>
      <section className="money-balance" aria-label="Current balances">
        <button type="button" ref={trigger} className="money-balance-button focus-ring"
          aria-haspopup="dialog" onClick={() => setOpen(true)}>
          <span className="balance-main">
            <span>Net balance</span>
            <strong className={!hideValues && totalBalance < 0 ? 'overview-negative' : ''}>
              {formatBalance(totalBalance, hideValues)}
            </strong>
          </span>
          {groups.length > 1 && groups.map(group => (
            <span className="balance-component" key={group.key}>
              <span>{group.label}</span>
              <strong className={!hideValues && group.total < 0 ? 'overview-negative' : ''}>
                {formatBalance(group.total, hideValues)}
              </strong>
            </span>
          ))}
          <span className="balance-link">
            {accounts.length} {accounts.length === 1 ? 'account' : 'accounts'} <ChevronRight aria-hidden="true" />
          </span>
        </button>
        {syncFailed ? <span role="status" className="overview-negative">Sync incomplete</span> : null}
      </section>
      {open && <ModalPortal><AccountDialog {...props} onClose={close} /></ModalPortal>}
    </>
  );
}
