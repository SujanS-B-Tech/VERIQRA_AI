import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../context/useAuth';
import { api, ApiError } from '../services/api';
import type { ReviewDecision, ReviewStatus } from '../types/governance';
import { WorkspaceSubmissionBar } from '../components/governance/WorkspaceSubmissionBar';
import { Card, CardHeader, CardTitle, CardContent } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Modal } from '../components/ui/Modal';
import { AlertBanner } from '../components/ui/AlertBanner';
import { UserCheck, Send, CheckCircle2, XCircle, RotateCcw } from 'lucide-react';

export const ReviewApprovalPage: React.FC = () => {
  const { user } = useAuth();
  const [workspaceId, setWorkspaceId] = useState('');
  const [submissionId, setSubmissionId] = useState('');
  const [reviews, setReviews] = useState<ReviewDecision[]>([]);
  const [activeDecisionTarget, setActiveDecisionTarget] = useState<ReviewDecision | null>(null);
  const [decisionStatus, setDecisionStatus] = useState<ReviewStatus>('approved');
  const [decisionNotes, setDecisionNotes] = useState('');
  const [issuePassport, setIssuePassport] = useState(true);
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

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5 mb-1">
            <h1 className="text-2xl font-bold text-ivory-50 tracking-tight">Human Review &amp; Approval</h1>
            <Badge variant="forest">Module 7 Active</Badge>
          </div>
          <p className="text-xs text-charcoal-300">
            AI recommends. Evidence explains. Humans decide. Enforce human stakeholder sign-off before publication.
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
            <UserCheck className="w-4 h-4 text-forest-400" />
            <span>Editorial Review Queue ({reviews.length})</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {reviews.length === 0 ? (
            <div className="p-10 text-center text-xs text-charcoal-400">
              No submissions in the review queue yet. Select a submission above and click &ldquo;Queue Selected for Review&rdquo;.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-charcoal-950/60 text-charcoal-400 border-b border-charcoal-800 uppercase tracking-wider text-[10px]">
                  <tr>
                    <th className="px-6 py-3">Submission</th>
                    <th className="px-6 py-3">Channel</th>
                    <th className="px-6 py-3">Score</th>
                    <th className="px-6 py-3">Status</th>
                    <th className="px-6 py-3">Reviewer / Notes</th>
                    {canDecide && <th className="px-6 py-3 text-right">Human Decision</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-charcoal-800 text-ivory-200">
                  {reviews.map((rev) => (
                    <tr key={rev.id} className="hover:bg-charcoal-850/40">
                      <td className="px-6 py-4">
                        <p className="font-semibold text-ivory-100">{rev.submission_title || rev.submission_id}</p>
                        <p className="text-[10px] font-mono text-charcoal-400">
                          SHA-256: {rev.content_sha256_at_review.slice(0, 12)}...
                        </p>
                      </td>
                      <td className="px-6 py-4 capitalize">{(rev.submission_channel || '').replace(/_/g, ' ')}</td>
                      <td className="px-6 py-4 font-mono">
                        {rev.latest_compliance_score !== null && rev.latest_compliance_score !== undefined
                          ? `${rev.latest_compliance_score}/100`
                          : 'Unverified'}
                      </td>
                      <td className="px-6 py-4">
                        <Badge
                          variant={
                            rev.status === 'approved'
                              ? 'success'
                              : rev.status === 'rejected'
                                ? 'danger'
                                : rev.status === 'changes_requested'
                                  ? 'warning'
                                  : 'copper'
                          }
                          size="sm"
                        >
                          {rev.status.replace('_', ' ')}
                        </Badge>
                      </td>
                      <td className="px-6 py-4 max-w-xs">
                        {rev.reviewer_name && (
                          <p className="font-medium text-ivory-100">{rev.reviewer_name}</p>
                        )}
                        <p className="text-[11px] text-charcoal-400 truncate">{rev.decision_notes || 'Awaiting reviewer'}</p>
                      </td>
                      {canDecide && (
                        <td className="px-6 py-4 text-right space-x-1.5 whitespace-nowrap">
                          <Button
                            variant="primary"
                            size="sm"
                            onClick={() => {
                              setActiveDecisionTarget(rev);
                              setDecisionStatus('approved');
                              setDecisionNotes('Verified against brand guidelines and approved for publication.');
                            }}
                            leftIcon={<CheckCircle2 className="w-3.5 h-3.5" />}
                          >
                            Approve
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setActiveDecisionTarget(rev);
                              setDecisionStatus('changes_requested');
                              setDecisionNotes('');
                            }}
                            leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
                          >
                            Revise
                          </Button>
                          <Button
                            variant="danger"
                            size="sm"
                            onClick={() => {
                              setActiveDecisionTarget(rev);
                              setDecisionStatus('rejected');
                              setDecisionNotes('');
                            }}
                            leftIcon={<XCircle className="w-3.5 h-3.5" />}
                          >
                            Reject
                          </Button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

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
              variant={decisionStatus === 'rejected' ? 'danger' : 'copper'}
              size="sm"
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
              placeholder="Document editorial reasoning and evidence check..."
              className="w-full bg-charcoal-950 border border-charcoal-750 rounded-lg p-3 text-ivory-100 mt-1 focus:outline-none focus:border-forest-600"
            />
          </div>

          {decisionStatus === 'approved' && (
            <label className="flex items-center gap-2 text-ivory-200 cursor-pointer">
              <input
                type="checkbox"
                checked={issuePassport}
                onChange={(e) => setIssuePassport(e.target.checked)}
                className="rounded border-charcoal-700 bg-charcoal-950 text-forest-600"
              />
              <span>Automatically issue SHA-256 Approval Passport upon approval</span>
            </label>
          )}
        </form>
      </Modal>
    </div>
  );
};
