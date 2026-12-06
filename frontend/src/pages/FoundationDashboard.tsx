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
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  Play,
  Code2,
  Clock,
  Layers,
  Terminal,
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
  name: string;
  desc: string;
}

const PLATFORM_MODULES: ModuleDescriptor[] = [
  { num: 1, key: 'module_1_foundation', name: 'Project Foundation & Architecture', desc: 'Core framework, DB, CORS, security headers, error handling, layout' },
  { num: 2, key: 'module_2_auth', name: 'Authentication & User Management', desc: 'JWT, bcrypt hashing, 4-tier RBAC, stakeholder directory' },
  { num: 3, key: 'module_3_guidelines', name: 'Brand Workspace & Guidelines', desc: 'Evidence vault, terminology, disclaimers, brand assets, team access' },
  { num: 4, key: 'module_4_submission', name: 'Content Submission & Processing', desc: 'Direct text, PDF, DOCX, TXT/MD, image ingestion & segmentation' },
  { num: 5, key: 'module_5_claimguard', name: 'ClaimGuard AI Verification', desc: 'Deterministic & RAG factual claim validation' },
  { num: 6, key: 'module_6_repair', name: 'Smart Brand Repair', desc: 'Evidence-backed suggestions & tone fixes' },
  { num: 7, key: 'module_7_review', name: 'Human Review & Approval', desc: 'Editorial review, stakeholder signing' },
  { num: 8, key: 'module_8_audit', name: 'Version History & Audit Logs', desc: 'Immutable timeline of content modifications' },
  { num: 9, key: 'module_9_passport', name: 'SHA-256 Approval Passport', desc: 'Cryptographic tamper-evident certificate' },
  { num: 10, key: 'module_10_intelligence', name: 'Brand Intelligence Dashboard', desc: 'Compliance metrics, risk trends, analytics' },
  { num: 11, key: 'module_11_visual_governance', name: 'Advanced Visual Governance', desc: 'Logo protection, color compliance, campaigns' },
];

export const FoundationDashboard: React.FC<FoundationDashboardProps> = ({
  healthData,
  isLoading,
  error,
  onRefresh,
}) => {
  const [consoleOutput, setConsoleOutput] = useState<{
    type: 'success' | 'error' | 'info';
    action: string;
    status: number | string;
    timestamp: string;
    payload: unknown;
  } | null>(null);

  const [isSimulating, setIsSimulating] = useState(false);

  const handleTestHealth = async () => {
    setIsSimulating(true);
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

  const isDbConnected = healthData?.database.status === 'connected';
  const activeModulesCount = PLATFORM_MODULES.filter((mod) => {
    const backendState = healthData?.modules?.[mod.key];
    return backendState ? backendState === 'active' || backendState === 'completed' : true;
  }).length;

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Platform Banner */}
      <div className="rounded-2xl border border-forest-800/80 bg-gradient-to-r from-forest-950 via-charcoal-900 to-charcoal-950 p-7 shadow-lg relative overflow-hidden">
        <div className="absolute top-0 right-0 w-96 h-96 bg-forest-800/10 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="flex items-center gap-2.5 flex-wrap">
              <Badge variant="forest">PHILPZO Engineering</Badge>
              <Badge variant="copper">Enterprise Brand Governance</Badge>
              <Badge variant="charcoal">FastAPI + React 19</Badge>
            </div>
            <h1 className="text-2xl font-bold text-ivory-50 tracking-tight">
              Veriqra AI &mdash; Platform Foundation
            </h1>
            <p className="text-sm text-charcoal-300 max-w-2xl">
              Enterprise brand governance platform with deterministic validation, evidence-backed audits, and cryptographic content integrity.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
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
        <div role="alert" className="rounded-xl border border-rose-800/70 bg-rose-950/40 p-4 flex items-start gap-3.5">
          <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
          <div className="text-xs space-y-1">
            <p className="font-semibold text-rose-200">Backend Communication Warning</p>
            <p className="text-rose-300">{error}</p>
            <p className="text-rose-400 font-mono">
              Ensure FastAPI backend is running via: <code className="bg-rose-950 px-1.5 py-0.5 rounded border border-rose-800">uvicorn app.main:app --reload</code>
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
              <Server className="w-4 h-4 text-forest-400" />
              <span>FastAPI Service</span>
            </CardTitle>
            <StatusIndicator
              status={healthData ? 'online' : 'offline'}
              size="sm"
            />
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex justify-between items-center text-xs">
              <span className="text-charcoal-400">Environment</span>
              <span className="font-mono text-ivory-100 uppercase text-[11px] bg-charcoal-800 px-2 py-0.5 rounded">
                {healthData?.system.environment || 'local'}
              </span>
            </div>
            <div className="flex justify-between items-center text-xs">
              <span className="text-charcoal-400">API Version</span>
              <span className="text-ivory-100 font-medium font-mono">v{healthData?.system.version || '1.0.0'}</span>
            </div>
            <div className="flex justify-between items-center text-xs">
              <span className="text-charcoal-400">API Prefix</span>
              <span className="font-mono text-charcoal-300 text-[11px]">/api/v1</span>
            </div>
          </CardContent>
        </Card>

        {/* Database Card */}
        <Card>
          <CardHeader>
            <CardTitle>
              <Database className="w-4 h-4 text-copper-400" />
              <span>Database Engine</span>
            </CardTitle>
            <StatusIndicator
              status={isDbConnected ? 'online' : 'offline'}
              size="sm"
            />
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex justify-between items-center text-xs">
              <span className="text-charcoal-400">Engine / Dialect</span>
              <span className="font-mono text-ivory-100 uppercase text-[11px] bg-charcoal-800 px-2 py-0.5 rounded">
                {healthData?.database.dialect || 'sqlite'}
              </span>
            </div>
            <div className="flex justify-between items-center text-xs">
              <span className="text-charcoal-400">Query Latency</span>
              <span className="font-mono text-emerald-400 font-medium">
                {healthData?.database.latency_ms !== undefined ? `${healthData.database.latency_ms} ms` : '---'}
              </span>
            </div>
            <div className="flex justify-between items-center text-xs">
              <span className="text-charcoal-400">Persistence</span>
              <Badge variant="forest" size="sm">Dual-Engine</Badge>
            </div>
          </CardContent>
        </Card>

        {/* Security & Cryptography Card */}
        <Card>
          <CardHeader>
            <CardTitle>
              <ShieldCheck className="w-4 h-4 text-forest-400" />
              <span>Security &amp; Core</span>
            </CardTitle>
            <Badge variant="forest" size="sm">Active</Badge>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex justify-between items-center text-xs">
              <span className="text-charcoal-400">Security Headers</span>
              <span className="text-emerald-400 font-medium">Enforced</span>
            </div>
            <div className="flex justify-between items-center text-xs">
              <span className="text-charcoal-400">Fingerprinting</span>
              <span className="font-mono text-[11px] text-ivory-200">SHA-256</span>
            </div>
            <div className="flex justify-between items-center text-xs">
              <span className="text-charcoal-400">Error Handling</span>
              <span className="text-emerald-400 font-medium">Centralized</span>
            </div>
          </CardContent>
        </Card>

        {/* Server Time & Health Card */}
        <Card>
          <CardHeader>
            <CardTitle>
              <Clock className="w-4 h-4 text-charcoal-300" />
              <span>System Heartbeat</span>
            </CardTitle>
            <span className="text-[10px] text-charcoal-400 font-mono">UTC</span>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex justify-between items-center text-xs">
              <span className="text-charcoal-400">Status</span>
              <span className="text-emerald-400 font-semibold uppercase text-[11px]">
                {healthData?.status || 'Active'}
              </span>
            </div>
            <div className="text-[11px] font-mono text-charcoal-300 truncate bg-charcoal-950/70 p-2 rounded border border-charcoal-800">
              {healthData?.timestamp ? new Date(healthData.timestamp).toLocaleTimeString() : 'Awaiting probe...'}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Interactive Diagnostics Console */}
      <Card variant="elevated">
        <CardHeader className="flex-col sm:flex-row items-start sm:items-center gap-4">
          <div>
            <CardTitle>
              <Terminal className="w-4 h-4 text-copper-400" />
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
          </div>
        </CardHeader>

        <CardContent>
          <div className="bg-charcoal-950 rounded-lg border border-charcoal-800 p-4 font-mono text-xs">
            {consoleOutput ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between border-b border-charcoal-800 pb-2 text-[11px]">
                  <div className="flex items-center gap-2">
                    <span className="text-copper-400 font-semibold">{consoleOutput.action}</span>
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                      String(consoleOutput.status).startsWith('2')
                        ? 'bg-emerald-950 text-emerald-400 border border-emerald-800'
                        : 'bg-rose-950 text-rose-400 border border-rose-800'
                    }`}>
                      STATUS {consoleOutput.status}
                    </span>
                  </div>
                  <span className="text-charcoal-400 text-[10px]">{consoleOutput.timestamp}</span>
                </div>
                <pre className="text-ivory-200 overflow-x-auto text-[11px] leading-relaxed">
                  {JSON.stringify(consoleOutput.payload, null, 2)}
                </pre>
              </div>
            ) : (
              <div className="py-6 text-center text-charcoal-500">
                <Code2 className="w-8 h-8 mx-auto mb-2 text-charcoal-600" />
                <p>Click any test button above to run real-time endpoint verification.</p>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Sequential Modules Roadmap */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle>
              <Layers className="w-4 h-4 text-forest-400" />
              <span>Project Development Progression</span>
            </CardTitle>
            <CardDescription>
              Full end-to-end brand governance pipeline across all 11 platform modules.
            </CardDescription>
          </div>
          <Badge variant="forest">{activeModulesCount} / {PLATFORM_MODULES.length} Modules Active</Badge>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {PLATFORM_MODULES.map((mod) => {
              const backendStatus = healthData?.modules?.[mod.key];
              const isActive = backendStatus
                ? backendStatus === 'active' || backendStatus === 'completed'
                : true;

              return (
                <div
                  key={mod.num}
                  className={`p-3.5 rounded-lg border text-xs transition-colors ${
                    isActive
                      ? 'bg-forest-950/60 border-forest-800 text-ivory-100'
                      : 'bg-charcoal-900/60 border-charcoal-800 text-charcoal-400 opacity-75'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="font-mono text-[10px] uppercase tracking-wider text-charcoal-400">
                      Module {String(mod.num).padStart(2, '0')}
                    </span>
                    {isActive ? (
                      <span className="flex items-center gap-1 text-[11px] font-semibold text-emerald-400">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Active
                      </span>
                    ) : (
                      <span className="text-[10px] text-charcoal-500 font-medium">Planned</span>
                    )}
                  </div>
                  <p className="font-medium text-ivory-100 mb-1">{mod.name}</p>
                  <p className="text-[11px] text-charcoal-400 line-clamp-2">{mod.desc}</p>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
