import React from 'react';
import { Card, CardContent } from '../ui/Card';
import { Button } from '../ui/Button';
import type { ApprovedFact } from '../../types/api';
import { Plus, CheckCircle2, XCircle, Trash2 } from 'lucide-react';

interface WorkspaceFactsTabProps {
  facts: ApprovedFact[];
  canManage: boolean;
  onAddFactClick: () => void;
  onDeleteFact: (fact: ApprovedFact) => void;
}

export const WorkspaceFactsTab: React.FC<WorkspaceFactsTabProps> = ({
  facts,
  canManage,
  onAddFactClick,
  onDeleteFact,
}) => {
  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-ivory-50">Approved Facts Repository</h2>
          <p className="text-xs text-charcoal-400">
            Ground-truth claims and citations. ClaimGuard references only active verified facts to prevent hallucinations.
          </p>
        </div>
        {canManage && (
          <Button
            variant="copper"
            size="sm"
            onClick={onAddFactClick}
            leftIcon={<Plus className="w-4 h-4" />}
          >
            Add Approved Fact
          </Button>
        )}
      </div>

      <div className="space-y-3">
        {facts.length === 0 ? (
          <Card>
            <CardContent className="py-8 text-center text-charcoal-500 text-xs">
              No approved facts registered for this workspace.
            </CardContent>
          </Card>
        ) : (
          facts.map((fact) => (
            <div
              key={fact.id}
              className={`p-4 rounded-xl border transition-all ${
                fact.is_valid
                  ? 'bg-charcoal-900 border-charcoal-800'
                  : 'bg-rose-950/20 border-rose-900/60 opacity-80'
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-charcoal-800 text-xs">
                <div className="flex items-center gap-2.5 min-w-0">
                  {fact.is_valid ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  ) : (
                    <XCircle className="w-4 h-4 text-rose-400 shrink-0" />
                  )}
                  <span className="font-semibold text-ivory-100 truncate">{fact.title}</span>
                  <span className="text-[10px] font-mono text-charcoal-400 shrink-0">v{fact.version}</span>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded border ${
                      fact.status === 'verified'
                        ? 'bg-emerald-950/80 text-emerald-400 border-emerald-800'
                        : fact.status === 'expired'
                          ? 'bg-rose-950/80 text-rose-400 border-rose-800'
                          : 'bg-amber-950/80 text-amber-400 border-amber-800'
                    }`}
                  >
                    {fact.status.replace('_', ' ')}
                  </span>
                  {canManage && (
                    <button
                      type="button"
                      onClick={() => onDeleteFact(fact)}
                      className="text-charcoal-500 hover:text-rose-400 p-1 rounded hover:bg-charcoal-800"
                      title="Delete Fact"
                      aria-label={`Delete fact ${fact.title}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              <p className="text-xs text-ivory-100 my-2 font-medium leading-relaxed">
                &ldquo;{fact.statement}&rdquo;
              </p>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 text-[11px] text-charcoal-400 font-mono">
                <div className="flex items-center gap-2 truncate">
                  <span>Source: <strong className="text-ivory-200">{fact.source_name}</strong></span>
                  <span>({fact.source_url_or_ref})</span>
                </div>
                <div>Owner: <span className="text-copper-400">{fact.responsible_owner}</span></div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
