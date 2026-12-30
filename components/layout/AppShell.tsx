'use client';

import React from 'react';
import { AppContent } from './AppContent';
import { AppSidebar } from './AppSidebar';
import { AppTopbar } from './AppTopbar';
import { AppModule } from '../../types/ui';

interface AppShellProps {
  activeModule: AppModule;
  title: string;
  hideValues: boolean;
  loading: boolean;
  primaryActionLabel: string;
  primaryActionDisabled?: boolean;
  subtitle: React.ReactNode;
  syncLabel: string;
  syncFailed?: boolean;
  children: React.ReactNode;
  onSelectModule: (module: AppModule) => void;
  onOpenSearch: () => void;
  onRefresh: () => void;
  onTogglePrivacy: () => void;
  onPrimaryAction: () => void;
}

export const AppShell: React.FC<AppShellProps> = ({
  activeModule,
  title,
  hideValues,
  loading,
  primaryActionLabel,
  primaryActionDisabled,
  subtitle,
  syncLabel,
  syncFailed,
  children,
  onSelectModule,
  onOpenSearch,
  onRefresh,
  onTogglePrivacy,
  onPrimaryAction,
}) => {
  return (
    <div className="app-workspace">
        <AppSidebar
          activeModule={activeModule}
          onSelectModule={onSelectModule}
        />

        <div className="workspace-main">
          <AppTopbar
            title={title}
            hideValues={hideValues}
            loading={loading}
            primaryActionLabel={primaryActionLabel}
            primaryActionDisabled={primaryActionDisabled}
            subtitle={subtitle}
            syncLabel={syncLabel}
            syncFailed={syncFailed}
            onOpenSearch={onOpenSearch}
            onRefresh={onRefresh}
            onTogglePrivacy={onTogglePrivacy}
            onPrimaryAction={onPrimaryAction}
          />
          <AppContent>{children}</AppContent>
        </div>
    </div>
  );
};
