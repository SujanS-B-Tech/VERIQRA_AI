import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { api, ApiError } from '../services/api';
import type {
  VerificationRun,
  VerificationFinding,
  FindingCategory,
  FindingSeverity,
  ClaimClassification,
} from '../types/governance';
import type { ContentSubmissionDetail, ContentSegment } from '../types/submission';
import { WorkspaceSubmissionBar } from '../components/governance/WorkspaceSubmissionBar';
import { Card, CardHeader, CardTitle, CardContent } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { AlertBanner } from '../components/ui/AlertBanner';
import {
  SearchCheck,
  Play,
  Wrench,
  Send,
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  BookOpen,
  FileText,
  Clock,
  Cpu,
  Fingerprint,
  ArrowRight,
  ExternalLink,
  Check,
  TrendingDown,
  AlertCircle,
} from 'lucide-react';

interface ClaimGuardPageProps {
  onNavigate?: (viewId: string) => void;
}

const SEVERITY_STYLES: Record<FindingSeverity, string> = {
  critical: 'bg-scarlet-950/70 text-scarlet-300 border-scarlet-800',
  high: 'bg-ink-900/70 text-ink-300 border-ink-800',
  medium: 'bg-amber-950/70 text-amber-300 border-amber-800',
  low: 'bg-ink-800 text-ink-200 border-ink-700',
  advisory: 'bg-cerulean-950/70 text-cerulean-300 border-cerulean-800',
};

const SPAN_HIGHLIGHT_STYLES: Record<FindingSeverity, string> = {
  critical: 'bg-scarlet-950/80 text-scarlet-200 border-b-2 border-scarlet-500 hover:bg-scarlet-900/80',
  high: 'bg-ink-800 text-ink-100 border-b-2 border-ink-600 hover:bg-ink-700/80',
  medium: 'bg-amber-950/80 text-amber-200 border-b-2 border-amber-400 hover:bg-amber-900/80',
  low: 'bg-ink-800 text-ivory-200 border-b-2 border-ink-400 hover:bg-ink-700',
  advisory: 'bg-cerulean-950/80 text-cerulean-200 border-b-2 border-cerulean-400 hover:bg-cerulean-900/80',
};

const CLASSIFICATION_STYLES: Record<ClaimClassification, string> = {
  VERIFIED: 'bg-emerald-950/80 text-emerald-300 border-emerald-700',
  UNSUPPORTED: 'bg-ink-950/80 text-ink-300 border-ink-800',
  CONTRADICTED: 'bg-scarlet-950/80 text-scarlet-300 border-scarlet-800',
  EXPIRED_EVIDENCE: 'bg-ink-950/80 text-ink-300 border-ink-800',
  REQUIRES_HUMAN_REVIEW: 'bg-amber-950/80 text-amber-300 border-amber-800',
};

const SEVERITY_ORDER: readonly FindingSeverity[] = ['critical', 'high', 'medium', 'low', 'advisory'];

interface TextPart {
  text: string;
  finding?: VerificationFinding;
}

function splitSegmentWithFindings(segmentText: string, segFindings: VerificationFinding[]): TextPart[] {
  const candidates = segFindings.filter((f) => f.matched_text && f.matched_text.trim().length > 0);
  if (candidates.length === 0) return [{ text: segmentText }];

  const lowerText = segmentText.toLowerCase();
  const spans: { start: number; end: number; finding: VerificationFinding }[] = [];

  for (const finding of candidates) {
    const needle = finding.matched_text!.trim();
    const idx = lowerText.indexOf(needle.toLowerCase());
    if (idx !== -1) {
      const end = idx + needle.length;
      const overlaps = spans.some((s) => idx < s.end && end > s.start);
      if (!overlaps) {
        spans.push({ start: idx, end, finding });
      }
    }
  }

  if (spans.length === 0) return [{ text: segmentText }];
  spans.sort((a, b) => a.start - b.start);

  const parts: TextPart[] = [];
  let cursor = 0;
  for (const span of spans) {
    if (span.start > cursor) {
      parts.push({ text: segmentText.slice(cursor, span.start) });
    }
    parts.push({ text: segmentText.slice(span.start, span.end), finding: span.finding });
    cursor = span.end;
  }
  if (cursor < segmentText.length) {
    parts.push({ text: segmentText.slice(cursor) });
  }
  return parts;
}

export const ClaimGuardPage: React.FC<ClaimGuardPageProps> = ({ onNavigate }) => {
  const [workspaceId, setWorkspaceId] = useState('');
  const [submissionId, setSubmissionId] = useState('');
  const [runs, setRuns] = useState<VerificationRun[]>([]);
  const [submissionDetail, setSubmissionDetail] = useState<ContentSubmissionDetail | null>(null);
  const [selectedRunId, setSelectedRunId] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<FindingCategory | 'all'>('all');
  const [severityFilter, setSeverityFilter] = useState<FindingSeverity | 'all'>('all');
  const [selectedFindingId, setSelectedFindingId] = useState<string | null>(null);
  const [selectedSegmentId, setSelectedSegmentId] = useState<string | null>(null);
  const [repairingFindingId, setRepairingFindingId] = useState<string | null>(null);
  const [isRunning, setIsRunning] = useState(false);
  const [isActionLoading, setIsActionLoading] = useState(false);
  const [feedback, setFeedback] = useState<{ variant: 'error' | 'success'; message: string } | null>(null);

  const segmentRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const findingRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const loadData = useCallback(async (wsId: string, subId: string) => {
    if (!wsId || !subId) {
      setRuns([]);
      setSubmissionDetail(null);
      setSelectedRunId('');
      setSelectedFindingId(null);
      setSelectedSegmentId(null);
      return;
    }
    try {
      const [verRuns, detail] = await Promise.all([
        api.getSubmissionVerifications(wsId, subId),
        api.getSubmissionDetail(wsId, subId).catch(() => null),
      ]);
      setRuns(verRuns);
      setSubmissionDetail(detail);
      setSelectedRunId(verRuns.length > 0 ? verRuns[0].id : '');
      setSelectedFindingId(null);
      setSelectedSegmentId(null);
    } catch (err: unknown) {
      const apiErr = err as ApiError;
      setFeedback({ variant: 'error', message: apiErr.message || 'Failed to load verification runs.' });
    }
  }, []);

  useEffect(() => {
    if (!workspaceId || !submissionId) return;
    let active = true;
    Promise.all([
      api.getSubmissionVerifications(workspaceId, submissionId),
      api.getSubmissionDetail(workspaceId, submissionId).catch(() => null),
    ])
      .then(([verRuns, detail]) => {
        if (!active) return;
        setRuns(verRuns);
        setSubmissionDetail(detail);
        setSelectedRunId(verRuns.length > 0 ? verRuns[0].id : '');
        setSelectedFindingId(null);
        setSelectedSegmentId(null);
      })
      .catch((err: unknown) => {
        if (!active) return;
        const apiErr = err as ApiError;
        setFeedback({ variant: 'error', message: apiErr.message || 'Failed to load verification runs.' });
      });
    return () => {
      active = false;
    };
  }, [workspaceId, submissionId]);

  const handleRunVerification = async () => {
    if (!workspaceId || !submissionId) return;
    setIsRunning(true);
    setFeedback(null);
    try {
      const run = await api.runClaimGuardVerification(workspaceId, submissionId);
      await loadData(workspaceId, submissionId);
      setSelectedRunId(run.id);
      setFeedback({
        variant: 'success',
        message: `ClaimGuard audit completed: ${run.compliance_score}/100 (${run.total_findings} findings).`,
      });
    } catch (err: unknown) {
      const apiErr = err as ApiError;
      setFeedback({ variant: 'error', message: apiErr.message || 'Verification failed.' });
    } finally {
      setIsRunning(false);
    }
  };

  const activeRun = runs.find((r) => r.id === selectedRunId) || runs[0] || null;

  const handleGenerateRepairs = async () => {
    if (!workspaceId || !activeRun) return;
    setIsActionLoading(true);
    try {
      const repairs = await api.generateRepairs(workspaceId, activeRun.id);
      setFeedback({
        variant: 'success',
        message: `Generated ${repairs.length} Smart Brand Repair proposal(s). Open Module 6 to review & apply.`,
      });
    } catch (err: unknown) {
      const apiErr = err as ApiError;
      setFeedback({ variant: 'error', message: apiErr.message || 'Could not generate repairs.' });
    } finally {
      setIsActionLoading(false);
    }
  };

  const handleRepairSingleFinding = async (finding: VerificationFinding) => {
    if (!workspaceId || !submissionId || !activeRun) return;
    setRepairingFindingId(finding.id);
    setFeedback(null);
    try {
      const existing = await api.getSubmissionRepairs(workspaceId, submissionId);
      const hasForFinding = existing.some((r) => r.finding_id === finding.id && r.status !== 'applied');
      if (!hasForFinding) {
        await api.generateRepairs(workspaceId, activeRun.id);
      }
      try {
        sessionStorage.setItem('veriqra_target_finding_id', finding.id);
      } catch {
        // ignore storage access issues
      }
      if (onNavigate) {
        onNavigate('repair');
      } else {
        setFeedback({
          variant: 'success',
          message: `Repair proposal ready for "${finding.title}". Open Smart Brand Repair Studio (Module 6).`,
        });
      }
    } catch (err: unknown) {
      const apiErr = err as ApiError;
      setFeedback({ variant: 'error', message: apiErr.message || 'Could not prepare repair for finding.' });
    } finally {
      setRepairingFindingId(null);
    }
  };

  const handleSubmitReview = async () => {
    if (!workspaceId || !submissionId) return;
    setIsActionLoading(true);
    try {
      await api.submitForReview(workspaceId, submissionId, activeRun?.id, 'Submitted from ClaimGuard console');
      setFeedback({
        variant: 'success',
        message: 'Submission queued for human editorial review in Module 7.',
      });
    } catch (err: unknown) {
      const apiErr = err as ApiError;
      setFeedback({ variant: 'error', message: apiErr.message || 'Could not submit for review.' });
    } finally {
      setIsActionLoading(false);
    }
  };

  const displaySegments: ContentSegment[] = useMemo(() => {
    if (submissionDetail?.segments && submissionDetail.segments.length > 0) {
      return [...submissionDetail.segments].sort((a, b) => a.segment_index - b.segment_index);
    }
    if (submissionDetail?.raw_text) {
      return [
        {
          id: 'raw-fallback',
          submission_id: submissionDetail.id,
          segment_index: 0,
          page_number: 1,
          segment_type: 'paragraph' as const,
          segment_text: submissionDetail.raw_text,
          word_count: submissionDetail.word_count,
          char_count: submissionDetail.char_count,
        },
      ];
    }
    return [];
  }, [submissionDetail]);

  const findings = useMemo(() => activeRun?.findings || [], [activeRun]);

  const severityCounts = useMemo(() => {
    const counts: Record<FindingSeverity, number> = {
      critical: 0,
      high: 0,
      medium: 0,
      low: 0,
      advisory: 0,
    };
    for (const f of findings) {
      counts[f.severity] = (counts[f.severity] || 0) + 1;
    }
    return counts;
  }, [findings]);

  const filteredFindings = useMemo(
    () =>
      findings.filter(
        (f) =>
          (categoryFilter === 'all' || f.category === categoryFilter) &&
          (severityFilter === 'all' || f.severity === severityFilter)
      ),
    [findings, categoryFilter, severityFilter]
  );

  const findingsForSegment = useCallback(
    (seg: ContentSegment): VerificationFinding[] => {
      const lower = seg.segment_text.toLowerCase();
      return findings.filter(
        (f) =>
          f.segment_id === seg.id ||
          (!f.segment_id && f.matched_text && lower.includes(f.matched_text.trim().toLowerCase()))
      );
    },
    [findings]
  );

  const resolveSegmentIdForFinding = useCallback(
    (f: VerificationFinding): string | null => {
      if (f.segment_id && displaySegments.some((s) => s.id === f.segment_id)) {
        return f.segment_id;
      }
      if (f.matched_text) {
        const needle = f.matched_text.trim().toLowerCase();
        const match = displaySegments.find((s) => s.segment_text.toLowerCase().includes(needle));
        if (match) return match.id;
      }
      return null;
    },
    [displaySegments]
  );

  const handleSelectFinding = (f: VerificationFinding) => {
    setSelectedFindingId(f.id);
    const segId = resolveSegmentIdForFinding(f);
    setSelectedSegmentId(segId);
    if (segId && segmentRefs.current[segId]) {
      segmentRefs.current[segId]?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  };

  const handleSelectSpan = (finding: VerificationFinding, segId: string) => {
    setSelectedFindingId(finding.id);
    setSelectedSegmentId(segId);
    // Ensure finding is visible by clearing restrictive filters if needed
    if (categoryFilter !== 'all' && finding.category !== categoryFilter) {
      setCategoryFilter('all');
    }
    if (severityFilter !== 'all' && finding.severity !== severityFilter) {
      setSeverityFilter('all');
    }
    setTimeout(() => {
      findingRefs.current[finding.id]?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 50);
  };

  const criticalCount = severityCounts.critical;
  const highCount = severityCounts.high;
  const compliancePct = activeRun?.compliance_score ?? 0;
  const complianceStatus = compliancePct >= 85 ? 'excellent' : compliancePct >= 60 ? 'good' : 'needs-review';
  const ComplianceBadge = () => {
    if (complianceStatus === 'excellent') return <Check className="w-3.5 h-3.5" />;
    if (complianceStatus === 'good') return <CheckCircle2 className="w-3.5 h-3.5" />;
    return <AlertCircle className="w-3.5 h-3.5" />;
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5 mb-1">
            <h1 className="text-2xl font-bold text-ivory-50 tracking-tight">
              ClaimGuard AI Verification Engine
            </h1>
            <Badge variant="verdant">Module 5 Active</Badge>
          </div>
          <p className="text-xs text-ink-300">
            Deterministic &amp; evidence-backed verification against verified facts, terminology, disclaimers, and brand rules.
          </p>
        </div>

        <Button
          variant="copper"
          size="md"
          disabled={!workspaceId || !submissionId}
          isLoading={isRunning}
          onClick={handleRunVerification}
          leftIcon={<Play className="w-4 h-4 fill-current" />}
        >
          Run ClaimGuard Audit
        </Button>
      </div>

      <WorkspaceSubmissionBar
        selectedWorkspaceId={workspaceId}
        onWorkspaceChange={(ws) => {
          setWorkspaceId(ws);
          setSubmissionId('');
          setRuns([]);
          setSubmissionDetail(null);
        }}
        selectedSubmissionId={submissionId}
        onSubmissionChange={setSubmissionId}
        onError={(msg) => setFeedback({ variant: 'error', message: msg })}
        rightSlot={
          runs.length > 0 && (
            <select
              aria-label="Select verification run"
              value={selectedRunId}
              onChange={(e) => setSelectedRunId(e.target.value)}
              className="bg-ink-850 border border-ink-700 rounded-lg px-3 py-1.5 text-xs text-ivory-100"
            >
              {runs.map((r, idx) => (
                <option key={r.id} value={r.id}>
                  Run #{runs.length - idx} &bull; {r.compliance_score}/100 ({new Date(r.created_at).toLocaleTimeString()})
                </option>
              ))}
            </select>
          )
        }
      />

      {feedback && (
        <AlertBanner variant={feedback.variant} message={feedback.message} onDismiss={() => setFeedback(null)} />
      )}

      {!activeRun ? (
        <Card>
          <CardContent className="py-12 text-center space-y-3">
            <ShieldCheck className="w-10 h-10 text-verdant-400 mx-auto" />
            <h3 className="text-base font-semibold text-ivory-100">No Verification Run Yet</h3>
            <p className="text-xs text-ink-300 max-w-md mx-auto">
              Select a submission above and click &ldquo;Run ClaimGuard Audit&rdquo; to verify factual claims, terminology, disclaimers, and editorial rules.
            </p>
          </CardContent>
        </Card>
      ) : (
        <>
          {/* 4 KPI Cards separated cleanly from Next-Step Action Bar */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <Card className="p-4">
              <span className="text-[11px] font-semibold uppercase text-ink-300">Compliance Score</span>
              <div
                className={`text-2xl font-bold mt-1 flex items-center gap-2 ${
                  activeRun.compliance_score >= 85
                    ? 'text-emerald-400'
                    : activeRun.compliance_score >= 60
                      ? 'text-amber-400'
                      : 'text-scarlet-400'
                }`}
              >
                <ComplianceBadge />
                {activeRun.compliance_score}/100
              </div>
              <span className="text-[11px] text-ink-300 uppercase font-mono">{activeRun.overall_status}</span>
            </Card>
            <Card className="p-4">
              <span className="text-[11px] font-semibold uppercase text-ink-300">Issues &amp; Verified</span>
              <div className="text-2xl font-bold text-ivory-100 mt-1">{activeRun.total_findings}</div>
              <span className="text-[11px] text-emerald-400 font-mono">
                {activeRun.verified_claims_count} verified &bull; {criticalCount} critical &bull; {highCount} high
              </span>
            </Card>
            <Card className="p-4">
              <span className="text-[11px] font-semibold uppercase text-ink-300">Evidence Checked</span>
              <div className="text-2xl font-bold text-amber-300 mt-1">{activeRun.facts_checked}</div>
              <span className="text-[11px] text-ink-300 font-mono">
                Rule Engine v{activeRun.rule_engine_version} ({activeRun.ai_provider})
              </span>
            </Card>
            <Card className="p-4">
              <span className="text-[11px] font-semibold uppercase text-ink-300">Lexicon &amp; Rules</span>
              <div className="text-2xl font-bold text-ivory-100 mt-1">
                {activeRun.terms_checked + activeRun.rules_checked}
              </div>
              <span className="text-[11px] text-ink-300">
                {activeRun.disclaimers_checked} disclaimers checked
              </span>
            </Card>
          </div>

          {/* Dedicated Next-Step Action & Telemetry Bar */}
          <div className="rounded-xl bg-ink-900/80 backdrop-blur-md border border-ink-700/70 px-4 py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-ink-300">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-ink-950/70 border border-ink-800">
                <Cpu className="w-3.5 h-3.5 text-verdant-400" />
                <span>Engine: {activeRun.engine_mode}</span>
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-ink-950/70 border border-ink-800">
                <Clock className="w-3.5 h-3.5 text-amber-400" />
                <span>{activeRun.duration_ms} ms</span>
              </span>
              <span
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-ink-950/70 border border-ink-800"
                title={`Evidence Snapshot SHA-256: ${activeRun.evidence_snapshot_hash}`}
              >
                <Fingerprint className="w-3.5 h-3.5 text-emerald-400" />
                <span>Snapshot: {activeRun.evidence_snapshot_hash.slice(0, 12)}...</span>
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="primary"
                size="sm"
                isLoading={isActionLoading}
                onClick={handleGenerateRepairs}
                leftIcon={<Wrench className="w-3.5 h-3.5" />}
              >
                Propose Repairs
              </Button>
              <Button
                variant="outline"
                size="sm"
                isLoading={isActionLoading}
                onClick={handleSubmitReview}
                leftIcon={<Send className="w-3.5 h-3.5" />}
              >
                Send to Review
              </Button>
              {onNavigate && (
                <Button variant="ghost" size="sm" onClick={() => onNavigate('repair')}>
                  Open Repair Studio &rarr;
                </Button>
              )}
            </div>
          </div>

          {/* Split-Pane Evidence Inspector */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Left Pane: Submission Copy / Segments */}
            <Card className="lg:col-span-5 lg:sticky lg:top-20">
              <CardHeader className="flex-col items-start gap-1">
                <CardTitle className="text-sm">
                  <FileText className="w-4 h-4 text-amber-400" />
                  <span>Submission Copy Inspector</span>
                </CardTitle>
                <p className="text-[11px] text-ink-300">
                  {displaySegments.length} segment(s) &bull; Click any highlighted span to inspect its finding &amp; evidence.
                </p>
              </CardHeader>
              <CardContent className="space-y-3 max-h-[680px] overflow-y-auto p-4">
                {displaySegments.length === 0 ? (
                  <p className="text-xs text-ink-300 text-center py-8">
                    Submission copy unavailable.
                  </p>
                ) : (
                  displaySegments.map((seg) => {
                    const segFindings = findingsForSegment(seg);
                    const parts = splitSegmentWithFindings(seg.segment_text, segFindings);
                    const isSynced = selectedSegmentId === seg.id;
                    return (
                      <div
                        key={seg.id}
                        ref={(el) => {
                          segmentRefs.current[seg.id] = el;
                        }}
                        className={`p-3.5 rounded-xl border transition-all ${
                          isSynced
                            ? 'bg-amber-950/20 border-amber-500/70 ring-1 ring-amber-500/40'
                            : 'bg-ink-950/60 border-ink-800'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-2">
                          <span className="text-[10px] font-mono uppercase tracking-wider text-ink-300">
                            #{seg.segment_index + 1} &bull; {seg.segment_type.replace('_', ' ')}
                          </span>
                          {segFindings.length > 0 && (
                            <Badge variant="amber" size="sm">
                              {segFindings.length} match{segFindings.length > 1 ? 'es' : ''}
                            </Badge>
                          )}
                        </div>
                        <p className="text-xs text-ivory-100 leading-relaxed whitespace-pre-wrap">
                          {parts.map((part, pIdx) => {
                            if (!part.finding) {
                              return <React.Fragment key={pIdx}>{part.text}</React.Fragment>;
                            }
                            const f = part.finding;
                            const isActiveSpan = selectedFindingId === f.id;
                            return (
                              <button
                                key={`${f.id}-${pIdx}`}
                                type="button"
                                onClick={() => handleSelectSpan(f, seg.id)}
                                title={`${f.severity.toUpperCase()}: ${f.title}`}
                                className={`inline text-left px-1 py-0.5 rounded transition-colors cursor-pointer ${
                                  SPAN_HIGHLIGHT_STYLES[f.severity]
                                } ${isActiveSpan ? 'ring-2 ring-ivory-100/80' : ''}`}
                              >
                                {part.text}
                              </button>
                            );
                          })}
                        </p>
                      </div>
                    );
                  })
                )}
              </CardContent>
            </Card>

            {/* Right Pane: Severity & Category Filterable Findings */}
            <Card className="lg:col-span-7">
              <CardHeader className="flex-col items-start gap-3">
                <div className="w-full flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <CardTitle>
                      <ShieldCheck className="w-4 h-4 text-verdant-400" />
                      <span>Evidence-Grounded Audit Findings ({filteredFindings.length})</span>
                    </CardTitle>
                    {activeRun.summary && (
                      <p className="text-xs text-ink-300 mt-1">{activeRun.summary}</p>
                    )}
                  </div>
                </div>

                {/* Category + Severity Filter Rows */}
                <div className="w-full space-y-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-ink-300 mr-1">
                      Category:
                    </span>
                    {(['all', 'fact_claim', 'terminology', 'disclaimer', 'tone', 'guideline'] as const).map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setCategoryFilter(cat)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
                          categoryFilter === cat
                            ? 'bg-verdant-900 text-verdant-200 border border-verdant-700'
                            : 'bg-ink-850 text-ink-300 hover:text-ivory-100 border border-ink-800'
                        }`}
                      >
                        {cat === 'all' ? 'All' : cat.replace('_', ' ')}
                      </button>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-ink-300 mr-1">
                      Severity:
                    </span>
                    <button
                      type="button"
                      onClick={() => setSeverityFilter('all')}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
                        severityFilter === 'all'
                          ? 'bg-amber-900/70 text-amber-200 border border-amber-700'
                          : 'bg-ink-850 text-ink-300 hover:text-ivory-100 border border-ink-800'
                      }`}
                    >
                      All ({findings.length})
                    </button>
                    {SEVERITY_ORDER.map((sev) => (
                      <button
                        key={sev}
                        type="button"
                        onClick={() => setSeverityFilter(sev)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold capitalize transition-colors ${
                          severityFilter === sev
                            ? `${SEVERITY_STYLES[sev]} border`
                            : 'bg-ink-850 text-ink-300 hover:text-ivory-100 border border-ink-800'
                        }`}
                      >
                        {sev} ({severityCounts[sev]})
                      </button>
                    ))}
                  </div>
                </div>
              </CardHeader>

              <CardContent className="space-y-3 p-4">
                {filteredFindings.length === 0 ? (
                  <div className="py-8 text-center text-emerald-400 text-xs flex flex-col items-center gap-2">
                    <Check className="w-8 h-8" />
                    <span>No findings match the current filters.</span>
                  </div>
                ) : (
                  filteredFindings.map((f) => {
                    const confidencePct = Math.round(f.confidence_score * 100);
                    const isSelected = selectedFindingId === f.id;
                    const linkedSegmentId = resolveSegmentIdForFinding(f);
                    return (
                      <div
                        key={f.id}
                        ref={(el) => {
                          findingRefs.current[f.id] = el;
                        }}
                        onClick={() => handleSelectFinding(f)}
                        className={`p-4 rounded-xl border space-y-3 transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-ink-900 border-amber-500/70 ring-1 ring-amber-500/30'
                            : 'bg-ink-950/70 border-ink-800 hover:border-ink-700'
                        }`}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                            <span className="text-sm font-semibold text-ivory-100">{f.title}</span>
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`text-[10px] uppercase font-bold px-2 py-0.5 rounded border ${
                                CLASSIFICATION_STYLES[f.claim_classification]
                              }`}
                            >
                              {f.claim_classification.replace(/_/g, ' ')}
                            </span>
                            <span
                              className={`text-[10px] uppercase font-bold px-2 py-0.5 rounded border ${
                                SEVERITY_STYLES[f.severity]
                              }`}
                            >
                              {f.severity}
                            </span>
                            <Badge variant="charcoal" size="sm">
                              {f.category.replace('_', ' ')}
                            </Badge>
                          </div>
                        </div>

                        {/* Confidence Progress Bar */}
                        <div className="flex items-center gap-3">
                          <span className="text-[11px] font-mono text-ink-300 shrink-0">
                            Confidence: {confidencePct}%
                          </span>
                          <div className="flex-1 h-1.5 rounded-full bg-ink-850 overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all ${
                                confidencePct >= 85
                                  ? 'bg-emerald-500'
                                  : confidencePct >= 60
                                    ? 'bg-amber-400'
                                    : 'bg-scarlet-500'
                              }`}
                              style={{ width: `${Math.min(100, Math.max(0, confidencePct))}%` }}
                            />
                          </div>
                          {linkedSegmentId && (
                            <span className="text-[10px] font-mono text-amber-300 shrink-0">
                              Synced to segment
                            </span>
                          )}
                        </div>

                        <p className="text-xs text-ink-200 leading-relaxed">{f.description}</p>

                        {f.matched_text && (
                          <div className="p-2.5 rounded-lg bg-ink-900 border border-ink-800 font-mono text-[11px] text-scarlet-300">
                            Matched: &ldquo;{f.matched_text}&rdquo;
                          </div>
                        )}

                        {/* Evidence Provenance Card */}
                        {(f.evidence_citation || f.evidence_source_type || f.evidence_source_id) && (
                          <div className="rounded-lg bg-cerulean-950/30 border border-cerulean-800/60 p-3 space-y-1.5">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-cerulean-300">
                                <BookOpen className="w-3.5 h-3.5 shrink-0" />
                                <span>Evidence Provenance</span>
                              </div>
                              <div className="flex flex-wrap items-center gap-1.5">
                                {f.evidence_source_type && (
                                  <Badge variant="verdant" size="sm">
                                    {f.evidence_source_type.replace(/_/g, ' ')}
                                  </Badge>
                                )}
                                {f.evidence_source_id && (
                                  <span
                                    className="text-[10px] font-mono text-ink-300 bg-ink-900/80 px-2 py-0.5 rounded border border-ink-700"
                                    title={`Evidence Source ID: ${f.evidence_source_id}`}
                                  >
                                    ID: {f.evidence_source_id.slice(0, 12)}
                                  </span>
                                )}
                              </div>
                            </div>
                            {f.evidence_citation && (
                              <p className="text-[11px] text-cerulean-200">{f.evidence_citation}</p>
                            )}
                            {onNavigate && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onNavigate('workspaces');
                                }}
                                className="inline-flex items-center gap-1 text-[11px] text-amber-300 hover:text-amber-200 font-medium"
                              >
                                <span>Inspect Workspace Knowledge Vault</span>
                                <ExternalLink className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                        )}

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                          {f.recommendation ? (
                            <p className="text-xs text-emerald-300 flex-1">
                              <strong>Recommendation: </strong>
                              <span>{f.recommendation}</span>
                            </p>
                          ) : (
                            <span />
                          )}

                          {f.status !== 'pass' && (
                            <Button
                              variant="outline"
                              size="sm"
                              isLoading={repairingFindingId === f.id}
                              onClick={(e) => {
                                e.stopPropagation();
                                handleRepairSingleFinding(f);
                              }}
                              rightIcon={<ArrowRight className="w-3.5 h-3.5" />}
                            >
                              Repair This
                            </Button>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
};