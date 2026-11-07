import React from 'react';
import { Sidebar } from './Sidebar';
import { TopBar } from './TopBar';

interface AppLayoutProps {
  children: React.ReactNode;
  systemStatus: 'healthy' | 'degraded' | 'unhealthy' | 'checking';
  latencyMs: number | null;
  dbDialect: string | null;
  onRefresh: () => void;
  isRefreshing: boolean;
  currentView: string;
  onSelectView: (view: string) => void;
  onOpenAuth: () => void;
  onOpenProfile: () => void;
}

export const AppLayout: React.FC<AppLayoutProps> = ({
  children,
  systemStatus,
  latencyMs,
  dbDialect,
  onRefresh,
  isRefreshing,
  currentView,
  onSelectView,
  onOpenAuth,
  onOpenProfile,
}) => {
  return (
    <div className="flex h-screen bg-charcoal-950 text-ivory-100 overflow-hidden font-sans">
      {/* Fixed Sidebar with view selection */}
      <Sidebar currentView={currentView} onSelectView={onSelectView} />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <TopBar
          systemStatus={systemStatus}
          latencyMs={latencyMs}
          dbDialect={dbDialect}
          onRefresh={onRefresh}
          isRefreshing={isRefreshing}
          onOpenAuth={onOpenAuth}
          onOpenProfile={onOpenProfile}
          currentView={currentView}
        />

        <main className="flex-1 overflow-y-auto p-8">
          <div className="max-w-6xl mx-auto space-y-8">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
};
