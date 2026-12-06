import React from 'react';
import { Card, CardContent } from '../ui/Card';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import type { TerminologyRule } from '../../types/api';
import { Plus, Trash2 } from 'lucide-react';

interface WorkspaceTermsTabProps {
  terms: TerminologyRule[];
  canManage: boolean;
  onAddTermClick: () => void;
  onDeleteTerm: (term: TerminologyRule) => void;
}

export const WorkspaceTermsTab: React.FC<WorkspaceTermsTabProps> = ({
  terms,
  canManage,
  onAddTermClick,
  onDeleteTerm,
}) => {
  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-ivory-50">Brand Terminology &amp; Prohibited Lexicon</h2>
          <p className="text-xs text-charcoal-400">
            Deterministic dictionary of required trademarks, preferred spellings, and prohibited marketing jargon.
          </p>
        </div>
        {canManage && (
          <Button
            variant="copper"
            size="sm"
            onClick={onAddTermClick}
            leftIcon={<Plus className="w-4 h-4" />}
          >
            Add Term Rule
          </Button>
        )}
      </div>

      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-charcoal-950/60 text-charcoal-400 border-b border-charcoal-800 uppercase tracking-wider text-[10px]">
                <tr>
                  <th className="px-6 py-3 font-semibold">Term / Expression</th>
                  <th className="px-6 py-3 font-semibold">Classification</th>
                  <th className="px-6 py-3 font-semibold">Preferred Alternative</th>
                  <th className="px-6 py-3 font-semibold">Severity</th>
                  <th className="px-6 py-3 font-semibold">Context Notes</th>
                  {canManage && <th className="px-6 py-3 font-semibold text-right">Action</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-charcoal-800 text-ivory-200">
                {terms.length === 0 ? (
                  <tr>
                    <td colSpan={canManage ? 6 : 5} className="px-6 py-8 text-center text-charcoal-500">
                      No terminology rules configured for this workspace.
                    </td>
                  </tr>
                ) : (
                  terms.map((t) => (
                    <tr key={t.id} className="hover:bg-charcoal-850/40">
                      <td className="px-6 py-3 font-mono font-semibold text-ivory-100">{t.term}</td>
                      <td className="px-6 py-3">
                        <Badge
                          variant={
                            t.term_type === 'prohibited_word'
                              ? 'danger'
                              : t.term_type === 'approved_term'
                                ? 'forest'
                                : 'copper'
                          }
                          size="sm"
                        >
                          {t.term_type.replace('_', ' ')}
                        </Badge>
                      </td>
                      <td className="px-6 py-3 text-emerald-400 font-mono text-[11px]">
                        {t.preferred_alternative || '—'}
                      </td>
                      <td className="px-6 py-3 uppercase text-[10px] font-bold text-charcoal-400">
                        {t.severity}
                      </td>
                      <td className="px-6 py-3 text-charcoal-300 text-[11px] max-w-xs truncate" title={t.context_notes || undefined}>
                        {t.context_notes || '—'}
                      </td>
                      {canManage && (
                        <td className="px-6 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => onDeleteTerm(t)}
                            aria-label={`Delete terminology rule ${t.term}`}
                            className="text-charcoal-500 hover:text-rose-400 p-1 rounded hover:bg-charcoal-800"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
