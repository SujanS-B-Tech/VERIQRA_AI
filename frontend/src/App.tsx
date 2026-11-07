import { useState, useEffect, useCallback } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AppLayout } from './components/layout/AppLayout';
import { FoundationDashboard } from './pages/FoundationDashboard';
import { UserManagementPage } from './pages/UserManagementPage';
import { WorkspacePage } from './pages/WorkspacePage';
import { ContentSubmissionPage } from './pages/ContentSubmissionPage';
import { AuthModal } from './components/auth/AuthModal';
import { UserProfileModal } from './components/auth/UserProfileModal';
import { api, ApiError } from './services/api';
import type { HealthResponse } from './types/api';

function MainApp() {
  const { isAuthenticated } = useAuth();
  const [activeView, setActiveView] = useState<'foundation' | 'users' | 'workspaces' | 'submission'>('foundation');
  const [healthData, setHealthData] = useState<HealthResponse | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Modals state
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
    fetchHealth();
  }, [fetchHealth]);

  const handleSelectView = (viewId: string) => {
    if ((viewId === 'users' || viewId === 'workspaces' || viewId === 'submission') && !isAuthenticated) {
      setIsAuthModalOpen(true);
      return;
    }
    if (viewId === 'foundation' || viewId === 'users' || viewId === 'workspaces' || viewId === 'submission') {
      setActiveView(viewId as 'foundation' | 'users' | 'workspaces' | 'submission');
    }
  };

  const systemStatus = error
    ? 'unhealthy'
    : healthData
      ? healthData.status
      : isLoading
        ? 'checking'
        : 'unhealthy';

  return (
    <>
      <AppLayout
        systemStatus={systemStatus}
        latencyMs={healthData?.database.latency_ms ?? null}
        dbDialect={healthData?.database.dialect ?? null}
        onRefresh={fetchHealth}
        isRefreshing={isLoading}
        currentView={activeView}
        onSelectView={handleSelectView}
        onOpenAuth={() => setIsAuthModalOpen(true)}
        onOpenProfile={() => setIsProfileModalOpen(true)}
      >
        {activeView === 'foundation' ? (
          <FoundationDashboard
            healthData={healthData}
            isLoading={isLoading}
            error={error}
            onRefresh={fetchHealth}
            onNavigateToUsers={() => handleSelectView('users')}
          />
        ) : activeView === 'users' ? (
          <UserManagementPage />
        ) : activeView === 'workspaces' ? (
          <WorkspacePage />
        ) : (
          <ContentSubmissionPage />
        )}
      </AppLayout>

      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
      />

      <UserProfileModal
        isOpen={isProfileModalOpen}
        onClose={() => setIsProfileModalOpen(false)}
      />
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
