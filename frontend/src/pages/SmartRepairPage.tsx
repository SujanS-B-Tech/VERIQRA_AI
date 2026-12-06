import React, { useState, useEffect, useCallback } from 'react';
import { api, ApiError } from '../services/api';
import type { RepairSuggestion } from '../types/governance';
import { WorkspaceSubmissionBar } from '../components/governance/WorkspaceSubmissionBar';
import { Card, CardHeader, CardTitle, CardContent } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { AlertBanner } from '../components/ui/AlertBanner';
import { Wrench, Check, X, Sparkles, CheckCheck, Edit3, Save } from 'lucide-react';

export const SmartRepairPage: React.FC = () => {
  const [workspaceId, setWorkspaceId] = useState('');
  const [submissionId, setSubmissionId] = useState('');
  const [repairs, setRepairs] = useState<RepairSuggestion[]>([]);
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
      setManualText('');
      return;
    }
    try {
      const [repList, detail] = await Promise.all([
        api.getSubmissionRepairs(wsId, subId),
        api.getSubmissionDetail(wsId, subId),
      ]);
      setRepairs(repList);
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
    ])
      .then(([repList, detail]) => {
        if (!active) return;
        setRepairs(repList);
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

  const acceptedCount = repairs.filter((r) => r.status === 'accepted').length;

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5 mb-1">
            <h1 className="text-2xl font-bold text-ivory-50 tracking-tight">Smart Brand Repair Studio</h1>
            <Badge variant="forest">Module 6 Active</Badge>
          </div>
          <p className="text-xs text-charcoal-300">
            Review or manually edit evidence-backed repairs, accept/reject proposals, and commit new versioned revisions.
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
        }}
        selectedSubmissionId={submissionId}
        onSubmissionChange={setSubmissionId}
        onError={(msg) => setFeedback({ variant: 'error', message: msg })}
      />

      {feedback && (
        <AlertBanner variant={feedback.variant} message={feedback.message} onDismiss={() => setFeedback(null)} />
      )}

      {showManualEditor && submissionId && (
        <Card variant="copper-accent">
          <CardHeader>
            <CardTitle className="text-sm">
              <Edit3 className="w-4 h-4 text-copper-400" />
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
                  className="w-full bg-charcoal-950 border border-charcoal-750 rounded-lg px-3 py-2 text-ivory-100 mt-1 focus:outline-none focus:border-forest-600"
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
                  className="w-full bg-charcoal-950 border border-charcoal-750 rounded-lg p-3 text-ivory-100 font-mono mt-1 focus:outline-none focus:border-forest-600"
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
            <Wrench className="w-10 h-10 text-copper-400 mx-auto" />
            <h3 className="text-base font-semibold text-ivory-100">No Repair Proposals Found</h3>
            <p className="text-xs text-charcoal-400 max-w-md mx-auto">
              Click &ldquo;Generate Proposals&rdquo; to automatically derive evidence-backed fixes from ClaimGuard findings, or open the Manual Revision Editor above.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {repairs.map((r) => {
            const isEditing = editingRepairId === r.id;
            return (
              <Card key={r.id}>
                <CardContent className="p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Badge variant="copper" size="sm">{r.repair_type.replace(/_/g, ' ')}</Badge>
                      <Badge
                        variant={
                          r.status === 'applied'
                            ? 'forest'
                            : r.status === 'accepted'
                              ? 'success'
                              : r.status === 'rejected'
                                ? 'danger'
                                : 'charcoal'
                        }
                        size="sm"
                      >
                        {r.status}
                      </Badge>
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

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs font-mono">
                    <div className="p-3 rounded-lg bg-rose-950/30 border border-rose-900/50 text-rose-200">
                      <span className="block text-[10px] uppercase text-rose-400 font-bold mb-1">Original</span>
                      {r.original_snippet}
                    </div>
                    <div className="p-3 rounded-lg bg-emerald-950/30 border border-emerald-900/50 text-emerald-200">
                      <span className="block text-[10px] uppercase text-emerald-400 font-bold mb-1">Proposed Repair</span>
                      {isEditing ? (
                        <textarea
                          aria-label="Edit proposed repair snippet"
                          rows={3}
                          value={editedSnippet}
                          onChange={(e) => setEditedSnippet(e.target.value)}
                          className="w-full bg-charcoal-950 border border-emerald-700/60 rounded p-2 text-ivory-100 mt-1 focus:outline-none"
                        />
                      ) : (
                        r.proposed_snippet
                      )}
                    </div>
                  </div>

                  <p className="text-xs text-charcoal-300">{r.rationale}</p>
                  {r.evidence_citation && (
                    <p className="text-[11px] font-mono text-forest-300">Citation: {r.evidence_citation}</p>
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
