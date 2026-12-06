import React, { useState } from 'react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { api, ApiError } from '../../services/api';
import type { ContentChannel, ContentSubmissionDetail, CreateTextSubmissionPayload } from '../../types/submission';
import { CHANNEL_OPTIONS, ALLOWED_SUBMISSION_EXTENSIONS } from './SubmissionConstants';
import { UploadCloud, FileText, AlertCircle, X, CheckCircle2, RefreshCw } from 'lucide-react';

interface SubmissionComposerModalProps {
  isOpen: boolean;
  onClose: () => void;
  workspaceId: string;
  workspaceName: string;
  onSubmitted: (detail: ContentSubmissionDetail) => void;
}

export const SubmissionComposerModal: React.FC<SubmissionComposerModalProps> = ({
  isOpen,
  onClose,
  workspaceId,
  workspaceName,
  onSubmitted,
}) => {
  const [composerMode, setComposerMode] = useState<'upload' | 'text'>('upload');
  const [title, setTitle] = useState('');
  const [channel, setChannel] = useState<ContentChannel>('website');
  const [campaign, setCampaign] = useState('');
  const [rawText, setRawText] = useState('');
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [composerError, setComposerError] = useState<string | null>(null);

  const validateAndSetFile = (file: File) => {
    const ext = '.' + (file.name.split('.').pop()?.toLowerCase() || '');
    if (!ALLOWED_SUBMISSION_EXTENSIONS.includes(ext)) {
      setComposerError(
        `Unsupported format (${ext}). Supported formats: PDF, DOCX, TXT, MD, PNG, JPG, WEBP.`
      );
      return;
    }
    if (file.size > 20 * 1024 * 1024) {
      setComposerError('File size exceeds the 20MB maximum limit.');
      return;
    }
    setComposerError(null);
    setUploadedFile(file);
    if (!title) {
      setTitle(file.name.replace(/\.[^/.]+$/, ''));
    }
  };

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      validateAndSetFile(e.dataTransfer.files[0]);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!workspaceId) return;
    setComposerError(null);

    if (!title.trim()) {
      setComposerError('Please provide a title for this submission.');
      return;
    }

    setIsSubmitting(true);
    try {
      if (composerMode === 'text') {
        if (!rawText.trim()) {
          setComposerError('Please paste or enter content to submit.');
          setIsSubmitting(false);
          return;
        }
        const payload: CreateTextSubmissionPayload = {
          title: title.trim(),
          channel,
          campaign_name: campaign.trim() || undefined,
          raw_text: rawText.trim(),
        };
        const result = await api.createDirectTextSubmission(workspaceId, payload);
        onSubmitted(result);
      } else {
        if (!uploadedFile) {
          setComposerError('Please select or drag-and-drop a document or image file.');
          setIsSubmitting(false);
          return;
        }
        const formData = new FormData();
        formData.append('file', uploadedFile);
        formData.append('title', title.trim());
        formData.append('channel', channel);
        if (campaign.trim()) {
          formData.append('campaign_name', campaign.trim());
        }
        const result = await api.uploadSubmissionDocument(workspaceId, formData);
        onSubmitted(result);
      }
    } catch (err: unknown) {
      const apiErr = err as ApiError;
      setComposerError(apiErr.message || 'Submission failed. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Ingest Content for Governance"
      subtitle={`Workspace: ${workspaceName}`}
      maxWidth="2xl"
      icon={
        <div className="w-9 h-9 rounded-lg bg-forest-900/80 border border-forest-700 flex items-center justify-center">
          <UploadCloud className="w-5 h-5 text-forest-300" />
        </div>
      }
      footer={
        <>
          <Button type="button" variant="outline" size="md" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="submission-composer-form"
            variant="primary"
            size="md"
            disabled={isSubmitting}
            className="flex items-center gap-2"
          >
            {isSubmitting ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" /> Ingesting &amp; Segmenting...
              </>
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4" /> Ingest &amp; Process Document
              </>
            )}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="flex border-b border-charcoal-800 gap-6" role="tablist" aria-label="Submission mode">
          <button
            type="button"
            role="tab"
            aria-selected={composerMode === 'upload'}
            onClick={() => setComposerMode('upload')}
            className={`pb-3 text-xs font-semibold flex items-center gap-2 border-b-2 transition-colors ${
              composerMode === 'upload'
                ? 'border-forest-500 text-forest-300'
                : 'border-transparent text-charcoal-400 hover:text-ivory-300'
            }`}
          >
            <UploadCloud className="w-4 h-4" /> Upload Document or Creative
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={composerMode === 'text'}
            onClick={() => setComposerMode('text')}
            className={`pb-3 text-xs font-semibold flex items-center gap-2 border-b-2 transition-colors ${
              composerMode === 'text'
                ? 'border-forest-500 text-forest-300'
                : 'border-transparent text-charcoal-400 hover:text-ivory-300'
            }`}
          >
            <FileText className="w-4 h-4" /> Direct Copy Composer
          </button>
        </div>

        <form id="submission-composer-form" onSubmit={handleSubmit} className="space-y-4">
          {composerError && (
            <div role="alert" className="p-3 rounded-lg bg-rose-950/50 border border-rose-800/80 flex items-center gap-2 text-rose-200 text-xs">
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
              <span>{composerError}</span>
            </div>
          )}

          {composerMode === 'upload' ? (
            <div>
              <span className="block text-xs font-semibold text-charcoal-300 mb-1.5">
                Source File (PDF, Word DOCX, TXT, or Image)
              </span>
              <div
                onDragEnter={handleDrag}
                onDragLeave={handleDrag}
                onDragOver={handleDrag}
                onDrop={handleDrop}
                className={`relative border-2 border-dashed rounded-xl p-6 text-center transition-all ${
                  dragActive
                    ? 'border-forest-500 bg-forest-950/20'
                    : uploadedFile
                      ? 'border-forest-700/80 bg-charcoal-850'
                      : 'border-charcoal-700 hover:border-charcoal-600 bg-charcoal-850/50'
                }`}
              >
                <input
                  type="file"
                  id="submission-file-upload"
                  onChange={(e) => e.target.files?.[0] && validateAndSetFile(e.target.files[0])}
                  accept=".pdf,.docx,.doc,.txt,.md,.png,.jpg,.jpeg,.webp"
                  className="hidden"
                />

                {uploadedFile ? (
                  <div className="flex items-center justify-between p-2 rounded-lg bg-charcoal-800 border border-charcoal-700">
                    <div className="flex items-center gap-3">
                      <FileText className="w-6 h-6 text-forest-400" />
                      <div className="text-left">
                        <p className="text-xs font-bold text-ivory-100">{uploadedFile.name}</p>
                        <p className="text-[11px] text-charcoal-400">
                          {(uploadedFile.size / 1024).toFixed(1)} KB &bull; {uploadedFile.type || 'Document'}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setUploadedFile(null)}
                      aria-label="Clear selected file"
                      className="p-1 text-charcoal-400 hover:text-rose-400"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <label htmlFor="submission-file-upload" className="cursor-pointer block">
                    <UploadCloud className="w-10 h-10 text-charcoal-500 mx-auto mb-2" />
                    <p className="text-xs font-semibold text-ivory-200">
                      Click to select a document or drag and drop here
                    </p>
                    <p className="text-[11px] text-charcoal-400 mt-1">
                      Supported formats: PDF, DOCX, TXT, MD, PNG, JPG, WEBP (Max 20MB)
                    </p>
                  </label>
                )}
              </div>
            </div>
          ) : (
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="submission-raw-text" className="text-xs font-semibold text-charcoal-300">
                  Direct Content Text
                </label>
                <span className="text-[11px] text-charcoal-400">
                  {rawText.length} characters &bull; {rawText.trim() ? rawText.trim().split(/\s+/).length : 0} words
                </span>
              </div>
              <textarea
                id="submission-raw-text"
                rows={7}
                required
                value={rawText}
                onChange={(e) => setRawText(e.target.value)}
                placeholder="Paste or write your campaign text, marketing copy, press release, or packaging disclaimers here..."
                className="w-full bg-charcoal-850 border border-charcoal-700 rounded-lg p-3 text-xs text-ivory-100 placeholder-charcoal-500 focus:outline-none focus:border-forest-600 font-mono"
              />
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label htmlFor="submission-title" className="block text-xs font-semibold text-charcoal-300 mb-1">
                Submission Title *
              </label>
              <input
                id="submission-title"
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Q3 Clinical Trial Press Release"
                className="w-full bg-charcoal-850 border border-charcoal-700 rounded-lg px-3 py-2 text-xs text-ivory-100 placeholder-charcoal-500 focus:outline-none focus:border-forest-600"
              />
            </div>

            <div>
              <label htmlFor="submission-campaign" className="block text-xs font-semibold text-charcoal-300 mb-1">
                Campaign / Initiative (Optional)
              </label>
              <input
                id="submission-campaign"
                type="text"
                value={campaign}
                onChange={(e) => setCampaign(e.target.value)}
                placeholder="e.g. ACU-402 Global Launch"
                className="w-full bg-charcoal-850 border border-charcoal-700 rounded-lg px-3 py-2 text-xs text-ivory-100 placeholder-charcoal-500 focus:outline-none focus:border-forest-600"
              />
            </div>
          </div>

          <div>
            <label htmlFor="submission-channel" className="block text-xs font-semibold text-charcoal-300 mb-1">
              Distribution / Publication Channel *
            </label>
            <select
              id="submission-channel"
              value={channel}
              onChange={(e) => setChannel(e.target.value as ContentChannel)}
              className="w-full bg-charcoal-850 border border-charcoal-700 rounded-lg px-3 py-2 text-xs text-ivory-100 focus:outline-none focus:border-forest-600 cursor-pointer"
            >
              {CHANNEL_OPTIONS.map((c) => (
                <option key={c.value} value={c.value} className="bg-charcoal-900">
                  {c.label}
                </option>
              ))}
            </select>
          </div>
        </form>
      </div>
    </Modal>
  );
};
