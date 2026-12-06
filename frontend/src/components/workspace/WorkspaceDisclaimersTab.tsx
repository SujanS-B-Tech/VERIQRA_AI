import React from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '../ui/Card';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import type { Disclaimer } from '../../types/api';
import { Plus, Trash2 } from 'lucide-react';

interface WorkspaceDisclaimersTabProps {
  disclaimers: Disclaimer[];
  canManage: boolean;
  onAddDisclaimerClick: () => void;
  onDeleteDisclaimer: (disclaimer: Disclaimer) => void;
}

export const WorkspaceDisclaimersTab: React.FC<WorkspaceDisclaimersTabProps> = ({
  disclaimers,
  canManage,
  onAddDisclaimerClick,
  onDeleteDisclaimer,
}) => {
  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-ivory-50">Mandatory &amp; Channel-Specific Disclaimers</h2>
          <p className="text-xs text-charcoal-400">
            Required legal notices and promotional footnotes enforced during content approval.
          </p>
        </div>
        {canManage && (
          <Button
            variant="copper"
            size="sm"
            onClick={onAddDisclaimerClick}
            leftIcon={<Plus className="w-4 h-4" />}
          >
            Add Disclaimer
          </Button>
        )}
      </div>

      {disclaimers.length === 0 ? (
        <Card>
          <CardContent className="py-8 text-center text-charcoal-500 text-xs">
            No disclaimers registered for this workspace.
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {disclaimers.map((d) => (
            <Card key={d.id}>
              <CardHeader>
                <div className="flex items-center gap-2 min-w-0">
                  <Badge variant="copper" size="sm">{d.disclaimer_type}</Badge>
                  <CardTitle className="text-sm truncate">{d.title}</CardTitle>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-[10px] font-mono text-charcoal-400">v{d.version}</span>
                  {canManage && (
                    <button
                      type="button"
                      onClick={() => onDeleteDisclaimer(d)}
                      aria-label={`Delete disclaimer ${d.title}`}
                      className="text-charcoal-500 hover:text-rose-400 p-1 rounded hover:bg-charcoal-800"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="text-xs text-charcoal-300 italic bg-charcoal-950 p-3 rounded-lg border border-charcoal-800 leading-relaxed">
                  &ldquo;{d.statement}&rdquo;
                </p>
                {d.target_channels && d.target_channels.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {d.target_channels.map((ch, idx) => (
                      <span key={idx} className="text-[10px] bg-charcoal-800 text-charcoal-300 px-2 py-0.5 rounded font-mono">
                        {ch}
                      </span>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};
