import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { api, ApiError } from '../services/api';
import type { Workspace } from '../types/api';
import type {
  ContentSubmissionListItem,
  ContentSubmissionDetail,
} from '../types/submission';
import { CHANNEL_OPTIONS } from '../components/submission/SubmissionConstants';
import { SubmissionFormatBadge, SubmissionStatusBadge } from '../components/submission/SubmissionBadges';
import { SubmissionComposerModal } from '../components/submission/SubmissionComposerModal';
import { SubmissionInspectorModal } from '../components/submission/SubmissionInspectorModal';
import {
  UploadCloud,
  FileText,
  RefreshCw,
  Trash2,
  Download,
  Search,
  Filter,
  Eye,
  Plus,
  Hash,
  Building2,
} from 'lucide-react';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { ConfirmModal } from '../components/ui/ConfirmModal';
import { AlertBanner } from '../components/ui/AlertBanner';

export const ContentSubmissionPage: React.FC = () => {
  // Workspaces state
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [selectedWorkspaceId, setSelectedWorkspaceId] = useState<string>('');
  const [isWorkspacesLoading, setIsWorkspacesLoading] = useState<boolean>(true);

  // Submissions state
  const [submissions, setSubmissions] = useState<ContentSubmissionListItem[]>([]);
  const [isSubmissionsLoading, setIsSubmissionsLoading] = useState<boolean>(false);
  const [submissionError, setSubmissionError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ variant: 'error' | 'success'; message: string } | null>(null);

  // Filtering & debounced search
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [debouncedQuery, setDebouncedQuery] = useState<string>('');
  const [selectedChannel, setSelectedChannel] = useState<string>('all');
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  const [selectedType, setSelectedType] = useState<string>('all');

  // Modals & inspector state
  const [isComposerOpen, setIsComposerOpen] = useState<boolean>(false);
  const [inspectingId, setInspectingId] = useState<string | null>(null);
  const [inspectDetail, setInspectDetail] = useState<ContentSubmissionDetail | null>(null);
  const [isInspectLoading, setIsInspectLoading] = useState<boolean>(false);
  const [isRetrying, setIsRetrying] = useState<boolean>(false);
  const [pendingDelete, setPendingDelete] = useState<{ id: string; title: string } | null>(null);
  const [isDeleting, setIsDeleting] = useState<boolean>(false);

  // Debounce search query
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(searchQuery.trim());
    }, 250);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Load accessible workspaces on mount
  useEffect(() => {
    let active = true;
    api
      .getWorkspaces()
      .then((data) => {
        if (!active) return;
        setWorkspaces(data);
        if (data.length > 0) {
          setSelectedWorkspaceId((prev) => prev || data[0].id);
        }
      })
      .catch((err: unknown) => {
        if (!active) return;
        const apiErr = err as ApiError;
        setSubmissionError(apiErr.message || 'Failed to load brand workspaces.');
      })
      .finally(() => {
        if (active) setIsWorkspacesLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const fetchSubmissions = useCallback(async () => {
    if (!selectedWorkspaceId) return;
    setIsSubmissionsLoading(true);
    setSubmissionError(null);
    try {
      const data = await api.getSubmissions(selectedWorkspaceId, {
        query: debouncedQuery || undefined,
        channel: selectedChannel !== 'all' ? selectedChannel : undefined,
        status: selectedStatus !== 'all' ? selectedStatus : undefined,
        submission_type: selectedType !== 'all' ? selectedType : undefined,
      });
      setSubmissions(data.items);
    } catch (err: unknown) {
      const apiErr = err as ApiError;
      setSubmissionError(apiErr.message || 'Failed to load content submissions.');
    } finally {
      setIsSubmissionsLoading(false);
    }
  }, [selectedWorkspaceId, debouncedQuery, selectedChannel, selectedStatus, selectedType]);

  // Load submissions whenever workspace or filters change
  useEffect(() => {
    if (!selectedWorkspaceId) return;
    let active = true;
    api
      .getSubmissions(selectedWorkspaceId, {
        query: debouncedQuery || undefined,
        channel: selectedChannel !== 'all' ? selectedChannel : undefined,
        status: selectedStatus !== 'all' ? selectedStatus : undefined,
        submission_type: selectedType !== 'all' ? selectedType : undefined,
      })
      .then((data) => {
        if (!active) return;
        setSubmissions(data.items);
        setSubmissionError(null);
      })
      .catch((err: unknown) => {
        if (!active) return;
        const apiErr = err as ApiError;
        setSubmissionError(apiErr.message || 'Failed to load content submissions.');
      })
      .finally(() => {
        if (active) setIsSubmissionsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [selectedWorkspaceId, debouncedQuery, selectedChannel, selectedStatus, selectedType]);

  const handleInspect = async (subId: string) => {
    if (!selectedWorkspaceId) return;
    setInspectingId(subId);
    setIsInspectLoading(true);
    try {
      const detail = await api.getSubmissionDetail(selectedWorkspaceId, subId);
      setInspectDetail(detail);
    } catch (err: unknown) {
      const apiErr = err as ApiError;
      setSubmissionError(apiErr.message || 'Failed to load submission details.');
      setInspectingId(null);
    } finally {
      setIsInspectLoading(false);
    }
  };

  const closeInspector = () => {
    setInspectingId(null);
    setInspectDetail(null);
  };

  const handleCopyHash = (hash: string) => {
    navigator.clipboard.writeText(hash);
    setFeedback({ variant: 'success', message: `Copied SHA-256 fingerprint (${hash.slice(0, 12)}...).` });
  };

  const handleDownload = async (subId: string, filename: string) => {
    if (!selectedWorkspaceId) return;
    try {
      await api.downloadSubmission(selectedWorkspaceId, subId, filename);
    } catch (err: unknown) {
      const apiErr = err as ApiError;
      setFeedback({ variant: 'error', message: apiErr.message || 'Failed to download source file.' });
    }
  };

  const handleRetry = async (subId: string) => {
    if (!selectedWorkspaceId) return;
    setIsRetrying(true);
    try {
      const updated = await api.retrySubmission(selectedWorkspaceId, subId);
      if (inspectDetail && inspectDetail.id === subId) {
        setInspectDetail(updated);
      }
      await fetchSubmissions();
      setFeedback({ variant: 'success', message: 'Re-extraction completed.' });
    } catch (err: unknown) {
      const apiErr = err as ApiError;
      setFeedback({ variant: 'error', message: `Retry failed: ${apiErr.message}` });
    } finally {
      setIsRetrying(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!selectedWorkspaceId || !pendingDelete) return;
    setIsDeleting(true);
    try {
      await api.deleteSubmission(selectedWorkspaceId, pendingDelete.id);
      if (inspectingId === pendingDelete.id) {
        closeInspector();
      }
      setPendingDelete(null);
      await fetchSubmissions();
      setFeedback({ variant: 'success', message: `Deleted "${pendingDelete.title}".` });
    } catch (err: unknown) {
      const apiErr = err as ApiError;
      setFeedback({ variant: 'error', message: `Deletion failed: ${apiErr.message}` });
      setPendingDelete(null);
    } finally {
      setIsDeleting(false);
    }
  };

  const metrics = useMemo(() => {
    const total = submissions.length;
    const completed = submissions.filter((s) => s.status === 'completed').length;
    const failed = submissions.filter((s) => s.status === 'failed' || s.has_error).length;
    const totalWords = submissions.reduce((acc, curr) => acc + (curr.word_count || 0), 0);
    return { total, completed, failed, totalWords };
  }, [submissions]);

  const activeWorkspace = workspaces.find((w) => w.id === selectedWorkspaceId);

  return (
    <div className="space-y-6">
      {/* Top Workspace Header Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-5 rounded-xl bg-charcoal-900 border border-charcoal-800 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-xl bg-forest-900/60 border border-forest-700/60 flex items-center justify-center shrink-0">
            <UploadCloud className="w-6 h-6 text-forest-300" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-bold text-ivory-50 tracking-tight">
                Content Ingestion &amp; Document Processing
              </h1>
              <Badge variant="forest">Module 4 Active</Badge>
            </div>
            <p className="text-xs text-charcoal-300 mt-0.5">
              Multi-format ingestion pipeline preparing brand communications for ClaimGuard AI verification.
            </p>
          </div>
        </div>

        {/* Workspace Selector */}
        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <div className="flex items-center gap-2 bg-charcoal-850 px-3 py-1.5 rounded-lg border border-charcoal-700/80">
            <Building2 className="w-4 h-4 text-copper-400" />
            <label htmlFor="sub-workspace-select" className="text-xs text-charcoal-300 font-medium">
              Workspace:
            </label>
            <select
              id="sub-workspace-select"
              value={selectedWorkspaceId}
              onChange={(e) => setSelectedWorkspaceId(e.target.value)}
              disabled={isWorkspacesLoading}
              className="bg-transparent text-xs font-semibold text-ivory-100 focus:outline-none cursor-pointer"
            >
              {workspaces.length === 0 && <option value="">No assigned workspaces</option>}
              {workspaces.map((ws) => (
                <option key={ws.id} value={ws.id} className="bg-charcoal-900 text-ivory-100">
                  {ws.name} ({ws.industry})
                </option>
              ))}
            </select>
          </div>

          <Button
            variant="primary"
            size="md"
            disabled={!selectedWorkspaceId}
            onClick={() => setIsComposerOpen(true)}
            className="flex items-center gap-2 shadow-sm"
          >
            <Plus className="w-4 h-4" /> Submit Content
          </Button>
        </div>
      </div>

      {/* Metrics Counter Strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="p-4 bg-charcoal-900/90 border border-charcoal-800">
          <span className="text-[11px] font-semibold text-charcoal-400 uppercase tracking-wider">
            Total Submissions
          </span>
          <div className="text-2xl font-bold text-ivory-50 mt-1">{metrics.total}</div>
          <span className="text-[11px] text-charcoal-400 mt-1 block">Indexed in this workspace</span>
        </Card>

        <Card className="p-4 bg-charcoal-900/90 border border-charcoal-800">
          <span className="text-[11px] font-semibold text-charcoal-400 uppercase tracking-wider">
            Total Extracted Words
          </span>
          <div className="text-2xl font-bold text-copper-300 mt-1">
            {metrics.totalWords.toLocaleString()}
          </div>
          <span className="text-[11px] text-charcoal-400 mt-1 block">Prepared for ClaimGuard</span>
        </Card>

        <Card className="p-4 bg-charcoal-900/90 border border-charcoal-800">
          <span className="text-[11px] font-semibold text-emerald-400 uppercase tracking-wider">
            Ready for Verification
          </span>
          <div className="text-2xl font-bold text-emerald-300 mt-1">{metrics.completed}</div>
          <span className="text-[11px] text-charcoal-400 mt-1 block">Parsed into semantic segments</span>
        </Card>

        <Card className="p-4 bg-charcoal-900/90 border border-charcoal-800">
          <span className="text-[11px] font-semibold text-rose-400 uppercase tracking-wider">
            Extraction Issues
          </span>
          <div className="text-2xl font-bold text-rose-300 mt-1">{metrics.failed}</div>
          <span className="text-[11px] text-charcoal-400 mt-1 block">Requires review or retry</span>
        </Card>
      </div>

      {feedback && (
        <AlertBanner
          variant={feedback.variant}
          message={feedback.message}
          onDismiss={() => setFeedback(null)}
        />
      )}

      {submissionError && (
        <AlertBanner
          variant="error"
          message={submissionError}
          onDismiss={() => setSubmissionError(null)}
        />
      )}

      {/* Search and Filters Toolbar */}
      <div className="flex flex-col md:flex-row items-center justify-between gap-3 p-3 rounded-xl bg-charcoal-900 border border-charcoal-800">
        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-charcoal-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            aria-label="Search submissions"
            placeholder="Search by title, campaign, or keywords..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-charcoal-850 border border-charcoal-700/80 rounded-lg pl-9 pr-3 py-1.5 text-xs text-ivory-100 placeholder-charcoal-500 focus:outline-none focus:border-forest-600"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
          <div className="flex items-center gap-1.5 bg-charcoal-850 px-2.5 py-1.5 rounded-lg border border-charcoal-700/80 text-xs text-charcoal-300">
            <Filter className="w-3.5 h-3.5 text-charcoal-400" />
            <select
              aria-label="Filter by channel"
              value={selectedChannel}
              onChange={(e) => setSelectedChannel(e.target.value)}
              className="bg-transparent text-xs text-ivory-200 focus:outline-none cursor-pointer"
            >
              <option value="all" className="bg-charcoal-900">All Channels</option>
              {CHANNEL_OPTIONS.map((c) => (
                <option key={c.value} value={c.value} className="bg-charcoal-900">
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-1.5 bg-charcoal-850 px-2.5 py-1.5 rounded-lg border border-charcoal-700/80 text-xs text-charcoal-300">
            <select
              aria-label="Filter by status"
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="bg-transparent text-xs text-ivory-200 focus:outline-none cursor-pointer"
            >
              <option value="all" className="bg-charcoal-900">All Statuses</option>
              <option value="completed" className="bg-charcoal-900">Completed (Ready)</option>
              <option value="processing" className="bg-charcoal-900">Processing</option>
              <option value="failed" className="bg-charcoal-900">Failed / Corrupted</option>
            </select>
          </div>

          <div className="flex items-center gap-1.5 bg-charcoal-850 px-2.5 py-1.5 rounded-lg border border-charcoal-700/80 text-xs text-charcoal-300">
            <select
              aria-label="Filter by format"
              value={selectedType}
              onChange={(e) => setSelectedType(e.target.value)}
              className="bg-transparent text-xs text-ivory-200 focus:outline-none cursor-pointer"
            >
              <option value="all" className="bg-charcoal-900">All Formats</option>
              <option value="direct_text" className="bg-charcoal-900">Direct Text</option>
              <option value="pdf" className="bg-charcoal-900">PDF Documents</option>
              <option value="docx" className="bg-charcoal-900">Word DOCX</option>
              <option value="txt" className="bg-charcoal-900">Plain TXT / MD</option>
              <option value="image" className="bg-charcoal-900">Images (PNG/JPG)</option>
            </select>
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={fetchSubmissions}
            disabled={isSubmissionsLoading}
            className="flex items-center gap-1.5 ml-auto"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isSubmissionsLoading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </div>
      </div>

      {/* Submissions List Table */}
      <Card className="overflow-hidden border border-charcoal-800 bg-charcoal-900/90 shadow-sm">
        {isSubmissionsLoading && submissions.length === 0 ? (
          <div className="p-12 text-center text-charcoal-400">
            <RefreshCw className="w-8 h-8 animate-spin mx-auto text-forest-400 mb-3" />
            <p className="text-sm">Loading ingested submissions...</p>
          </div>
        ) : submissions.length === 0 ? (
          <div className="p-12 text-center text-charcoal-400">
            <FileText className="w-10 h-10 mx-auto text-charcoal-600 mb-3" />
            <h3 className="text-base font-semibold text-ivory-100">No submissions found</h3>
            <p className="text-xs text-charcoal-400 mt-1 max-w-sm mx-auto">
              No content has been submitted under the selected workspace and filter criteria.
            </p>
            <Button
              variant="primary"
              size="sm"
              disabled={!selectedWorkspaceId}
              onClick={() => setIsComposerOpen(true)}
              className="mt-4 inline-flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" /> Submit First Document
            </Button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-charcoal-800 bg-charcoal-850/60 text-[11px] font-bold uppercase tracking-wider text-charcoal-400">
                  <th className="py-3 px-4">Title &amp; Campaign</th>
                  <th className="py-3 px-4">Format</th>
                  <th className="py-3 px-4">Channel</th>
                  <th className="py-3 px-4">Processing Status</th>
                  <th className="py-3 px-4 text-center">Words</th>
                  <th className="py-3 px-4 text-center">Segments</th>
                  <th className="py-3 px-4">SHA-256 Fingerprint</th>
                  <th className="py-3 px-4">Date Ingested</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-charcoal-800/60 text-xs">
                {submissions.map((sub) => (
                  <tr
                    key={sub.id}
                    className="hover:bg-charcoal-850/40 transition-colors group"
                  >
                    <td className="py-3.5 px-4">
                      <button
                        type="button"
                        onClick={() => handleInspect(sub.id)}
                        className="text-left font-semibold text-ivory-100 group-hover:text-forest-200 transition-colors focus:outline-none focus:underline"
                      >
                        {sub.title}
                      </button>
                      <div className="text-[11px] text-charcoal-400 mt-0.5 flex items-center gap-2">
                        {sub.campaign_name && (
                          <span className="text-copper-400 font-medium">{sub.campaign_name}</span>
                        )}
                        {sub.original_filename && (
                          <span className="text-charcoal-500 truncate max-w-[150px]">
                            &bull; {sub.original_filename}
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <SubmissionFormatBadge type={sub.submission_type} />
                    </td>

                    <td className="py-3.5 px-4 whitespace-nowrap text-charcoal-300 font-medium capitalize">
                      {sub.channel.replace(/_/g, ' ')}
                    </td>

                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <SubmissionStatusBadge status={sub.status} hasError={sub.has_error} />
                    </td>

                    <td className="py-3.5 px-4 text-center whitespace-nowrap text-ivory-200 font-medium">
                      {sub.word_count.toLocaleString()}
                    </td>

                    <td className="py-3.5 px-4 text-center whitespace-nowrap">
                      <span className="px-2 py-0.5 rounded bg-charcoal-800 text-charcoal-300 font-medium">
                        {sub.segments_count}
                      </span>
                    </td>

                    <td className="py-3.5 px-4 whitespace-nowrap">
                      {sub.sha256_hash ? (
                        <button
                          type="button"
                          className="flex items-center gap-1.5 font-mono text-[11px] text-charcoal-400 hover:text-copper-300 transition-colors"
                          onClick={() => handleCopyHash(sub.sha256_hash!)}
                          title="Copy SHA-256 fingerprint"
                          aria-label={`Copy SHA-256 hash for ${sub.title}`}
                        >
                          <Hash className="w-3 h-3 text-copper-400 shrink-0" />
                          <span>{sub.sha256_hash.substring(0, 10)}...</span>
                        </button>
                      ) : (
                        <span className="text-charcoal-600 italic">None</span>
                      )}
                    </td>

                    <td className="py-3.5 px-4 whitespace-nowrap text-charcoal-400 text-[11px]">
                      {new Date(sub.created_at).toLocaleDateString(undefined, {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </td>

                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleInspect(sub.id)}
                          className="p-1.5 text-charcoal-400 hover:text-forest-200 hover:bg-charcoal-800 rounded transition-colors"
                          title="Inspect Segmented Content"
                          aria-label={`Inspect ${sub.title}`}
                        >
                          <Eye className="w-4 h-4" />
                        </button>

                        {sub.original_filename && (
                          <button
                            type="button"
                            onClick={() => handleDownload(sub.id, sub.original_filename || 'document')}
                            className="p-1.5 text-charcoal-400 hover:text-copper-300 hover:bg-charcoal-800 rounded transition-colors"
                            title="Download Original Source File"
                            aria-label={`Download ${sub.original_filename}`}
                          >
                            <Download className="w-4 h-4" />
                          </button>
                        )}

                        {(sub.status === 'failed' || sub.has_error) && (
                          <button
                            type="button"
                            onClick={() => handleRetry(sub.id)}
                            disabled={isRetrying}
                            className="p-1.5 text-amber-400 hover:text-amber-200 hover:bg-charcoal-800 rounded transition-colors"
                            title="Retry Document Extraction"
                            aria-label={`Retry extraction for ${sub.title}`}
                          >
                            <RefreshCw className={`w-4 h-4 ${isRetrying ? 'animate-spin' : ''}`} />
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => setPendingDelete({ id: sub.id, title: sub.title })}
                          className="p-1.5 text-charcoal-500 hover:text-rose-400 hover:bg-charcoal-800 rounded transition-colors"
                          title="Delete Submission"
                          aria-label={`Delete ${sub.title}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {isComposerOpen && (
        <SubmissionComposerModal
          isOpen={isComposerOpen}
          onClose={() => setIsComposerOpen(false)}
          workspaceId={selectedWorkspaceId}
          workspaceName={activeWorkspace?.name || ''}
          onSubmitted={async (detail) => {
            setIsComposerOpen(false);
            await fetchSubmissions();
            setInspectingId(detail.id);
            setInspectDetail(detail);
          }}
        />
      )}

      {inspectingId && (
        <SubmissionInspectorModal
          key={inspectingId}
          isOpen={true}
          onClose={closeInspector}
          detail={inspectDetail}
          isLoading={isInspectLoading}
          isRetrying={isRetrying}
          onRetry={handleRetry}
          onDownload={handleDownload}
        />
      )}

      <ConfirmModal
        isOpen={pendingDelete !== null}
        onClose={() => setPendingDelete(null)}
        onConfirm={handleConfirmDelete}
        title="Delete Submission"
        message={
          pendingDelete
            ? `Are you sure you want to delete "${pendingDelete.title}"? This will purge the submission and its stored file.`
            : ''
        }
        isLoading={isDeleting}
      />
    </div>
  );
};
