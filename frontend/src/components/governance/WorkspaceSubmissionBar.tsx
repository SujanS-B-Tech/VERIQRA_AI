import React, { useEffect, useState } from 'react';
import { api, ApiError } from '../../services/api';
import type { Workspace } from '../../types/api';
import type { ContentSubmissionListItem } from '../../types/submission';
import { Building2, FileText } from 'lucide-react';

interface WorkspaceSubmissionBarProps {
  selectedWorkspaceId: string;
  onWorkspaceChange: (wsId: string) => void;
  selectedSubmissionId?: string;
  onSubmissionChange?: (subId: string) => void;
  showSubmissionSelector?: boolean;
  filterSubmissionType?: string;
  onError?: (msg: string) => void;
  rightSlot?: React.ReactNode;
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
        if (wsList.length > 0 && !selectedWorkspaceId) {
          onWorkspaceChange(wsList[0].id);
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
        if (res.items.length > 0 && !res.items.some((s) => s.id === selectedSubmissionId)) {
          onSubmissionChange(res.items[0].id);
        } else if (res.items.length === 0) {
          onSubmissionChange('');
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
  }, [showSubmissionSelector, selectedWorkspaceId, filterSubmissionType, selectedSubmissionId, onSubmissionChange, onError]);

  return (
    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 p-4 rounded-xl bg-charcoal-900 border border-charcoal-800">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2 bg-charcoal-850 px-3 py-1.5 rounded-lg border border-charcoal-700/80">
          <Building2 className="w-4 h-4 text-copper-400 shrink-0" />
          <label htmlFor="gov-ws-select" className="text-xs text-charcoal-300 font-medium">
            Workspace:
          </label>
          <select
            id="gov-ws-select"
            value={selectedWorkspaceId}
            onChange={(e) => onWorkspaceChange(e.target.value)}
            className="bg-transparent text-xs font-semibold text-ivory-100 focus:outline-none cursor-pointer"
          >
            {workspaces.length === 0 && <option value="">No workspaces</option>}
            {workspaces.map((ws) => (
              <option key={ws.id} value={ws.id} className="bg-charcoal-900">
                {ws.name}
              </option>
            ))}
          </select>
        </div>

        {showSubmissionSelector && onSubmissionChange && (
          <div className="flex items-center gap-2 bg-charcoal-850 px-3 py-1.5 rounded-lg border border-charcoal-700/80 max-w-full">
            <FileText className="w-4 h-4 text-forest-400 shrink-0" />
            <label htmlFor="gov-sub-select" className="text-xs text-charcoal-300 font-medium">
              Submission:
            </label>
            <select
              id="gov-sub-select"
              value={selectedSubmissionId || ''}
              onChange={(e) => onSubmissionChange(e.target.value)}
              className="bg-transparent text-xs font-semibold text-ivory-100 focus:outline-none cursor-pointer max-w-[260px] truncate"
            >
              {submissions.length === 0 && <option value="">No submissions available</option>}
              {submissions.map((sub) => (
                <option key={sub.id} value={sub.id} className="bg-charcoal-900">
                  {sub.title} ({sub.channel.replace(/_/g, ' ')})
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {rightSlot && <div className="flex flex-wrap items-center gap-2">{rightSlot}</div>}
    </div>
  );
};
