import React, { useState, useEffect, useCallback } from 'react';
import { api, ApiError } from '../services/api';
import type { VerificationRun, FindingCategory, FindingSeverity, ClaimClassification } from '../types/governance';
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
} from 'lucide-react';

interface ClaimGuardPageProps {
  onNavigate?: (view: string) => void;
}

const SEVERITY_STYLES: Record<FindingSeverity, string> = {
  critical: 'bg-rose-950/70 text-rose-300 border-rose-800',
  high: 'bg-amber-950/70 text-amber-300 border-amber-800',
  medium: 'bg-copper-950/70 text-copper-300 border-copper-800',
  low: 'bg-charcoal-800 text-charcoal-300 border-charcoal-700',
  advisory: 'bg-sky-950/70 text-sky-300 border-sky-800',
};

const CLASSIFICATION_STYLES: Record<ClaimClassification, string> = {
  VERIFIED: 'bg-emerald-950/80 text-emerald-300 border-emerald-700',
  UNSUPPORTED: 'bg-amber-950/80 text-amber-300 border-amber-700',
  CONTRADICTED: 'bg-rose-950/80 text-rose-300 border-rose-700',
  EXPIRED_EVIDENCE: 'bg-rose-950/80 text-rose-300 border-rose-800',
  REQUIRES_HUMAN_REVIEW: 'bg-copper-950/80 text-copper-300 border-copper-700',
};

export const ClaimGuardPage: React.FC<ClaimGuardPageProps> = ({ onNavigate }) => {
  const [workspaceId, setWorkspaceId] = useState('');
  const [submissionId, setSubmissionId] = useState('');
  const [runs, setRuns] = useState<VerificationRun[]>([]);
  const [selectedRunId, setSelectedRunId] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<FindingCategory | 'all'>('all');
  const [isRunning, setIsRunning] = useState(false);
  const [isActionLoading, setIsActionLoading] = useState(false);
  const [feedback, setFeedback] = useState<{ variant: 'error' | 'success'; message: string } | null>(null);

  const loadRuns = useCallback(async (wsId: string, subId: string) => {
    if (!wsId || !subId) {
      setRuns([]);
      setSelectedRunId('');
      return;
    }
    try {
      const data = await api.getSubmissionVerifications(wsId, subId);
      setRuns(data);
      setSelectedRunId(data.length > 0 ? data[0].id : '');
    } catch (err: unknown) {
      const apiErr = err as ApiError;
      setFeedback({ variant: 'error', message: apiErr.message || 'Failed to load verification runs.' });
    }
  }, []);

  useEffect(() => {
    if (!workspaceId || !submissionId) return;
    let active = true;
    api
      .getSubmissionVerifications(workspaceId, submissionId)
      .then((data) => {
        if (!active) return;
        setRuns(data);
        setSelectedRunId(data.length > 0 ? data[0].id : '');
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
      await loadRuns(workspaceId, submissionId);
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

  const filteredFindings = (activeRun?.findings || []).filter(
    (f) => categoryFilter === 'all' || f.category === categoryFilter
  );

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5 mb-1">
            <h1 className="text-2xl font-bold text-ivory-50 tracking-tight">
              ClaimGuard AI Verification Engine
            </h1>
            <Badge variant="forest">Module 5 Active</Badge>
          </div>
          <p className="text-xs text-charcoal-300">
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
              className="bg-charcoal-850 border border-charcoal-700 rounded-lg px-3 py-1.5 text-xs text-ivory-100"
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
            <SearchCheck className="w-10 h-10 text-forest-400 mx-auto" />
            <h3 className="text-base font-semibold text-ivory-100">No Verification Run Yet</h3>
            <p className="text-xs text-charcoal-400 max-w-md mx-auto">
              Select a submission above and click &ldquo;Run ClaimGuard Audit&rdquo; to verify factual claims, terminology, disclaimers, and editorial rules.
            </p>
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
            <Card className="p-4">
              <span className="text-[11px] font-semibold uppercase text-charcoal-400">Compliance Score</span>
              <div className={`text-2xl font-bold mt-1 ${
                activeRun.compliance_score >= 85
                  ? 'text-emerald-400'
                  : activeRun.compliance_score >= 60
                    ? 'text-amber-400'
                    : 'text-rose-400'
              }`}>
                {activeRun.compliance_score}/100
              </div>
              <span className="text-[11px] text-charcoal-400 uppercase font-mono">{activeRun.overall_status}</span>
            </Card>
            <Card className="p-4">
              <span className="text-[11px] font-semibold uppercase text-charcoal-400">Issues &amp; Verified</span>
              <div className="text-2xl font-bold text-ivory-100 mt-1">{activeRun.total_findings}</div>
              <span className="text-[11px] text-emerald-400 font-mono">
                {activeRun.verified_claims_count} verified &bull; {activeRun.critical_count} critical
              </span>
            </Card>
            <Card className="p-4">
              <span className="text-[11px] font-semibold uppercase text-charcoal-400">Evidence Checked</span>
              <div className="text-2xl font-bold text-copper-300 mt-1">{activeRun.facts_checked}</div>
              <span className="text-[11px] text-charcoal-400 font-mono">
                Rule Engine v{activeRun.rule_engine_version} ({activeRun.ai_provider})
              </span>
            </Card>
            <Card className="p-4">
              <span className="text-[11px] font-semibold uppercase text-charcoal-400">Lexicon &amp; Rules</span>
              <div className="text-2xl font-bold text-ivory-100 mt-1">
                {activeRun.terms_checked + activeRun.rules_checked}
              </div>
              <span className="text-[11px] text-charcoal-400">
                {activeRun.disclaimers_checked} disclaimers checked
              </span>
            </Card>
            <Card className="p-4 flex flex-col justify-between gap-2">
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
            </Card>
          </div>

          <Card>
            <CardHeader className="flex-col sm:flex-row items-start sm:items-center gap-3">
              <div>
                <CardTitle>
                  <ShieldCheck className="w-4 h-4 text-forest-400" />
                  <span>Evidence-Grounded Audit Findings</span>
                </CardTitle>
                <p className="text-xs text-charcoal-400 mt-1">{activeRun.summary}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {(['all', 'fact_claim', 'terminology', 'disclaimer', 'tone', 'guideline'] as const).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategoryFilter(cat)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
                      categoryFilter === cat
                        ? 'bg-forest-900 text-forest-200 border border-forest-700'
                        : 'bg-charcoal-850 text-charcoal-400 hover:text-ivory-100'
                    }`}
                  >
                    {cat === 'all' ? 'All' : cat.replace('_', ' ')}
                  </button>
                ))}
                {onNavigate && (
                  <Button variant="ghost" size="sm" onClick={() => onNavigate('repair')}>
                    Open Repair Studio &rarr;
                  </Button>
                )}
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              {filteredFindings.length === 0 ? (
                <div className="py-8 text-center text-emerald-400 text-xs flex flex-col items-center gap-2">
                  <CheckCircle2 className="w-8 h-8" />
                  <span>No findings in this category. Content aligns with workspace governance rules.</span>
                </div>
              ) : (
                filteredFindings.map((f) => (
                  <div
                    key={f.id}
                    className="p-4 rounded-xl bg-charcoal-950/70 border border-charcoal-800 space-y-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <AlertTriangle className="w-4 h-4 text-copper-400 shrink-0" />
                        <span className="text-sm font-semibold text-ivory-100">{f.title}</span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`text-[10px] uppercase font-bold px-2 py-0.5 rounded border ${CLASSIFICATION_STYLES[f.claim_classification]}`}>
                          {f.claim_classification.replace(/_/g, ' ')}
                        </span>
                        <span className={`text-[10px] uppercase font-bold px-2 py-0.5 rounded border ${SEVERITY_STYLES[f.severity]}`}>
                          {f.severity}
                        </span>
                        <Badge variant="charcoal" size="sm">{f.category.replace('_', ' ')}</Badge>
                        <span className="text-[10px] font-mono text-charcoal-400">
                          {Math.round(f.confidence_score * 100)}% conf
                        </span>
                      </div>
                    </div>

                    <p className="text-xs text-charcoal-300 leading-relaxed">{f.description}</p>

                    {f.matched_text && (
                      <div className="p-2.5 rounded-lg bg-charcoal-900 border border-charcoal-800 font-mono text-[11px] text-rose-300">
                        Matched: &ldquo;{f.matched_text}&rdquo;
                      </div>
                    )}

                    {f.evidence_citation && (
                      <div className="flex items-start gap-2 text-[11px] text-forest-300 bg-forest-950/30 border border-forest-800/50 rounded-lg p-2.5">
                        <BookOpen className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                        <span><strong>Evidence:</strong> {f.evidence_citation}</span>
                      </div>
                    )}

                    {f.recommendation && (
                      <p className="text-xs text-emerald-300">
                        <strong>Recommendation:</strong> {f.recommendation}
                      </p>
                    )}
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
};
