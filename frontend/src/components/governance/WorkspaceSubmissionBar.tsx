import React, { createContext, useContext, useEffect, useState } from 'react';
import { api, ApiError } from '../../services/api';
import type { Workspace } from '../../types/api';
import type { ContentSubmissionListItem } from '../../types/submission';
import { Building2, FileText, ChevronRight } from 'lucide-react';

const WS_STORAGE_KEY = 'veriqra_workspace_id';
const SUB_STORAGE_KEY = 'veriqra_submission_id';

interface PipelineStage {
  id: string;
  step: string;
  label: string;
}

const PIPELINE_STAGES: PipelineStage[] = [
  { id: 'submission', step: '01', label: 'Ingest' },
  { id: 'claimguard', step: '02', label: 'Verify' },
  { id: 'repair', step: '03', label: 'Repair' },
  { id: 'review', step: '04', label: 'Review' },
  { id: 'passport', step: '05', label: 'Passport' },
];

const PipelineNavigationContext = createContext<{
  currentView?: string;
  onNavigate?: (viewId: string) => void;
}>({});

export const PipelineNavigationProvider: React.FC<{
  currentView?: string;
  onNavigate?: (viewId: string) => void;
  children: React.ReactNode;
}> = ({ currentView, onNavigate, children }) => (
  <PipelineNavigationContext.Provider value={{ currentView, onNavigate }}>
    {children}
  </PipelineNavigationContext.Provider>
);

function readSearchParam(primary: string, fallback?: string): string {
  if (typeof window === 'undefined') return '';
  try {
    const params = new URLSearchParams(window.location.search);
    return params.get(primary) || (fallback ? params.get(fallback) || '' : '');
  } catch {
    return '';
  }
}

function safeStorageGet(key: string): string {
  if (typeof window === 'undefined') return '';
  try {
    return window.sessionStorage.getItem(key) || '';
  } catch {
    return '';
  }
}

function safeStorageSet(key: string, value: string): void {
  if (typeof window === 'undefined') return;
  try {
    if (value) {
      window.sessionStorage.setItem(key, value);
    } else {
      window.sessionStorage.removeItem(key);
    }
  } catch {
    // Ignore storage quota or sandbox restrictions
  }
}

function persistPipelineSelection(workspaceId: string, submissionId?: string): void {
  safeStorageSet(WS_STORAGE_KEY, workspaceId);
  if (submissionId !== undefined) {
    safeStorageSet(SUB_STORAGE_KEY, submissionId);
  }
  if (typeof window === 'undefined') return;
  try {
    const url = new URL(window.location.href);
    if (workspaceId) {
      url.searchParams.set('workspace', workspaceId);
    } else {
      url.searchParams.delete('workspace');
    }
    url.searchParams.delete('workspaceId');

    if (submissionId !== undefined) {
      if (submissionId) {
        url.searchParams.set('submission', submissionId);
      } else {
        url.searchParams.delete('submission');
      }
      url.searchParams.delete('submissionId');
    }
    window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
  } catch {
    // Ignore history API restrictions
  }
}

function pickPreferredWorkspaceId(workspaces: Workspace[], currentId?: string): string {
  if (workspaces.length === 0) return '';
  if (currentId && workspaces.some((w) => w.id === currentId)) {
    return currentId;
  }
  const urlWs = readSearchParam('workspace', 'workspaceId');
  if (urlWs && workspaces.some((w) => w.id === urlWs)) {
    return urlWs;
  }
  const storedWs = safeStorageGet(WS_STORAGE_KEY);
  if (storedWs && workspaces.some((w) => w.id === storedWs)) {
    return storedWs;
  }
  const acuhealth = workspaces.find(
    (w) => w.slug === 'acuhealth-biopharma' || w.name.toLowerCase().includes('acuhealth')
  );
  return acuhealth ? acuhealth.id : workspaces[0].id;
}

function pickPreferredSubmissionId(
  items: ContentSubmissionListItem[],
  currentId?: string
): string {
  if (items.length === 0) return '';
  if (currentId && items.some((s) => s.id === currentId)) {
    return currentId;
  }
  const urlSub = readSearchParam('submission', 'submissionId');
  if (urlSub && items.some((s) => s.id === urlSub)) {
    return urlSub;
  }
  const storedSub = safeStorageGet(SUB_STORAGE_KEY);
  if (storedSub && items.some((s) => s.id === storedSub)) {
    return storedSub;
  }
  return items[0].id;
}

interface PipelineStepperProps {
  currentView?: string;
  onNavigate?: (viewId: string) => void;
}

export const PipelineStepper: React.FC<PipelineStepperProps> = ({
  currentView,
  onNavigate,
}) => {
  const ctx = useContext(PipelineNavigationContext);
  const activeStage = currentView || ctx.currentView;
  const navigateHandler = onNavigate || ctx.onNavigate;

  const handleStepClick = (stageId: string) => {
    if (navigateHandler) {
      navigateHandler(stageId);
    } else if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('veriqra:navigate', { detail: stageId }));
    }
  };

  return (
    <nav
      aria-label="Governance pipeline stages"
      className="flex flex-wrap items-center gap-1 pt-2.5 border-t border-ink-800/80"
    >
      <span className="text-[10px] font-bold uppercase tracking-wider text-ink-300 mr-1.5">
        Pipeline:
      </span>
      {PIPELINE_STAGES.map((stage, idx) => {
        const isCurrent = activeStage === stage.id;
        return (
          <React.Fragment key={stage.id}>
            <button
              type="button"
              onClick={() => handleStepClick(stage.id)}
              aria-current={isCurrent ? 'step' : undefined}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors ${
                isCurrent
                  ? 'bg-verdant-900/80 border-verdant-600/70 text-verdant-100 shadow-sm'
                  : 'bg-ink-850/90 border-ink-700/80 text-ink-300 hover:text-ivory-100 hover:border-ink-600'
              }`}
            >
              <span
                className={`font-mono text-[10px] ${
                  isCurrent ? 'text-verdant-300 font-bold' : 'text-amber-400'
                }`}
              >
                {stage.step}
              </span>
              <span>{stage.label}</span>
            </button>
            {idx < PIPELINE_STAGES.length - 1 && (
              <ChevronRight className="w-3 h-3 text-ink-500 shrink-0 hidden sm:inline" />
            )}
          </React.Fragment>
        );
      })}
    </nav>
  );
};

interface WorkspaceSubmissionBarProps {
  selectedWorkspaceId: string;
  onWorkspaceChange: (wsId: string) => void;
  selectedSubmissionId?: string;
  onSubmissionChange?: (subId: string) => void;
  showSubmissionSelector?: boolean;
  filterSubmissionType?: string;
  onError?: (msg: string) => void;
  rightSlot?: React.ReactNode;
  onNavigate?: (v: string) => void;
  currentView?: string;
}

export const WorkspaceSubmissionBar: React.FC<WorkspaceSubmissionBarProps> = ({
  selectedWorkspaceId,
  onWorkspaceChange,
  selectedSubmissionId,
  onSubmissionChange,
  showSubmissionSelector = true,
  filterSubmissionType,
  onError,
  rightSlot,
  onNavigate,
  currentView,
}) => {
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [submissions, setSubmissions] = useState<ContentSubmissionListItem[]>([]);

  useEffect(() => {
    let active = true;
    api
      .getWorkspaces()
      .then((wsList) => {
        if (!active) return;
        setWorkspaces(wsList);
        if (wsList.length > 0) {
          const preferred = pickPreferredWorkspaceId(wsList, selectedWorkspaceId);
          if (preferred && preferred !== selectedWorkspaceId) {
            persistPipelineSelection(preferred);
            onWorkspaceChange(preferred);
          } else if (selectedWorkspaceId) {
            persistPipelineSelection(selectedWorkspaceId);
          }
        }
      })
      .catch((err: unknown) => {
        if (!active) return;
        const apiErr = err as ApiError;
        onError?.(apiErr.message || 'Failed to load workspaces.');
      });
    return () => {
      active = false;
    };
  }, [selectedWorkspaceId, onWorkspaceChange, onError]);

  useEffect(() => {
    if (!showSubmissionSelector || !selectedWorkspaceId || !onSubmissionChange) return;
    let active = true;
    api
      .getSubmissions(selectedWorkspaceId, {
        submission_type: filterSubmissionType,
        limit: 100,
      })
      .then((res) => {
        if (!active) return;
        setSubmissions(res.items);
        if (res.items.length > 0) {
          const preferredSub = pickPreferredSubmissionId(res.items, selectedSubmissionId);
          if (preferredSub && preferredSub !== selectedSubmissionId) {
            persistPipelineSelection(selectedWorkspaceId, preferredSub);
            onSubmissionChange(preferredSub);
          } else if (selectedSubmissionId) {
            persistPipelineSelection(selectedWorkspaceId, selectedSubmissionId);
          }
        } else {
          persistPipelineSelection(selectedWorkspaceId, '');
          if (selectedSubmissionId !== '') {
            onSubmissionChange('');
          }
        }
      })
      .catch((err: unknown) => {
        if (!active) return;
        const apiErr = err as ApiError;
        onError?.(apiErr.message || 'Failed to load submissions.');
      });
    return () => {
      active = false;
    };
  }, [
    showSubmissionSelector,
    selectedWorkspaceId,
    filterSubmissionType,
    selectedSubmissionId,
    onSubmissionChange,
    onError,
  ]);

  const handleWorkspaceSelect = (wsId: string) => {
    persistPipelineSelection(wsId, '');
    onWorkspaceChange(wsId);
  };

  const handleSubmissionSelect = (subId: string) => {
    persistPipelineSelection(selectedWorkspaceId, subId);
    onSubmissionChange?.(subId);
  };

  return (
    <div className="flex flex-col gap-3 p-4 rounded-xl bg-ink-900/80 backdrop-blur-md border border-ink-700/70">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 bg-ink-850 px-3 py-1.5 rounded-lg border border-ink-700/80">
            <Building2 className="w-4 h-4 text-amber-400 shrink-0" />
            <label htmlFor="gov-ws-select" className="text-xs text-ink-300 font-medium">
              Workspace:
            </label>
            <select
              id="gov-ws-select"
              value={selectedWorkspaceId}
              onChange={(e) => handleWorkspaceSelect(e.target.value)}
              className="bg-transparent text-xs font-semibold text-ivory-100 focus:outline-none cursor-pointer"
            >
              {workspaces.length === 0 && <option value="">No workspaces</option>}
              {workspaces.map((ws) => (
                <option key={ws.id} value={ws.id} className="bg-ink-900">
                  {ws.name}
                </option>
              ))}
            </select>
          </div>

          {showSubmissionSelector && onSubmissionChange && (
            <div className="flex items-center gap-2 bg-ink-850 px-3 py-1.5 rounded-lg border border-ink-700/80 max-w-full">
              <FileText className="w-4 h-4 text-verdant-400 shrink-0" />
              <label htmlFor="gov-sub-select" className="text-xs text-ink-300 font-medium">
                Submission:
              </label>
              <select
                id="gov-sub-select"
                value={selectedSubmissionId || ''}
                onChange={(e) => handleSubmissionSelect(e.target.value)}
                className="bg-transparent text-xs font-semibold text-ivory-100 focus:outline-none cursor-pointer max-w-[260px] truncate"
              >
                {submissions.length === 0 && <option value="">No submissions available</option>}
                {submissions.map((sub) => (
                  <option key={sub.id} value={sub.id} className="bg-ink-900">
                    {sub.title} ({sub.channel.replace(/_/g, ' ')})
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {rightSlot && <div className="flex flex-wrap items-center gap-2">{rightSlot}</div>}
      </div>

      <PipelineStepper currentView={currentView} onNavigate={onNavigate} />
    </div>
  );
};