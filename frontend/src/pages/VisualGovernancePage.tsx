import React, { useState, useEffect, useCallback } from 'react';
import { api, ApiError } from '../services/api';
import type { CampaignSummaryItem, VisualGovernanceCheck } from '../types/governance';
import { WorkspaceSubmissionBar } from '../components/governance/WorkspaceSubmissionBar';
import { Card, CardHeader, CardTitle, CardContent } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { AlertBanner } from '../components/ui/AlertBanner';
import { Eye, Palette, Layers, Play } from 'lucide-react';

export const VisualGovernancePage: React.FC = () => {
  const [workspaceId, setWorkspaceId] = useState('');
  const [submissionId, setSubmissionId] = useState('');
  const [visualChecks, setVisualChecks] = useState<VisualGovernanceCheck[]>([]);
  const [campaigns, setCampaigns] = useState<CampaignSummaryItem[]>([]);
  const [isChecking, setIsChecking] = useState(false);
  const [feedback, setFeedback] = useState<{ variant: 'error' | 'success'; message: string } | null>(null);

  const loadData = useCallback(async (wsId: string) => {
    if (!wsId) return;
    try {
      const [vis, camp] = await Promise.all([
        api.getVisualChecks(wsId),
        api.getCampaignGovernance(wsId),
      ]);
      setVisualChecks(vis);
      setCampaigns(camp);
    } catch (err: unknown) {
      const apiErr = err as ApiError;
      setFeedback({ variant: 'error', message: apiErr.message || 'Failed to load visual governance data.' });
    }
  }, []);

  useEffect(() => {
    if (!workspaceId) return;
    let active = true;
    Promise.all([api.getVisualChecks(workspaceId), api.getCampaignGovernance(workspaceId)])
      .then(([vis, camp]) => {
        if (!active) return;
        setVisualChecks(vis);
        setCampaigns(camp);
      })
      .catch((err: unknown) => {
        if (!active) return;
        const apiErr = err as ApiError;
        setFeedback({ variant: 'error', message: apiErr.message || 'Failed to load visual governance data.' });
      });
    return () => {
      active = false;
    };
  }, [workspaceId]);

  const handleRunVisualCheck = async () => {
    if (!workspaceId || !submissionId) return;
    setIsChecking(true);
    setFeedback(null);
    try {
      const res = await api.runVisualCheck(workspaceId, submissionId);
      await loadData(workspaceId);
      setFeedback({
        variant: 'success',
        message: `Visual governance inspection complete: ${res.visual_score}/100 (${res.status}).`,
      });
    } catch (err: unknown) {
      const apiErr = err as ApiError;
      setFeedback({ variant: 'error', message: apiErr.message || 'Visual check failed.' });
    } finally {
      setIsChecking(false);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5 mb-1">
            <h1 className="text-2xl font-bold text-ivory-50 tracking-tight">
              Visual &amp; Campaign Governance
            </h1>
            <Badge variant="forest">Module 11 Active</Badge>
          </div>
          <p className="text-xs text-charcoal-300">
            Analyze image creatives against workspace color palettes, resolution, and WCAG contrast, plus monitor cross-channel campaigns.
          </p>
        </div>

        <Button
          variant="copper"
          size="md"
          disabled={!workspaceId || !submissionId}
          isLoading={isChecking}
          onClick={handleRunVisualCheck}
          leftIcon={<Play className="w-4 h-4 fill-current" />}
        >
          Analyze Image Creative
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
        filterSubmissionType="image"
        onError={(msg) => setFeedback({ variant: 'error', message: msg })}
      />

      {feedback && (
        <AlertBanner variant={feedback.variant} message={feedback.message} onDismiss={() => setFeedback(null)} />
      )}

      {/* Visual Checks Section */}
      <Card>
        <CardHeader>
          <CardTitle>
            <Palette className="w-4 h-4 text-copper-400" />
            <span>Creative Color, Contrast &amp; Resolution Audits ({visualChecks.length})</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {visualChecks.length === 0 ? (
            <div className="py-8 text-center text-xs text-charcoal-400 space-y-2">
              <Eye className="w-8 h-8 mx-auto text-charcoal-600" />
              <p>Upload an image in Module 4 and click &ldquo;Analyze Image Creative&rdquo; to inspect palette &amp; contrast compliance.</p>
            </div>
          ) : (
            visualChecks.map((chk) => (
              <div key={chk.id} className="p-4 rounded-xl bg-charcoal-950/70 border border-charcoal-800 space-y-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="font-semibold text-ivory-100">{chk.submission_title || chk.submission_id}</span>
                    <Badge
                      variant={chk.status === 'passed' ? 'success' : chk.status === 'warning' ? 'warning' : 'danger'}
                      size="sm"
                    >
                      {chk.status} &bull; {chk.visual_score}/100
                    </Badge>
                  </div>
                  <div className="font-mono text-[11px] text-charcoal-400">
                    {chk.image_width}&times;{chk.image_height}px ({chk.aspect_ratio}) &bull; Contrast {chk.contrast_ratio}:1 &bull; Palette {chk.color_compliance_score}%
                  </div>
                </div>

                {chk.dominant_colors.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {chk.dominant_colors.map((c, idx) => (
                      <div key={idx} className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-charcoal-900 border border-charcoal-800">
                        <span className="w-4 h-4 rounded border border-charcoal-700" style={{ backgroundColor: c.hex }} />
                        <span className="font-mono text-[11px] text-ivory-200">{c.hex}</span>
                        <span className="text-[10px] text-charcoal-400">{Math.round(c.ratio * 100)}%</span>
                        {c.is_aligned && (
                          <Badge variant="forest" size="sm">Brand Match</Badge>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {chk.findings.length > 0 && (
                  <ul className="list-disc pl-5 text-amber-300 space-y-1">
                    {chk.findings.map((f, i) => (
                      <li key={i}>{f}</li>
                    ))}
                  </ul>
                )}
              </div>
            ))
          )}
        </CardContent>
      </Card>

      {/* Campaign Governance Matrix */}
      <Card>
        <CardHeader>
          <CardTitle>
            <Layers className="w-4 h-4 text-forest-400" />
            <span>Cross-Channel Campaign Governance ({campaigns.length})</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-charcoal-950/60 text-charcoal-400 border-b border-charcoal-800 uppercase tracking-wider text-[10px]">
                <tr>
                  <th className="px-5 py-3">Campaign</th>
                  <th className="px-5 py-3">Channels</th>
                  <th className="px-5 py-3 text-center">Assets</th>
                  <th className="px-5 py-3 text-center">Avg Score</th>
                  <th className="px-5 py-3 text-center">Approved / Passports</th>
                  <th className="px-5 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-charcoal-800 text-ivory-200">
                {campaigns.map((camp) => (
                  <tr key={camp.campaign_name} className="hover:bg-charcoal-850/40">
                    <td className="px-5 py-3 font-semibold text-ivory-100">{camp.campaign_name}</td>
                    <td className="px-5 py-3 capitalize">{camp.channels.map((c) => c.replace(/_/g, ' ')).join(', ')}</td>
                    <td className="px-5 py-3 text-center font-mono">{camp.submission_count}</td>
                    <td className="px-5 py-3 text-center font-mono text-copper-300">
                      {camp.avg_compliance_score !== null && camp.avg_compliance_score !== undefined
                        ? `${camp.avg_compliance_score}/100`
                        : '—'}
                    </td>
                    <td className="px-5 py-3 text-center font-mono">
                      {camp.approved_count} / {camp.passport_count}
                    </td>
                    <td className="px-5 py-3">
                      <Badge
                        variant={
                          camp.consistency_status === 'approved'
                            ? 'success'
                            : camp.consistency_status === 'on_track'
                              ? 'forest'
                              : 'warning'
                        }
                        size="sm"
                      >
                        {camp.consistency_status.replace('_', ' ')}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
