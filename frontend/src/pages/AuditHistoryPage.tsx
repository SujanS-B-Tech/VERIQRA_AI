import React, { useState, useEffect } from 'react';
import { api, ApiError } from '../services/api';
import type {
  AuditChainVerification,
  AuditLogEntry,
  SubmissionVersion,
  VersionDiffResponse,
} from '../types/governance';
import { WorkspaceSubmissionBar } from '../components/governance/WorkspaceSubmissionBar';
import { Card, CardHeader, CardTitle, CardContent } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { AlertBanner } from '../components/ui/AlertBanner';
import { History, ShieldCheck, GitCompare, CheckCircle2, AlertTriangle, Link } from 'lucide-react';

export const AuditHistoryPage: React.FC = () => {
  const [workspaceId, setWorkspaceId] = useState('');
  const [submissionId, setSubmissionId] = useState('');
  const [activeTab, setActiveTab] = useState<'versions' | 'audit'>('versions');
  const [versions, setVersions] = useState<SubmissionVersion[]>([]);
  const [diffResult, setDiffResult] = useState<VersionDiffResponse | null>(null);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [chainCheck, setChainCheck] = useState<AuditChainVerification | null>(null);
  const [feedback, setFeedback] = useState<{ variant: 'error' | 'success'; message: string } | null>(null);

  useEffect(() => {
    if (!workspaceId) return;
    let active = true;
    Promise.all([api.getAuditLogs(workspaceId, 100), api.verifyAuditChain(workspaceId)])
      .then(([logs, chain]) => {
        if (!active) return;
        setAuditLogs(logs);
        setChainCheck(chain);
      })
      .catch((err: unknown) => {
        if (!active) return;
        const apiErr = err as ApiError;
        setFeedback({ variant: 'error', message: apiErr.message || 'Failed to load audit logs.' });
      });
    return () => {
      active = false;
    };
  }, [workspaceId]);

  useEffect(() => {
    if (!workspaceId || !submissionId) return;
    let active = true;
    api
      .getSubmissionVersions(workspaceId, submissionId)
      .then((vers) => {
        if (!active) return;
        setVersions(vers);
        setDiffResult(null);
      })
      .catch((err: unknown) => {
        if (!active) return;
        const apiErr = err as ApiError;
        setFeedback({ variant: 'error', message: apiErr.message || 'Failed to load version history.' });
      });
    return () => {
      active = false;
    };
  }, [workspaceId, submissionId]);

  const handleCompareLatest = async () => {
    if (!workspaceId || !submissionId || versions.length < 2) return;
    try {
      const latest = versions[0].version_number;
      const prev = versions[1].version_number;
      const diff = await api.getSubmissionVersionDiff(workspaceId, submissionId, prev, latest);
      setDiffResult(diff);
    } catch (err: unknown) {
      const apiErr = err as ApiError;
      setFeedback({ variant: 'error', message: apiErr.message || 'Could not compute version diff.' });
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5 mb-1">
            <h1 className="text-2xl font-bold text-ivory-50 tracking-tight">Version History &amp; Audit Logs</h1>
            <Badge variant="verdant">Module 8 Active</Badge>
          </div>
          <p className="text-xs text-ink-300">
            Immutable content snapshots, unified version diffs, and SHA-256 hash-chained governance audit ledger.
          </p>
        </div>
      </div>

      <WorkspaceSubmissionBar
        selectedWorkspaceId={workspaceId}
        onWorkspaceChange={(ws) => {
          setWorkspaceId(ws);
          setSubmissionId('');
        }}
        selectedSubmissionId={submissionId}
        onSubmissionChange={setSubmissionId}
        showSubmissionSelector={activeTab === 'versions'}
        onError={(msg) => setFeedback({ variant: 'error', message: msg })}
      />

      {feedback && (
        <AlertBanner variant={feedback.variant} message={feedback.message} onDismiss={() => setFeedback(null)} />
      )}

      {chainCheck && (
        <div
          className={`p-3.5 rounded-xl border flex items-center justify-between gap-3 text-xs ${
            chainCheck.is_valid
              ? 'bg-emerald-950/30 border-emerald-800/60 text-emerald-200'
              : 'bg-scarlet-950/40 border-scarlet-800 text-scarlet-200'
          }`}
        >
          <div className="flex items-center gap-2.5">
            {chainCheck.is_valid ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-scarlet-400 shrink-0" />
            )}
            <span>
              <strong>Audit Chain Integrity:</strong>{' '}
              {chainCheck.is_valid
                ? `Verified intact across ${chainCheck.total_entries} immutable hash-chained entries.`
                : `Integrity mismatch detected at entry ${chainCheck.broken_entry_id}.`}
            </span>
          </div>
          {chainCheck.latest_hash && (
            <code className="text-[10px] font-mono text-ink-300 hidden sm:inline">
              Head: {chainCheck.latest_hash.slice(0, 14)}...
            </code>
          )}
        </div>
      )}

      <div className="border-b border-ink-800 flex gap-2 pb-1 text-xs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'versions'}
          onClick={() => setActiveTab('versions')}
          className={`px-4 py-2 rounded-lg font-semibold flex items-center gap-2 ${
            activeTab === 'versions'
              ? 'bg-verdant-900/80 text-verdant-200 border border-verdant-700/60'
              : 'text-ink-300 hover:text-ivory-100'
          }`}
        >
          <History className="w-4 h-4" /> Submission Versions ({versions.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'audit'}
          onClick={() => setActiveTab('audit')}
          className={`px-4 py-2 rounded-lg font-semibold flex items-center gap-2 ${
            activeTab === 'audit'
              ? 'bg-verdant-900/80 text-verdant-200 border border-verdant-700/60'
              : 'text-ink-300 hover:text-ivory-100'
          }`}
        >
          <ShieldCheck className="w-4 h-4" /> Immutable Audit Ledger ({auditLogs.length})
        </button>
      </div>

      {activeTab === 'versions' ? (
        <div className="space-y-4">
          {versions.length >= 2 && (
            <div className="flex justify-end">
              <Button
                variant="outline"
                size="sm"
                onClick={handleCompareLatest}
                leftIcon={<GitCompare className="w-3.5 h-3.5" />}
              >
                Diff Latest Two Versions (v{versions[1].version_number} &rarr; v{versions[0].version_number})
              </Button>
            </div>
          )}

          {diffResult && (
            <Card>
              <CardHeader>
                <CardTitle className="text-sm">
                  <GitCompare className="w-4 h-4 text-amber-400" />
                  <span>Unified Diff: v{diffResult.from_version} &rarr; v{diffResult.to_version}</span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <pre className="p-4 rounded-xl bg-ink-950 border border-ink-800 text-[11px] font-mono text-ivory-200 overflow-x-auto whitespace-pre-wrap">
                  {diffResult.unified_diff.length > 0
                    ? diffResult.unified_diff.join('\n')
                    : 'No textual differences detected.'}
                </pre>
              </CardContent>
            </Card>
          )}

          {versions.map((v) => (
            <Card key={v.id} variant="elevated">
              <CardHeader>
                <div className="flex items-center gap-2.5">
                  <Badge variant="verdant">v{v.version_number}</Badge>
                  <CardTitle className="text-sm">{v.change_summary}</CardTitle>
                </div>
                <div className="text-[11px] font-mono text-ink-300">
                  {v.word_count} words &bull; {new Date(v.created_at).toLocaleString()}
                </div>
              </CardHeader>
              <CardContent className="space-y-2">
                <div className="text-[11px] font-mono text-amber-300 flex items-center gap-2">
                  <Link className="w-3 h-3" />
                  SHA-256: {v.sha256_hash} &bull; Event: {v.source_event}
                </div>
                <pre className="p-3 rounded-lg bg-ink-950 border border-ink-800 text-xs font-mono text-ivory-200 whitespace-pre-wrap max-h-48 overflow-y-auto">
                  {v.raw_text}
                </pre>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <Card>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-ink-950/60 text-ink-300 border-b border-ink-800 uppercase tracking-wider text-[10px]">
                  <tr>
                    <th className="px-5 py-3">Action</th>
                    <th className="px-5 py-3">Summary</th>
                    <th className="px-5 py-3">Actor</th>
                    <th className="px-5 py-3">Entry Hash</th>
                    <th className="px-5 py-3">Timestamp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink-800 text-ivory-200">
                  {auditLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-ink-850/40 transition-colors">
                      <td className="px-5 py-3">
                        <Badge variant="amber" size="sm">{log.action}</Badge>
                      </td>
                      <td className="px-5 py-3 max-w-md">{log.summary}</td>
                      <td className="px-5 py-3 font-mono text-[11px] text-ink-300">
                        {log.actor_email || 'system'}
                      </td>
                      <td className="px-5 py-3 font-mono text-[11px] text-verdant-300">
                        {log.entry_hash.slice(0, 12)}...
                      </td>
                      <td className="px-5 py-3 font-mono text-[11px] text-ink-300 whitespace-nowrap">
                        {new Date(log.created_at).toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
};