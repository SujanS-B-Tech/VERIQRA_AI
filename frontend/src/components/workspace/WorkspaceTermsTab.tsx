import React from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '../ui/Card';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import type { TerminologyRule } from '../../types/api';
import { Plus, Trash2, AlertCircle, Check, AlertOctagon } from 'lucide-react';

interface WorkspaceTermsTabProps {
  terms: TerminologyRule[];
  canManage: boolean;
  onAddTermClick: () => void;
  onDeleteTerm: (term: TerminologyRule) => void;
}

const TERM_TYPE_LABELS: Record<string, string> = {
  prohibited_word: 'Prohibited Word',
  approved_term: 'Approved Term',
  preferred_spelling: 'Preferred Spelling',
  required_trademark: 'Required Trademark',
};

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
          <h2 className="text-base font-semibold text-ivory-50 flex items-center gap-2">
            <AlertOctagon className="w-4 h-4 text-amber-400" />
            <span>Brand Terminology &amp; Lexicon</span>
          </h2>
          <p className="text-xs text-ink-300">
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
        <CardHeader>
          <CardTitle className="text-sm">
            <Check className="w-4 h-4 text-verdant-400" />
            <span>Terminology Rules Table ({terms.length})</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-ink-950/60 text-ink-300 border-b border-ink-800 uppercase tracking-wider text-[10px]">
                <tr>
                  <th className="px-6 py-3 font-semibold">Term / Expression</th>
                  <th className="px-6 py-3 font-semibold">Classification</th>
                  <th className="px-6 py-3 font-semibold">Preferred Alternative</th>
                  <th className="px-6 py-3 font-semibold">Severity</th>
                  <th className="px-6 py-3 font-semibold">Context Notes</th>
                  {canManage && <th className="px-6 py-3 font-semibold text-right">Action</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-800 text-ivory-200">
                {terms.length === 0 ? (
                  <tr>
                    <td colSpan={canManage ? 6 : 5} className="px-6 py-8 text-center text-ink-400">
                      <AlertCircle className="w-6 h-6 mx-auto mb-2 text-ink-500" />
                      <p>No terminology rules configured for this workspace.</p>
                      <p className="text-[11px] mt-1">Add terms to enable ClaimGuard to flag prohibited language or suggest approved alternatives.</p>
                    </td>
                  </tr>
                ) : (
                  terms.map((t) => {
                    const isProhibited = t.term_type === 'prohibited_word';
                    return (
                      <tr key={t.id} className="hover:bg-ink-850/40 transition-colors">
                        <td className="px-6 py-3 font-mono font-semibold text-ivory-100">
                          <span className="text-ink-300">"{t.term}"</span>
                        </td>
                        <td className="px-6 py-3">
                          <Badge
                            variant={
                              isProhibited
                                ? 'scarlet'
                                : t.term_type === 'approved_term'
                                  ? 'verdant'
                                  : 'amber'
                            }
                            size="sm"
                          >
                            {TERM_TYPE_LABELS[t.term_type] || t.term_type.replace(/_/g, ' ')}
                          </Badge>
                        </td>
                        <td className="px-6 py-3 text-emerald-400 font-mono text-[11px]">
                          {t.preferred_alternative ? `"${t.preferred_alternative}"` : '—'}
                        </td>
                        <td className="px-6 py-3 uppercase text-[10px] font-bold">
                          <span className={
                            t.severity === 'critical' ? 'text-scarlet-400' :
                            t.severity === 'high' ? 'text-ink-300' :
                            t.severity === 'medium' ? 'text-amber-400' :
                            'text-charcoal-400'
                          }>
                            {t.severity}
                          </span>
                        </td>
                        <td className="px-6 py-3 text-ink-300 text-[11px] max-w-xs truncate" title={t.context_notes || undefined}>
                          {t.context_notes || '—'}
                        </td>
                        {canManage && (
                          <td className="px-6 py-3 text-right">
                            <button
                              type="button"
                              onClick={() => onDeleteTerm(t)}
                              aria-label={`Delete terminology rule ${t.term}`}
                              className="text-ink-300 hover:text-scarlet-400 p-1 rounded hover:bg-ink-800"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        )}
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};