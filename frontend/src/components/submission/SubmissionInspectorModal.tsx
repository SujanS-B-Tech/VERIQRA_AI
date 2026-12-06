import React, { useState } from 'react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import type { ContentSubmissionDetail } from '../../types/submission';
import { SubmissionStatusBadge } from './SubmissionBadges';
import {
  FileText,
  File,
  Hash,
  Copy,
  Check,
  AlertCircle,
  RefreshCw,
  Download,
} from 'lucide-react';

interface SubmissionInspectorModalProps {
  isOpen: boolean;
  onClose: () => void;
  detail: ContentSubmissionDetail | null;
  isLoading: boolean;
  isRetrying: boolean;
  onRetry: (submissionId: string) => void;
  onDownload: (submissionId: string, filename: string) => void;
}

export const SubmissionInspectorModal: React.FC<SubmissionInspectorModalProps> = ({
  isOpen,
  onClose,
  detail,
  isLoading,
  isRetrying,
  onRetry,
  onDownload,
}) => {
  const [inspectTab, setInspectTab] = useState<'segments' | 'raw' | 'telemetry'>('segments');
  const [copiedHash, setCopiedHash] = useState(false);

  const handleCopyHash = (hash: string) => {
    navigator.clipboard.writeText(hash);
    setCopiedHash(true);
    setTimeout(() => setCopiedHash(false), 2000);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={detail?.title || 'Document Inspection'}
      subtitle={
        detail
          ? `Channel: ${detail.channel.replace(/_/g, ' ')} • Submitter: ${detail.submitted_by_name || 'System Admin'}`
          : undefined
      }
      maxWidth="4xl"
      footer={
        <div className="flex items-center justify-between w-full gap-3">
          <div className="text-[11px] text-charcoal-400">
            Created: {detail ? new Date(detail.created_at).toLocaleString() : ''}
          </div>
          <div className="flex items-center gap-2">
            {detail?.original_filename && (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => onDownload(detail.id, detail.original_filename || 'document')}
                leftIcon={<Download className="w-3.5 h-3.5" />}
              >
                Download Source
              </Button>
            )}
            <Button type="button" variant="outline" size="sm" onClick={onClose}>
              Close
            </Button>
          </div>
        </div>
      }
    >
      <div className="space-y-4">
        {detail && (
          <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-charcoal-950/70 border border-charcoal-800 text-xs">
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <SubmissionStatusBadge status={detail.status} hasError={detail.has_error} />
              {detail.sha256_hash && (
                <>
                  <span className="text-charcoal-400 font-medium">SHA-256:</span>
                  <code className="bg-charcoal-900 px-2 py-0.5 rounded text-copper-300 font-mono text-[11px] border border-charcoal-700 truncate max-w-[260px] sm:max-w-none">
                    {detail.sha256_hash}
                  </code>
                  <button
                    type="button"
                    onClick={() => handleCopyHash(detail.sha256_hash || '')}
                    className="p-1 text-charcoal-400 hover:text-copper-300 transition-colors"
                    title="Copy full SHA-256 hash"
                    aria-label="Copy full SHA-256 hash"
                  >
                    {copiedHash ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </>
              )}
            </div>

            <div className="flex items-center gap-4 text-charcoal-400 text-[11px]">
              <span>Words: <strong className="text-ivory-200">{detail.word_count}</strong></span>
              <span>Chars: <strong className="text-ivory-200">{detail.char_count}</strong></span>
              <span>Pages: <strong className="text-ivory-200">{detail.page_count}</strong></span>
              {detail.processing_duration_ms !== null && detail.processing_duration_ms !== undefined && (
                <span>Extraction: <strong className="text-emerald-400">{detail.processing_duration_ms}ms</strong></span>
              )}
            </div>
          </div>
        )}

        {detail?.extraction_error && (
          <div role="alert" className="p-3.5 rounded-xl bg-rose-950/60 border border-rose-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-rose-200 text-xs">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
              <div>
                <strong>Extraction Diagnostic:</strong> {detail.extraction_error}
              </div>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onRetry(detail.id)}
              disabled={isRetrying}
              className="flex items-center gap-1.5 shrink-0 bg-rose-900/40 border-rose-700 text-rose-200"
            >
              <RefreshCw className={`w-3 h-3 ${isRetrying ? 'animate-spin' : ''}`} /> Retry Extraction
            </Button>
          </div>
        )}

        <div className="flex border-b border-charcoal-800 gap-6" role="tablist" aria-label="Inspection views">
          <button
            type="button"
            role="tab"
            aria-selected={inspectTab === 'segments'}
            onClick={() => setInspectTab('segments')}
            className={`pb-2.5 text-xs font-semibold flex items-center gap-1.5 border-b-2 transition-colors ${
              inspectTab === 'segments'
                ? 'border-forest-500 text-forest-300'
                : 'border-transparent text-charcoal-400 hover:text-ivory-300'
            }`}
          >
            <FileText className="w-3.5 h-3.5" /> Segmented Structure ({detail?.segments.length || 0})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={inspectTab === 'raw'}
            onClick={() => setInspectTab('raw')}
            className={`pb-2.5 text-xs font-semibold flex items-center gap-1.5 border-b-2 transition-colors ${
              inspectTab === 'raw'
                ? 'border-forest-500 text-forest-300'
                : 'border-transparent text-charcoal-400 hover:text-ivory-300'
            }`}
          >
            <File className="w-3.5 h-3.5" /> Contiguous Raw Text
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={inspectTab === 'telemetry'}
            onClick={() => setInspectTab('telemetry')}
            className={`pb-2.5 text-xs font-semibold flex items-center gap-1.5 border-b-2 transition-colors ${
              inspectTab === 'telemetry'
                ? 'border-forest-500 text-forest-300'
                : 'border-transparent text-charcoal-400 hover:text-ivory-300'
            }`}
          >
            <Hash className="w-3.5 h-3.5" /> Metadata Telemetry
          </button>
        </div>

        {isLoading ? (
          <div className="py-12 text-center text-charcoal-400">
            <RefreshCw className="w-6 h-6 animate-spin mx-auto text-forest-400 mb-2" />
            <p className="text-xs">Loading detailed content blocks...</p>
          </div>
        ) : inspectTab === 'segments' ? (
          <div className="space-y-3">
            <div className="p-3 rounded-lg bg-charcoal-850/60 border border-charcoal-800 text-[11px] text-charcoal-300 leading-relaxed">
              <strong className="text-ivory-200">Sentence &amp; Block Segmentation:</strong> The
              document parsing engine broke down this submission into discrete semantic
              units ready for <em>Module 5: ClaimGuard AI</em> verification.
            </div>

            {detail?.segments && detail.segments.length > 0 ? (
              detail.segments.map((seg) => (
                <div
                  key={seg.id}
                  className="p-4 rounded-xl bg-charcoal-850/80 border border-charcoal-750 space-y-2 hover:border-charcoal-600 transition-colors"
                >
                  <div className="flex items-center justify-between text-[11px]">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-charcoal-400">#{seg.segment_index + 1}</span>
                      {seg.page_number && (
                        <span className="px-1.5 py-0.5 rounded bg-charcoal-750 text-charcoal-300 font-medium">
                          Page {seg.page_number}
                        </span>
                      )}
                      <span
                        className={`px-2 py-0.5 rounded font-semibold uppercase text-[10px] tracking-wider ${
                          seg.segment_type === 'heading'
                            ? 'bg-forest-950 text-forest-300 border border-forest-800'
                            : seg.segment_type === 'disclaimer'
                              ? 'bg-amber-950 text-amber-300 border border-amber-800'
                              : seg.segment_type === 'table_row'
                                ? 'bg-blue-950 text-blue-300 border border-blue-800'
                                : 'bg-charcoal-800 text-charcoal-300 border border-charcoal-700'
                        }`}
                      >
                        {seg.segment_type.replace(/_/g, ' ')}
                      </span>
                    </div>

                    <div className="text-charcoal-500 font-mono">
                      {seg.word_count} words &bull; {seg.char_count} chars
                    </div>
                  </div>

                  <p className="text-xs text-ivory-100 leading-relaxed font-sans whitespace-pre-wrap">
                    {seg.segment_text}
                  </p>
                </div>
              ))
            ) : (
              <p className="text-xs text-charcoal-400 italic py-6 text-center">
                No discrete segments extracted for this document.
              </p>
            )}
          </div>
        ) : inspectTab === 'raw' ? (
          <pre className="p-4 rounded-xl bg-charcoal-950 border border-charcoal-800 text-xs text-ivory-200 font-mono whitespace-pre-wrap leading-relaxed max-h-[450px] overflow-y-auto">
            {detail?.raw_text || 'No raw text extracted.'}
          </pre>
        ) : (
          <pre className="p-4 rounded-xl bg-charcoal-950 border border-charcoal-800 text-xs text-copper-300 font-mono whitespace-pre-wrap leading-relaxed overflow-x-auto">
            {JSON.stringify(
              {
                submission_id: detail?.id,
                workspace_id: detail?.workspace_id,
                original_filename: detail?.original_filename,
                mime_type: detail?.mime_type,
                file_size_bytes: detail?.file_size_bytes,
                sha256_hash: detail?.sha256_hash,
                processing_duration_ms: detail?.processing_duration_ms,
                processed_at: detail?.processed_at,
                extraction_metadata: detail?.extraction_metadata,
                extraction_error: detail?.extraction_error,
              },
              null,
              2
            )}
          </pre>
        )}
      </div>
    </Modal>
  );
};
