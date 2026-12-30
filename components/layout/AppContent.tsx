'use client';

import React from 'react';

interface AppContentProps {
  children: React.ReactNode;
}

export const AppContent: React.FC<AppContentProps> = ({ children }) => {
  return (
    <main className="workspace-content">
      <div className="space-y-4 md:space-y-6">{children}</div>
    </main>
  );
};
