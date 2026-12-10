import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../context/useAuth';
import { api, ApiError } from '../services/api';
import type {
  ReviewDecision,
  ReviewStatus,
  VerificationRun,
  RepairSuggestion,
  FindingSeverity,
} from '../types/governance';
import type { ContentSubmissionDetail } from '../types/submission';
import { WorkspaceSubmissionBar } from '../components/governance/WorkspaceSubmissionBar';
import { Card, CardHeader, CardTitle, CardContent } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Modal } from '../components/ui/Modal';
import { AlertBanner } from '../components/ui/AlertBanner';
import {
  UserCheck,
  Send,
  CheckCircle2,
  XCircle,
  RotateCcw,
  FileSearch,
  Fingerprint,
  ShieldAlert,
  Wrench,
  Award,
  X,
  Loader2,
  Clock,
} from 'lucide-react';

interface ReviewApprovalPageProps {
  onNavigate?: (viewId: string) => void;
}

interface DossierData {
  submission: ContentSubmissionDetail | null;
  run: VerificationRun | null;
  repairs: RepairSuggestion[];
}

const SEVERITY_STYLES: Record<FindingSeverity, string> = {
  critical: 'bg-scarlet-950/70 text-scarlet-300 border-scarlet-800',
  high: 'bg-ink-900/70 text-ink-300 border-ink-800',
  medium: 'bg-amber-950/70 text-amber-300 border-amber-800',
  low: 'bg-ink-800 text-ink-200 border-ink-700',
  advisory: 'bg-cerulean-950/70 text-cerulean-300 border-cerulean-800',
};

export const ReviewApprovalPage: React.FC<ReviewApprovalPageProps> = ({ onNavigate }) => {
  const { user } = useAuth();
  const [workspaceId, setWorkspaceId] = useState('');
  const [submissionId, setSubmissionId] = useState('');
  const [reviews, setReviews] = useState<ReviewDecision[]>([]);
  const [selectedReviewId, setSelectedReviewId] = useState<string | null>(null);
  const [dossier, setDossier] = useState<DossierData | null>(null);
  const [isDossierLoading, setIsDossierLoading] = useState(false);

  const [activeDecisionTarget, setActiveDecisionTarget] = useState<ReviewDecision | null>(null);
  const [decisionStatus, setDecisionStatus] = useState<ReviewStatus>('approved');
  const [decisionNotes, setDecisionNotes] = useState('');
  const [issuePassport, setIssuePassport] = useState(true);
  const [checkCopyIntegrity, setCheckCopyIntegrity] = useState(false);
  const [checkFindingsReviewed, setCheckFindingsReviewed] = useState(false);
  const [checkHumanAccountability, setCheckHumanAccountability] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ variant: 'error' | 'success'; message: string } | null>(null);

  const loadReviews = useCallback(async (wsId: string) => {
    if (!wsId) return;
    try {
      const data = await api.getWorkspaceReviews(wsId);
      setReviews(data);
    } catch (err: unknown) {
      const apiErr = err as ApiError;
      setFeedback({ variant: 'error', message: apiErr.message || 'Failed to load review queue.' });
    }
  }, []);

  useEffect(() => {
    if (!workspaceId) return;
    let active = true;
    api
      .getWorkspaceReviews(workspaceId)
      .then((data) => {
        if (active) setReviews(data);
      })
      .catch((err: unknown) => {
        if (!active) return;
        const apiErr = err as ApiError;
        setFeedback({ variant: 'error', message: apiErr.message || 'Failed to load review queue.' });
      });
    return () => {
      active = false;
    };
  }, [workspaceId]);

  const loadDossierForReview = useCallback(
    async (rev: ReviewDecision) => {
      if (!workspaceId) return;
      if (selectedReviewId === rev.id) {
        setSelectedReviewId(null);
        setDossier(null);
        return;
      }
      setSelectedReviewId(rev.id);
      setIsDossierLoading(true);
      setDossier(null);
      try {
        const [submission, verRuns, repairs] = await Promise.all([
          api.getSubmissionDetail(workspaceId, rev.submission_id).catch(() => null),
          api.getSubmissionVerifications(workspaceId, rev.submission_id).catch(() => [] as VerificationRun[]),
          api.getSubmissionRepairs(workspaceId, rev.submission_id).catch(() => [] as RepairSuggestion[]),
        ]);
        const matchedRun =
          (rev.verification_run_id && verRuns.find((r) => r.id === rev.verification_run_id)) ||
          verRuns[0] ||
          null;
        setDossier({
          submission,
          run: matchedRun,
          repairs,
        });
      } catch (err: unknown) {
        const apiErr = err as ApiError;
        setFeedback({ variant: 'error', message: apiErr.message || 'Failed to load evidence dossier.' });
      } finally {
        setIsDossierLoading(false);
      }
    },
    [workspaceId, selectedReviewId]
  );

  const openDecisionModal = (rev: ReviewDecision, status: ReviewStatus) => {
    setActiveDecisionTarget(rev);
    setDecisionStatus(status);
    setDecisionNotes('');
    setCheckCopyIntegrity(false);
    setCheckFindingsReviewed(false);
    setCheckHumanAccountability(false);
  };

  const handleQueueSubmission = async () => {
    if (!workspaceId || !submissionId) return;
    setIsSubmitting(true);
    setFeedback(null);
    try {
      await api.submitForReview(workspaceId, submissionId);
      await loadReviews(workspaceId);
      setFeedback({ variant: 'success', message: 'Submission queued for human editorial review.' });
    } catch (err: unknown) {
      const apiErr = err as ApiError;
      setFeedback({ variant: 'error', message: apiErr.message || 'Could not queue submission.' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDecisionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!workspaceId || !activeDecisionTarget) return;
    if (
      decisionStatus === 'approved' &&
      (!checkCopyIntegrity || !checkFindingsReviewed || !checkHumanAccountability)
    ) {
      return;
    }
    setIsSubmitting(true);
    setFeedback(null);
    try {
      await api.recordReviewDecision(workspaceId, activeDecisionTarget.submission_id, {
        decision: decisionStatus,
        decision_notes: decisionNotes,
        verification_run_id: activeDecisionTarget.verification_run_id || undefined,
        issue_passport_on_approve: issuePassport,
      });
      setActiveDecisionTarget(null);
      setDecisionNotes('');
      await loadReviews(workspaceId);
      setFeedback({
        variant: 'success',
        message:
          decisionStatus === 'approved' && issuePassport
            ? 'Submission approved and SHA-256 Approval Passport issued.'
            : `Recorded review decision: ${decisionStatus.replace('_', ' ')}.`,
      });
    } catch (err: unknown) {
      const apiErr = err as ApiError;
      setFeedback({ variant: 'error', message: apiErr.message || 'Failed to record decision.' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const canDecide = user?.role === 'admin' || user?.role === 'brand_manager' || user?.role === 'reviewer';
  const selectedReview = reviews.find((r) => r.id === selectedReviewId) || null;
  const approveChecklistComplete =
    decisionStatus !== 'approved' ||
    (checkCopyIntegrity && checkFindingsReviewed && checkHumanAccountability);

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5 mb-1">
            <h1 className="text-2xl font-bold text-ivory-50 tracking-tight">Human Review &amp; Approval</h1>
            <Badge variant="verdant">Module 7 Active</Badge>
          </div>
          <p className="text-xs text-ink-300">
            AI recommends. Evidence explains. Humans decide. Click any queue row to inspect its Evidence Dossier before sign-off.
          </p>
        </div>

        <Button
          variant="copper"
          size="md"
          disabled={!workspaceId || !submissionId}
          isLoading={isSubmitting}
          onClick={handleQueueSubmission}
          leftIcon={<Send className="w-4 h-4" />}
        >
          Queue Selected for Review
        </Button>
      </div>

      <WorkspaceSubmissionBar
        selectedWorkspaceId={workspaceId}
        onWorkspaceChange={(ws) => {
          setWorkspaceId(ws);
          setSubmissionId('');
          setSelectedReviewId(null);
          setDossier(null);
        }}
        selectedSubmissionId={submissionId}
        onSubmissionChange={setSubmissionId}
        onError={(msg) => setFeedback({ variant: 'error', message: msg })}
      />

      {feedback && (
        <AlertBanner variant={feedback.variant} message={feedback.message} onDismiss={() => setFeedback(null)} />
      )}

      <Card>
        <CardHeader>
          <CardTitle>
            <UserCheck className="w-4 h-4 text-verdant-400" />
            <span>Editorial Review Queue ({reviews.length})</span>
          </CardTitle>
          <span className="text-[11px] text-ink-300">
            Click a row to inspect Evidence Dossier
          </span>
        </CardHeader>
        <CardContent className="p-0">
          {reviews.length === 0 ? (
            <div className="p-10 text-center text-xs text-ink-300">
              No submissions in the review queue yet. Select a submission above and click &ldquo;Queue Selected for Review&rdquo;.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-ink-950/60 text-ink-300 border-b border-ink-800 uppercase tracking-wider text-[10px]">
                  <tr>
                    <th className="px-3.5 py-3">Submission</th>
                    <th className="px-3.5 py-3">Channel</th>
                    <th className="px-3.5 py-3">Score</th>
                    <th className="px-3.5 py-3">Status</th>
                    <th className="px-3.5 py-3">Reviewer / Notes</th>
                    {canDecide && <th className="px-3.5 py-3 text-right">Human Decision</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink-800 text-ivory-200">
                  {reviews.map((rev) => {
                    const isFinalized = rev.status === 'approved' || rev.status === 'rejected';
                    const isSelected = selectedReviewId === rev.id;
                    return (
                      <tr
                        key={rev.id}
                        onClick={() => loadDossierForReview(rev)}
                        className={`cursor-pointer transition-colors ${
                          isSelected ? 'bg-verdant-950/40' : 'hover:bg-ink-850/40'
                        }`}
                      >
                        <td className="px-3.5 py-3.5 max-w-[200px]">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <FileSearch className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                            <p className="font-semibold text-ivory-100 truncate">
                              {rev.submission_title || rev.submission_id}
                            </p>
                          </div>
                          <p className="text-[10px] font-mono text-ink-300 mt-0.5 pl-5 truncate">
                            SHA-256: {rev.content_sha256_at_review.slice(0, 12)}...
                          </p>
                        </td>
                        <td className="px-3.5 py-3.5 capitalize whitespace-nowrap">
                          {(rev.submission_channel || '').replace(/_/g, ' ')}
                        </td>
                        <td className="px-3.5 py-3.5 font-mono whitespace-nowrap">
                          {rev.latest_compliance_score !== null && rev.latest_compliance_score !== undefined
                            ? `${rev.latest_compliance_score}/100`
                            : 'Unverified'}
                        </td>
                        <td className="px-3.5 py-3.5 whitespace-nowrap">
                          <Badge
                            variant={
                              rev.status === 'approved'
                                ? 'verdant'
                                : rev.status === 'rejected'
                                  ? 'scarlet'
                                  : rev.status === 'changes_requested'
                                    ? 'amber'
                                    : 'amber'
                            }
                            size="sm"
                          >
                            {rev.status.replace('_', ' ')}
                          </Badge>
                        </td>
                        <td className="px-3.5 py-3.5 max-w-[155px]">
                          {rev.reviewer_name && (
                            <p className="font-medium text-ivory-100 truncate">{rev.reviewer_name}</p>
                          )}
                          <p className="text-[11px] text-ink-300 truncate">{rev.decision_notes || 'Awaiting reviewer'}</p>
                        </td>
                        {canDecide && (
                          <td
                            className="px-3.5 py-3.5 text-right whitespace-nowrap"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <div className="inline-flex flex-wrap items-center justify-end gap-1">
                              <Button
                                variant="primary"
                                size="sm"
                                className="px-2 py-1 text-[11px] gap-1"
                                disabled={isFinalized}
                                title={isFinalized ? 'Decision already finalized' : 'Approve submission'}
                                onClick={() => openDecisionModal(rev, 'approved')}
                                leftIcon={<CheckCircle2 className="w-3 h-3" />}
                              >
                                Approve
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                className="px-2 py-1 text-[11px] gap-1"
                                disabled={isFinalized}
                                title={isFinalized ? 'Decision already finalized' : 'Request revisions'}
                                onClick={() => openDecisionModal(rev, 'changes_requested')}
                                leftIcon={<RotateCcw className="w-3 h-3" />}
                              >
                                Revise
                              </Button>
                              <Button
                                variant="danger"
                                size="sm"
                                className="px-2 py-1 text-[11px] gap-1"
                                disabled={isFinalized}
                                title={isFinalized ? 'Decision already finalized' : 'Reject submission'}
                                onClick={() => openDecisionModal(rev, 'rejected')}
                                leftIcon={<XCircle className="w-3 h-3" />}
                              >
                                Reject
                              </Button>
                              {rev.status === 'approved' && onNavigate && (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  className="px-2 py-1 text-[11px] gap-1"
                                  onClick={() => onNavigate('passport')}
                                  leftIcon={<Award className="w-3 h-3 text-verdant-400" />}
                                >
                                  View Passport &rarr;
                                </Button>
                              )}
                            </div>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Inline Human Sign-Off Evidence Dossier */}
      {selectedReview && (
        <Card className="bg-ink-900/80 backdrop-blur-md border-ink-700/70">
          <CardHeader className="flex-col sm:flex-row items-start sm:items-center gap-3">
            <div>
              <CardTitle>
                <FileSearch className="w-4 h-4 text-amber-400" />
                <span>Human Sign-Off Evidence Dossier: {selectedReview.submission_title || selectedReview.submission_id}</span>
              </CardTitle>
              <p className="text-[11px] text-ink-300 mt-1">
                Complete audit snapshot combining submission copy, cryptographic SHA-256 hashes, ClaimGuard findings, and applied repairs.
              </p>
            </div>
            <div className="flex items-center gap-2">
              {selectedReview.status === 'approved' && onNavigate && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onNavigate('passport')}
                  leftIcon={<Award className="w-3.5 h-3.5 text-verdant-400" />}
                >
                  View Passport &rarr;
                </Button>
              )}
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setSelectedReviewId(null);
                  setDossier(null);
                }}
                leftIcon={<X className="w-3.5 h-3.5" />}
              >
                Close Dossier
              </Button>
            </div>
          </CardHeader>

          <CardContent className="space-y-5">
            {isDossierLoading ? (
              <div className="py-8 flex items-center justify-center gap-2 text-xs text-ink-300">
                <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
                <span>Loading submission copy, ClaimGuard findings, and repair history...</span>
              </div>
            ) : !dossier ? (
              <p className="text-xs text-ink-300">Could not load dossier details.</p>
            ) : (
              <>
                {/* Integrity SHA-256 Row */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                  <div className="p-3 rounded-xl bg-ink-950/70 border border-ink-800 space-y-1">
                    <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase text-ink-300">
                      <Fingerprint className="w-3.5 h-3.5 text-amber-400" />
                      <span>Review Snapshot SHA-256</span>
                    </div>
                    <p className="font-mono text-[11px] text-ivory-100 break-all">
                      {selectedReview.content_sha256_at_review}
                    </p>
                  </div>
                  <div className="p-3 rounded-xl bg-ink-950/70 border border-ink-800 space-y-1">
                    <div className="flex items-center justify-between gap-2 text-[10px] font-semibold uppercase text-ink-300">
                      <span>Current Submission SHA-256</span>
                      {dossier.submission?.sha256_hash && (
                        <Badge
                          variant={
                            dossier.submission.sha256_hash === selectedReview.content_sha256_at_review
                              ? 'verdant'
                              : 'amber'
                          }
                          size="sm"
                        >
                          {dossier.submission.sha256_hash === selectedReview.content_sha256_at_review
                            ? 'Exact Match'
                            : 'Modified Since Queue'}
                        </Badge>
                      )}
                    </div>
                    <p className="font-mono text-[11px] text-ivory-100 break-all">
                      {dossier.submission?.sha256_hash || selectedReview.submission_sha256 || 'Unavailable'}
                    </p>
                  </div>
                  <div className="p-3 rounded-xl bg-ink-950/70 border border-ink-800 space-y-1">
                    <span className="text-[10px] font-semibold uppercase text-ink-300 block">
                      Evidence Vault Snapshot Hash
                    </span>
                    <p className="font-mono text-[11px] text-verdant-300 break-all">
                      {dossier.run?.evidence_snapshot_hash || 'No verification run attached'}
                    </p>
                  </div>
                </div>

                {/* Copy Snapshot + Unresolved Findings + Applied Repairs */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                  {/* Copy Snapshot */}
                  <div className="lg:col-span-5 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-ivory-100">Submission Copy Snapshot</span>
                      {dossier.submission && (
                        <span className="text-[11px] font-mono text-ink-300">
                          {dossier.submission.word_count} words &bull; {dossier.submission.char_count} chars
                        </span>
                      )}
                    </div>
                    <div className="p-3.5 rounded-xl bg-ink-950/80 border border-ink-800 text-xs text-ivory-100 font-mono leading-relaxed whitespace-pre-wrap max-h-72 overflow-y-auto">
                      {dossier.submission?.raw_text || 'No copy text available for this submission.'}
                    </div>
                  </div>

                  {/* Unresolved Findings & Repairs Applied */}
                  <div className="lg:col-span-7 space-y-4">
                    {/* Unresolved Findings */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <div className="flex items-center gap-1.5 font-semibold text-ivory-100">
                          <ShieldAlert className="w-4 h-4 text-amber-400" />
                          <span>
                            Unresolved ClaimGuard Findings (
                            {dossier.run
                              ? dossier.run.findings.filter((f) => f.status !== 'pass').length
                              : 0}
                            )
                          </span>
                        </div>
                        {dossier.run && (
                          <Badge
                            variant={dossier.run.compliance_score >= 85 ? 'verdant' : 'amber'}
                            size="sm"
                          >
                            Score {dossier.run.compliance_score}/100 &bull; {dossier.run.verified_claims_count} verified
                          </Badge>
                        )}
                      </div>

                      {!dossier.run ? (
                        <div className="p-3 rounded-xl bg-ink-950/60 border border-ink-800 text-xs text-ink-300">
                          No ClaimGuard verification run recorded for this submission yet.
                        </div>
                      ) : dossier.run.findings.filter((f) => f.status !== 'pass').length === 0 ? (
                        <div className="p-3 rounded-xl bg-emerald-950/20 border border-emerald-800/50 text-xs text-emerald-300">
                          Zero unresolved findings in latest ClaimGuard run.
                        </div>
                      ) : (
                        <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                          {dossier.run.findings
                            .filter((f) => f.status !== 'pass')
                            .map((f) => (
                              <div
                                key={f.id}
                                className="p-3 rounded-xl bg-ink-950/70 border border-ink-800 space-y-1 text-xs"
                              >
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <span className="font-semibold text-ivory-100">{f.title}</span>
                                  <div className="flex items-center gap-1.5">
                                    <span
                                      className={`text-[10px] uppercase font-bold px-2 py-0.5 rounded border ${
                                        SEVERITY_STYLES[f.severity]
                                      }`}
                                    >
                                      {f.severity}
                                    </span>
                                    <span className="text-[10px] font-mono text-ink-300">
                                      {Math.round(f.confidence_score * 100)}% conf
                                    </span>
                                  </div>
                                </div>
                                {f.matched_text && (
                                  <p className="font-mono text-[11px] text-scarlet-300">
                                    &ldquo;{f.matched_text}&rdquo;
                                  </p>
                                )}
                                {f.evidence_citation && (
                                  <p className="text-[11px] text-verdant-300">Evidence: {f.evidence_citation}</p>
                                )}
                              </div>
                            ))}
                        </div>
                      )}
                    </div>

                    {/* Repairs Applied */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <div className="flex items-center gap-1.5 font-semibold text-ivory-100">
                          <Wrench className="w-4 h-4 text-verdant-400" />
                          <span>
                            Smart Brand Repairs Applied (
                            {dossier.repairs.filter((r) => r.status === 'applied').length})
                          </span>
                        </div>
                        {dossier.repairs.some((r) => r.status === 'proposed' || r.status === 'accepted') && (
                          <Badge variant="amber" size="sm">
                            {dossier.repairs.filter((r) => r.status === 'proposed' || r.status === 'accepted').length} unapplied pending
                          </Badge>
                        )}
                      </div>

                      {dossier.repairs.filter((r) => r.status === 'applied').length === 0 ? (
                        <div className="p-3 rounded-xl bg-ink-950/60 border border-ink-800 text-xs text-ink-300">
                          No Smart Brand Repairs have been applied to this submission.
                        </div>
                      ) : (
                        <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
                          {dossier.repairs
                            .filter((r) => r.status === 'applied')
                            .map((rep) => (
                              <div
                                key={rep.id}
                                className="p-2.5 rounded-xl bg-ink-950/70 border border-ink-800 text-xs space-y-1"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <Badge variant="verdant" size="sm">
                                    {rep.repair_type.replace(/_/g, ' ')}
                                  </Badge>
                                  <span className="text-[10px] font-mono text-emerald-400">Applied</span>
                                </div>
                                <div className="font-mono text-[11px]">
                                  <span className="text-scarlet-300 line-through mr-2">{rep.original_snippet}</span>
                                  <span className="text-emerald-300">&rarr; {rep.proposed_snippet}</span>
                                </div>
                              </div>
                            ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </>
            )}
          </CardContent>
        </Card>
      )}

      <Modal
        isOpen={activeDecisionTarget !== null}
        onClose={() => setActiveDecisionTarget(null)}
        title={`Record Human Decision (${decisionStatus.replace('_', ' ')})`}
        subtitle={activeDecisionTarget?.submission_title || undefined}
        maxWidth="md"
        footer={
          <>
            <Button type="button" variant="outline" size="sm" onClick={() => setActiveDecisionTarget(null)}>
              Cancel
            </Button>
            <Button
              type="submit"
              form="review-decision-form"
              variant={decisionStatus === 'rejected' ? 'scarlet' : 'copper'}
              size="sm"
              disabled={!approveChecklistComplete || decisionNotes.trim().length < 3}
              isLoading={isSubmitting}
            >
              Confirm Decision
            </Button>
          </>
        }
      >
        <form id="review-decision-form" onSubmit={handleDecisionSubmit} className="space-y-4 text-xs">
          <div>
            <label htmlFor="review-decision-notes" className="font-medium text-ivory-200">
              Reviewer Rationale &amp; Sign-Off Notes *
            </label>
            <textarea
              id="review-decision-notes"
              required
              minLength={3}
              rows={3}
              value={decisionNotes}
              onChange={(e) => setDecisionNotes(e.target.value)}
              placeholder="Document your own editorial reasoning, evidence checks, and sign-off justification..."
              className="w-full bg-ink-950 border border-ink-700 rounded-lg p-3 text-ivory-100 mt-1 focus:outline-none focus:border-verdant-600"
            />
          </div>

          {decisionStatus === 'approved' && (
            <div className="space-y-2.5 p-3 rounded-xl bg-ink-950/70 border border-ink-800">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-300">
                Explicit Human Verification Checklist *
              </p>
              <label className="flex items-start gap-2 text-ivory-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={checkCopyIntegrity}
                  onChange={(e) => setCheckCopyIntegrity(e.target.checked)}
                  className="mt-0.5 rounded border-ink-700 bg-ink-950 text-verdant-600"
                />
                <span>I inspected the submission copy snapshot and verified its SHA-256 integrity hash.</span>
              </label>
              <label className="flex items-start gap-2 text-ivory-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={checkFindingsReviewed}
                  onChange={(e) => setCheckFindingsReviewed(e.target.checked)}
                  className="mt-0.5 rounded border-ink-700 bg-ink-950 text-verdant-600"
                />
                <span>I reviewed all ClaimGuard findings, evidence provenance, and applied repairs.</span>
              </label>
              <label className="flex items-start gap-2 text-ivory-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={checkHumanAccountability}
                  onChange={(e) => setCheckHumanAccountability(e.target.checked)}
                  className="mt-0.5 rounded border-ink-700 bg-ink-950 text-verdant-600"
                />
                <span>I take human editorial accountability for authorizing this content for publication.</span>
              </label>

              <div className="pt-2 border-t border-ink-800">
                <label className="flex items-center gap-2 text-ivory-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={issuePassport}
                    onChange={(e) => setIssuePassport(e.target.checked)}
                    className="rounded border-ink-700 bg-ink-950 text-verdant-600"
                  />
                  <span>Automatically issue SHA-256 Approval Passport upon approval</span>
                </label>
              </div>
            </div>
          )}
        </form>
      </Modal>
    </div>
  );
};