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
} from 'lucide-react';
import { Badge } from '../ui/Badge';
import type { UserRole } from '../../types/api';

interface SidebarProps {
  currentView: string;
  onSelectView: (view: string) => void;
  isMobileOpen?: boolean;
  onCloseMobile?: () => void;
}

interface NavItem {
  id: string;
  label: string;
  module: number;
  icon: React.ComponentType<{ className?: string }>;
  status: 'active' | 'locked';
}

const NAV_ITEMS: NavItem[] = [
  { id: 'foundation', label: 'Platform Foundation', module: 1, icon: Layers, status: 'active' },
  { id: 'users', label: 'Auth & User Management', module: 2, icon: ShieldCheck, status: 'active' },
  { id: 'workspaces', label: 'Brand & Guidelines', module: 3, icon: Building2, status: 'active' },
  { id: 'submission', label: 'Content Submission', module: 4, icon: FileText, status: 'active' },
  { id: 'claimguard', label: 'ClaimGuard Engine', module: 5, icon: SearchCheck, status: 'active' },
  { id: 'repair', label: 'Smart Brand Repair', module: 6, icon: Wrench, status: 'active' },
  { id: 'review', label: 'Review & Approval', module: 7, icon: UserCheck, status: 'active' },
  { id: 'history', label: 'Audit & History', module: 8, icon: History, status: 'active' },
  { id: 'passport', label: 'SHA-256 Passport', module: 9, icon: Stamp, status: 'active' },
  { id: 'intelligence', label: 'Brand Intelligence', module: 10, icon: BarChart3, status: 'active' },
  { id: 'visual', label: 'Visual Governance', module: 11, icon: Eye, status: 'active' },
];

export const Sidebar: React.FC<SidebarProps> = ({
  currentView,
  onSelectView,
  isMobileOpen = false,
  onCloseMobile,
}) => {
  const { user } = useAuth();

  const roleVariantMap: Record<UserRole, 'forest' | 'copper' | 'success' | 'charcoal'> = {
    admin: 'forest',
    brand_manager: 'copper',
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
          className="fixed inset-0 z-30 bg-charcoal-950/75 backdrop-blur-sm lg:hidden"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      <aside
        aria-label="Primary navigation"
        className={`fixed inset-y-0 left-0 z-40 w-72 bg-charcoal-900 border-r border-charcoal-800 flex flex-col h-screen select-none shrink-0 transform transition-transform duration-200 lg:static lg:translate-x-0 ${
          isMobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand Header */}
        <div className="p-5 border-b border-charcoal-800">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-lg bg-forest-800 border border-forest-600/60 flex items-center justify-center shadow-sm shrink-0">
                <span className="text-ivory-50 font-bold text-lg tracking-wider">VQ</span>
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-base text-ivory-50 tracking-tight truncate">VERIQRA AI</span>
                  <span className="text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded bg-copper-900/60 text-copper-300 border border-copper-700/50">
                    v1.0
                  </span>
                </div>
                <p className="text-[11px] text-charcoal-300 font-medium truncate">
                  Intelligence Behind Brand Integrity
                </p>
              </div>
            </div>
            {onCloseMobile && (
              <button
                type="button"
                onClick={onCloseMobile}
                aria-label="Close navigation menu"
                className="lg:hidden p-1.5 rounded-lg text-charcoal-400 hover:text-ivory-100 hover:bg-charcoal-800"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
          <p className="text-[11px] text-charcoal-400 italic mt-3 pt-2.5 border-t border-charcoal-800/80 leading-relaxed">
            &ldquo;AI recommends. Evidence explains. Humans decide.&rdquo;
          </p>
        </div>

        {/* Module Navigation */}
        <nav className="flex-1 overflow-y-auto py-3 px-3 space-y-1" aria-label="Governance modules">
          <div className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-charcoal-400">
            Governance Modules
          </div>

          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isModuleActive = item.status === 'active';
            const isSelected = currentView === item.id;

            return (
              <button
                key={item.id}
                type="button"
                disabled={!isModuleActive}
                aria-current={isSelected ? 'page' : undefined}
                onClick={() => handleNavClick(item)}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition-colors text-left focus:outline-none focus:ring-2 focus:ring-forest-600 ${
                  isSelected
                    ? 'bg-forest-900/80 text-forest-100 border border-forest-700/70 shadow-sm'
                    : isModuleActive
                      ? 'text-ivory-200 hover:bg-charcoal-850 hover:text-ivory-50'
                      : 'text-charcoal-500 cursor-not-allowed opacity-60'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Icon
                    className={`w-4 h-4 flex-shrink-0 ${
                      isSelected
                        ? 'text-forest-400'
                        : isModuleActive
                          ? 'text-charcoal-300'
                          : 'text-charcoal-600'
                    }`}
                  />
                  <span className="truncate">{item.label}</span>
                </div>
                <div>
                  {isModuleActive ? (
                    <Badge variant={isSelected ? 'forest' : 'charcoal'} size="sm">
                      M{item.module} Active
                    </Badge>
                  ) : (
                    <span className="flex items-center gap-1 text-[10px] text-charcoal-600 font-mono">
                      <Lock className="w-2.5 h-2.5" />
                      <span>M{item.module}</span>
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </nav>

        {/* Current Active Session & PHILPZO Attribution Card */}
        <div className="p-4 border-t border-charcoal-800 bg-charcoal-950/40 space-y-2.5">
          {user ? (
            <div className="rounded-lg bg-charcoal-900 p-2.5 border border-charcoal-750 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-6 h-6 rounded-full bg-forest-800 text-ivory-50 text-[10px] font-bold flex items-center justify-center shrink-0">
                  {user.full_name.charAt(0).toUpperCase()}
                </div>
                <div className="truncate text-left">
                  <p className="text-xs font-semibold text-ivory-100 truncate">{user.full_name}</p>
                  <p className="text-[10px] text-charcoal-400 font-mono truncate">{user.email}</p>
                </div>
              </div>
              <Badge variant={roleVariantMap[user.role]} size="sm">
                {user.role.replace('_', ' ')}
              </Badge>
            </div>
          ) : (
            <div className="rounded-lg bg-charcoal-900/60 p-2.5 border border-charcoal-800 text-[11px] text-charcoal-400 flex items-center justify-between">
              <span>Session: Guest</span>
              <Badge variant="charcoal" size="sm">Not Signed In</Badge>
            </div>
          )}

          <div className="rounded-lg bg-charcoal-850 p-2.5 border border-charcoal-750 space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-[10px] uppercase font-bold tracking-wider text-copper-400">PHILPZO</span>
              <Badge variant="forest" size="sm">v1.0.0</Badge>
            </div>
            <p className="text-[10px] font-semibold tracking-wide text-ivory-200">
              THINK BEYOND. CREATE BEYOND.
            </p>
            <p className="text-[10px] text-charcoal-400 truncate">
              Developer: Sujan S
            </p>
          </div>
        </div>
      </aside>
    </>
  );
};
