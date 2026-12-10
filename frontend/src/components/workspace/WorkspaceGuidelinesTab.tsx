import React from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '../ui/Card';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import type { BrandGuideline, RuleSeverity } from '../../types/api';
import { Plus, Sparkles, ShieldCheck, Clock, AlertCircle } from 'lucide-react';

interface WorkspaceGuidelinesTabProps {
  guidelines: BrandGuideline[];
  canManage: boolean;
  onAddRuleClick: () => void;
}

const SEVERITY_COLOR: Record<RuleSeverity, string> = {
  critical: 'bg-scarlet-950/80 text-scarlet-300 border-scarlet-800',
  high: 'bg-ink-900/70 text-ink-300 border-ink-800',
  medium: 'bg-amber-950/70 text-amber-300 border-amber-800',
  low: 'bg-ink-800 text-ink-200 border-ink-700',
  advisory: 'bg-cerulean-950/80 text-cerulean-300 border-cerulean-800',
};

export const WorkspaceGuidelinesTab: React.FC<WorkspaceGuidelinesTabProps> = ({
  guidelines,
  canManage,
  onAddRuleClick,
}) => {
  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-ivory-50">Editorial Tone &amp; Brand Rules</h2>
          <p className="text-xs text-ink-400">
            Categorized rules that ClaimGuard evaluates for style, voice, and compliance with medical/regulatory standards.
          </p>
        </div>
        {canManage && guidelines.length > 0 && (
          <Button
            variant="copper"
            size="sm"
            onClick={onAddRuleClick}
            leftIcon={<Plus className="w-4 h-4" />}
          >
            Add Rule
          </Button>
        )}
      </div>

      {guidelines.length === 0 ? (
        <Card>
          <CardContent className="py-8 text-center text-ink-500 text-xs">
            <ShieldCheck className="w-8 h-8 mx-auto mb-2 text-verdant-400" />
            <p>No brand guidelines configured for this workspace yet. Add guidelines to establish brand rules for ClaimGuard verification.</p>
          </CardContent>
        </Card>
      ) : (
        guidelines.map((g) => {
          const activeRules = g.rules.filter((r) => r.status !== 'deprecated');
          const upcomingRules = g.rules.filter((r) => r.status === 'pending_review');
          return (
            <Card key={g.id} variant="elevated">
              <CardHeader>
                <div className="flex items-center gap-2.5 min-w-0">
                  <Badge variant="verdant">{g.version}</Badge>
                  <CardTitle className="truncate">{g.name}</CardTitle>
                </div>
                <span className="text-[11px] font-mono text-ink-300 shrink-0">
                  Active Rules: {activeRules.length} &bull; Effective: {new Date(g.effective_from).toLocaleDateString()}
                </span>
              </CardHeader>
              <CardContent className="space-y-3">
                {g.rules.length === 0 ? (
                  <p className="text-xs text-ink-500 py-4 text-center">
                    <AlertCircle className="w-5 h-5 mx-auto mb-1.5 text-ink-400" />
                    No rules added to this guideline yet.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {g.rules.map((rule) => (
                      <div
                        key={rule.id}
                        className="p-4 rounded-xl bg-ink-950/60 border border-ink-800 space-y-2.5"
                      >
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-semibold text-ivory-100 flex items-center gap-1.5 min-w-0">
                            <Sparkles className="w-3.5 h-3.5 text-verdant-400 shrink-0" />
                            <span className="truncate">{rule.title}</span>
                          </span>
                          <div className="flex items-center gap-1.5 shrink-0">
                            {rule.severity && (
                              <span className={`text-[10px] uppercase font-bold px-2 py-0.5 rounded border ${SEVERITY_COLOR[rule.severity]}`}>
                                {rule.severity}
                              </span>
                            )}
                            <Badge variant={rule.status === 'active' ? 'verdant' : 'charcoal'} size="sm">
                              {rule.status.replace('_', ' ')}
                            </Badge>
                          </div>
                        </div>
                        <p className="text-xs text-ink-300 leading-relaxed">{rule.instruction}</p>
                        {(rule.examples_positive || rule.examples_negative) && (
                          <div className="pt-2 border-t border-ink-800/80 space-y-1 text-[11px] font-mono">
                            {rule.examples_positive && (
                              <div className="text-emerald-400/90 truncate" title={rule.examples_positive}>
                                ✓ {rule.examples_positive}
                              </div>
                            )}
                            {rule.examples_negative && (
                              <div className="text-scarlet-400/90 truncate" title={rule.examples_negative}>
                                ✗ {rule.examples_negative}
                              </div>
                            )}
                          </div>
                        )}
                        {rule.last_verified && (
                          <div className="text-[10px] text-ink-400 flex items-center gap-1">
                            <Clock className="w-2.5 h-2.5" />
                            <span>Last verified: {new Date(rule.last_verified).toLocaleDateString()}</span>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })
      )}
    </div>
  );
};