import React, { useState, useEffect } from 'react';
import { api, ApiError } from '../services/api';
import type { IntelligenceDashboard } from '../types/governance';
import { WorkspaceSubmissionBar } from '../components/governance/WorkspaceSubmissionBar';
import { Card, CardHeader, CardTitle, CardContent } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { AlertBanner } from '../components/ui/AlertBanner';
import { BarChart3, ShieldCheck, FileCheck2, Stamp, TrendingUp, Brain, AlertCircle, CheckCircle2 } from 'lucide-react';

export const BrandIntelligencePage: React.FC = () => {
  const [workspaceId, setWorkspaceId] = useState('');
  const [intel, setIntel] = useState<IntelligenceDashboard | null>(null);
  const [feedback, setFeedback] = useState<{ variant: 'error' | 'success'; message: string } | null>(null);

  useEffect(() => {
    if (!workspaceId) return;
    let active = true;
    api
      .getWorkspaceIntelligence(workspaceId)
      .then((data) => {
        if (active) setIntel(data);
      })
      .catch((err: unknown) => {
        if (!active) return;
        const apiErr = err as ApiError;
        setFeedback({ variant: 'error', message: apiErr.message || 'Failed to load workspace intelligence.' });
      });
    return () => {
      active = false;
    };
  }, [workspaceId]);

  const maxCategoryCount = Math.max(1, ...(intel?.findings_by_category.map((i) => i.count) || [1]));

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <div className="flex items-center gap-2.5 mb-1">
          <h1 className="text-2xl font-bold text-ivory-50 tracking-tight">Brand Intelligence Dashboard</h1>
          <Badge variant="verdant">Module 10 Active</Badge>
        </div>
        <p className="text-xs text-ink-300">
          Real-time compliance analytics, finding distributions, channel readiness, and evidence vault health computed from live governance records.
        </p>
      </div>

      <WorkspaceSubmissionBar
        selectedWorkspaceId={workspaceId}
        onWorkspaceChange={setWorkspaceId}
        showSubmissionSelector={false}
        onError={(msg) => setFeedback({ variant: 'error', message: msg })}
      />

      {feedback && (
        <AlertBanner variant={feedback.variant} message={feedback.message} onDismiss={() => setFeedback(null)} />
      )}

      {intel && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <Card className="p-4">
              <span className="text-[11px] font-semibold uppercase text-ink-300">Avg Compliance Score</span>
              <div className="text-2xl font-bold text-emerald-400 mt-1 flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5" />
                <span>
                  {intel.avg_compliance_score !== null && intel.avg_compliance_score !== undefined
                    ? `${intel.avg_compliance_score}/100`
                    : 'N/A'}
                </span>
              </div>
              <span className="text-[11px] text-ink-400">
                {intel.verified_submissions} of {intel.total_submissions} verified
              </span>
            </Card>
            <Card className="p-4">
              <span className="text-[11px] font-semibold uppercase text-ink-300">Human Approvals</span>
              <div className="text-2xl font-bold text-ivory-100 mt-1">{intel.approved_submissions}</div>
              <span className="text-[11px] text-amber-300">{intel.pending_review_count} pending review</span>
            </Card>
            <Card className="p-4">
              <span className="text-[11px] font-semibold uppercase text-ink-300">Passports Issued</span>
              <div className="text-2xl font-bold text-amber-300 mt-1 flex items-center gap-2">
                <Stamp className="w-5 h-5" />
                {intel.issued_passports_count}
              </div>
              <span className="text-[11px] text-ink-400">{intel.total_repairs_applied} smart repairs applied</span>
            </Card>
            <Card className="p-4">
              <span className="text-[11px] font-semibold uppercase text-ink-300">Active Evidence Vault</span>
              <div className="text-2xl font-bold text-verdant-300 mt-1">{intel.fact_vault_health.valid || 0}</div>
              <span className="text-[11px] text-scarlet-400">
                {intel.fact_vault_health.expired || 0} expired &bull; {intel.fact_vault_health.pending || 0} pending
              </span>
            </Card>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Findings by Category Bar Chart */}
            <Card>
              <CardHeader>
                <CardTitle>
                  <BarChart3 className="w-4 h-4 text-amber-400" />
                  <span>Findings by Governance Category</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {intel.findings_by_category.length === 0 ? (
                  <p className="text-xs text-ink-400 py-6 text-center">
                    Run ClaimGuard verification on submissions to populate finding telemetry.
                  </p>
                ) : (
                  intel.findings_by_category.map((item) => {
                    const widthPct = Math.round((item.count / maxCategoryCount) * 100);
                    const statusColor = item.count === 0 ? 'bg-emerald-500' : item.count < 5 ? 'bg-amber-500' : 'bg-scarlet-500';
                    return (
                      <div key={item.key} className="space-y-1 text-xs">
                        <div className="flex justify-between">
                          <span className="capitalize text-ivory-200">{item.key.replace('_', ' ')}</span>
                          <span className="font-mono text-amber-300">{item.count}</span>
                        </div>
                        <div className="h-2.5 rounded-full bg-ink-950 border border-ink-800 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${statusColor} transition-all`}
                            style={{ width: `${widthPct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })
                )}
              </CardContent>
            </Card>

            {/* Channel Compliance Matrix */}
            <Card>
              <CardHeader>
                <CardTitle>
                  <ShieldCheck className="w-4 h-4 text-verdant-400" />
                  <span>Channel Governance Breakdown</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-ink-950/60 text-ink-400 border-b border-ink-800 uppercase tracking-wider text-[10px]">
                      <tr>
                        <th className="px-5 py-3">Channel</th>
                        <th className="px-5 py-3 text-center">Submissions</th>
                        <th className="px-5 py-3 text-center">Avg Score</th>
                        <th className="px-5 py-3 text-center">Approved</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-ink-800 text-ivory-200">
                      {intel.channel_metrics.map((ch) => (
                        <tr key={ch.channel} className="hover:bg-ink-850/40 transition-colors">
                          <td className="px-5 py-3 capitalize font-medium">{ch.channel.replace(/_/g, ' ')}</td>
                          <td className="px-5 py-3 text-center font-mono">{ch.submissions}</td>
                          <td className="px-5 py-3 text-center font-mono text-amber-300">
                            {ch.avg_score !== null && ch.avg_score !== undefined ? `${ch.avg_score}/100` : '—'}
                          </td>
                          <td className="px-5 py-3 text-center font-mono text-emerald-400">{ch.approved_count}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Verification Score Trend */}
          {intel.recent_score_trend.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>
                  <TrendingUp className="w-4 h-4 text-emerald-400" />
                  <span>Recent ClaimGuard Score Timeline</span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {intel.recent_score_trend.map((pt) => (
                    <div
                      key={pt.run_id}
                      className="p-3 rounded-lg bg-ink-950 border border-ink-800 text-xs space-y-1"
                    >
                      <p className="font-semibold text-ivory-100 truncate">{pt.submission_title}</p>
                      <div className="flex justify-between font-mono text-[11px]">
                        <span className={pt.compliance_score >= 80 ? 'text-emerald-400' : 'text-amber-400'}>
                          {pt.compliance_score}/100
                        </span>
                        <span className="text-ink-300">{pt.total_findings} findings</span>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </>
      )}

      {!intel && workspaceId && (
        <Card>
          <CardContent className="py-12 text-center space-y-3">
            <Brain className="w-10 h-10 text-ink-400 mx-auto" />
            <h3 className="text-base font-semibold text-ivory-100">Loading Intelligence Dashboard</h3>
            <p className="text-xs text-ink-300 max-w-md mx-auto">
              Fetching compliance analytics from the Evidence Vault...
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
};