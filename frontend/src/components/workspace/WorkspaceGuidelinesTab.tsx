import React from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '../ui/Card';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import type { BrandGuideline, RuleSeverity } from '../../types/api';
import { Plus, Sparkles } from 'lucide-react';

interface WorkspaceGuidelinesTabProps {
  guidelines: BrandGuideline[];
  canManage: boolean;
  onAddRuleClick: () => void;
}

const SEVERITY_COLOR: Record<RuleSeverity, string> = {
  critical: 'bg-rose-950/80 text-rose-300 border-rose-800',
  high: 'bg-amber-950/80 text-amber-300 border-amber-800',
  medium: 'bg-copper-950/80 text-copper-300 border-copper-800',
  low: 'bg-charcoal-800 text-charcoal-300 border-charcoal-700',
  advisory: 'bg-sky-950/80 text-sky-300 border-sky-800',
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
          <p className="text-xs text-charcoal-400">
            Categorized rules that ClaimGuard evaluates for style, voice, and compliance.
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
          <CardContent className="py-8 text-center text-charcoal-500 text-xs">
            No brand guidelines configured for this workspace yet.
          </CardContent>
        </Card>
      ) : (
        guidelines.map((g) => (
          <Card key={g.id}>
            <CardHeader>
              <div className="flex items-center gap-2.5 min-w-0">
                <Badge variant="forest">v{g.version}</Badge>
                <CardTitle className="truncate">{g.name}</CardTitle>
              </div>
              <span className="text-[11px] font-mono text-charcoal-400 shrink-0">
                Effective from {new Date(g.effective_from).toLocaleDateString()}
              </span>
            </CardHeader>
            <CardContent className="space-y-3">
              {g.rules.length === 0 ? (
                <p className="text-xs text-charcoal-500 py-4 text-center">No rules added to this guideline yet.</p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {g.rules.map((rule) => (
                    <div
                      key={rule.id}
                      className="p-4 rounded-xl bg-charcoal-950/60 border border-charcoal-800 space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-ivory-100 flex items-center gap-1.5 min-w-0">
                          <Sparkles className="w-3.5 h-3.5 text-forest-400 shrink-0" />
                          <span className="truncate">{rule.title}</span>
                        </span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className={`text-[10px] uppercase font-bold px-2 py-0.5 rounded border ${SEVERITY_COLOR[rule.severity]}`}>
                            {rule.severity}
                          </span>
                          <Badge variant="charcoal" size="sm">
                            {rule.rule_type}
                          </Badge>
                        </div>
                      </div>
                      <p className="text-xs text-charcoal-300 leading-relaxed">{rule.instruction}</p>
                      {(rule.examples_positive || rule.examples_negative) && (
                        <div className="pt-2 border-t border-charcoal-800/80 space-y-1 text-[11px] font-mono">
                          {rule.examples_positive && (
                            <p className="text-emerald-400/90 truncate" title={rule.examples_positive}>
                              {rule.examples_positive}
                            </p>
                          )}
                          {rule.examples_negative && (
                            <p className="text-rose-400/90 truncate" title={rule.examples_negative}>
                              {rule.examples_negative}
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        ))
      )}
    </div>
  );
};
