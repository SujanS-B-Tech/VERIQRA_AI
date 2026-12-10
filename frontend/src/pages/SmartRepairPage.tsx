import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { api, ApiError } from '../services/api';
import type {
  RepairSuggestion,
  VerificationRun,
  VerificationFinding,
  FindingSeverity,
} from '../types/governance';
import { WorkspaceSubmissionBar } from '../components/governance/WorkspaceSubmissionBar';
import { Card, CardHeader, CardTitle, CardContent } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { AlertBanner } from '../components/ui/AlertBanner';
import {
  Wrench,
  Check,
  X,
  Sparkles,
  CheckCheck,
  Edit3,
  Save,
  ArrowRight,
  Columns2,
  GitCompare,
  FileText,
  RefreshCw,
  Clock,
} from 'lucide-react';

interface SmartRepairPageProps {
  onNavigate?: (viewId: string) => void;
}

type DiffViewMode = 'inline' | 'side-by-side' | 'preview';

interface DiffChunk {
  type: 'same' | 'removed' | 'added';
  text: string;
}

const SEVERITY_BADGE_STYLES: Record<FindingSeverity, string> = {
  critical: 'bg-scarlet-950/70 text-scarlet-300 border-scarlet-800',
  high: 'bg-ink-900/70 text-ink-300 border-ink-800',
  medium: 'bg-amber-950/70 text-amber-300 border-amber-800',
  low: 'bg-ink-800 text-ink-200 border-ink-700',
  advisory: 'bg-cerulean-950/70 text-cerulean-300 border-cerulean-800',
};

function mergeChunks(chunks: DiffChunk[]): DiffChunk[] {
  const merged: DiffChunk[] = [];
  for (const chunk of chunks) {
    if (!chunk.text) continue;
    const prev = merged[merged.length - 1];
    if (prev && prev.type === chunk.type) {
      prev.text = `${prev.text} ${chunk.text}`;
    } else {
      merged.push({ ...chunk });
    }
  }
  return merged;
}

function computeWordDiff(original: string, proposed: string): DiffChunk[] {
  if (original === proposed) {
    return original ? [{ type: 'same', text: original }] : [];
  }
  const origTokens = original.trim().split(/\s+/).filter(Boolean);
  const propTokens = proposed.trim().split(/\s+/).filter(Boolean);
  const m = origTokens.length;
  const n = propTokens.length;

  // Guard quadratic DP for very large snippets
  if (m * n > 25000) {
    return mergeChunks([
      { type: 'removed', text: original },
      { type: 'added', text: proposed },
    ]);
  }

  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));
  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      if (origTokens[i] === propTokens[j]) {
        dp[i][j] = 1 + dp[i + 1][j + 1];
      } else {
        dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
  }

  const chunks: DiffChunk[] = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (origTokens[i] === propTokens[j]) {
      chunks.push({ type: 'same', text: origTokens[i] });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      chunks.push({ type: 'removed', text: origTokens[i] });
      i++;
    } else {
      chunks.push({ type: 'added', text: propTokens[j] });
      j++;
    }
  }
  while (i < m) {
    chunks.push({ type: 'removed', text: origTokens[i++] });
  }
  while (j < n) {
    chunks.push({ type: 'added', text: propTokens[j++] });
  }

  return mergeChunks(chunks);
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

interface PreviewSegment {
  text: string;
  patched: boolean;
  repairType?: string;
}

function buildLiveDocumentPreview(baseText: string, acceptedRepairs: RepairSuggestion[]): PreviewSegment[] {
  if (!baseText) return [];
  if (acceptedRepairs.length === 0) return [{ text: baseText, patched: false }];

  // Track segments cleanly by rebuilding sequentially
  let segments: PreviewSegment[] = [{ text: baseText, patched: false }];
  const appended: PreviewSegment[] = [];

  for (const rep of acceptedRepairs) {
    if (rep.repair_type === 'disclaimer_append' || rep.original_snippet.startsWith('[Append')) {
      const fullCurrent = segments.map((s) => s.text).join('') + appended.map((s) => s.text).join('');
      if (!fullCurrent.toLowerCase().includes(rep.proposed_snippet.toLowerCase())) {
        appended.push({ text: '\n\n', patched: false });
        appended.push({ text: rep.proposed_snippet, patched: true, repairType: rep.repair_type });
      }
      continue;
    }

    if (!rep.original_snippet) continue;
    const regex = new RegExp(escapeRegExp(rep.original_snippet), 'i');
    const nextSegments: PreviewSegment[] = [];
    let replaced = false;

    for (const seg of segments) {
      if (replaced || seg.patched) {
        nextSegments.push(seg);
        continue;
      }
      const match = regex.exec(seg.text);
      if (!match) {
        nextSegments.push(seg);
        continue;
      }
      replaced = true;
      const before = seg.text.slice(0, match.index);
      const after = seg.text.slice(match.index + match[0].length);
      if (before) nextSegments.push({ text: before, patched: false });
      nextSegments.push({ text: rep.proposed_snippet, patched: true, repairType: rep.repair_type });
      if (after) nextSegments.push({ text: after, patched: false });
    }
    segments = nextSegments;
  }

  return [...segments, ...appended];
}

export const SmartRepairPage: React.FC<SmartRepairPageProps> = ({ onNavigate }) => {
  const [workspaceId, setWorkspaceId] = useState('');
  const [submissionId, setSubmissionId] = useState('');
  const [repairs, setRepairs] = useState<RepairSuggestion[]>([]);
  const [verificationRuns, setVerificationRuns] = useState<VerificationRun[]>([]);
  const [baseDocumentText, setBaseDocumentText] = useState('');
  const [diffMode, setDiffMode] = useState<DiffViewMode>('inline');
  const [highlightedFindingId, setHighlightedFindingId] = useState<string | null>(() => {
    try {
      const val = sessionStorage.getItem('veriqra_target_finding_id');
      if (val) sessionStorage.removeItem('veriqra_target_finding_id');
      return val;
    } catch {
      return null;
    }
  });

  const [editingRepairId, setEditingRepairId] = useState<string | null>(null);
  const [editedSnippet, setEditedSnippet] = useState('');

  // Manual full-content revision editor
  const [manualText, setManualText] = useState('');
  const [manualSummary, setManualSummary] = useState('Manual editorial refinement');
  const [showManualEditor, setShowManualEditor] = useState(false);

  const [isApplying, setIsApplying] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [feedback, setFeedback] = useState<{ variant: 'error' | 'success'; message: string } | null>(null);

  const loadRepairs = useCallback(async (wsId: string, subId: string) => {
    if (!wsId || !subId) {
      setRepairs([]);
      setVerificationRuns([]);
      setBaseDocumentText('');
      setManualText('');
      return;
    }
    try {
      const [repList, detail, verRuns] = await Promise.all([
        api.getSubmissionRepairs(wsId, subId),
        api.getSubmissionDetail(wsId, subId),
        api.getSubmissionVerifications(wsId, subId).catch(() => [] as VerificationRun[]),
      ]);
      setRepairs(repList);
      setVerificationRuns(verRuns);
      setBaseDocumentText(detail.raw_text || '');
      setManualText(detail.raw_text || '');
    } catch (err: unknown) {
      const apiErr = err as ApiError;
      setFeedback({ variant: 'error', message: apiErr.message || 'Failed to load repair studio data.' });
    }
  }, []);

  useEffect(() => {
    if (!workspaceId || !submissionId) return;
    let active = true;
    Promise.all([
      api.getSubmissionRepairs(workspaceId, submissionId),
      api.getSubmissionDetail(workspaceId, submissionId),
      api.getSubmissionVerifications(workspaceId, submissionId).catch(() => [] as VerificationRun[]),
    ])
      .then(([repList, detail, verRuns]) => {
        if (!active) return;
        setRepairs(repList);
        setVerificationRuns(verRuns);
        setBaseDocumentText(detail.raw_text || '');
        setManualText(detail.raw_text || '');
      })
      .catch((err: unknown) => {
        if (!active) return;
        const apiErr = err as ApiError;
        setFeedback({ variant: 'error', message: apiErr.message || 'Failed to load repair suggestions.' });
      });
    return () => {
      active = false;
    };
  }, [workspaceId, submissionId]);

  const findingsById = useMemo(() => {
    const map = new Map<string, VerificationFinding>();
    for (const run of verificationRuns) {
      for (const f of run.findings || []) {
        if (!map.has(f.id)) {
          map.set(f.id, f);
        }
      }
    }
    return map;
  }, [verificationRuns]);

  const handleGenerateLatest = async () => {
    if (!workspaceId || !submissionId) return;
    setIsGenerating(true);
    setFeedback(null);
    try {
      let runs = await api.getSubmissionVerifications(workspaceId, submissionId);
      if (runs.length === 0) {
        const freshRun = await api.runClaimGuardVerification(workspaceId, submissionId);
        runs = [freshRun];
      }
      const generated = await api.generateRepairs(workspaceId, runs[0].id);
      await loadRepairs(workspaceId, submissionId);
      setFeedback({
        variant: 'success',
        message: `Generated ${generated.length} evidence-backed Smart Brand Repair proposal(s).`,
      });
    } catch (err: unknown) {
      const apiErr = err as ApiError;
      setFeedback({ variant: 'error', message: apiErr.message || 'Failed to generate repairs.' });
    } finally {
      setIsGenerating(false);
    }
  };

  const handleStatusChange = async (
    repairId: string,
    status: 'accepted' | 'rejected',
    customSnippet?: string
  ) => {
    if (!workspaceId) return;
    try {
      const updated = await api.updateRepairStatus(workspaceId, repairId, status, customSnippet);
      setRepairs((prev) => prev.map((r) => (r.id === repairId ? updated : r)));
      setEditingRepairId(null);
    } catch (err: unknown) {
      const apiErr = err as ApiError;
      setFeedback({ variant: 'error', message: apiErr.message || 'Failed to update repair status.' });
    }
  };

  const handleApplyAccepted = async () => {
    if (!workspaceId || !submissionId) return;
    setIsApplying(true);
    setFeedback(null);
    try {
      const res = await api.applyRepairs(workspaceId, submissionId, undefined, true);
      await loadRepairs(workspaceId, submissionId);
      setFeedback({
        variant: 'success',
        message: `Applied ${res.applied_count} repair(s) -> Version v${res.new_version_number}. Updated ClaimGuard score: ${res.verification_run?.compliance_score ?? 'N/A'}/100.`,
      });
    } catch (err: unknown) {
      const apiErr = err as ApiError;
      setFeedback({ variant: 'error', message: apiErr.message || 'Failed to apply repairs.' });
    } finally {
      setIsApplying(false);
    }
  };

  const handleSaveManualRevision = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!workspaceId || !submissionId || !manualText.trim()) return;
    setIsApplying(true);
    setFeedback(null);
    try {
      const res = await api.saveManualRevision(workspaceId, submissionId, manualText, manualSummary, true);
      await loadRepairs(workspaceId, submissionId);
      setShowManualEditor(false);
      setFeedback({
        variant: 'success',
        message: `Saved manual revision v${res.new_version_number} (SHA-256: ${res.new_sha256_hash.slice(0, 12)}...). Re-verified score: ${res.verification_run?.compliance_score ?? 'N/A'}/100.`,
      });
    } catch (err: unknown) {
      const apiErr = err as ApiError;
      setFeedback({ variant: 'error', message: apiErr.message || 'Failed to save manual revision.' });
    } finally {
      setIsApplying(false);
    }
  };

  const proposedCount = repairs.filter((r) => r.status === 'proposed').length;
  const acceptedRepairs = useMemo(() => repairs.filter((r) => r.status === 'accepted'), [repairs]);
  const acceptedCount = acceptedRepairs.length;
  const appliedCount = repairs.filter((r) => r.status === 'applied').length;
  const rejectedCount = repairs.filter((r) => r.status === 'rejected').length;

  const livePreviewSegments = useMemo(
    () => buildLiveDocumentPreview(baseDocumentText, acceptedRepairs),
    [baseDocumentText, acceptedRepairs]
  );

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5 mb-1">
            <h1 className="text-2xl font-bold text-ivory-50 tracking-tight">Smart Brand Repair Studio</h1>
            <Badge variant="verdant">Module 6 Active</Badge>
          </div>
          <p className="text-xs text-ink-300">
            Review word-level diffs, preview accepted patches in full context, and commit versioned revisions with cryptographic integrity.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={!workspaceId || !submissionId}
            onClick={() => setShowManualEditor((prev) => !prev)}
            leftIcon={<Edit3 className="w-3.5 h-3.5" />}
          >
            {showManualEditor ? 'Hide Manual Editor' : 'Manual Revision Editor'}
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={!workspaceId || !submissionId}
            isLoading={isGenerating}
            onClick={handleGenerateLatest}
            leftIcon={<Sparkles className="w-3.5 h-3.5" />}
          >
            Generate Proposals
          </Button>
          <Button
            variant="copper"
            size="sm"
            disabled={acceptedCount === 0}
            isLoading={isApplying}
            onClick={handleApplyAccepted}
            leftIcon={<CheckCheck className="w-3.5 h-3.5" />}
          >
            Apply Accepted ({acceptedCount})
          </Button>
        </div>
      </div>

      <WorkspaceSubmissionBar
        selectedWorkspaceId={workspaceId}
        onWorkspaceChange={(ws) => {
          setWorkspaceId(ws);
          setSubmissionId('');
          setRepairs([]);
          setVerificationRuns([]);
          setBaseDocumentText('');
        }}
        selectedSubmissionId={submissionId}
        onSubmissionChange={setSubmissionId}
        onError={(msg) => setFeedback({ variant: 'error', message: msg })}
      />

      {feedback && (
        <AlertBanner variant={feedback.variant} message={feedback.message} onDismiss={() => setFeedback(null)} />
      )}

      {/* Counts, Diff Mode Toggle & Review Handoff Bar */}
      {submissionId && (
        <div className="rounded-xl bg-ink-900/80 backdrop-blur-md border border-ink-700/70 px-4 py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <Badge variant="charcoal" size="sm">Proposed: {proposedCount}</Badge>
            <Badge variant="verdant" size="sm">Accepted: {acceptedCount}</Badge>
            <Badge variant="forest" size="sm">Applied: {appliedCount}</Badge>
            <Badge variant="scarlet" size="sm">Rejected: {rejectedCount}</Badge>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div
              role="group"
              aria-label="Repair diff display mode"
              className="inline-flex items-center rounded-lg bg-ink-950/80 border border-ink-800 p-0.5"
            >
              <button
                type="button"
                onClick={() => setDiffMode('inline')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                  diffMode === 'inline'
                    ? 'bg-verdant-900 text-verdant-200 border border-verdant-600/70'
                    : 'text-ink-300 hover:text-ivory-100'
                }`}
              >
                <GitCompare className="w-3.5 h-3.5" />
                <span>Inline Diff</span>
              </button>
              <button
                type="button"
                onClick={() => setDiffMode('side-by-side')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                  diffMode === 'side-by-side'
                    ? 'bg-verdant-900 text-verdant-200 border border-verdant-600/70'
                    : 'text-ink-300 hover:text-ivory-100'
                }`}
              >
                <Columns2 className="w-3.5 h-3.5" />
                <span>Side-by-Side</span>
              </button>
              <button
                type="button"
                onClick={() => setDiffMode('preview')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                  diffMode === 'preview'
                    ? 'bg-amber-900/70 text-amber-200 border border-amber-700/70'
                    : 'text-ink-300 hover:text-ivory-100'
                }`}
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Live Full-Document Preview</span>
              </button>
            </div>

            <Button
              variant="primary"
              size="sm"
              disabled={!onNavigate}
              onClick={() => onNavigate?.('review')}
              rightIcon={<ArrowRight className="w-3.5 h-3.5" />}
            >
              Proceed to Review
            </Button>
          </div>
        </div>
      )}

      {showManualEditor && submissionId && (
        <Card variant="copper-accent">
          <CardHeader>
            <CardTitle className="text-sm">
              <Edit3 className="w-4 h-4 text-amber-400" />
              <span>Manual Editorial Revision (Saves as New Version)</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveManualRevision} className="space-y-3 text-xs">
              <div>
                <label htmlFor="manual-rev-summary" className="font-medium text-ivory-200">
                  Change Summary
                </label>
                <input
                  id="manual-rev-summary"
                  type="text"
                  required
                  value={manualSummary}
                  onChange={(e) => setManualSummary(e.target.value)}
                  className="w-full bg-ink-950 border border-ink-700 rounded-lg px-3 py-2 text-ivory-100 mt-1 focus:outline-none focus:border-verdant-600"
                />
              </div>
              <div>
                <label htmlFor="manual-rev-text" className="font-medium text-ivory-200">
                  Revised Submission Content
                </label>
                <textarea
                  id="manual-rev-text"
                  rows={6}
                  required
                  value={manualText}
                  onChange={(e) => setManualText(e.target.value)}
                  className="w-full bg-ink-950 border border-ink-700 rounded-lg p-3 text-ivory-100 font-mono mt-1 focus:outline-none focus:border-verdant-600"
                />
              </div>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" size="sm" onClick={() => setShowManualEditor(false)}>
                  Cancel
                </Button>
                <Button type="submit" variant="primary" size="sm" isLoading={isApplying} leftIcon={<Save className="w-3.5 h-3.5" />}>
                  Save as New Version &amp; Re-verify
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {repairs.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center space-y-3">
            <Wrench className="w-10 h-10 text-amber-400 mx-auto" />
            <h3 className="text-base font-semibold text-ivory-100">No Repair Proposals Found</h3>
            <p className="text-xs text-ink-300 max-w-md mx-auto">
              Click &ldquo;Generate Proposals&rdquo; to automatically derive evidence-backed fixes from ClaimGuard findings, or open the Manual Revision Editor above.
            </p>
          </CardContent>
        </Card>
      ) : diffMode === 'preview' ? (
        <Card variant="verdant-accent">
          <CardHeader className="flex-col sm:flex-row items-start sm:items-center gap-2">
            <div>
              <CardTitle className="text-sm">
                <FileText className="w-4 h-4 text-verdant-400" />
                <span>Live Full-Document Preview ({acceptedCount} Accepted Patch{acceptedCount === 1 ? '' : 'es'})</span>
              </CardTitle>
              <p className="text-[11px] text-ink-300 mt-1">
                {acceptedCount === 0
                  ? 'Accept one or more repair proposals in Inline Diff or Side-by-Side mode to preview patched copy before committing.'
                  : 'Accepted patches are highlighted in emerald inline below. Click "Apply Accepted" to commit a new version.'}
              </p>
            </div>
            <Button variant="outline" size="sm" onClick={() => setDiffMode('inline')}>
              Back to Proposals
            </Button>
          </CardHeader>
          <CardContent>
            <div className="p-4 rounded-xl bg-ink-950/80 border border-ink-800 text-xs text-ivory-100 font-mono leading-relaxed whitespace-pre-wrap">
              {livePreviewSegments.length === 0
                ? 'Submission copy unavailable.'
                : livePreviewSegments.map((seg, idx) =>
                    seg.patched ? (
                      <mark
                        key={idx}
                        title={`Accepted ${seg.repairType?.replace(/_/g, ' ') || 'repair'}`}
                        className="bg-emerald-950/80 text-emerald-200 border border-emerald-700/70 rounded px-1 py-0.5"
                      >
                        {seg.text}
                      </mark>
                    ) : (
                      <React.Fragment key={idx}>{seg.text}</React.Fragment>
                    )
                  )}
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {repairs.map((r) => {
            const isEditing = editingRepairId === r.id;
            const parentFinding = findingsById.get(r.finding_id);
            const activeProposed = isEditing ? editedSnippet : r.proposed_snippet;
            const diffChunks = computeWordDiff(r.original_snippet, activeProposed);
            const isTargetHighlight = highlightedFindingId === r.finding_id;

            return (
              <Card
                key={r.id}
                className={isTargetHighlight ? 'border-amber-500/80 ring-1 ring-amber-500/40' : undefined}
              >
                <CardContent className="p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="amber" size="sm">{r.repair_type.replace(/_/g, ' ')}</Badge>
                      <Badge
                        variant={
                          r.status === 'applied'
                            ? 'verdant'
                            : r.status === 'accepted'
                              ? 'emerald'
                              : r.status === 'rejected'
                                ? 'scarlet'
                                : 'charcoal'
                        }
                        size="sm"
                      >
                        {r.status}
                      </Badge>
                      {parentFinding && (
                        <>
                          <span
                            className={`text-[10px] uppercase font-bold px-2 py-0.5 rounded border ${
                              SEVERITY_BADGE_STYLES[parentFinding.severity]
                            }`}
                          >
                            {parentFinding.severity} finding
                          </span>
                          <span className="text-[11px] text-ink-300 font-medium truncate max-w-xs">
                            {parentFinding.title}
                          </span>
                        </>
                      )}
                      {isTargetHighlight && (
                        <button
                          type="button"
                          onClick={() => setHighlightedFindingId(null)}
                          className="text-[10px] font-mono text-amber-300 hover:text-amber-200 underline"
                        >
                          Selected from ClaimGuard
                        </button>
                      )}
                    </div>

                    {r.status !== 'applied' && (
                      <div className="flex flex-wrap items-center gap-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            if (isEditing) {
                              setEditingRepairId(null);
                            } else {
                              setEditingRepairId(r.id);
                              setEditedSnippet(r.proposed_snippet);
                            }
                          }}
                          leftIcon={<Edit3 className="w-3.5 h-3.5" />}
                        >
                          {isEditing ? 'Cancel Edit' : 'Edit'}
                        </Button>
                        <Button
                          variant={r.status === 'accepted' ? 'primary' : 'outline'}
                          size="sm"
                          onClick={() => handleStatusChange(r.id, 'accepted', isEditing ? editedSnippet : undefined)}
                          leftIcon={<Check className="w-3.5 h-3.5" />}
                        >
                          {isEditing ? 'Save & Accept' : 'Accept'}
                        </Button>
                        <Button
                          variant={r.status === 'rejected' ? 'danger' : 'ghost'}
                          size="sm"
                          onClick={() => handleStatusChange(r.id, 'rejected')}
                          leftIcon={<X className="w-3.5 h-3.5" />}
                        >
                          Reject
                        </Button>
                      </div>
                    )}
                  </div>

                  {diffMode === 'inline' ? (
                    <div className="space-y-2.5 text-xs font-mono">
                      <div className="p-3.5 rounded-lg bg-ink-950/80 border border-ink-800 leading-relaxed">
                        <span className="block text-[10px] uppercase text-ink-300 font-bold mb-1.5">
                          Inline Word-Level Diff
                        </span>
                        <div className="text-ivory-100 whitespace-pre-wrap">
                          {diffChunks.map((chunk, idx) => (
                            <React.Fragment key={idx}>
                              {idx > 0 ? ' ' : ''}
                              {chunk.type === 'removed' ? (
                                <del className="bg-scarlet-950/80 text-scarlet-300 line-through decoration-scarlet-400/80 px-1 py-0.5 rounded">
                                  {chunk.text}
                                </del>
                              ) : chunk.type === 'added' ? (
                                <ins className="bg-emerald-950/80 text-emerald-300 no-underline font-semibold px-1 py-0.5 rounded">
                                  {chunk.text}
                                </ins>
                              ) : (
                                chunk.text
                              )}
                            </React.Fragment>
                          ))}
                        </div>
                      </div>
                      {isEditing && (
                        <div className="p-3 rounded-lg bg-emerald-950/20 border border-emerald-800/60">
                          <label className="block text-[10px] uppercase text-emerald-300 font-bold mb-1">
                            Edit Proposed Repair
                          </label>
                          <textarea
                            aria-label="Edit proposed repair snippet"
                            rows={3}
                            value={editedSnippet}
                            onChange={(e) => setEditedSnippet(e.target.value)}
                            className="w-full bg-ink-950 border border-emerald-700/60 rounded p-2 text-ivory-100 focus:outline-none"
                          />
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs font-mono">
                      <div className="p-3 rounded-lg bg-scarlet-950/30 border border-scarlet-900/50 text-scarlet-200 leading-relaxed">
                        <span className="block text-[10px] uppercase text-scarlet-400 font-bold mb-1">Original</span>
                        {diffChunks
                          .filter((c) => c.type !== 'added')
                          .map((chunk, idx) => (
                            <React.Fragment key={idx}>
                              {idx > 0 ? ' ' : ''}
                              {chunk.type === 'removed' ? (
                                <span className="bg-scarlet-900/60 text-scarlet-100 px-0.5 rounded underline decoration-scarlet-400">
                                  {chunk.text}
                                </span>
                              ) : (
                                chunk.text
                              )}
                            </React.Fragment>
                          ))}
                      </div>
                      <div className="p-3 rounded-lg bg-emerald-950/30 border border-emerald-900/50 text-emerald-200 leading-relaxed">
                        <span className="block text-[10px] uppercase text-emerald-400 font-bold mb-1">Proposed Repair</span>
                        {isEditing ? (
                          <textarea
                            aria-label="Edit proposed repair snippet"
                            rows={3}
                            value={editedSnippet}
                            onChange={(e) => setEditedSnippet(e.target.value)}
                            className="w-full bg-ink-950 border border-emerald-700/60 rounded p-2 text-ivory-100 mt-1 focus:outline-none"
                          />
                        ) : (
                          diffChunks
                            .filter((c) => c.type !== 'removed')
                            .map((chunk, idx) => (
                              <React.Fragment key={idx}>
                                {idx > 0 ? ' ' : ''}
                                {chunk.type === 'added' ? (
                                  <span className="bg-emerald-900/60 text-emerald-100 font-semibold px-0.5 rounded">
                                    {chunk.text}
                                  </span>
                                ) : (
                                  chunk.text
                                )}
                              </React.Fragment>
                            ))
                        )}
                      </div>
                    </div>
                  )}

                  <p className="text-xs text-ink-200">{r.rationale}</p>
                  {r.evidence_citation && (
                    <p className="text-[11px] font-mono text-verdant-300">Citation: {r.evidence_citation}</p>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
};