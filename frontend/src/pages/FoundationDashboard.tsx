import React, { useState } from 'react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { StatusIndicator } from '../components/ui/StatusIndicator';
import type { HealthResponse } from '../types/api';
import { api, ApiError } from '../services/api';
import {
  Server,
  Database,
  FileText,
  ShieldCheck,
  CheckCircle2,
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
  Globe,
  GitBranch,
  Check,
} from 'lucide-react';

interface FoundationDashboardProps {
  healthData: HealthResponse | null;
  isLoading: boolean;
  error: string | null;
  onRefresh: () => void;
  onNavigateToUsers?: () => void;
}

interface ModuleDescriptor {
  num: number;
  key: string;
  altKey: string;
  name: string;
  desc: string;
}

const PLATFORM_MODULES: ModuleDescriptor[] = [
  { num: 1, key: 'module_1_foundation', altKey: 'module_1_foundation', name: 'Project Foundation & Architecture', desc: 'Core framework, DB, CORS, security headers, error handling, layout' },
  { num: 2, key: 'module_2_auth', altKey: 'module_2_auth_rbac', name: 'Authentication & User Management', desc: 'JWT, bcrypt hashing, 4-tier RBAC, stakeholder directory' },
  { num: 3, key: 'module_3_guidelines', altKey: 'module_3_brand_vault', name: 'Brand Workspace & Guidelines', desc: 'Evidence vault, terminology, disclaimers, brand assets, team access' },
  { num: 4, key: 'module_4_submission', altKey: 'module_4_ingestion', name: 'Content Submission & Processing', desc: 'Direct text, PDF, DOCX, TXT/MD, image ingestion & segmentation' },
  { num: 5, key: 'module_5_claimguard', altKey: 'module_5_claimguard', name: 'ClaimGuard AI Verification', desc: 'Deterministic & RAG factual claim validation' },
  { num: 6, key: 'module_6_repair', altKey: 'module_6_smart_repair', name: 'Smart Brand Repair', desc: 'Evidence-backed suggestions & tone fixes' },
  { num: 7, key: 'module_7_review', altKey: 'module_7_human_review', name: 'Human Review & Approval', desc: 'Editorial review, stakeholder signing' },
  { num: 8, key: 'module_8_audit', altKey: 'module_8_audit_versions', name: 'Version History & Audit Logs', desc: 'Immutable timeline of content modifications' },
  { num: 9, key: 'module_9_passport', altKey: 'module_9_approval_passport', name: 'SHA-256 Approval Passport', desc: 'Cryptographic tamper-evident certificate' },
  { num: 10, key: 'module_10_intelligence', altKey: 'module_10_intelligence', name: 'Brand Intelligence Dashboard', desc: 'Compliance metrics, risk trends, analytics' },
  { num: 11, key: 'module_11_visual_governance', altKey: 'module_11_visual_governance', name: 'Advanced Visual Governance', desc: 'Logo protection, color compliance, campaigns' },
];

export const FoundationDashboard: React.FC<FoundationDashboardProps> = ({
  healthData,
  isLoading,
  error,
  onRefresh,
  onNavigateToUsers,
}) => {
  const [consoleOutput, setConsoleOutput] = useState<{
    type: 'success' | 'error' | 'info';
    action: string;
    status: number | string;
    timestamp: string;
    payload: unknown;
  } | null>(null);

  const [isSimulating, setIsSimulating] = useState(false);
  const [isConsoleOpen, setIsConsoleOpen] = useState(false);

  const handleTestHealth = async () => {
    setIsSimulating(true);
    setIsConsoleOpen(true);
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

  // Pipeline flow visualization - shows the content governance journey
  const pipelineSteps = [
    { id: 'submission', label: 'Ingest', icon: FileText, status: 'active', description: 'Source content accepted' },
    { id: 'verification', label: 'Verify', icon: ShieldCheck, status: 'pending' as const, description: 'ClaimGuard AI audit' },
    { id: 'repair', label: 'Repair', icon: GitBranch, status: 'pending' as const, description: 'Smart Brand suggestions' },
    { id: 'approval', label: 'Approve', icon: Check, status: 'pending' as const, description: 'Human sign-off' },
    { id: 'passport', label: 'Passport', icon: Globe, status: 'pending' as const, description: 'SHA-256 certificate' },
  ];

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Platform Header - Evidence-First Design */}
      <div className="rounded-2xl border border-cerulean-800/60 bg-gradient-to-r from-cerulean-950/30 via-ink-900 to-ink-950 p-7 shadow-lg relative overflow-hidden">
        <div className="absolute top-0 right-0 w-96 h-96 bg-verdant-800/5 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="flex items-center gap-2.5 flex-wrap">
              <Badge variant="verdant">Evidence-Driven Governance</Badge>
              <Badge variant="amber">AI-Assisted Verification</Badge>
              <Badge variant="charcoal">FastAPI + React 19</Badge>
            </div>
            <h1 className="text-2xl font-bold text-ivory-50 tracking-tight">
              Veriqra AI &mdash; Platform Foundation
            </h1>
            <p className="text-sm text-ink-300 max-w-2xl">
              Enterprise brand governance platform where AI recommends, evidence explains, and humans decide. Built for medical affairs, regulated industries, and brand-critical communications.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5 shrink-0">
            {onNavigateToUsers && (
              <Button
                variant="outline"
                onClick={onNavigateToUsers}
                leftIcon={<Users className="w-4 h-4 text-verdant-400" />}
              >
                User &amp; RBAC Directory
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
              const isUsersCard = mod.num === 2 && Boolean(onNavigateToUsers);

              return (
                <div
                  key={mod.num}
                  onClick={isUsersCard ? onNavigateToUsers : undefined}
                  role={isUsersCard ? 'button' : undefined}
                  tabIndex={isUsersCard ? 0 : undefined}
                  onKeyDown={
                    isUsersCard
                      ? (e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            onNavigateToUsers?.();
                          }
                        }
                      : undefined
                  }
                  className={`p-3.5 rounded-lg border text-xs transition-colors ${
                    isActive
                      ? 'bg-verdant-950/30 border-verdant-700/60 text-ivory-100'
                      : 'bg-ink-900/60 border-ink-800 text-ink-300 opacity-85'
                  } ${isUsersCard ? 'cursor-pointer hover:border-amber-500/70' : ''}`}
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
                    {isUsersCard && (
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
  );
};