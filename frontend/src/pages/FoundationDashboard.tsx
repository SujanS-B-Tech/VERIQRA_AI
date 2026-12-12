import React, { useState, useEffect, useCallback } from 'react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { StatusIndicator } from '../components/ui/StatusIndicator';
import { useAuth } from '../context/useAuth';
import type { HealthResponse, Workspace } from '../types/api';
import type { ContentSubmissionListItem } from '../types/submission';
import type {
  IntelligenceDashboard,
  ReviewDecision,
  ApprovalPassport,
} from '../types/governance';
import { api, ApiError } from '../services/api';
import {
  Server,
  Database,
  FileText,
  ShieldCheck,
  AlertTriangle,
  Play,
  Code2,
  Clock,
  Layers,
  Terminal,
  ChevronDown,
  ChevronUp,
  Users,
  WifiOff,
  Check,
  Building2,
  SearchCheck,
  UserCheck,
  Stamp,
  Plus,
  RefreshCw,
  ArrowRight,
  LogIn,
  Activity,
  Sparkles,
} from 'lucide-react';

interface FoundationDashboardProps {
  healthData: HealthResponse | null;
  isLoading: boolean;
  error: string | null;
  onRefresh: () => void;
  onNavigateToUsers?: () => void;
  onNavigate?: (viewId: string) => void;
  onOpenAuth?: () => void;
}

interface ModuleDescriptor {
  num: number;
  key: string;
  altKey: string;
  name: string;
  desc: string;
  viewId?: string;
}

const PLATFORM_MODULES: ModuleDescriptor[] = [
  { num: 1, key: 'module_1_foundation', altKey: 'module_1_foundation', name: 'Project Foundation & Architecture', desc: 'Core framework, DB, CORS, security headers, error handling, layout', viewId: 'foundation' },
  { num: 2, key: 'module_2_auth', altKey: 'module_2_auth_rbac', name: 'Authentication & User Management', desc: 'JWT, bcrypt hashing, 4-tier RBAC, stakeholder directory', viewId: 'users' },
  { num: 3, key: 'module_3_guidelines', altKey: 'module_3_brand_vault', name: 'Brand Workspace & Guidelines', desc: 'Evidence vault, terminology, disclaimers, brand assets, team access', viewId: 'workspaces' },
  { num: 4, key: 'module_4_submission', altKey: 'module_4_ingestion', name: 'Content Submission & Processing', desc: 'Direct text, PDF, DOCX, TXT/MD, image ingestion & segmentation', viewId: 'submission' },
  { num: 5, key: 'module_5_claimguard', altKey: 'module_5_claimguard', name: 'ClaimGuard AI Verification', desc: 'Deterministic & RAG factual claim validation', viewId: 'claimguard' },
  { num: 6, key: 'module_6_repair', altKey: 'module_6_smart_repair', name: 'Smart Brand Repair', desc: 'Evidence-backed suggestions & tone fixes', viewId: 'repair' },
  { num: 7, key: 'module_7_review', altKey: 'module_7_human_review', name: 'Human Review & Approval', desc: 'Editorial review, stakeholder signing', viewId: 'review' },
  { num: 8, key: 'module_8_audit', altKey: 'module_8_audit_versions', name: 'Version History & Audit Logs', desc: 'Immutable timeline of content modifications', viewId: 'history' },
  { num: 9, key: 'module_9_passport', altKey: 'module_9_approval_passport', name: 'SHA-256 Approval Passport', desc: 'Cryptographic tamper-evident certificate', viewId: 'passport' },
  { num: 10, key: 'module_10_intelligence', altKey: 'module_10_intelligence', name: 'Brand Intelligence Dashboard', desc: 'Compliance metrics, risk trends, analytics', viewId: 'intelligence' },
  { num: 11, key: 'module_11_visual_governance', altKey: 'module_11_visual_governance', name: 'Advanced Visual Governance', desc: 'Logo protection, color compliance, campaigns', viewId: 'visual' },
];

const WS_STORAGE_KEY = 'veriqra_workspace_id';
const SUB_STORAGE_KEY = 'veriqra_submission_id';

function persistSelection(workspaceId: string, submissionId?: string) {
  try {
    if (workspaceId) window.sessionStorage.setItem(WS_STORAGE_KEY, workspaceId);
    if (submissionId !== undefined) {
      if (submissionId) window.sessionStorage.setItem(SUB_STORAGE_KEY, submissionId);
      else window.sessionStorage.removeItem(SUB_STORAGE_KEY);
    }
    const url = new URL(window.location.href);
    if (workspaceId) url.searchParams.set('workspace', workspaceId);
    if (submissionId) url.searchParams.set('submission', submissionId);
    else if (submissionId === '') url.searchParams.delete('submission');
    window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
  } catch {
    // Ignore storage or history restrictions
  }
}

function pickInitialWorkspace(list: Workspace[]): string {
  if (list.length === 0) return '';
  try {
    const params = new URLSearchParams(window.location.search);
    const urlWs = params.get('workspace') || params.get('workspaceId');
    if (urlWs && list.some((w) => w.id === urlWs)) return urlWs;
    const stored = window.sessionStorage.getItem(WS_STORAGE_KEY);
    if (stored && list.some((w) => w.id === stored)) return stored;
  } catch {
    // Ignore
  }
  const preferred = list.find(
    (w) => w.slug === 'acuhealth-biopharma' || w.name.toLowerCase().includes('acuhealth')
  );
  return preferred ? preferred.id : list[0].id;
}

export const FoundationDashboard: React.FC<FoundationDashboardProps> = ({
  healthData,
  isLoading,
  error,
  onRefresh,
  onNavigateToUsers,
  onNavigate,
  onOpenAuth,
}) => {
  const { isAuthenticated, user } = useAuth();

  // Command center state
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [selectedWorkspaceId, setSelectedWorkspaceId] = useState<string>('');
  const [intelligence, setIntelligence] = useState<IntelligenceDashboard | null>(null);
  const [submissions, setSubmissions] = useState<ContentSubmissionListItem[]>([]);
  const [submissionsTotal, setSubmissionsTotal] = useState<number>(0);
  const [reviews, setReviews] = useState<ReviewDecision[]>([]);
  const [passports, setPassports] = useState<ApprovalPassport[]>([]);
  const [isWorkspaceLoading, setIsWorkspaceLoading] = useState<boolean>(false);
  const [isFeedLoading, setIsFeedLoading] = useState<boolean>(false);
  const [dashboardError, setDashboardError] = useState<string | null>(null);

  // Diagnostics & Console state (expanded by default when unauthenticated to preserve public/test visibility)
  const [diagnosticsOverride, setDiagnosticsOverride] = useState<boolean | null>(null);
  const isDiagnosticsOpen = diagnosticsOverride ?? !isAuthenticated;
  const [consoleOutput, setConsoleOutput] = useState<{
    type: 'success' | 'error' | 'info';
    action: string;
    status: number | string;
    timestamp: string;
    payload: unknown;
  } | null>(null);
  const [isSimulating, setIsSimulating] = useState(false);
  const [isConsoleOpen, setIsConsoleOpen] = useState(false);

  const loadWorkspaces = useCallback(async () => {
    if (!isAuthenticated) {
      setWorkspaces([]);
      setSelectedWorkspaceId('');
      return;
    }
    setIsWorkspaceLoading(true);
    setDashboardError(null);
    try {
      const wsList = await api.getWorkspaces();
      setWorkspaces(wsList);
      setSelectedWorkspaceId((prev) => {
        if (prev && wsList.some((w) => w.id === prev)) return prev;
        const chosen = pickInitialWorkspace(wsList);
        if (chosen) persistSelection(chosen);
        return chosen;
      });
    } catch (err: unknown) {
      const apiErr = err as ApiError;
      setDashboardError(apiErr.message || 'Failed to load workspaces.');
    } finally {
      setIsWorkspaceLoading(false);
    }
  }, [isAuthenticated]);

  const loadWorkspaceTelemetry = useCallback(async (wsId: string) => {
    if (!isAuthenticated || !wsId) {
      setIntelligence(null);
      setSubmissions([]);
      setSubmissionsTotal(0);
      setReviews([]);
      setPassports([]);
      return;
    }
    setIsFeedLoading(true);
    setDashboardError(null);
    const [intelRes, subsRes, revRes, passRes] = await Promise.allSettled([
      api.getWorkspaceIntelligence(wsId),
      api.getSubmissions(wsId, { limit: 6 }),
      api.getWorkspaceReviews(wsId),
      api.getWorkspacePassports(wsId),
    ]);

    if (intelRes.status === 'fulfilled') setIntelligence(intelRes.value);
    else setIntelligence(null);

    if (subsRes.status === 'fulfilled') {
      setSubmissions(subsRes.value.items);
      setSubmissionsTotal(subsRes.value.total);
    } else {
      setSubmissions([]);
      setSubmissionsTotal(0);
    }

    if (revRes.status === 'fulfilled') setReviews(revRes.value);
    else setReviews([]);

    if (passRes.status === 'fulfilled') setPassports(passRes.value);
    else setPassports([]);

    if (
      intelRes.status === 'rejected' &&
      subsRes.status === 'rejected' &&
      revRes.status === 'rejected'
    ) {
      const firstErr = subsRes.reason as ApiError;
      setDashboardError(firstErr?.message || 'Unable to load governance telemetry for this workspace.');
    }
    setIsFeedLoading(false);
  }, [isAuthenticated]);

  useEffect(() => {
    if (!isAuthenticated) return;
    let active = true;
    api
      .getWorkspaces()
      .then((wsList) => {
        if (!active) return;
        setDashboardError(null);
        setWorkspaces(wsList);
        setSelectedWorkspaceId((prev) => {
          if (prev && wsList.some((w) => w.id === prev)) return prev;
          const chosen = pickInitialWorkspace(wsList);
          if (chosen) persistSelection(chosen);
          return chosen;
        });
      })
      .catch((err: unknown) => {
        if (!active) return;
        const apiErr = err as ApiError;
        setDashboardError(apiErr.message || 'Failed to load workspaces.');
      })
      .finally(() => {
        if (active) setIsWorkspaceLoading(false);
      });
    return () => {
      active = false;
    };
  }, [isAuthenticated]);

  useEffect(() => {
    if (!isAuthenticated || !selectedWorkspaceId) return;
    let active = true;
    Promise.allSettled([
      api.getWorkspaceIntelligence(selectedWorkspaceId),
      api.getSubmissions(selectedWorkspaceId, { limit: 6 }),
      api.getWorkspaceReviews(selectedWorkspaceId),
      api.getWorkspacePassports(selectedWorkspaceId),
    ]).then(([intelRes, subsRes, revRes, passRes]) => {
      if (!active) return;
      setDashboardError(null);
      setIntelligence(intelRes.status === 'fulfilled' ? intelRes.value : null);
      if (subsRes.status === 'fulfilled') {
        setSubmissions(subsRes.value.items);
        setSubmissionsTotal(subsRes.value.total);
      } else {
        setSubmissions([]);
        setSubmissionsTotal(0);
      }
      setReviews(revRes.status === 'fulfilled' ? revRes.value : []);
      setPassports(passRes.status === 'fulfilled' ? passRes.value : []);
      if (
        intelRes.status === 'rejected' &&
        subsRes.status === 'rejected' &&
        revRes.status === 'rejected'
      ) {
        const firstErr = subsRes.reason as ApiError;
        setDashboardError(firstErr?.message || 'Unable to load governance telemetry for this workspace.');
      }
      setIsFeedLoading(false);
    });
    return () => {
      active = false;
    };
  }, [isAuthenticated, selectedWorkspaceId]);

  const navigateTo = (viewId: string, submissionId?: string) => {
    if (selectedWorkspaceId) {
      persistSelection(selectedWorkspaceId, submissionId);
    }
    if (onNavigate) {
      onNavigate(viewId);
    } else if (viewId === 'users' && onNavigateToUsers) {
      onNavigateToUsers();
    }
  };

  const handleWorkspaceSelect = (wsId: string) => {
    setSelectedWorkspaceId(wsId);
    persistSelection(wsId, '');
  };

  const handleTestHealth = async () => {
    setIsSimulating(true);
    setIsConsoleOpen(true);
    setDiagnosticsOverride(true);
    try {
      const data = await api.getHealth();
      setConsoleOutput({
        type: 'success',
        action: 'GET /api/v1/health',
        status: 200,
        timestamp: new Date().toISOString(),
        payload: data,
      });
      onRefresh();
    } catch (err: unknown) {
      const apiErr = err as ApiError;
      setConsoleOutput({
        type: 'error',
        action: 'GET /api/v1/health',
        status: apiErr.statusCode || 'ERR',
        timestamp: new Date().toISOString(),
        payload: {
          code: apiErr.code,
          message: apiErr.message,
          details: apiErr.details,
        },
      });
    } finally {
      setIsSimulating(false);
    }
  };

  const handleSimulateError = async (type: 'not_found' | 'bad_request' | 'unhandled') => {
    setIsSimulating(true);
    setIsConsoleOpen(true);
    try {
      await api.simulateError(type);
    } catch (err: unknown) {
      const apiErr = err as ApiError;
      setConsoleOutput({
        type: 'error',
        action: `GET /api/v1/health/simulate-error?error_type=${type}`,
        status: apiErr.statusCode || 500,
        timestamp: new Date().toISOString(),
        payload: {
          success: false,
          error: {
            code: apiErr.code,
            message: apiErr.message,
            details: apiErr.details,
            timestamp: apiErr.timestamp,
          },
        },
      });
    } finally {
      setIsSimulating(false);
    }
  };

  const isBackendOnline = Boolean(healthData) && !error;
  const isChecking = isLoading && !healthData && !error;
  const isDbConnected = isBackendOnline && healthData?.database.status === 'connected';

  const isModuleActive = (mod: ModuleDescriptor): boolean => {
    if (!isBackendOnline || !healthData?.modules) return false;
    const backendState = healthData.modules[mod.key] ?? healthData.modules[mod.altKey];
    return backendState === 'active' || backendState === 'completed';
  };

  const activeModulesCount = PLATFORM_MODULES.filter(isModuleActive).length;
  const activeWorkspace = workspaces.find((w) => w.id === selectedWorkspaceId) || null;

  const pendingReviews = reviews.filter(
    (r) => r.status === 'pending_review' || r.status === 'changes_requested'
  );
  const sortedReviews = [...reviews].sort((a, b) => {
    const aPending = a.status === 'pending_review' || a.status === 'changes_requested' ? 0 : 1;
    const bPending = b.status === 'pending_review' || b.status === 'changes_requested' ? 0 : 1;
    if (aPending !== bPending) return aPending - bPending;
    return new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime();
  });

  const activePassportsCount = passports.filter((p) => !p.is_revoked).length;
  const totalSubmissionsCount = intelligence?.total_submissions ?? submissionsTotal;
  const avgScore = intelligence?.avg_compliance_score;
  const pendingReviewCount = intelligence?.pending_review_count ?? pendingReviews.length;
  const issuedPassportsCount = intelligence?.issued_passports_count ?? activePassportsCount;

  const submissionBadgeVariant = (status: string): 'verdant' | 'amber' | 'scarlet' | 'charcoal' => {
    if (status === 'completed') return 'verdant';
    if (status === 'processing' || status === 'pending') return 'amber';
    if (status === 'failed') return 'scarlet';
    return 'charcoal';
  };

  const reviewBadgeVariant = (status: string): 'verdant' | 'amber' | 'scarlet' | 'cerulean' | 'charcoal' => {
    if (status === 'approved') return 'verdant';
    if (status === 'pending_review') return 'amber';
    if (status === 'changes_requested') return 'cerulean';
    if (status === 'rejected') return 'scarlet';
    return 'charcoal';
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Command Center Hero Header */}
      <div className="rounded-2xl border border-cerulean-800/60 bg-gradient-to-r from-cerulean-950/30 via-ink-900 to-ink-950 p-6 sm:p-7 shadow-lg relative overflow-hidden">
        <div className="absolute top-0 right-0 w-96 h-96 bg-verdant-800/5 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2">
            <div className="flex items-center gap-2 flex-wrap">
              <Badge variant="verdant">Evidence-Driven Governance</Badge>
              <Badge variant="amber">AI-Assisted Verification</Badge>
              <Badge variant="charcoal">FastAPI + React 19</Badge>
            </div>
            <h1 className="text-2xl font-bold text-ivory-50 tracking-tight">
              Veriqra AI &mdash; Governance Command Center
            </h1>
            <p className="text-sm text-ink-300 max-w-2xl">
              AI recommends. Evidence explains. Humans decide. Built for medical affairs, regulated industries, and brand-critical communications.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {!isAuthenticated ? (
              <>
                {onOpenAuth && (
                  <Button
                    variant="primary"
                    onClick={onOpenAuth}
                    leftIcon={<LogIn className="w-4 h-4" />}
                  >
                    Sign In to Workspace
                  </Button>
                )}
                {onNavigate && (
                  <Button
                    variant="outline"
                    onClick={() => navigateTo('passport')}
                    leftIcon={<Stamp className="w-4 h-4 text-verdant-400" />}
                  >
                    Verify Passport
                  </Button>
                )}
                <Button
                  variant="copper"
                  onClick={handleTestHealth}
                  isLoading={isLoading || isSimulating}
                  leftIcon={<Play className="w-4 h-4 fill-current" />}
                >
                  Run System Probe
                </Button>
              </>
            ) : (
              <>
                <Button
                  variant="outline"
                  onClick={() => {
                    loadWorkspaces();
                    if (selectedWorkspaceId) loadWorkspaceTelemetry(selectedWorkspaceId);
                    onRefresh();
                  }}
                  isLoading={isWorkspaceLoading || isFeedLoading}
                  leftIcon={<RefreshCw className="w-4 h-4 text-verdant-400" />}
                >
                  Sync Live Data
                </Button>
                <Button
                  variant="primary"
                  onClick={() => navigateTo('submission')}
                  leftIcon={<Plus className="w-4 h-4" />}
                >
                  New Submission
                </Button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Connectivity Alert if backend disconnected */}
      {error && (
        <div role="alert" className="rounded-xl border border-scarlet-800/70 bg-scarlet-950/40 p-4 flex items-start gap-3.5">
          <AlertTriangle className="w-5 h-5 text-scarlet-400 shrink-0 mt-0.5" />
          <div className="text-xs space-y-1">
            <p className="font-semibold text-scarlet-200">Backend Communication Warning</p>
            <p className="text-scarlet-300">{error}</p>
            <p className="text-scarlet-300 font-mono">
              Ensure FastAPI backend is running via: <code className="bg-scarlet-950 px-1.5 py-0.5 rounded border border-scarlet-800">uvicorn app.main:app --reload</code>
            </p>
          </div>
        </div>
      )}

      {/* Authenticated Governance Command Center */}
      {isAuthenticated && (
        <div className="space-y-6">
          {/* Workspace Selector & Quick Actions Bar */}
          <Card variant="elevated">
            <CardContent className="p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
              <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                <div className="flex items-center gap-2 text-xs font-semibold text-ivory-200 shrink-0">
                  <Building2 className="w-4 h-4 text-amber-400" />
                  <span>Active Workspace</span>
                </div>
                {workspaces.length > 0 ? (
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <select
                      aria-label="Active Brand Workspace"
                      value={selectedWorkspaceId}
                      onChange={(e) => handleWorkspaceSelect(e.target.value)}
                      className="bg-ink-950 border border-ink-700 rounded-lg px-3 py-1.5 text-xs font-medium text-ivory-100 focus:outline-none focus:border-verdant-600 focus:ring-1 focus:ring-verdant-600 min-w-[220px]"
                    >
                      {workspaces.map((ws) => (
                        <option key={ws.id} value={ws.id} className="bg-ink-900">
                          {ws.name} ({ws.industry})
                        </option>
                      ))}
                    </select>
                    {activeWorkspace && (
                      <span className="text-[11px] text-ink-300 font-mono">
                        {activeWorkspace.facts_count} facts &bull; {activeWorkspace.guidelines_count} guidelines &bull; {activeWorkspace.members_count} members
                      </span>
                    )}
                  </div>
                ) : (
                  <span className="text-xs text-ink-300">
                    {isWorkspaceLoading ? 'Loading workspaces...' : 'No workspaces configured'}
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  size="sm"
                  variant="primary"
                  onClick={() => navigateTo('submission')}
                  leftIcon={<FileText className="w-3.5 h-3.5" />}
                >
                  New Submission
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => navigateTo('claimguard')}
                  leftIcon={<SearchCheck className="w-3.5 h-3.5 text-verdant-400" />}
                >
                  ClaimGuard
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => navigateTo('review')}
                  leftIcon={<UserCheck className="w-3.5 h-3.5 text-amber-400" />}
                >
                  Review Queue
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => navigateTo('users')}
                  leftIcon={<Users className="w-3.5 h-3.5 text-cerulean-400" />}
                >
                  Team &amp; RBAC
                </Button>
              </div>
            </CardContent>
          </Card>

          {dashboardError && (
            <div role="alert" className="rounded-xl border border-amber-800/70 bg-amber-950/30 p-3.5 flex items-center gap-3 text-xs text-amber-200">
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
              <span>{dashboardError}</span>
            </div>
          )}

          {/* Actionable Onboarding Banner when 0 Workspaces Exist */}
          {!isWorkspaceLoading && workspaces.length === 0 ? (
            <Card variant="amber-accent">
              <CardContent className="p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-amber-400" />
                    <h2 className="text-sm font-semibold text-ivory-50">
                      Workspace Onboarding Required
                    </h2>
                    <Badge variant="amber" size="sm">Step 1</Badge>
                  </div>
                  <p className="text-xs text-ink-200 max-w-2xl leading-relaxed">
                    Welcome{user?.full_name ? `, ${user.full_name}` : ''}. No brand governance workspaces exist yet. Create your first workspace to configure brand guidelines, verified facts, terminology rules, and start verifying submissions.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  <Button
                    variant="copper"
                    size="sm"
                    onClick={() => navigateTo('workspaces')}
                    rightIcon={<ArrowRight className="w-3.5 h-3.5" />}
                  >
                    Create First Workspace
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => navigateTo('users')}
                  >
                    Manage Team &amp; RBAC
                  </Button>
                </div>
              </CardContent>
            </Card>
          ) : (
            <>
              {/* 4 Live Governance KPI Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <Card
                  className="cursor-pointer hover:border-verdant-700/70"
                  onClick={() => navigateTo('submission')}
                >
                  <CardContent className="p-5 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-ink-300">Total Submissions</span>
                      <FileText className="w-4 h-4 text-cerulean-400" />
                    </div>
                    <div className="text-2xl font-bold text-ivory-50 font-mono">
                      {isFeedLoading && !intelligence ? '—' : totalSubmissionsCount}
                    </div>
                    <div className="text-[11px] text-ink-300 flex items-center justify-between">
                      <span>{intelligence?.verified_submissions ?? 0} verified by ClaimGuard</span>
                      <span className="text-cerulean-400 font-medium">Ingest &rarr;</span>
                    </div>
                  </CardContent>
                </Card>

                <Card
                  className="cursor-pointer hover:border-verdant-700/70"
                  onClick={() => navigateTo('intelligence')}
                >
                  <CardContent className="p-5 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-ink-300">Avg Compliance Score</span>
                      <ShieldCheck className="w-4 h-4 text-verdant-400" />
                    </div>
                    <div className="text-2xl font-bold text-emerald-400 font-mono">
                      {avgScore !== null && avgScore !== undefined ? `${avgScore.toFixed(1)}%` : '—'}
                    </div>
                    <div className="text-[11px] text-ink-300 flex items-center justify-between">
                      <span>{intelligence ? `${intelligence.pass_rate_percent.toFixed(0)}% pass rate` : 'Awaiting verification'}</span>
                      <span className="text-verdant-400 font-medium">Analytics &rarr;</span>
                    </div>
                  </CardContent>
                </Card>

                <Card
                  className="cursor-pointer hover:border-amber-700/70"
                  onClick={() => navigateTo('review')}
                >
                  <CardContent className="p-5 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-ink-300">Pending Review Queue</span>
                      <UserCheck className="w-4 h-4 text-amber-400" />
                    </div>
                    <div className="text-2xl font-bold text-amber-300 font-mono">
                      {isFeedLoading && reviews.length === 0 ? '—' : pendingReviewCount}
                    </div>
                    <div className="text-[11px] text-ink-300 flex items-center justify-between">
                      <span>{intelligence?.approved_submissions ?? 0} approved by humans</span>
                      <span className="text-amber-400 font-medium">Review &rarr;</span>
                    </div>
                  </CardContent>
                </Card>

                <Card
                  className="cursor-pointer hover:border-verdant-700/70"
                  onClick={() => navigateTo('passport')}
                >
                  <CardContent className="p-5 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-ink-300">Issued Passports</span>
                      <Stamp className="w-4 h-4 text-verdant-400" />
                    </div>
                    <div className="text-2xl font-bold text-ivory-50 font-mono">
                      {isFeedLoading && passports.length === 0 ? '—' : issuedPassportsCount}
                    </div>
                    <div className="text-[11px] text-ink-300 flex items-center justify-between">
                      <span>SHA-256 tamper-evident</span>
                      <span className="text-verdant-400 font-medium">Verify &rarr;</span>
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Recent Submissions & Review Queue Panels */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Recent Submissions */}
                <Card>
                  <CardHeader>
                    <div>
                      <CardTitle>
                        <FileText className="w-4 h-4 text-cerulean-400" />
                        <span>Recent Submissions</span>
                      </CardTitle>
                      <CardDescription>
                        Click any submission to inspect claims in ClaimGuard AI.
                      </CardDescription>
                    </div>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => navigateTo('submission')}
                      rightIcon={<ArrowRight className="w-3.5 h-3.5" />}
                    >
                      All ({totalSubmissionsCount})
                    </Button>
                  </CardHeader>
                  <CardContent className="p-4">
                    {isFeedLoading && submissions.length === 0 ? (
                      <div className="py-8 text-center text-xs text-ink-300">
                        Loading workspace submissions...
                      </div>
                    ) : submissions.length === 0 ? (
                      <div className="py-8 text-center space-y-3">
                        <p className="text-xs text-ink-300">
                          No content submissions in this workspace yet.
                        </p>
                        <Button
                          size="sm"
                          variant="primary"
                          onClick={() => navigateTo('submission')}
                          leftIcon={<Plus className="w-3.5 h-3.5" />}
                        >
                          Submit First Content
                        </Button>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {submissions.slice(0, 5).map((sub) => (
                          <button
                            key={sub.id}
                            type="button"
                            onClick={() => navigateTo('claimguard', sub.id)}
                            className="w-full text-left p-3 rounded-lg bg-ink-950/60 hover:bg-ink-800/70 border border-ink-800 hover:border-verdant-700/60 transition-colors flex items-center justify-between gap-3 group"
                          >
                            <div className="min-w-0 space-y-1">
                              <p className="text-xs font-semibold text-ivory-100 group-hover:text-verdant-300 truncate">
                                {sub.title}
                              </p>
                              <div className="flex items-center gap-2 text-[11px] text-ink-300 font-mono">
                                <span className="uppercase">{sub.channel.replace('_', ' ')}</span>
                                <span>&bull;</span>
                                <span>{sub.word_count} words</span>
                                {sub.submitted_by_name && (
                                  <>
                                    <span>&bull;</span>
                                    <span className="truncate font-sans">{sub.submitted_by_name}</span>
                                  </>
                                )}
                              </div>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <Badge variant={submissionBadgeVariant(sub.status)} size="sm">
                                {sub.status}
                              </Badge>
                              <ArrowRight className="w-3.5 h-3.5 text-ink-400 group-hover:text-verdant-300" />
                            </div>
                          </button>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>

                {/* Review Queue */}
                <Card>
                  <CardHeader>
                    <div>
                      <CardTitle>
                        <UserCheck className="w-4 h-4 text-amber-400" />
                        <span>Human Review Queue</span>
                      </CardTitle>
                      <CardDescription>
                        Click any review item to open its Evidence Dossier &amp; sign-off controls.
                      </CardDescription>
                    </div>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => navigateTo('review')}
                      rightIcon={<ArrowRight className="w-3.5 h-3.5" />}
                    >
                      Open Queue
                    </Button>
                  </CardHeader>
                  <CardContent className="p-4">
                    {isFeedLoading && reviews.length === 0 ? (
                      <div className="py-8 text-center text-xs text-ink-300">
                        Loading review queue...
                      </div>
                    ) : sortedReviews.length === 0 ? (
                      <div className="py-8 text-center space-y-3">
                        <p className="text-xs text-ink-300">
                          No submissions have been queued for human review yet.
                        </p>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => navigateTo('claimguard')}
                        >
                          Run ClaimGuard Verification
                        </Button>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {sortedReviews.slice(0, 5).map((rev) => (
                          <button
                            key={rev.id}
                            type="button"
                            onClick={() => navigateTo('review', rev.submission_id)}
                            className="w-full text-left p-3 rounded-lg bg-ink-950/60 hover:bg-ink-800/70 border border-ink-800 hover:border-amber-600/60 transition-colors flex items-center justify-between gap-3 group"
                          >
                            <div className="min-w-0 space-y-1">
                              <p className="text-xs font-semibold text-ivory-100 group-hover:text-amber-300 truncate">
                                {rev.submission_title || `Submission ${rev.submission_id.slice(0, 8)}`}
                              </p>
                              <div className="flex items-center gap-2 text-[11px] text-ink-300">
                                <span className="font-mono">
                                  {rev.latest_compliance_score != null
                                    ? `${rev.latest_compliance_score.toFixed(1)}% score`
                                    : 'Score pending'}
                                </span>
                                <span>&bull;</span>
                                <span className="truncate">
                                  {rev.reviewer_name
                                    ? `Reviewer: ${rev.reviewer_name}`
                                    : rev.submitted_by_name
                                      ? `By: ${rev.submitted_by_name}`
                                      : 'Awaiting reviewer'}
                                </span>
                              </div>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <Badge variant={reviewBadgeVariant(rev.status)} size="sm">
                                {rev.status.replace('_', ' ')}
                              </Badge>
                              <ArrowRight className="w-3.5 h-3.5 text-ink-400 group-hover:text-amber-300" />
                            </div>
                          </button>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>
            </>
          )}
        </div>
      )}

      {/* Compact System Health Strip */}
      <div className="rounded-xl border border-ink-800 bg-ink-900/80 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-2">
            <StatusIndicator
              status={isBackendOnline ? 'online' : isChecking ? 'syncing' : 'offline'}
              size="sm"
            />
            <span className="font-semibold text-ivory-100">System Health</span>
            <span className="font-mono text-[11px] text-ink-300">
              {isBackendOnline
                ? `v${healthData?.system.version || '1.0.0'} (${healthData?.system.environment || 'local'})`
                : isChecking
                  ? 'Checking...'
                  : 'Offline'}
            </span>
          </div>

          <span className="text-ink-600 hidden sm:inline">|</span>

          <div className="flex items-center gap-1.5 text-ink-300">
            <Database className="w-3.5 h-3.5 text-amber-400" />
            <span className="font-mono uppercase text-[11px]">
              {isBackendOnline ? healthData?.database.dialect || 'sqlite' : 'unavailable'}
            </span>
            {isDbConnected && healthData?.database.latency_ms !== undefined && (
              <span className="font-mono text-emerald-400 text-[11px]">
                {healthData.database.latency_ms} ms
              </span>
            )}
          </div>

          <span className="text-ink-600 hidden sm:inline">|</span>

          <div className="flex items-center gap-1.5 text-ink-300">
            <Activity className="w-3.5 h-3.5 text-verdant-400" />
            <span>
              {activeModulesCount} / {PLATFORM_MODULES.length} Modules Active
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setDiagnosticsOverride((prev) => !(prev ?? !isAuthenticated))}
            aria-expanded={isDiagnosticsOpen}
            rightIcon={
              isDiagnosticsOpen ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )
            }
          >
            {isDiagnosticsOpen ? 'Hide System Diagnostics' : 'System Diagnostics & Modules'}
          </Button>
        </div>
      </div>

      {/* Collapsible System Diagnostics & 11-Module Progression */}
      {isDiagnosticsOpen && (
        <div className="space-y-6">
          {/* Core Diagnostic Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* API Card */}
            <Card>
              <CardHeader>
                <CardTitle>
                  <Server className="w-4 h-4 text-verdant-400" />
                  <span>FastAPI Service</span>
                </CardTitle>
                <StatusIndicator
                  status={isBackendOnline ? 'online' : isChecking ? 'syncing' : 'offline'}
                  size="sm"
                />
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex justify-between items-center text-xs">
                  <span className="text-ink-300">Environment</span>
                  <span className="font-mono text-ivory-100 uppercase text-[11px] bg-ink-800 px-2 py-0.5 rounded">
                    {isBackendOnline ? healthData?.system.environment || 'local' : isChecking ? 'checking' : 'offline'}
                  </span>
                </div>
                <div className="flex justify-between items-center text-xs">
                  <span className="text-ink-300">API Version</span>
                  <span className="text-ivory-100 font-medium font-mono">
                    {isBackendOnline && healthData?.system.version ? `v${healthData.system.version}` : '---'}
                  </span>
                </div>
                <div className="flex justify-between items-center text-xs">
                  <span className="text-ink-300">API Prefix</span>
                  <span className="font-mono text-ink-300 text-[11px]">/api/v1</span>
                </div>
              </CardContent>
            </Card>

            {/* Database Card */}
            <Card>
              <CardHeader>
                <CardTitle>
                  <Database className="w-4 h-4 text-amber-400" />
                  <span>Database Engine</span>
                </CardTitle>
                <StatusIndicator
                  status={isDbConnected ? 'online' : isChecking ? 'syncing' : 'offline'}
                  size="sm"
                />
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex justify-between items-center text-xs">
                  <span className="text-ink-300">Engine / Dialect</span>
                  <span className="font-mono text-ivory-100 uppercase text-[11px] bg-ink-800 px-2 py-0.5 rounded">
                    {isBackendOnline ? healthData?.database.dialect || 'sqlite' : 'unavailable'}
                  </span>
                </div>
                <div className="flex justify-between items-center text-xs">
                  <span className="text-ink-300">Query Latency</span>
                  <span
                    className={`font-mono font-medium ${
                      isDbConnected ? 'text-emerald-400' : 'text-ink-300'
                    }`}
                  >
                    {isDbConnected && healthData?.database.latency_ms !== undefined
                      ? `${healthData.database.latency_ms} ms`
                      : '---'}
                  </span>
                </div>
                <div className="flex justify-between items-center text-xs">
                  <span className="text-ink-300">Persistence</span>
                  <Badge variant={isDbConnected ? 'verdant' : 'charcoal'} size="sm">
                    {isDbConnected ? 'Dual-Engine' : 'Disconnected'}
                  </Badge>
                </div>
              </CardContent>
            </Card>

            {/* Security & Cryptography Card */}
            <Card>
              <CardHeader>
                <CardTitle>
                  <ShieldCheck className="w-4 h-4 text-verdant-400" />
                  <span>Security &amp; Core</span>
                </CardTitle>
                <Badge variant={isBackendOnline ? 'verdant' : isChecking ? 'amber' : 'scarlet'} size="sm">
                  {isBackendOnline ? 'Active' : isChecking ? 'Checking' : 'Offline'}
                </Badge>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex justify-between items-center text-xs">
                  <span className="text-ink-300">Security Headers</span>
                  <span className={`font-medium ${isBackendOnline ? 'text-emerald-400' : 'text-ink-300'}`}>
                    {isBackendOnline ? 'Enforced' : 'Unverified'}
                  </span>
                </div>
                <div className="flex justify-between items-center text-xs">
                  <span className="text-ink-300">Fingerprinting</span>
                  <span className="font-mono text-[11px] text-ivory-200">SHA-256</span>
                </div>
                <div className="flex justify-between items-center text-xs">
                  <span className="text-ink-300">Error Handling</span>
                  <span className={`font-medium ${isBackendOnline ? 'text-emerald-400' : 'text-ink-300'}`}>
                    {isBackendOnline ? 'Centralized' : 'Unverified'}
                  </span>
                </div>
              </CardContent>
            </Card>

            {/* Server Time & Health Card */}
            <Card>
              <CardHeader>
                <CardTitle>
                  <Clock className="w-4 h-4 text-ink-300" />
                  <span>System Heartbeat</span>
                </CardTitle>
                <span className="text-[10px] text-ink-300 font-mono">UTC</span>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex justify-between items-center text-xs">
                  <span className="text-ink-300">Status</span>
                  <span
                    className={`font-semibold uppercase text-[11px] ${
                      isBackendOnline
                        ? healthData?.status === 'healthy'
                          ? 'text-emerald-400'
                          : 'text-amber-400'
                        : isChecking
                          ? 'text-amber-400'
                          : 'text-scarlet-400'
                    }`}
                  >
                    {isBackendOnline ? healthData?.status || 'healthy' : isChecking ? 'checking' : 'offline'}
                  </span>
                </div>
                <div className="text-[11px] font-mono text-ink-300 truncate bg-ink-950/70 p-2 rounded border border-ink-800">
                  {isBackendOnline && healthData?.timestamp
                    ? new Date(healthData.timestamp).toLocaleTimeString()
                    : error
                      ? 'Backend unreachable'
                      : 'Awaiting probe...'}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Collapsible Interactive Diagnostics Console */}
          <Card variant="elevated">
            <CardHeader
              className={`flex-col sm:flex-row items-start sm:items-center gap-4 ${
                !isConsoleOpen ? 'border-b-0' : ''
              }`}
            >
              <div>
                <CardTitle>
                  <Terminal className="w-4 h-4 text-amber-400" />
                  <span>Interactive Verification Console</span>
                </CardTitle>
                <CardDescription>
                  Test end-to-end communication, status codes, and centralized error handling between React and FastAPI.
                </CardDescription>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleTestHealth}
                  disabled={isSimulating}
                >
                  Test Health (200)
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleSimulateError('not_found')}
                  disabled={isSimulating}
                >
                  Simulate 404
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleSimulateError('bad_request')}
                  disabled={isSimulating}
                >
                  Simulate 400
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleSimulateError('unhandled')}
                  disabled={isSimulating}
                >
                  Simulate 500
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setIsConsoleOpen((prev) => !prev)}
                  aria-expanded={isConsoleOpen}
                  rightIcon={
                    isConsoleOpen ? (
                      <ChevronUp className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5" />
                    )
                  }
                >
                  {isConsoleOpen ? 'Hide Console' : 'Show Console'}
                </Button>
              </div>
            </CardHeader>

            {isConsoleOpen && (
              <CardContent>
                <div className="bg-ink-950 rounded-lg border border-ink-800 p-4 font-mono text-xs">
                  {consoleOutput ? (
                    <div className="space-y-3">
                      <div className="flex items-center justify-between border-b border-ink-800 pb-2 text-[11px]">
                        <div className="flex items-center gap-2">
                          <span className="text-amber-400 font-semibold">{consoleOutput.action}</span>
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                              String(consoleOutput.status).startsWith('2')
                                ? 'bg-emerald-950 text-emerald-400 border border-emerald-800'
                                : 'bg-scarlet-950 text-scarlet-400 border border-scarlet-800'
                            }`}
                          >
                            STATUS {consoleOutput.status}
                          </span>
                        </div>
                        <span className="text-ink-300 text-[10px]">{consoleOutput.timestamp}</span>
                      </div>
                      <pre className="text-ivory-200 overflow-x-auto text-[11px] leading-relaxed">
                        {JSON.stringify(consoleOutput.payload, null, 2)}
                      </pre>
                    </div>
                  ) : (
                    <div className="py-6 text-center text-ink-300">
                      <Code2 className="w-8 h-8 mx-auto mb-2 text-verdant-400" />
                      <p>Click any test button above to run real-time endpoint verification.</p>
                    </div>
                  )}
                </div>
              </CardContent>
            )}
          </Card>

          {/* Sequential Modules Roadmap */}
          <Card>
            <CardHeader>
              <div>
                <CardTitle>
                  <Layers className="w-4 h-4 text-verdant-400" />
                  <span>Project Development Progression</span>
                </CardTitle>
                <CardDescription>
                  Full end-to-end brand governance pipeline across all 11 platform modules.
                </CardDescription>
              </div>
              {isBackendOnline ? (
                <Badge variant="verdant">
                  {activeModulesCount} / {PLATFORM_MODULES.length} Modules Active
                </Badge>
              ) : isChecking ? (
                <Badge variant="amber">Checking Modules...</Badge>
              ) : (
                <Badge variant="scarlet">0 / {PLATFORM_MODULES.length} Backend Offline</Badge>
              )}
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {PLATFORM_MODULES.map((mod) => {
                  const isActive = isModuleActive(mod);
                  const targetView = mod.viewId;
                  const isClickable = Boolean(
                    (mod.num === 2 && (onNavigateToUsers || onNavigate)) ||
                    (targetView && onNavigate && (isAuthenticated || targetView === 'passport'))
                  );

                  const handleModuleClick = () => {
                    if (!isClickable) return;
                    if (mod.num === 2 && !onNavigate && onNavigateToUsers) {
                      onNavigateToUsers();
                    } else if (targetView) {
                      navigateTo(targetView);
                    }
                  };

                  return (
                    <div
                      key={mod.num}
                      onClick={isClickable ? handleModuleClick : undefined}
                      role={isClickable ? 'button' : undefined}
                      tabIndex={isClickable ? 0 : undefined}
                      onKeyDown={
                        isClickable
                          ? (e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                handleModuleClick();
                              }
                            }
                          : undefined
                      }
                      className={`p-3.5 rounded-lg border text-xs transition-colors ${
                        isActive
                          ? 'bg-verdant-950/30 border-verdant-700/60 text-ivory-100'
                          : 'bg-ink-900/60 border-ink-800 text-ink-300 opacity-85'
                      } ${isClickable ? 'cursor-pointer hover:border-amber-500/70' : ''}`}
                    >
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="font-mono text-[10px] uppercase tracking-wider text-ink-300">
                          Module {String(mod.num).padStart(2, '0')}
                        </span>
                        {isActive ? (
                          <span className="flex items-center gap-1 text-[11px] font-semibold text-emerald-400">
                            <Check className="w-3.5 h-3.5" />
                            Active
                          </span>
                        ) : !isBackendOnline && !isChecking ? (
                          <span className="flex items-center gap-1 text-[10px] text-scarlet-400 font-medium">
                            <WifiOff className="w-3 h-3" />
                            Offline
                          </span>
                        ) : (
                          <span className="text-[10px] text-ink-300 font-medium">
                            {isChecking ? 'Checking' : 'Planned'}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <p className="font-medium text-ivory-100">{mod.name}</p>
                        {isClickable && (
                          <span className="text-[10px] font-semibold text-amber-400 shrink-0">
                            Open &rarr;
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-ink-300 line-clamp-2">{mod.desc}</p>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
};
