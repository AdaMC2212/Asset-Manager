'use client';

import React from 'react';
import { TrendingUp, Wallet } from 'lucide-react';
import { AppModule } from '../../types/ui';

interface AppSidebarProps {
  activeModule: AppModule;
  onSelectModule: (module: AppModule) => void;
}

export const AppSidebar: React.FC<AppSidebarProps> = ({
  activeModule, onSelectModule,
}) => {
  const items = [
    { label: 'Cash Flow', icon: Wallet, module: 'manager' },
    { label: 'Invest', icon: TrendingUp, module: 'investment' },
  ] as const;

  return (
    <nav className="workspace-navigation" aria-label="Primary navigation">
      <button type="button" className="workspace-mark focus-ring" onClick={() => onSelectModule('manager')} aria-label="AssetManager home" title="AssetManager home"><span>A</span><strong>AssetManager</strong></button>
      <div className="workspace-nav-items">
        {items.map(({ label, icon: Icon, module }) => {
          const active = activeModule === module;
          return (
            <button
              key={module}
              type="button"
              className={`workspace-nav-item focus-ring${active ? ' is-active' : ''}`}
              aria-current={active ? 'page' : undefined}
              title={label}
              onClick={() => onSelectModule(module)}
            >
              <Icon size={20} strokeWidth={1.5} aria-hidden="true" />
              <span>{label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
