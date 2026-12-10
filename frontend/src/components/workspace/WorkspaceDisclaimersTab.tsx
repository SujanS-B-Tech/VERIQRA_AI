import React from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '../ui/Card';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import type { Disclaimer } from '../../types/api';
import { Plus, Trash2, FileText, ShieldCheck } from 'lucide-react';

const DISCLAIMER_TYPE_LABELS: Record<string, string> = {
  mandatory_legal: 'Mandatory Legal',
  promotional_footnote: 'Promotional Footnote',
  channel_specific: 'Channel Specific',
  regulatory: 'Regulatory',
  risk_statement: 'Risk Statement',
};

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
          <h2 className="text-base font-semibold text-ivory-50 flex items-center gap-2">
            <FileText className="w-4 h-4 text-verdant-400" />
            <span>Mandatory &amp; Channel-Specific Disclaimers</span>
          </h2>
          <p className="text-xs text-ink-300">
            Required legal notices and promotional footnotes enforced during content approval and ClaimGuard verification.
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
          <CardContent className="py-12 text-center space-y-3">
            <ShieldCheck className="w-10 h-10 text-ink-400 mx-auto" />
            <h3 className="text-base font-semibold text-ivory-100">No Disclaimers Registered</h3>
            <p className="text-xs text-ink-300 max-w-md mx-auto">
              Add mandatory legal disclaimers and channel-specific footnotes to ensure regulatory compliance during verification.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {disclaimers.map((d) => (
            <Card key={d.id} variant="elevated">
              <CardHeader className="flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2 min-w-0">
                  <Badge variant="amber" size="sm">
                    {DISCLAIMER_TYPE_LABELS[d.disclaimer_type] || d.disclaimer_type.replace(/_/g, ' ')}
                  </Badge>
                  <CardTitle className="text-sm truncate">{d.title}</CardTitle>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-[10px] font-mono text-ink-300">v{d.version}</span>
                  {canManage && (
                    <button
                      type="button"
                      onClick={() => onDeleteDisclaimer(d)}
                      aria-label={`Delete disclaimer ${d.title}`}
                      className="text-ink-300 hover:text-scarlet-400 p-1 rounded hover:bg-ink-800"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </CardHeader>
              <CardContent className="space-y-3 pt-0">
                <p className="text-xs text-ink-300 italic bg-ink-950 p-3 rounded-lg border border-ink-800 leading-relaxed">
                  &ldquo;{d.statement}&rdquo;
                </p>
                {d.target_channels && d.target_channels.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {d.target_channels.map((ch, idx) => (
                      <Badge key={idx} variant="charcoal" size="sm">
                        {ch}
                      </Badge>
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

interface WorkspaceDisclaimersTabProps {
  disclaimers: Disclaimer[];
  canManage: boolean;
  onAddDisclaimerClick: () => void;
  onDeleteDisclaimer: (disclaimer: Disclaimer) => void;
}