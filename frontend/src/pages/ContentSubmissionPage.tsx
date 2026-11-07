import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { api, ApiError } from '../services/api';
import type { Workspace } from '../types/api';
import type {
  ContentSubmissionListItem,
  ContentSubmissionDetail,
  ContentChannel,
  SubmissionStatus,
  SubmissionType,
  CreateTextSubmissionPayload,
} from '../types/submission';
import {
  UploadCloud,
  FileText,
  Image as ImageIcon,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Trash2,
  Download,
  Search,
  Filter,
  Copy,
  Check,
  Eye,
  Plus,
  Clock,
  Hash,
  X,
  File,
  Building2,
  FileSpreadsheet,
  AlertCircle,
} from 'lucide-react';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';

const CHANNEL_OPTIONS: { value: ContentChannel; label: string }[] = [
  { value: 'website', label: 'Website / Landing Page' },
  { value: 'social_media', label: 'Social Media' },
  { value: 'press_release', label: 'Press Release' },
  { value: 'email_newsletter', label: 'Email Newsletter' },
  { value: 'print_collateral', label: 'Print Collateral / Leaflet' },
  { value: 'advertising', label: 'Advertising / Paid Media' },
  { value: 'product_packaging', label: 'Packaging & Labels' },
  { value: 'internal_document', label: 'Internal Governance Doc' },
  { value: 'other', label: 'Other Channel' },
];

const ALLOWED_MIME_EXTENSIONS = ['.pdf', '.docx', '.txt', '.md', '.png', '.jpg', '.jpeg', '.webp'];

export const ContentSubmissionPage: React.FC = () => {

  // Workspaces state
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [selectedWorkspaceId, setSelectedWorkspaceId] = useState<string>('');
  const [isWorkspacesLoading, setIsWorkspacesLoading] = useState<boolean>(true);

  // Submissions state
  const [submissions, setSubmissions] = useState<ContentSubmissionListItem[]>([]);
  const [isSubmissionsLoading, setIsSubmissionsLoading] = useState<boolean>(false);
  const [submissionError, setSubmissionError] = useState<string | null>(null);

  // Filtering & search
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedChannel, setSelectedChannel] = useState<string>('all');
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  const [selectedType, setSelectedType] = useState<string>('all');

  // Submission Composer Modal
  const [isComposerOpen, setIsComposerOpen] = useState<boolean>(false);
  const [composerMode, setComposerMode] = useState<'upload' | 'text'>('upload');
  const [composerTitle, setComposerTitle] = useState<string>('');
  const [composerChannel, setComposerChannel] = useState<ContentChannel>('website');
  const [composerCampaign, setComposerCampaign] = useState<string>('');
  const [composerRawText, setComposerRawText] = useState<string>('');
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [dragActive, setDragActive] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [composerError, setComposerError] = useState<string | null>(null);

  // Inspection Drawer/Modal
  const [inspectingId, setInspectingId] = useState<string | null>(null);
  const [inspectDetail, setInspectDetail] = useState<ContentSubmissionDetail | null>(null);
  const [isInspectLoading, setIsInspectLoading] = useState<boolean>(false);
  const [inspectTab, setInspectTab] = useState<'segments' | 'raw' | 'telemetry'>('segments');
  const [copiedHash, setCopiedHash] = useState<boolean>(false);
  const [isRetrying, setIsRetrying] = useState<boolean>(false);

  // Load accessible workspaces
  const fetchWorkspaces = useCallback(async () => {
    setIsWorkspacesLoading(true);
    try {
      const data = await api.getWorkspaces();
      setWorkspaces(data);
      if (data.length > 0 && !selectedWorkspaceId) {
        setSelectedWorkspaceId(data[0].id);
      }
    } catch (err) {
      const apiErr = err as ApiError;
      setSubmissionError(apiErr.message || 'Failed to load brand workspaces.');
    } finally {
      setIsWorkspacesLoading(false);
    }
  }, [selectedWorkspaceId]);

  useEffect(() => {
    fetchWorkspaces();
  }, [fetchWorkspaces]);

  // Load submissions for current workspace
  const fetchSubmissions = useCallback(async () => {
    if (!selectedWorkspaceId) return;
    setIsSubmissionsLoading(true);
    setSubmissionError(null);
    try {
      const data = await api.getSubmissions(selectedWorkspaceId, {
        query: searchQuery.trim() || undefined,
        channel: selectedChannel !== 'all' ? selectedChannel : undefined,
        status: selectedStatus !== 'all' ? selectedStatus : undefined,
        submission_type: selectedType !== 'all' ? selectedType : undefined,
      });
      setSubmissions(data.items);
    } catch (err) {
      const apiErr = err as ApiError;
      setSubmissionError(apiErr.message || 'Failed to load content submissions.');
    } finally {
      setIsSubmissionsLoading(false);
    }
  }, [selectedWorkspaceId, searchQuery, selectedChannel, selectedStatus, selectedType]);

  useEffect(() => {
    fetchSubmissions();
  }, [fetchSubmissions]);

  // Fetch single submission detail
  const handleInspect = async (subId: string) => {
    if (!selectedWorkspaceId) return;
    setInspectingId(subId);
    setIsInspectLoading(true);
    setInspectTab('segments');
    setCopiedHash(false);
    try {
      const detail = await api.getSubmissionDetail(selectedWorkspaceId, subId);
      setInspectDetail(detail);
    } catch (err) {
      const apiErr = err as ApiError;
      setSubmissionError(apiErr.message || 'Failed to load submission details.');
    } finally {
      setIsInspectLoading(false);
    }
  };

  // Close inspector
  const closeInspector = () => {
    setInspectingId(null);
    setInspectDetail(null);
  };

  // Copy SHA-256 hash
  const handleCopyHash = (hash: string) => {
    navigator.clipboard.writeText(hash);
    setCopiedHash(true);
    setTimeout(() => setCopiedHash(false), 2000);
  };

  // Retry extraction
  const handleRetry = async (subId: string) => {
    if (!selectedWorkspaceId) return;
    setIsRetrying(true);
    try {
      const updated = await api.retrySubmission(selectedWorkspaceId, subId);
      if (inspectDetail && inspectDetail.id === subId) {
        setInspectDetail(updated);
      }
      await fetchSubmissions();
    } catch (err) {
      const apiErr = err as ApiError;
      alert(`Retry failed: ${apiErr.message}`);
    } finally {
      setIsRetrying(false);
    }
  };

  // Delete submission
  const handleDelete = async (subId: string, title: string) => {
    if (!selectedWorkspaceId) return;
    if (!window.confirm(`Are you sure you want to delete "${title}"? This cannot be undone.`)) {
      return;
    }
    try {
      await api.deleteSubmission(selectedWorkspaceId, subId);
      if (inspectingId === subId) {
        closeInspector();
      }
      await fetchSubmissions();
    } catch (err) {
      const apiErr = err as ApiError;
      alert(`Deletion failed: ${apiErr.message}`);
    }
  };

  // Drag & drop handlers
  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const validateAndSetFile = (file: File) => {
    const ext = '.' + file.name.split('.').pop()?.toLowerCase();
    if (!ALLOWED_MIME_EXTENSIONS.includes(ext)) {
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
    if (!composerTitle) {
      setComposerTitle(file.name.replace(/\.[^/.]+$/, ''));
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

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      validateAndSetFile(e.target.files[0]);
    }
  };

  // Submit composer
  const handleSubmitContent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedWorkspaceId) return;
    setComposerError(null);

    if (!composerTitle.trim()) {
      setComposerError('Please provide a title for this submission.');
      return;
    }

    setIsSubmitting(true);
    try {
      if (composerMode === 'text') {
        if (!composerRawText.trim()) {
          setComposerError('Please paste or enter content to submit.');
          setIsSubmitting(false);
          return;
        }

        const payload: CreateTextSubmissionPayload = {
          title: composerTitle.trim(),
          channel: composerChannel,
          campaign_name: composerCampaign.trim() || undefined,
          raw_text: composerRawText.trim(),
        };

        const result = await api.createDirectTextSubmission(selectedWorkspaceId, payload);
        setIsComposerOpen(false);
        resetComposer();
        await fetchSubmissions();
        handleInspect(result.id);
      } else {
        if (!uploadedFile) {
          setComposerError('Please select or drag-and-drop a document or image file.');
          setIsSubmitting(false);
          return;
        }

        const formData = new FormData();
        formData.append('file', uploadedFile);
        formData.append('title', composerTitle.trim());
        formData.append('channel', composerChannel);
        if (composerCampaign.trim()) {
          formData.append('campaign_name', composerCampaign.trim());
        }

        const result = await api.uploadSubmissionDocument(selectedWorkspaceId, formData);
        setIsComposerOpen(false);
        resetComposer();
        await fetchSubmissions();
        handleInspect(result.id);
      }
    } catch (err) {
      const apiErr = err as ApiError;
      setComposerError(apiErr.message || 'Submission failed. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const resetComposer = () => {
    setComposerTitle('');
    setComposerCampaign('');
    setComposerChannel('website');
    setComposerRawText('');
    setUploadedFile(null);
    setComposerError(null);
  };

  // Compute metrics
  const metrics = useMemo(() => {
    const total = submissions.length;
    const completed = submissions.filter((s) => s.status === 'completed').length;
    const failed = submissions.filter((s) => s.status === 'failed' || s.has_error).length;
    const totalWords = submissions.reduce((acc, curr) => acc + (curr.word_count || 0), 0);
    return { total, completed, failed, totalWords };
  }, [submissions]);

  // Active workspace object
  const activeWorkspace = workspaces.find((w) => w.id === selectedWorkspaceId);

  // Render Format Icon
  const renderFormatBadge = (type: SubmissionType) => {
    switch (type) {
      case 'pdf':
        return (
          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[11px] font-semibold bg-rose-950/40 text-rose-300 border border-rose-800/40">
            <FileText className="w-3 h-3" /> PDF
          </span>
        );
      case 'docx':
        return (
          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[11px] font-semibold bg-blue-950/40 text-blue-300 border border-blue-800/40">
            <FileSpreadsheet className="w-3 h-3" /> DOCX
          </span>
        );
      case 'txt':
        return (
          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[11px] font-semibold bg-charcoal-700 text-charcoal-200 border border-charcoal-600">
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
          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[11px] font-semibold bg-copper-950/40 text-copper-300 border border-copper-800/40">
            <FileText className="w-3 h-3" /> Text
          </span>
        );
    }
  };

  // Render Status Badge
  const renderStatusBadge = (status: SubmissionStatus, hasError: boolean) => {
    if (status === 'completed' && !hasError) {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-950/60 text-emerald-300 border border-emerald-800/50">
          <CheckCircle2 className="w-3 h-3 text-emerald-400" /> Extracted & Ready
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
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-rose-950/60 text-rose-300 border border-rose-800/50">
          <AlertTriangle className="w-3 h-3 text-rose-400" /> Extraction Failed
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-charcoal-800 text-charcoal-300 border border-charcoal-700">
        <Clock className="w-3 h-3" /> Ingestion Queued
      </span>
    );
  };

  return (
    <div className="space-y-6">
      {/* Top Workspace Header Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-5 rounded-xl bg-charcoal-900 border border-charcoal-800 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-xl bg-forest-900/60 border border-forest-700/60 flex items-center justify-center shrink-0">
            <UploadCloud className="w-6 h-6 text-forest-300" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold text-ivory-50 tracking-tight">
                Content Ingestion & Document Processing
              </h1>
              <Badge variant="forest">Module 4 Active</Badge>
            </div>
            <p className="text-xs text-charcoal-300 mt-0.5">
              Multi-format ingestion pipeline preparing brand communications for ClaimGuard AI verification.
            </p>
          </div>
        </div>

        {/* Workspace Selector */}
        <div className="flex items-center gap-3 shrink-0">
          <div className="flex items-center gap-2 bg-charcoal-850 px-3 py-1.5 rounded-lg border border-charcoal-700/80">
            <Building2 className="w-4 h-4 text-copper-400" />
            <span className="text-xs text-charcoal-300 font-medium">Workspace:</span>
            <select
              value={selectedWorkspaceId}
              onChange={(e) => setSelectedWorkspaceId(e.target.value)}
              disabled={isWorkspacesLoading}
              className="bg-transparent text-xs font-semibold text-ivory-100 focus:outline-none cursor-pointer"
            >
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
            onClick={() => {
              setIsComposerOpen(true);
              resetComposer();
            }}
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

      {/* Error alert banner */}
      {submissionError && (
        <div className="p-4 rounded-xl bg-rose-950/40 border border-rose-800/60 flex items-center justify-between text-rose-200 text-xs">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>{submissionError}</span>
          </div>
          <button
            onClick={() => setSubmissionError(null)}
            className="text-rose-400 hover:text-rose-200 p-1"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Search and Filters Toolbar */}
      <div className="flex flex-col md:flex-row items-center justify-between gap-3 p-3 rounded-xl bg-charcoal-900 border border-charcoal-800">
        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-charcoal-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search by title, campaign, or keywords..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-charcoal-850 border border-charcoal-700/80 rounded-lg pl-9 pr-3 py-1.5 text-xs text-ivory-100 placeholder-charcoal-500 focus:outline-none focus:border-forest-600"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
          {/* Channel Filter */}
          <div className="flex items-center gap-1.5 bg-charcoal-850 px-2.5 py-1.5 rounded-lg border border-charcoal-700/80 text-xs text-charcoal-300">
            <Filter className="w-3.5 h-3.5 text-charcoal-400" />
            <select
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

          {/* Status Filter */}
          <div className="flex items-center gap-1.5 bg-charcoal-850 px-2.5 py-1.5 rounded-lg border border-charcoal-700/80 text-xs text-charcoal-300">
            <select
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

          {/* Type Filter */}
          <div className="flex items-center gap-1.5 bg-charcoal-850 px-2.5 py-1.5 rounded-lg border border-charcoal-700/80 text-xs text-charcoal-300">
            <select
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
                  <th className="py-3 px-4">Title & Campaign</th>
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
                    className="hover:bg-charcoal-850/40 transition-colors group cursor-pointer"
                    onClick={() => handleInspect(sub.id)}
                  >
                    {/* Title & Campaign */}
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-ivory-100 group-hover:text-forest-200 transition-colors">
                        {sub.title}
                      </div>
                      <div className="text-[11px] text-charcoal-400 mt-0.5 flex items-center gap-2">
                        {sub.campaign_name && (
                          <span className="text-copper-400 font-medium">
                            {sub.campaign_name}
                          </span>
                        )}
                        {sub.original_filename && (
                          <span className="text-charcoal-500 truncate max-w-[150px]">
                            • {sub.original_filename}
                          </span>
                        )}
                      </div>
                    </td>

                    {/* Format */}
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      {renderFormatBadge(sub.submission_type)}
                    </td>

                    {/* Channel */}
                    <td className="py-3.5 px-4 whitespace-nowrap text-charcoal-300 font-medium capitalize">
                      {sub.channel.replace(/_/g, ' ')}
                    </td>

                    {/* Status */}
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      {renderStatusBadge(sub.status, sub.has_error)}
                    </td>

                    {/* Words */}
                    <td className="py-3.5 px-4 text-center whitespace-nowrap text-ivory-200 font-medium">
                      {sub.word_count.toLocaleString()}
                    </td>

                    {/* Segments */}
                    <td className="py-3.5 px-4 text-center whitespace-nowrap">
                      <span className="px-2 py-0.5 rounded bg-charcoal-800 text-charcoal-300 font-medium">
                        {sub.segments_count}
                      </span>
                    </td>

                    {/* SHA-256 */}
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      {sub.sha256_hash ? (
                        <div
                          className="flex items-center gap-1.5 font-mono text-[11px] text-charcoal-400 hover:text-copper-300 transition-colors"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleCopyHash(sub.sha256_hash!);
                          }}
                          title="Click to copy SHA-256 fingerprint"
                        >
                          <Hash className="w-3 h-3 text-copper-400 shrink-0" />
                          <span>{sub.sha256_hash.substring(0, 10)}...</span>
                        </div>
                      ) : (
                        <span className="text-charcoal-600 italic">None</span>
                      )}
                    </td>

                    {/* Ingestion Date */}
                    <td className="py-3.5 px-4 whitespace-nowrap text-charcoal-400 text-[11px]">
                      {new Date(sub.created_at).toLocaleDateString(undefined, {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </td>

                    {/* Actions */}
                    <td
                      className="py-3.5 px-4 text-right whitespace-nowrap"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => handleInspect(sub.id)}
                          className="p-1.5 text-charcoal-400 hover:text-forest-200 hover:bg-charcoal-800 rounded transition-colors"
                          title="Inspect Segmented Content"
                        >
                          <Eye className="w-4 h-4" />
                        </button>

                        {sub.original_filename && (
                          <a
                            href={api.getSubmissionDownloadUrl(selectedWorkspaceId, sub.id)}
                            download={sub.original_filename}
                            className="p-1.5 text-charcoal-400 hover:text-copper-300 hover:bg-charcoal-800 rounded transition-colors"
                            title="Download Original Source File"
                          >
                            <Download className="w-4 h-4" />
                          </a>
                        )}

                        {(sub.status === 'failed' || sub.has_error) && (
                          <button
                            onClick={() => handleRetry(sub.id)}
                            disabled={isRetrying}
                            className="p-1.5 text-amber-400 hover:text-amber-200 hover:bg-charcoal-800 rounded transition-colors"
                            title="Retry Document Extraction"
                          >
                            <RefreshCw className={`w-4 h-4 ${isRetrying ? 'animate-spin' : ''}`} />
                          </button>
                        )}

                        <button
                          onClick={() => handleDelete(sub.id, sub.title)}
                          className="p-1.5 text-charcoal-500 hover:text-rose-400 hover:bg-charcoal-800 rounded transition-colors"
                          title="Delete Submission"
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

      {/* ========================================================
          SUBMISSION COMPOSER MODAL (Upload / Direct Text)
          ======================================================== */}
      {isComposerOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-charcoal-950/80 backdrop-blur-sm">
          <div className="relative w-full max-w-2xl bg-charcoal-900 border border-charcoal-700 rounded-2xl shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            {/* Modal Header */}
            <div className="flex items-center justify-between p-5 border-b border-charcoal-800 bg-charcoal-850/80">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-lg bg-forest-900/80 border border-forest-700 flex items-center justify-center">
                  <UploadCloud className="w-5 h-5 text-forest-300" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-ivory-50">Ingest Content for Governance</h3>
                  <p className="text-xs text-charcoal-400">
                    Workspace:{' '}
                    <span className="text-copper-400 font-semibold">{activeWorkspace?.name}</span>
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsComposerOpen(false)}
                className="text-charcoal-400 hover:text-ivory-200 p-1.5 rounded-lg hover:bg-charcoal-800 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Mode Switcher Tabs */}
            <div className="flex border-b border-charcoal-800 bg-charcoal-900 px-5 pt-3 gap-6">
              <button
                type="button"
                onClick={() => setComposerMode('upload')}
                className={`pb-3 text-xs font-semibold flex items-center gap-2 border-b-2 transition-colors ${composerMode === 'upload'
                    ? 'border-forest-500 text-forest-300'
                    : 'border-transparent text-charcoal-400 hover:text-ivory-300'
                  }`}
              >
                <UploadCloud className="w-4 h-4" /> Upload Document or Creative
              </button>
              <button
                type="button"
                onClick={() => setComposerMode('text')}
                className={`pb-3 text-xs font-semibold flex items-center gap-2 border-b-2 transition-colors ${composerMode === 'text'
                    ? 'border-forest-500 text-forest-300'
                    : 'border-transparent text-charcoal-400 hover:text-ivory-300'
                  }`}
              >
                <FileText className="w-4 h-4" /> Direct Copy Composer
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleSubmitContent} className="p-6 space-y-4">
              {composerError && (
                <div className="p-3 rounded-lg bg-rose-950/50 border border-rose-800/80 flex items-center gap-2 text-rose-200 text-xs">
                  <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                  <span>{composerError}</span>
                </div>
              )}

              {/* Upload Dropzone */}
              {composerMode === 'upload' ? (
                <div>
                  <label className="block text-xs font-semibold text-charcoal-300 mb-1.5">
                    Source File (PDF, Word DOCX, TXT, or Image)
                  </label>
                  <div
                    onDragEnter={handleDrag}
                    onDragLeave={handleDrag}
                    onDragOver={handleDrag}
                    onDrop={handleDrop}
                    className={`relative border-2 border-dashed rounded-xl p-6 text-center transition-all ${dragActive
                        ? 'border-forest-500 bg-forest-950/20'
                        : uploadedFile
                          ? 'border-forest-700/80 bg-charcoal-850'
                          : 'border-charcoal-700 hover:border-charcoal-600 bg-charcoal-850/50'
                      }`}
                  >
                    <input
                      type="file"
                      id="file-upload"
                      onChange={handleFileInput}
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
                              {(uploadedFile.size / 1024).toFixed(1)} KB • {uploadedFile.type || 'Document'}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setUploadedFile(null)}
                          className="p-1 text-charcoal-400 hover:text-rose-400"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <label htmlFor="file-upload" className="cursor-pointer block">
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
                    <label className="text-xs font-semibold text-charcoal-300">
                      Direct Content Text
                    </label>
                    <span className="text-[11px] text-charcoal-400">
                      {composerRawText.length} characters •{' '}
                      {composerRawText.trim() ? composerRawText.trim().split(/\s+/).length : 0} words
                    </span>
                  </div>
                  <textarea
                    rows={7}
                    required
                    value={composerRawText}
                    onChange={(e) => setComposerRawText(e.target.value)}
                    placeholder="Paste or write your campaign text, marketing copy, press release, or packaging disclaimers here..."
                    className="w-full bg-charcoal-850 border border-charcoal-700 rounded-lg p-3 text-xs text-ivory-100 placeholder-charcoal-500 focus:outline-none focus:border-forest-600 font-mono"
                  />
                </div>
              )}

              {/* Title & Campaign Name */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-charcoal-300 mb-1">
                    Submission Title *
                  </label>
                  <input
                    type="text"
                    required
                    value={composerTitle}
                    onChange={(e) => setComposerTitle(e.target.value)}
                    placeholder="e.g. Q3 Clinical Trial Press Release"
                    className="w-full bg-charcoal-850 border border-charcoal-700 rounded-lg px-3 py-2 text-xs text-ivory-100 placeholder-charcoal-500 focus:outline-none focus:border-forest-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-charcoal-300 mb-1">
                    Campaign / Initiative (Optional)
                  </label>
                  <input
                    type="text"
                    value={composerCampaign}
                    onChange={(e) => setComposerCampaign(e.target.value)}
                    placeholder="e.g. ACU-402 Global Launch"
                    className="w-full bg-charcoal-850 border border-charcoal-700 rounded-lg px-3 py-2 text-xs text-ivory-100 placeholder-charcoal-500 focus:outline-none focus:border-forest-600"
                  />
                </div>
              </div>

              {/* Target Distribution Channel */}
              <div>
                <label className="block text-xs font-semibold text-charcoal-300 mb-1">
                  Distribution / Publication Channel *
                </label>
                <select
                  value={composerChannel}
                  onChange={(e) => setComposerChannel(e.target.value as ContentChannel)}
                  className="w-full bg-charcoal-850 border border-charcoal-700 rounded-lg px-3 py-2 text-xs text-ivory-100 focus:outline-none focus:border-forest-600 cursor-pointer"
                >
                  {CHANNEL_OPTIONS.map((c) => (
                    <option key={c.value} value={c.value} className="bg-charcoal-900">
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Actions */}
              <div className="flex items-center justify-end gap-3 pt-4 border-t border-charcoal-800">
                <Button
                  type="button"
                  variant="outline"
                  size="md"
                  onClick={() => setIsComposerOpen(false)}
                  disabled={isSubmitting}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  size="md"
                  disabled={isSubmitting}
                  className="flex items-center gap-2"
                >
                  {isSubmitting ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" /> Ingesting & Segmenting...
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4" /> Ingest & Process Document
                    </>
                  )}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================
          SUBMISSION INSPECTION MODAL (Evidence & Segments Viewer)
          ======================================================== */}
      {inspectingId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-charcoal-950/85 backdrop-blur-sm">
          <div className="relative w-full max-w-4xl max-h-[90vh] bg-charcoal-900 border border-charcoal-700 rounded-2xl shadow-2xl flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            {/* Header */}
            <div className="flex items-start justify-between p-5 border-b border-charcoal-800 bg-charcoal-850/90 shrink-0">
              <div className="space-y-1">
                <div className="flex items-center gap-2.5">
                  <h3 className="text-lg font-bold text-ivory-50">
                    {inspectDetail?.title || 'Document Inspection'}
                  </h3>
                  {inspectDetail && renderStatusBadge(inspectDetail.status, inspectDetail.has_error)}
                </div>
                <div className="flex flex-wrap items-center gap-3 text-xs text-charcoal-300">
                  {inspectDetail?.campaign_name && (
                    <span className="text-copper-400 font-medium">
                      Campaign: {inspectDetail.campaign_name}
                    </span>
                  )}
                  <span>
                    Channel:{' '}
                    <strong className="text-ivory-100 capitalize">
                      {inspectDetail?.channel.replace(/_/g, ' ')}
                    </strong>
                  </span>
                  <span>
                    Submitter:{' '}
                    <strong className="text-ivory-100">
                      {inspectDetail?.submitted_by_name || 'System Admin'}
                    </strong>
                  </span>
                </div>
              </div>

              <button
                onClick={closeInspector}
                className="text-charcoal-400 hover:text-ivory-200 p-1.5 rounded-lg hover:bg-charcoal-800 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* SHA-256 and Telemetry Bar */}
            {inspectDetail && (
              <div className="px-5 py-2.5 bg-charcoal-850/50 border-b border-charcoal-800 flex flex-wrap items-center justify-between gap-3 text-xs shrink-0">
                <div className="flex items-center gap-2">
                  <span className="text-charcoal-400 font-medium">SHA-256 Fingerprint:</span>
                  <code className="bg-charcoal-900 px-2 py-0.5 rounded text-copper-300 font-mono text-[11px] border border-charcoal-700">
                    {inspectDetail.sha256_hash}
                  </code>
                  <button
                    onClick={() => handleCopyHash(inspectDetail.sha256_hash || '')}
                    className="p-1 text-charcoal-400 hover:text-copper-300 transition-colors"
                    title="Copy full SHA-256 hash"
                  >
                    {copiedHash ? (
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>

                <div className="flex items-center gap-4 text-charcoal-400 text-[11px]">
                  <span>Words: <strong className="text-ivory-200">{inspectDetail.word_count}</strong></span>
                  <span>Chars: <strong className="text-ivory-200">{inspectDetail.char_count}</strong></span>
                  <span>Pages: <strong className="text-ivory-200">{inspectDetail.page_count}</strong></span>
                  {inspectDetail.processing_duration_ms !== null && (
                    <span>Extraction: <strong className="text-emerald-400">{inspectDetail.processing_duration_ms}ms</strong></span>
                  )}
                </div>
              </div>
            )}

            {/* Extraction Failure Alert */}
            {inspectDetail?.extraction_error && (
              <div className="p-4 bg-rose-950/60 border-b border-rose-800/80 flex items-center justify-between text-rose-200 text-xs shrink-0">
                <div className="flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                  <div>
                    <strong>Extraction Diagnostic:</strong> {inspectDetail.extraction_error}
                  </div>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleRetry(inspectDetail.id)}
                  disabled={isRetrying}
                  className="flex items-center gap-1.5 shrink-0 bg-rose-900/40 border-rose-700 text-rose-200"
                >
                  <RefreshCw className={`w-3 h-3 ${isRetrying ? 'animate-spin' : ''}`} /> Retry Extraction
                </Button>
              </div>
            )}

            {/* Inspector Sub-tabs */}
            <div className="flex border-b border-charcoal-800 bg-charcoal-900 px-5 pt-3 gap-6 shrink-0">
              <button
                type="button"
                onClick={() => setInspectTab('segments')}
                className={`pb-2.5 text-xs font-semibold flex items-center gap-1.5 border-b-2 transition-colors ${inspectTab === 'segments'
                    ? 'border-forest-500 text-forest-300'
                    : 'border-transparent text-charcoal-400 hover:text-ivory-300'
                  }`}
              >
                <FileText className="w-3.5 h-3.5" /> Segmented Structure ({inspectDetail?.segments.length || 0})
              </button>
              <button
                type="button"
                onClick={() => setInspectTab('raw')}
                className={`pb-2.5 text-xs font-semibold flex items-center gap-1.5 border-b-2 transition-colors ${inspectTab === 'raw'
                    ? 'border-forest-500 text-forest-300'
                    : 'border-transparent text-charcoal-400 hover:text-ivory-300'
                  }`}
              >
                <File className="w-3.5 h-3.5" /> Contiguous Raw Text
              </button>
              <button
                type="button"
                onClick={() => setInspectTab('telemetry')}
                className={`pb-2.5 text-xs font-semibold flex items-center gap-1.5 border-b-2 transition-colors ${inspectTab === 'telemetry'
                    ? 'border-forest-500 text-forest-300'
                    : 'border-transparent text-charcoal-400 hover:text-ivory-300'
                  }`}
              >
                <Hash className="w-3.5 h-3.5" /> Metadata Telemetry
              </button>
            </div>

            {/* Tab Body */}
            <div className="flex-1 overflow-y-auto p-5">
              {isInspectLoading ? (
                <div className="py-12 text-center text-charcoal-400">
                  <RefreshCw className="w-6 h-6 animate-spin mx-auto text-forest-400 mb-2" />
                  <p className="text-xs">Loading detailed content blocks...</p>
                </div>
              ) : inspectTab === 'segments' ? (
                <div className="space-y-3">
                  <div className="p-3 rounded-lg bg-charcoal-850/60 border border-charcoal-800 text-[11px] text-charcoal-300 leading-relaxed">
                    <strong className="text-ivory-200">Sentence & Block Segmentation:</strong> The
                    document parsing engine broke down this submission into discrete semantic
                    units. These blocks form the foundation for <em>Module 5: ClaimGuard AI</em> to
                    verify claims against the workspace evidence vault.
                  </div>

                  {inspectDetail?.segments && inspectDetail.segments.length > 0 ? (
                    inspectDetail.segments.map((seg) => (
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
                              className={`px-2 py-0.5 rounded font-semibold uppercase text-[10px] tracking-wider ${seg.segment_type === 'heading'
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
                            {seg.word_count} words • {seg.char_count} chars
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
                <div className="space-y-3">
                  <pre className="p-4 rounded-xl bg-charcoal-950 border border-charcoal-800 text-xs text-ivory-200 font-mono whitespace-pre-wrap leading-relaxed max-h-[450px] overflow-y-auto">
                    {inspectDetail?.raw_text || 'No raw text extracted.'}
                  </pre>
                </div>
              ) : (
                <div className="space-y-3">
                  <pre className="p-4 rounded-xl bg-charcoal-950 border border-charcoal-800 text-xs text-copper-300 font-mono whitespace-pre-wrap leading-relaxed overflow-x-auto">
                    {JSON.stringify(
                      {
                        submission_id: inspectDetail?.id,
                        workspace_id: inspectDetail?.workspace_id,
                        original_filename: inspectDetail?.original_filename,
                        mime_type: inspectDetail?.mime_type,
                        file_size_bytes: inspectDetail?.file_size_bytes,
                        sha256_hash: inspectDetail?.sha256_hash,
                        processing_duration_ms: inspectDetail?.processing_duration_ms,
                        processed_at: inspectDetail?.processed_at,
                        extraction_metadata: inspectDetail?.extraction_metadata,
                        extraction_error: inspectDetail?.extraction_error,
                      },
                      null,
                      2
                    )}
                  </pre>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="flex items-center justify-between p-4 border-t border-charcoal-800 bg-charcoal-850/60 shrink-0">
              <div className="text-[11px] text-charcoal-400">
                Created: {inspectDetail ? new Date(inspectDetail.created_at).toLocaleString() : ''}
              </div>

              <div className="flex items-center gap-2">
                {inspectDetail?.original_filename && (
                  <a
                    href={api.getSubmissionDownloadUrl(selectedWorkspaceId, inspectDetail.id)}
                    download={inspectDetail.original_filename}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-charcoal-800 text-ivory-200 hover:bg-charcoal-700 border border-charcoal-700 transition-colors"
                  >
                    <Download className="w-3.5 h-3.5" /> Download Source
                  </a>
                )}
                <Button variant="outline" size="sm" onClick={closeInspector}>
                  Close
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
