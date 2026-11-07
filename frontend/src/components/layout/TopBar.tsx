import React from 'react';
import { useAuth } from '../../context/AuthContext';
import { StatusIndicator } from '../ui/StatusIndicator';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import { RefreshCw, BookOpen, ExternalLink, LogIn, LogOut } from 'lucide-react';
import type { UserRole } from '../../types/api';

interface TopBarProps {
  systemStatus: 'healthy' | 'degraded' | 'unhealthy' | 'checking';
  latencyMs: number | null;
  dbDialect: string | null;
  onRefresh: () => void;
  isRefreshing: boolean;
  onOpenAuth: () => void;
  onOpenProfile: () => void;
  currentView: string;
}

export const TopBar: React.FC<TopBarProps> = ({
  systemStatus,
  latencyMs,
  dbDialect,
  onRefresh,
  isRefreshing,
  onOpenAuth,
  onOpenProfile,
  currentView,
}) => {
  const { user, isAuthenticated, logout } = useAuth();

  const getIndicatorStatus = () => {
    if (systemStatus === 'healthy') return 'online';
    if (systemStatus === 'degraded') return 'degraded';
    if (systemStatus === 'checking') return 'syncing';
    return 'offline';
  };

  const roleVariantMap: Record<UserRole, 'forest' | 'copper' | 'success' | 'charcoal'> = {
    admin: 'forest',
    brand_manager: 'copper',
    reviewer: 'success',
    content_creator: 'charcoal',
  };

  const viewBreadcrumb =
    currentView === 'submission'
      ? 'Module 4: Content Ingestion & Document Processing'
      : currentView === 'workspaces'
      ? 'Module 3: Brand Workspaces & Guidelines'
      : currentView === 'users'
      ? 'Module 2: Authentication & User RBAC'
      : 'Module 1: Foundation & Architecture';

  return (
    <header className="h-16 border-b border-charcoal-800 bg-charcoal-900/90 backdrop-blur-sm px-6 flex items-center justify-between sticky top-0 z-10 select-none">
      {/* Breadcrumb & Context */}
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2 text-xs">
          <span className="text-charcoal-400 font-medium">Veriqra Platform</span>
          <span className="text-charcoal-600">/</span>
          <span className="text-forest-400 font-semibold">{viewBreadcrumb}</span>
        </div>
      </div>

      {/* Real-time System Diagnostics, User Menu & Actions */}
      <div className="flex items-center gap-3.5">
        {/* Status Pill */}
        <div className="hidden sm:flex items-center gap-3 px-3 py-1.5 rounded-lg bg-charcoal-850 border border-charcoal-750 text-xs">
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

        {/* Swagger Docs */}
        <a
          href="http://127.0.0.1:8000/docs"
          target="_blank"
          rel="noopener noreferrer"
          className="hidden md:block"
        >
          <Button
            variant="ghost"
            size="sm"
            leftIcon={<BookOpen className="w-3.5 h-3.5 text-charcoal-400" />}
            rightIcon={<ExternalLink className="w-3 h-3 text-charcoal-500" />}
          >
            Swagger
          </Button>
        </a>

        {/* User Authentication Menu */}
        {isAuthenticated && user ? (
          <div className="flex items-center gap-2.5 pl-2 border-l border-charcoal-800">
            <button
              onClick={onOpenProfile}
              className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-charcoal-800 border border-charcoal-750 transition-colors group"
            >
              <div className="w-6 h-6 rounded-full bg-forest-800 border border-forest-600/70 flex items-center justify-center font-bold text-[11px] text-ivory-50">
                {user.full_name.charAt(0).toUpperCase()}
              </div>
              <div className="text-left hidden lg:block">
                <p className="text-xs font-semibold text-ivory-100 group-hover:text-copper-400 transition-colors leading-none">
                  {user.full_name}
                </p>
              </div>
              <Badge variant={roleVariantMap[user.role]} size="sm">
                {user.role.replace('_', ' ')}
              </Badge>
            </button>

            <Button
              variant="ghost"
              size="sm"
              onClick={logout}
              className="text-charcoal-400 hover:text-rose-400"
              title="Sign Out"
            >
              <LogOut className="w-3.5 h-3.5" />
            </Button>
          </div>
        ) : (
          <Button
            variant="copper"
            size="sm"
            onClick={onOpenAuth}
            leftIcon={<LogIn className="w-3.5 h-3.5" />}
          >
            Sign In
          </Button>
        )}
      </div>
    </header>
  );
};
