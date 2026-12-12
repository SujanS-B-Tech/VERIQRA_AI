import { useState, useEffect, useCallback } from 'react';
import { AuthProvider } from './context/AuthContext';
import { useAuth } from './context/useAuth';
import { AppLayout } from './components/layout/AppLayout';
import { FoundationDashboard } from './pages/FoundationDashboard';
import { UserManagementPage } from './pages/UserManagementPage';
import { WorkspacePage } from './pages/WorkspacePage';
import { ContentSubmissionPage } from './pages/ContentSubmissionPage';
import { ClaimGuardPage } from './pages/ClaimGuardPage';
import { SmartRepairPage } from './pages/SmartRepairPage';
import { ReviewApprovalPage } from './pages/ReviewApprovalPage';
import { AuditHistoryPage } from './pages/AuditHistoryPage';
import { ApprovalPassportPage } from './pages/ApprovalPassportPage';
import { BrandIntelligencePage } from './pages/BrandIntelligencePage';
import { VisualGovernancePage } from './pages/VisualGovernancePage';
import { AuthModal } from './components/auth/AuthModal';
import { UserProfileModal } from './components/auth/UserProfileModal';
import { PipelineNavigationProvider } from './components/governance/WorkspaceSubmissionBar';
import { api, ApiError } from './services/api';
import type { HealthResponse } from './types/api';

type ActiveView =
  | 'foundation'
  | 'users'
  | 'workspaces'
  | 'submission'
  | 'claimguard'
  | 'repair'
  | 'review'
  | 'history'
  | 'passport'
  | 'intelligence'
  | 'visual';

const ALL_VIEWS: ReadonlySet<string> = new Set<ActiveView>([
  'foundation',
  'users',
  'workspaces',
  'submission',
  'claimguard',
  'repair',
  'review',
  'history',
  'passport',
  'intelligence',
  'visual',
]);

function MainApp() {
  const { isAuthenticated, user } = useAuth();
  const [activeView, setActiveView] = useState<ActiveView>('foundation');
  const [healthData, setHealthData] = useState<HealthResponse | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);

  const fetchHealth = useCallback(async () => {
    setIsLoading(true);
    try {
      const data = await api.getHealth();
      setHealthData(data);
      setError(null);
    } catch (err: unknown) {
      const apiErr = err as ApiError;
      setError(apiErr.message || 'Unable to establish connection with FastAPI backend.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    api
      .getHealth()
      .then((data) => {
        if (!active) return;
        setHealthData(data);
        setError(null);
      })
      .catch((err: unknown) => {
        if (!active) return;
        const apiErr = err as ApiError;
        setError(apiErr.message || 'Unable to establish connection with FastAPI backend.');
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const handleSelectView = useCallback(
    (viewId: string) => {
      if (viewId !== 'foundation' && viewId !== 'passport' && !isAuthenticated) {
        setIsAuthModalOpen(true);
        return;
      }
      if (ALL_VIEWS.has(viewId)) {
        setActiveView(viewId as ActiveView);
      }
    },
    [isAuthenticated]
  );

  useEffect(() => {
    const handleCustomNavigate = (event: Event) => {
      const customEvent = event as CustomEvent<string>;
      if (typeof customEvent.detail === 'string') {
        handleSelectView(customEvent.detail);
      }
    };
    window.addEventListener('veriqra:navigate', handleCustomNavigate);
    return () => {
      window.removeEventListener('veriqra:navigate', handleCustomNavigate);
    };
  }, [handleSelectView]);

  const effectiveView: ActiveView =
    !isAuthenticated && activeView !== 'foundation' && activeView !== 'passport'
      ? 'foundation'
      : activeView;

  const systemStatus = error
    ? 'unhealthy'
    : healthData
      ? healthData.status
      : isLoading
        ? 'checking'
        : 'unhealthy';

  const renderPage = () => {
    switch (effectiveView) {
      case 'foundation':
        return (
          <FoundationDashboard
            healthData={healthData}
            isLoading={isLoading}
            error={error}
            onRefresh={fetchHealth}
            onNavigateToUsers={() => handleSelectView('users')}
            onNavigate={handleSelectView}
            onOpenAuth={() => setIsAuthModalOpen(true)}
          />
        );
      case 'users':
        return <UserManagementPage />;
      case 'workspaces':
        return <WorkspacePage />;
      case 'submission':
        return <ContentSubmissionPage onNavigate={handleSelectView} />;
      case 'claimguard':
        return <ClaimGuardPage onNavigate={handleSelectView} />;
      case 'repair':
        return <SmartRepairPage onNavigate={handleSelectView} />;
      case 'review':
        return <ReviewApprovalPage onNavigate={handleSelectView} />;
      case 'history':
        return <AuditHistoryPage />;
      case 'passport':
        return <ApprovalPassportPage />;
      case 'intelligence':
        return <BrandIntelligencePage />;
      case 'visual':
        return <VisualGovernancePage />;
    }
  };

  return (
    <>
      <AppLayout
        systemStatus={systemStatus}
        latencyMs={healthData?.database.latency_ms ?? null}
        dbDialect={healthData?.database.dialect ?? null}
        onRefresh={fetchHealth}
        isRefreshing={isLoading}
        currentView={effectiveView}
        onSelectView={handleSelectView}
        onOpenAuth={() => setIsAuthModalOpen(true)}
        onOpenProfile={() => setIsProfileModalOpen(true)}
      >
        <PipelineNavigationProvider
          currentView={effectiveView}
          onNavigate={handleSelectView}
        >
          {renderPage()}
        </PipelineNavigationProvider>
      </AppLayout>

      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
      />

      {isProfileModalOpen && (
        <UserProfileModal
          key={user?.id || 'profile'}
          isOpen={isProfileModalOpen}
          onClose={() => setIsProfileModalOpen(false)}
        />
      )}
    </>
  );
}

export function App() {
  return (
    <AuthProvider>
      <MainApp />
    </AuthProvider>
  );
}

export default App;
