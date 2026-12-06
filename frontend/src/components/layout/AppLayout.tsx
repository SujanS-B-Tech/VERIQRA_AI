import React, { useState } from 'react';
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
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  return (
    <div className="flex h-screen bg-charcoal-950 text-ivory-100 overflow-hidden font-sans">
      {/* Sidebar (fixed drawer on mobile, persistent column on lg+) */}
      <Sidebar
        currentView={currentView}
        onSelectView={onSelectView}
        isMobileOpen={isMobileSidebarOpen}
        onCloseMobile={() => setIsMobileSidebarOpen(false)}
      />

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
          onOpenMobileMenu={() => setIsMobileSidebarOpen(true)}
          currentView={currentView}
        />

        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
          <div className="max-w-6xl mx-auto space-y-8">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
};
