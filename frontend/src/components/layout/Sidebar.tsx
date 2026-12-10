import React from 'react';
import { useAuth } from '../../context/useAuth';
import {
  Layers,
  ShieldCheck,
  Building2,
  FileText,
  SearchCheck,
  Wrench,
  UserCheck,
  History,
  Stamp,
  BarChart3,
  Eye,
  Lock,
  X,
  CheckCircle,
  Globe,
  GitBranch,
  Check,
} from 'lucide-react';
import { Badge } from '../ui/Badge';
import type { UserRole } from '../../types/api';

interface SidebarProps {
  currentView: string;
  onSelectView: (view: string) => void;
  isMobileOpen?: boolean;
  onCloseMobile?;
}

interface NavItem {
  id: string;
  label: string;
  module: number;
  icon: React.ComponentType<{ className?: string }>;
  status: 'active' | 'locked';
}

interface NavGroup {
  stage: string;
  items: NavItem[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    stage: 'Setup',
    items: [
      { id: 'foundation', label: 'Platform Foundation', module: 1, icon: Layers, status: 'active' },
      { id: 'users', label: 'Auth & User Management', module: 2, icon: ShieldCheck, status: 'active' },
      { id: 'workspaces', label: 'Brand & Guidelines', module: 3, icon: Building2, status: 'active' },
    ],
  },
  {
    stage: 'Verify & Repair',
    items: [
      { id: 'submission', label: 'Content Submission', module: 4, icon: FileText, status: 'active' },
      { id: 'claimguard', label: 'ClaimGuard Engine', module: 5, icon: SearchCheck, status: 'active' },
      { id: 'repair', label: 'Smart Brand Repair', module: 6, icon: Wrench, status: 'active' },
    ],
  },
  {
    stage: 'Approve & Govern',
    items: [
      { id: 'review', label: 'Review & Approval', module: 7, icon: UserCheck, status: 'active' },
      { id: 'history', label: 'Audit & History', module: 8, icon: History, status: 'active' },
      { id: 'passport', label: 'SHA-256 Passport', module: 9, icon: Stamp, status: 'active' },
      { id: 'intelligence', label: 'Brand Intelligence', module: 10, icon: BarChart3, status: 'active' },
      { id: 'visual', label: 'Visual Governance', module: 11, icon: Eye, status: 'active' },
    ],
  },
];

export const Sidebar: React.FC<SidebarProps> = ({
  currentView,
  onSelectView,
  isMobileOpen = false,
  onCloseMobile,
}) => {
  const { user } = useAuth();

  const roleVariantMap: Record<UserRole, 'verdant' | 'amber' | 'success' | 'charcoal'> = {
    admin: 'verdant',
    brand_manager: 'amber',
    reviewer: 'success',
    content_creator: 'charcoal',
  };

  const handleNavClick = (item: NavItem) => {
    if (item.status !== 'active') return;
    onSelectView(item.id);
    onCloseMobile?.();
  };

  return (
    <>
      {/* Mobile backdrop */}
      {isMobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-ink-950/75 backdrop-blur-sm lg:hidden"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      <aside
        aria-label="Primary navigation"
        className={`fixed inset-y-0 left-0 z-40 w-72 bg-ink-900 border-r border-ink-800 flex flex-col h-screen select-none shrink-0 transform transition-transform duration-200 lg:static lg:translate-x-0 ${
          isMobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand Header - Distinctive Identity */}
        <div className="p-5 border-b border-ink-800">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-lg bg-verdant-800/60 border border-verdant-600/70 flex items-center justify-center shadow-lg shrink-0">
                <span className="text-ivory-50 font-bold text-lg tracking-wider">VQ</span>
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-base text-ivory-50 tracking-tight truncate">Veriqra AI</span>
                  <span className="text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded bg-amber-900/60 text-amber-300 border border-amber-700/50">
                    v1.0
                  </span>
                </div>
                <p className="text-[11px] text-ink-300 italic mt-1 pt-2.5 border-t border-ink-800/80 leading-relaxed">
                  Evidence Behind Brand Integrity
                </p>
              </div>
            </div>
            {onCloseMobile && (
              <button
                type="button"
                onClick={onCloseMobile}
                aria-label="Close navigation menu"
                className="lg:hidden p-1.5 rounded-lg text-ink-300 hover:text-ivory-100 hover:bg-ink-800"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Module Navigation */}
        <nav className="flex-1 overflow-y-auto py-3 px-3 space-y-4" aria-label="Governance modules">
          {NAV_GROUPS.map((group) => (
            <div key={group.stage} className="space-y-1">
              <div className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-ink-400">
                {group.stage}
              </div>

              {group.items.map((item) => {
                const Icon = item.icon;
                const isModuleActive = item.status === 'active';
                const isSelected = currentView === item.id;
                const indexLabel = String(item.module).padStart(2, '0');

                return (
                  <button
                    key={item.id}
                    type="button"
                    disabled={!isModuleActive}
                    aria-current={isSelected ? 'page' : undefined}
                    onClick={() => handleNavClick(item)}
                    className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors text-left focus:outline-none focus:ring-2 focus:ring-verdant-500 ${
                      isSelected
                        ? 'bg-verdant-900/70 text-verdant-100 border border-verdant-600/70 shadow-sm'
                        : isModuleActive
                          ? 'text-ivory-200 hover:bg-ink-850 hover:text-ivory-50 border border-transparent'
                          : 'text-ink-400 cursor-not-allowed opacity-60 border border-transparent'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <Icon
                        className={`w-4 h-4 flex-shrink-0 ${
                          isSelected
                            ? 'text-verdant-400'
                            : isModuleActive
                              ? 'text-ink-300'
                              : 'text-ink-500'
                        }`}
                      />
                      <span className="whitespace-nowrap">{item.label}</span>
                    </div>
                    {isModuleActive ? (
                      <span
                        className={`font-mono text-[10px] px-1.5 py-0.5 rounded shrink-0 ${
                          isSelected
                            ? 'bg-verdant-800/90 text-verdant-200 border border-verdant-600/50'
                            : 'bg-ink-800/80 text-ink-300'
                        }`}
                      >
                        {indexLabel}
                      </span>
                    ) : (
                      <span className="flex items-center gap-1 text-[10px] text-ink-400 font-mono shrink-0">
                        <Lock className="w-2.5 h-2.5" />
                        <span>{indexLabel}</span>
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        {/* Current Active Session & Attribution Section */}
        <div className="p-4 border-t border-ink-800 bg-ink-950/40 space-y-2.5">
          {user ? (
            <div className="rounded-lg bg-ink-900 p-2.5 border border-ink-700/80 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-6 h-6 rounded-full bg-verdant-800 text-ivory-50 text-[10px] font-bold flex items-center justify-center shrink-0">
                  {user.full_name.charAt(0).toUpperCase()}
                </div>
                <div className="truncate text-left">
                  <p className="text-xs font-semibold text-ivory-100 truncate">{user.full_name}</p>
                  <p className="text-[10px] text-ink-300 font-mono truncate">{user.email}</p>
                </div>
              </div>
              <Badge variant={roleVariantMap[user.role]} size="sm">
                {user.role.replace('_', ' ')}
              </Badge>
            </div>
          ) : (
            <div className="rounded-lg bg-ink-900/60 p-2.5 border border-ink-800 text-[11px] text-ink-300 flex items-center justify-between">
              <span>Session: Guest</span>
              <Badge variant="charcoal" size="sm">Not Signed In</Badge>
            </div>
          )}

          <div className="rounded-lg bg-ink-850 p-2.5 border border-ink-700/80 space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-[10px] uppercase font-bold tracking-wider text-amber-400">PHILPZO</span>
              <Badge variant="verdant" size="sm">v1.0.0</Badge>
            </div>
            <p className="text-[10px] font-semibold tracking-wide text-ivory-200">
              THINK BEYOND. CREATE BEYOND.
            </p>
            <p className="text-[10px] text-ink-300 truncate">
              Developer: Sujan S
            </p>
          </div>
        </div>
      </aside>
    </>
  );
}