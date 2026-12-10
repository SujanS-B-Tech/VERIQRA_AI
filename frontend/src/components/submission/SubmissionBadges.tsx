import React from 'react';
import type { SubmissionStatus, SubmissionType } from '../../types/submission';
import {
  FileText,
  FileSpreadsheet,
  File,
  Image as ImageIcon,
  CheckCircle2,
  RefreshCw,
  AlertTriangle,
  Clock,
} from 'lucide-react';

export const SubmissionFormatBadge: React.FC<{ type: SubmissionType }> = ({ type }) => {
  switch (type) {
    case 'pdf':
      return (
        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[11px] font-semibold bg-scarlet-950/40 text-scarlet-300 border border-scarlet-800/40">
          <FileText className="w-3 h-3" /> PDF
        </span>
      );
    case 'docx':
      return (
        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[11px] font-semibold bg-cerulean-950/40 text-cerulean-300 border border-cerulean-800/40">
          <FileSpreadsheet className="w-3 h-3" /> DOCX
        </span>
      );
    case 'txt':
      return (
        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[11px] font-semibold bg-ink-700 text-ink-200 border border-ink-600">
          <File className="w-3 h-3" /> TXT
        </span>
      );
    case 'image':
      return (
        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[11px] font-semibold bg-amber-950/40 text-amber-300 border border-amber-800/40">
          <ImageIcon className="w-3 h-3" /> Image
        </span>
      );
    case 'direct_text':
    default:
      return (
        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[11px] font-semibold bg-verdant-950/40 text-verdant-300 border border-verdant-800/40">
          <FileText className="w-3 h-3" /> Text
        </span>
      );
  }
};

export const SubmissionStatusBadge: React.FC<{ status: SubmissionStatus; hasError: boolean }> = ({
  status,
  hasError,
}) => {
  if (status === 'completed' && !hasError) {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-950/60 text-emerald-300 border border-emerald-800/50">
        <CheckCircle2 className="w-3 h-3 text-emerald-400" /> Extracted &amp; Ready
      </span>
    );
  }
  if (status === 'processing') {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-amber-950/60 text-amber-300 border border-amber-800/50 animate-pulse">
        <RefreshCw className="w-3 h-3 animate-spin text-amber-400" /> Processing...
      </span>
    );
  }
  if (status === 'failed' || hasError) {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-scarlet-950/60 text-scarlet-300 border border-scarlet-800/50">
        <AlertTriangle className="w-3 h-3 text-scarlet-400" /> Extraction Failed
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-ink-800 text-ink-300 border border-ink-700">
      <Clock className="w-3 h-3" /> Ingestion Queued
    </span>
  );
};