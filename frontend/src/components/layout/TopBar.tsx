import React from 'react';
import { useAuth } from '../../context/useAuth';
import { api } from '../../services/api';
import { StatusIndicator } from '../ui/StatusIndicator';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import { RefreshCw, BookOpen, ExternalLink, LogIn, LogOut, Menu } from 'lucide-react';
import type { UserRole } from '../../types/api';

interface TopBarProps {
  systemStatus: 'healthy' | 'degraded' | 'unhealthy' | 'checking';
  latencyMs: number | null;
  dbDialect: string | null;
  onRefresh: () => void;
  isRefreshing: boolean;
  onOpenAuth: () => void;
  onOpenProfile: () => void;
  onOpenMobileMenu: () => void;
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
  onOpenMobileMenu,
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

  const BREADCRUMB_MAP: Record<string, string> = {
    foundation: 'Module 1: Foundation & Architecture',
    users: 'Module 2: Authentication & User RBAC',
    workspaces: 'Module 3: Brand Workspaces & Guidelines',
    submission: 'Module 4: Content Ingestion & Document Processing',
    claimguard: 'Module 5: ClaimGuard AI Verification Engine',
    repair: 'Module 6: Smart Brand Repair Studio',
    review: 'Module 7: Human Review & Approval',
    history: 'Module 8: Version History & Audit Logs',
    passport: 'Module 9: SHA-256 Approval Passport',
    intelligence: 'Module 10: Brand Intelligence Dashboard',
    visual: 'Module 11: Visual & Campaign Governance',
  };
  const viewBreadcrumb = BREADCRUMB_MAP[currentView] || BREADCRUMB_MAP.foundation;

  return (
    <header className="h-16 border-b border-charcoal-800 bg-charcoal-900/90 backdrop-blur-sm px-4 sm:px-6 flex items-center justify-between gap-3 sticky top-0 z-10 select-none">
      {/* Breadcrumb & Mobile Menu Trigger */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="lg:hidden p-2 rounded-lg text-charcoal-300 hover:text-ivory-100 hover:bg-charcoal-800 border border-charcoal-800"
        >
          <Menu className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-2 text-xs min-w-0">
          <span className="text-charcoal-400 font-medium hidden sm:inline">Veriqra Platform</span>
          <span className="text-charcoal-600 hidden sm:inline">/</span>
          <span className="text-forest-400 font-semibold truncate">{viewBreadcrumb}</span>
        </div>
      </div>

      {/* Real-time System Diagnostics, User Menu & Actions */}
      <div className="flex items-center gap-2.5 sm:gap-3.5 shrink-0">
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
          aria-label="Check API status"
          leftIcon={<RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />}
        >
          <span className="hidden md:inline">Check API</span>
        </Button>

        {/* Swagger Docs */}
        <a
          href={api.getDocsUrl()}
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
          <div className="flex items-center gap-2 pl-2 border-l border-charcoal-800">
            <button
              type="button"
              onClick={onOpenProfile}
              aria-label={`Open profile for ${user.full_name}`}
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
              aria-label="Sign Out"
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
