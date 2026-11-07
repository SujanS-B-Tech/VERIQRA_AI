import { useState, useEffect, useCallback } from 'react';
import { AppLayout } from './components/layout/AppLayout';
import { FoundationDashboard } from './pages/FoundationDashboard';
import { api, ApiError } from './services/api';
import type { HealthResponse } from './types/api';

export function App() {
  const [healthData, setHealthData] = useState<HealthResponse | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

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

  const systemStatus = error
    ? 'unhealthy'
    : healthData
      ? healthData.status
      : isLoading
        ? 'checking'
        : 'unhealthy';

  return (
    <AppLayout
      systemStatus={systemStatus}
      latencyMs={healthData?.database.latency_ms ?? null}
      dbDialect={healthData?.database.dialect ?? null}
      onRefresh={fetchHealth}
      isRefreshing={isLoading}
    >
      <FoundationDashboard
        healthData={healthData}
        isLoading={isLoading}
        error={error}
        onRefresh={fetchHealth}
      />
    </AppLayout>
  );
}

export default App;
