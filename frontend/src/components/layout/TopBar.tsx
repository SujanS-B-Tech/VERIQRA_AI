import React from 'react';
import { StatusIndicator } from '../ui/StatusIndicator';
import { Button } from '../ui/Button';
import { RefreshCw, BookOpen, ExternalLink, Terminal } from 'lucide-react';

interface TopBarProps {
  systemStatus: 'healthy' | 'degraded' | 'unhealthy' | 'checking';
  latencyMs: number | null;
  dbDialect: string | null;
  onRefresh: () => void;
  isRefreshing: boolean;
}

export const TopBar: React.FC<TopBarProps> = ({
  systemStatus,
  latencyMs,
  dbDialect,
  onRefresh,
  isRefreshing,
}) => {
  const getIndicatorStatus = () => {
    if (systemStatus === 'healthy') return 'online';
    if (systemStatus === 'degraded') return 'degraded';
    if (systemStatus === 'checking') return 'syncing';
    return 'offline';
  };

  return (
    <header className="h-16 border-b border-charcoal-800 bg-charcoal-900/90 backdrop-blur-sm px-6 flex items-center justify-between sticky top-0 z-10 select-none">
      {/* Breadcrumb & Context */}
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2 text-xs">
          <span className="text-charcoal-400 font-medium">Veriqra Platform</span>
          <span className="text-charcoal-600">/</span>
          <span className="text-forest-400 font-semibold">Module 1: Foundation & Architecture</span>
        </div>
      </div>

      {/* Real-time System Diagnostics & Actions */}
      <div className="flex items-center gap-4">
        {/* Status Pill */}
        <div className="flex items-center gap-3 px-3 py-1.5 rounded-lg bg-charcoal-850 border border-charcoal-750 text-xs">
          <StatusIndicator
            status={getIndicatorStatus()}
            label={systemStatus}
            size="sm"
          />
          {latencyMs !== null && (
            <span className="text-[11px] font-mono text-charcoal-300 border-l border-charcoal-700 pl-2.5">
              {latencyMs}ms
            </span>
          )}
          {dbDialect && (
            <span className="text-[11px] font-mono uppercase text-copper-400 border-l border-charcoal-700 pl-2.5">
              {dbDialect}
            </span>
          )}
        </div>

        {/* Refresh Button */}
        <Button
          variant="outline"
          size="sm"
          onClick={onRefresh}
          isLoading={isRefreshing}
          leftIcon={<RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />}
        >
          Check API
        </Button>

        {/* Documentation Link */}
        <a
          href="http://127.0.0.1:8000/docs"
          target="_blank"
          rel="noopener noreferrer"
        >
          <Button
            variant="ghost"
            size="sm"
            leftIcon={<BookOpen className="w-3.5 h-3.5 text-charcoal-400" />}
            rightIcon={<ExternalLink className="w-3 h-3 text-charcoal-500" />}
          >
            Swagger Docs
          </Button>
        </a>

        {/* API Status Link */}
        <a
          href="http://127.0.0.1:8000/api/v1/health"
          target="_blank"
          rel="noopener noreferrer"
        >
          <Button
            variant="ghost"
            size="sm"
            leftIcon={<Terminal className="w-3.5 h-3.5 text-charcoal-400" />}
          >
            Raw JSON
          </Button>
        </a>
      </div>
    </header>
  );
};

