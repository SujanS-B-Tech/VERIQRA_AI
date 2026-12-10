import React from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '../ui/Card';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import type { ApprovedFact } from '../../types/api';
import { Plus, CheckCircle2, ShieldCheck, Globe, Award, Trash2 } from 'lucide-react';

interface WorkspaceFactsTabProps {
  facts: ApprovedFact[];
  canManage: boolean;
  onAddFactClick: () => void;
  onDeleteFact: (f: ApprovedFact) => void;
}

export const WorkspaceFactsTab: React.FC<WorkspaceFactsTabProps> = ({
  facts,
  canManage,
  onAddFactClick,
  onDeleteFact,
}) => {
  const verifiedFacts = facts.filter((f) => f.is_valid && !f.is_expired);
  const expiredFacts = facts.filter((f) => !f.is_valid || f.is_expired);

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-ivory-50 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-verdant-400" />
            <span>Approved Facts</span>
          </h2>
          <p className="text-xs text-ink-400">
            Evidence-backed factual claims and medical assertions verified by ClaimGuard AI and human review.
          </p>
        </div>
        {canManage && (
          <Button
            variant="copper"
            size="sm"
            onClick={onAddFactClick}
            leftIcon={<Plus className="w-4 h-4" />}
          >
            Add Fact
          </Button>
        )}
      </div>

      {/* Stats Summary */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="p-4">
          <span className="text-[11px] font-semibold uppercase text-ink-300">Verified Facts</span>
          <div className="text-2xl font-bold text-verdant-400 mt-1">{verifiedFacts.length}</div>
          <span className="text-[11px] text-ink-300">Eligible for claim validation</span>
        </Card>
        <Card className="p-4 border-scarlet-200/30">
          <span className="text-[11px] font-semibold uppercase text-scarlet-400">Needs Review</span>
          <div className="text-2xl font-bold text-scarlet-300 mt-1">{expiredFacts.length}</div>
          <span className="text-[11px] text-ink-300">Expired or invalid facts</span>
        </Card>
        <Card className="p-4">
          <span className="text-[11px] font-semibold uppercase text-ink-300">Total Facts</span>
          <div className="text-2xl font-bold text-ivory-100 mt-1">{facts.length}</div>
          <span className="text-[11px] text-ink-300">Source evidence entries</span>
        </Card>
      </div>

      {/* Facts List */}
      {facts.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center space-y-3">
            <Award className="w-10 h-10 text-ink-400 mx-auto" />
            <h3 className="text-base font-semibold text-ivory-100">No Approved Facts Yet</h3>
            <p className="text-xs text-ink-300 max-w-md mx-auto">
              Add verified medical facts and assertions to the knowledge vault. These will be referenced during ClaimGuard verification.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {facts.map((fact) => (
            <Card key={fact.id} variant={fact.is_valid && !fact.is_expired ? 'verdant-accent' : 'danger'}>
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <CardTitle className="text-sm truncate flex items-center gap-2">
                      {fact.is_valid && !fact.is_expired ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-verdant-400" />
                      ) : (
                        <ShieldCheck className="w-3.5 h-3.5 text-scarlet-400" />
                      )}
                      <span className="truncate">{fact.title}</span>
                    </CardTitle>
                    <p className="text-[11px] text-ink-300 mt-1 line-clamp-2">
                      &ldquo;{fact.statement}&rdquo;
                    </p>
                  </div>
                  {canManage && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => onDeleteFact(fact)}
                      className="text-scarlet-400 hover:text-scarlet-300"
                      title="Delete fact"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  )}
                </div>
              </CardHeader>
              <CardContent className="space-y-3 pt-0">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                  <div>
                    <span className="text-ink-300">Evidence Source</span>
                    <span className="font-mono text-ivory-200">{fact.evidence_source_type?.replace(/_/g, ' ') || 'N/A'}</span>
                  </div>
                  <div>
                    <span className="text-ink-300">Evidence ID</span>
                    <span className="font-mono text-amber-300 text-[10px]">{fact.evidence_source_id?.slice(0, 12)}...</span>
                  </div>
                  <div>
                    <span className="text-ink-300">Valid Until</span>
                    <span className="font-mono text-ivory-200">{new Date(fact.valid_until).toLocaleDateString()}</span>
                  </div>
                  <div>
                    <span className="text-ink-300">Confidence</span>
                    <span className="font-mono text-verdant-300">{Math.round((fact.confidence_score || 1) * 100)}%</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 text-[11px] text-ink-300 font-mono">
                  <div className="flex items-center gap-2 truncate">
                    <Globe className="w-2.5 h-2.5" />
                    <span>
                      Source: <strong className="text-ivory-200">{fact.source_name}</strong>
                      <span className="text-ink-400"> ({fact.source_url_or_ref})</span>
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    <Award className="w-2.5 h-2.5 text-ink-400" />
                    <span>Owner: <span className="text-amber-300">{fact.responsible_owner}</span></span>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};