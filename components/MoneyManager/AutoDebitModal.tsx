'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Loader2, X } from 'lucide-react';
import { addAutoDebitRule, updateAutoDebitRule } from '../../app/actions';
import { MoneyAccount, RecurringDebitRule } from '../../types';
import { localISODate } from '../../lib/dates';
import { useReadOnly } from '../WorkspaceMode';
import { useFormSession } from '../useFormSession';
import { ModalPortal } from '../ui/ModalPortal';

interface AutoDebitModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  accounts: MoneyAccount[];
  expenseCategories: string[];
  initialRule?: RecurringDebitRule | null;
}

export const AutoDebitModal: React.FC<AutoDebitModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  accounts,
  expenseCategories,
  initialRule
}) => {
  const readOnly = useReadOnly();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formData, setFormData] = useState<Partial<RecurringDebitRule>>({
    name: '',
    amount: 0,
    category: '',
    fromAccount: '',
    dayOfMonth: new Date().getDate(),
    startDate: localISODate(),
    endDate: '',
    notes: '',
    isActive: true,
  });

  const validAccounts = useMemo(
    () =>
      accounts.filter((account) => {
        const category = (account.category || '').toLowerCase();
        return ['bank', 'wallet', 'cash', 'debit card', 'credit card'].includes(category);
      }),
    [accounts]
  );

  useFormSession(isOpen, initialRule?.id || 'new', () => {
    if (initialRule) {
      setFormData(initialRule);
      return;
    }

    setFormData({
      name: '',
      amount: 0,
      category: expenseCategories[0] || '',
      fromAccount: validAccounts[0]?.name || '',
      dayOfMonth: new Date().getDate(),
      startDate: localISODate(),
      endDate: '',
      notes: '',
      isActive: true,
    });
  });

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || readOnly) return null;

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (readOnly || isSubmitting) return;
    if (!formData.name || !formData.amount || !formData.category || !formData.fromAccount || !formData.startDate || !formData.dayOfMonth) {
      return;
    }

    const payload: RecurringDebitRule = {
      id: initialRule?.id || '',
      rowIndex: initialRule?.rowIndex,
      name: formData.name.trim(),
      amount: Number(formData.amount),
      category: formData.category,
      fromAccount: formData.fromAccount,
      toAccount: '',
      scheduleType: 'Monthly',
      dayOfMonth: Number(formData.dayOfMonth),
      startDate: formData.startDate,
      endDate: formData.endDate || undefined,
      isActive: formData.isActive ?? true,
      lastProcessedOccurrence: initialRule?.lastProcessedOccurrence,
      notes: formData.notes?.trim() || '',
      createdAt: initialRule?.createdAt,
      updatedAt: initialRule?.updatedAt,
    };

    setIsSubmitting(true);
    try {
      const result = initialRule?.rowIndex
        ? await updateAutoDebitRule(initialRule.rowIndex, payload, readOnly)
        : await addAutoDebitRule(payload, readOnly);

      if (!result.success) {
        alert(result.error || 'Failed to save auto-debit rule.');
        return;
      }

      onSuccess();
      onClose();
    } catch (error) {
      alert('Failed to save auto-debit rule.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <ModalPortal>
    <div role="dialog" aria-modal="true" aria-label={initialRule ? 'Edit auto-debit rule' : 'Add auto-debit rule'} className="dialog-overlay z-[130] bg-black/70" onClick={onClose}>
      <div className="panel-elevated w-full max-w-2xl rounded-3xl" onClick={(event) => event.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-slate-800 p-6">
          <div>
            <h2 className="text-xl font-semibold text-white">{initialRule ? 'Edit auto-debit rule' : 'Add auto-debit rule'}</h2>
          </div>
          <button onClick={onClose} aria-label="Close auto-debit form" className="shrink-0 p-2 text-slate-400 transition-colors hover:text-white">
            <X className="h-6 w-6" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-6">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-400">Name</label>
              <input
                required
                className="w-full rounded-lg border border-slate-800 bg-slate-950 px-3 py-2 text-white"
                value={formData.name || ''}
                onChange={(event) => setFormData({ ...formData, name: event.target.value })}
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-slate-400">Amount (RM)</label>
              <input
                type="number"
                step="0.01"
                required
                className="w-full rounded-lg border border-slate-800 bg-slate-950 px-3 py-2 text-white"
                value={formData.amount || ''}
                onChange={(event) => setFormData({ ...formData, amount: parseFloat(event.target.value) })}
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-slate-400">Category</label>
              <select
                required
                className="w-full rounded-lg border border-slate-800 bg-slate-950 px-3 py-2 text-white"
                value={formData.category || ''}
                onChange={(event) => setFormData({ ...formData, category: event.target.value })}
              >
                <option value="">Select category</option>
                {expenseCategories.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-slate-400">Pay with</label>
              <select
                required
                className="w-full rounded-lg border border-slate-800 bg-slate-950 px-3 py-2 text-white"
                value={formData.fromAccount || ''}
                onChange={(event) => setFormData({ ...formData, fromAccount: event.target.value })}
              >
                <option value="">Select account</option>
                {validAccounts.map((account) => (
                  <option key={account.name} value={account.name}>
                    {account.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-slate-400">Start date</label>
              <input
                type="date"
                required
                className="w-full rounded-lg border border-slate-800 bg-slate-950 px-3 py-2 text-white"
                value={formData.startDate || ''}
                onChange={(event) => setFormData({ ...formData, startDate: event.target.value })}
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-slate-400">Day of month</label>
              <input
                type="number"
                min={1}
                max={31}
                required
                className="w-full rounded-lg border border-slate-800 bg-slate-950 px-3 py-2 text-white"
                value={formData.dayOfMonth || ''}
                onChange={(event) => setFormData({ ...formData, dayOfMonth: parseInt(event.target.value, 10) || 1 })}
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-slate-400">End date (optional)</label>
              <input
                type="date"
                className="w-full rounded-lg border border-slate-800 bg-slate-950 px-3 py-2 text-white"
                value={formData.endDate || ''}
                onChange={(event) => setFormData({ ...formData, endDate: event.target.value })}
              />
            </div>

            <div className="flex items-end">
              <label className="flex items-center gap-3 rounded-2xl border border-slate-800 bg-slate-950 px-4 py-3 text-sm text-slate-300">
                <input
                  type="checkbox"
                  checked={Boolean(formData.isActive)}
                  onChange={(event) => setFormData({ ...formData, isActive: event.target.checked })}
                />
                Active
              </label>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-slate-400">Notes (optional)</label>
            <textarea
              rows={3}
              className="w-full rounded-lg border border-slate-800 bg-slate-950 px-3 py-2 text-white"
              value={formData.notes || ''}
              onChange={(event) => setFormData({ ...formData, notes: event.target.value })}
            />
          </div>

          <div className="rounded-2xl border border-white/10 bg-slate-950 p-4 text-sm text-slate-300">
            This rule records a monthly expense. Card purchases appear immediately and count toward cash flow when paid.
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-3 font-semibold text-white transition-colors hover:bg-indigo-700"
          >
            {isSubmitting ? <Loader2 className="h-5 w-5 animate-spin" /> : initialRule ? 'Save rule' : 'Create rule'}
          </button>
        </form>
      </div>
    </div>
    </ModalPortal>
  );
};
