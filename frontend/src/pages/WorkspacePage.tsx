import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../context/useAuth';
import { Button } from '../components/ui/Button';
import { ConfirmModal } from '../components/ui/ConfirmModal';
import { AlertBanner } from '../components/ui/AlertBanner';

function resolvePreferredWorkspace(data: Workspace[]): Workspace | undefined {
  if (data.length === 0) return undefined;
  try {
    const urlWs = new URLSearchParams(window.location.search).get('workspace');
    const storedWs = window.sessionStorage.getItem('veriqra_workspace_id');
    const targetId = urlWs || storedWs;
    if (targetId) {
      const match = data.find((w) => w.id === targetId);
      if (match) return match;
    }
  } catch {
    // Ignore storage/URL errors
  }
  return (
    data.find((w) => w.slug === 'acuhealth-biopharma' || w.name.toLowerCase().includes('acuhealth')) ??
    data[0]
  );
}

function saveWorkspaceSelection(wsId: string): void {
  try {
    window.sessionStorage.setItem('veriqra_workspace_id', wsId);
    window.sessionStorage.removeItem('veriqra_submission_id');
    const url = new URL(window.location.href);
    url.searchParams.set('workspace', wsId);
    url.searchParams.delete('submission');
    window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
  } catch {
    // Ignore storage/history errors
  }
}
import { WorkspaceGuidelinesTab } from '../components/workspace/WorkspaceGuidelinesTab';
import { WorkspaceFactsTab } from '../components/workspace/WorkspaceFactsTab';
import { WorkspaceTermsTab } from '../components/workspace/WorkspaceTermsTab';
import { WorkspaceDisclaimersTab } from '../components/workspace/WorkspaceDisclaimersTab';
import { WorkspaceAssetsTab } from '../components/workspace/WorkspaceAssetsTab';
import { WorkspaceTeamTab } from '../components/workspace/WorkspaceTeamTab';
import {
  CreateWorkspaceModal,
  AddFactModal,
  AddTermModal,
  AddDisclaimerModal,
  AddRuleModal,
  UploadAssetModal,
} from '../components/workspace/WorkspaceModals';
import { api, ApiError } from '../services/api';
import type {
  Workspace,
  WorkspaceMember,
  WorkspaceRole,
  BrandGuideline,
  ApprovedFact,
  TerminologyRule,
  Disclaimer,
  BrandAsset,
} from '../types/api';
import {
  Building2,
  Plus,
  BookOpen,
  FileCheck2,
  FileText,
  AlertOctagon,
  Image as ImageIcon,
  Globe,
  ExternalLink,
  Palette,
  Users,
} from 'lucide-react';

type WorkspaceTab = 'guidelines' | 'facts' | 'terms' | 'disclaimers' | 'assets' | 'team';

type PendingDelete =
  | { kind: 'fact'; id: string; label: string }
  | { kind: 'term'; id: string; label: string }
  | { kind: 'disclaimer'; id: string; label: string }
  | { kind: 'asset'; id: string; label: string }
  | { kind: 'member'; id: string; label: string }
  | null;

export const WorkspacePage: React.FC = () => {
  const { user } = useAuth();
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [selectedWorkspace, setSelectedWorkspace] = useState<Workspace | null>(null);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('guidelines');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ variant: 'error' | 'success'; message: string } | null>(null);

  // Data per workspace
  const [guidelines, setGuidelines] = useState<BrandGuideline[]>([]);
  const [facts, setFacts] = useState<ApprovedFact[]>([]);
  const [terms, setTerms] = useState<TerminologyRule[]>([]);
  const [disclaimers, setDisclaimers] = useState<Disclaimer[]>([]);
  const [assets, setAssets] = useState<BrandAsset[]>([]);
  const [members, setMembers] = useState<WorkspaceMember[]>([]);

  // Modals state
  const [isNewWsOpen, setIsNewWsOpen] = useState(false);
  const [isAddRuleOpen, setIsAddRuleOpen] = useState(false);
  const [isAddFactOpen, setIsAddFactOpen] = useState(false);
  const [isAddTermOpen, setIsAddTermOpen] = useState(false);
  const [isAddDiscOpen, setIsAddDiscOpen] = useState(false);
  const [isUploadAssetOpen, setIsUploadAssetOpen] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<PendingDelete>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const loadWorkspaceDetails = useCallback(async (wsId: string) => {
    try {
      const [gData, fData, tData, dData, aData, mData] = await Promise.all([
        api.getGuidelines(wsId),
        api.getFacts(wsId),
        api.getTerms(wsId),
        api.getDisclaimers(wsId),
        api.getAssets(wsId),
        api.getWorkspaceMembers(wsId),
      ]);
      setGuidelines(gData);
      setFacts(fData);
      setTerms(tData);
      setDisclaimers(dData);
      setAssets(aData);
      setMembers(mData);
    } catch (err: unknown) {
      const apiErr = err as ApiError;
      setFeedback({ variant: 'error', message: apiErr.message || 'Failed to load workspace details.' });
    }
  }, []);

  useEffect(() => {
    let active = true;
    api
      .getWorkspaces()
      .then((data) => {
        if (!active) return;
        setWorkspaces(data);
        if (data.length > 0) {
          setSelectedWorkspace((prev) => {
            if (prev && data.some((w) => w.id === prev.id)) return prev;
            const matched = resolvePreferredWorkspace(data);
            if (matched) saveWorkspaceSelection(matched.id);
            return matched ?? null;
          });
        }
        setError(null);
      })
      .catch((err: unknown) => {
        if (!active) return;
        const apiErr = err as ApiError;
        setError(apiErr.message || 'Failed to load brand workspaces.');
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!selectedWorkspace) return;
    let active = true;
    Promise.all([
      api.getGuidelines(selectedWorkspace.id),
      api.getFacts(selectedWorkspace.id),
      api.getTerms(selectedWorkspace.id),
      api.getDisclaimers(selectedWorkspace.id),
      api.getAssets(selectedWorkspace.id),
      api.getWorkspaceMembers(selectedWorkspace.id),
    ])
      .then(([gData, fData, tData, dData, aData, mData]) => {
        if (!active) return;
        setGuidelines(gData);
        setFacts(fData);
        setTerms(tData);
        setDisclaimers(dData);
        setAssets(aData);
        setMembers(mData);
      })
      .catch((err: unknown) => {
        if (!active) return;
        const apiErr = err as ApiError;
        setFeedback({ variant: 'error', message: apiErr.message || 'Failed to load workspace details.' });
      });

    return () => {
      active = false;
    };
  }, [selectedWorkspace]);

  const currentMemberRole = members.find((m) => m.user_id === user?.id)?.role;
  const canManageWorkspace =
    user?.role === 'admin' || currentMemberRole === 'brand_manager';
  const canCreateWorkspace =
    user?.role === 'admin' || user?.role === 'brand_manager';

  const handleConfirmDelete = async () => {
    if (!selectedWorkspace || !pendingDelete) return;
    setIsDeleting(true);
    try {
      if (pendingDelete.kind === 'fact') {
        await api.deleteFact(selectedWorkspace.id, pendingDelete.id);
      } else if (pendingDelete.kind === 'term') {
        await api.deleteTerm(selectedWorkspace.id, pendingDelete.id);
      } else if (pendingDelete.kind === 'disclaimer') {
        await api.deleteDisclaimer(selectedWorkspace.id, pendingDelete.id);
      } else if (pendingDelete.kind === 'asset') {
        await api.deleteAsset(selectedWorkspace.id, pendingDelete.id);
      } else if (pendingDelete.kind === 'member') {
        await api.removeWorkspaceMember(selectedWorkspace.id, pendingDelete.id);
      }
      setPendingDelete(null);
      await loadWorkspaceDetails(selectedWorkspace.id);
      setFeedback({ variant: 'success', message: `Removed "${pendingDelete.label}".` });
    } catch (err: unknown) {
      const apiErr = err as ApiError;
      setFeedback({ variant: 'error', message: apiErr.message || 'Delete operation failed.' });
      setPendingDelete(null);
    } finally {
      setIsDeleting(false);
    }
  };

  if (isLoading && workspaces.length === 0) {
    return (
      <div className="py-24 text-center space-y-3">
        <div className="w-8 h-8 mx-auto border-2 border-verdant-600 border-t-transparent rounded-full animate-spin" />
        <p className="text-xs text-ink-400">Loading brand workspaces and guidelines...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {error && <AlertBanner variant="error" message={error} onDismiss={() => setError(null)} />}
      {feedback && (
        <AlertBanner
          variant={feedback.variant}
          message={feedback.message}
          onDismiss={() => setFeedback(null)}
        />
      )}

      {/* Top Workspace Selector & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-2xl bg-ink-900/80 backdrop-blur-md border border-ink-700/70 shadow-md">
        <div className="flex items-center gap-3.5 flex-1 min-w-0">
          <div className="w-11 h-11 rounded-xl bg-verdant-800/60 border border-verdant-600/70 flex items-center justify-center font-bold text-ivory-50 text-base shadow-sm shrink-0">
            <Building2 className="w-5 h-5 text-ivory-50" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <label htmlFor="workspace-selector" className="text-[11px] uppercase font-bold text-ink-300">
                Current Workspace:
              </label>
              <select
                id="workspace-selector"
                value={selectedWorkspace?.id || ''}
                onChange={(e) => {
                  const ws = workspaces.find((w) => w.id === e.target.value);
                  if (ws) {
                    saveWorkspaceSelection(ws.id);
                    setSelectedWorkspace(ws);
                  }
                }}
                className="bg-ink-950 border border-ink-700/80 font-semibold text-ivory-100 text-sm rounded-lg px-3 py-1.5 focus:outline-none focus:border-verdant-600"
              >
                {workspaces.length === 0 && <option value="">No assigned workspaces</option>}
                {workspaces.map((w) => (
                  <option key={w.id} value={w.id} className="bg-ink-900">
                    {w.name} ({w.industry})
                  </option>
                ))}
              </select>
            </div>
            {selectedWorkspace?.description && (
              <p className="text-xs text-ink-300 truncate mt-1 max-w-xl">
                {selectedWorkspace.description}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {selectedWorkspace?.website && (
            <a
              href={selectedWorkspace.website}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs text-amber-400 hover:text-amber-300 flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-ink-950 border border-ink-800"
            >
              <Globe className="w-3.5 h-3.5" />
              <span>Website</span>
              <ExternalLink className="w-3 h-3 text-ink-500" />
            </a>
          )}

          {canCreateWorkspace && (
            <Button
              variant="copper"
              size="sm"
              onClick={() => {
                setActionError(null);
                setIsNewWsOpen(true);
              }}
              leftIcon={<Plus className="w-4 h-4" />}
            >
              New Workspace
            </Button>
          )}
        </div>
      </div>

      {/* Workspace Metric Pills */}
      {selectedWorkspace && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
          <div className="p-3.5 rounded-xl bg-ink-900 border border-ink-800 flex items-center justify-between">
            <div>
              <p className="text-[10px] uppercase font-bold text-ink-300">Brand Rules</p>
              <p className="text-lg font-bold text-ivory-100 mt-0.5">
                {guidelines.reduce((acc, g) => acc + g.rules.length, 0)}
              </p>
            </div>
            <BookOpen className="w-5 h-5 text-verdant-400" />
          </div>

          <div className="p-3.5 rounded-xl bg-ink-900 border border-ink-800 flex items-center justify-between">
            <div>
              <p className="text-[10px] uppercase font-bold text-ink-300">Verified Facts</p>
              <p className="text-lg font-bold text-emerald-400 mt-0.5">
                {facts.filter((f) => f.is_valid && !f.is_expired).length}
              </p>
            </div>
            <FileCheck2 className="w-5 h-5 text-emerald-400" />
          </div>

          <div className="p-3.5 rounded-xl bg-ink-900 border border-ink-800 flex items-center justify-between">
            <div>
              <p className="text-[10px] uppercase font-bold text-ink-300">Terminology Rules</p>
              <p className="text-lg font-bold text-ivory-100 mt-0.5">{terms.length}</p>
            </div>
            <AlertOctagon className="w-5 h-5 text-amber-400" />
          </div>

          <div className="p-3.5 rounded-xl bg-ink-900 border border-ink-800 flex items-center justify-between">
            <div>
              <p className="text-[10px] uppercase font-bold text-ink-300">Disclaimers</p>
              <p className="text-lg font-bold text-ivory-100 mt-0.5">{disclaimers.length}</p>
            </div>
            <FileText className="w-5 h-5 text-ink-300" />
          </div>

          <div className="p-3.5 rounded-xl bg-ink-900 border border-ink-800 flex items-center justify-between">
            <div>
              <p className="text-[10px] uppercase font-bold text-ink-300">Brand Assets</p>
              <p className="text-lg font-bold text-ivory-100 mt-0.5">{assets.length}</p>
            </div>
            <ImageIcon className="w-5 h-5 text-verdant-300" />
          </div>
        </div>
      )}

      {/* Main Tabbed Management Navigation */}
      <div className="border-b border-ink-800 flex flex-wrap gap-1.5 pb-2 text-xs select-none" role="tablist" aria-label="Workspace sections">
        {(
          [
            { id: 'guidelines', label: 'Guidelines & Tone', icon: BookOpen, count: guidelines.reduce((a, b) => a + b.rules.length, 0) },
            { id: 'facts', label: 'Approved Facts', icon: FileCheck2, count: facts.length },
            { id: 'terms', label: 'Terminology & Lexicon', icon: AlertOctagon, count: terms.length },
            { id: 'disclaimers', label: 'Disclaimers & Legal', icon: FileText, count: disclaimers.length },
            { id: 'assets', label: 'Brand Assets', icon: Palette, count: assets.length },
            { id: 'team', label: 'Team Access', icon: Users, count: members.length },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-lg font-semibold transition-all shrink-0 ${
                isActive
                  ? 'bg-verdant-900/80 text-verdant-200 border border-verdant-700/60 shadow-sm'
                  : 'text-ink-300 hover:text-ivory-100 hover:bg-ink-850 border border-transparent'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
              <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-ink-800 text-ink-300">
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {selectedWorkspace && activeTab === 'guidelines' && (
        <WorkspaceGuidelinesTab
          guidelines={guidelines}
          canManage={canManageWorkspace}
          onAddRuleClick={() => {
            setActionError(null);
            setIsAddRuleOpen(true);
          }}
        />
      )}

      {selectedWorkspace && activeTab === 'facts' && (
        <WorkspaceFactsTab
          facts={facts}
          canManage={canManageWorkspace}
          onAddFactClick={() => {
            setActionError(null);
            setIsAddFactOpen(true);
          }}
          onDeleteFact={(f) => setPendingDelete({ kind: 'fact', id: f.id, label: f.title })}
        />
      )}

      {selectedWorkspace && activeTab === 'terms' && (
        <WorkspaceTermsTab
          terms={terms}
          canManage={canManageWorkspace}
          onAddTermClick={() => {
            setActionError(null);
            setIsAddTermOpen(true);
          }}
          onDeleteTerm={(t) => setPendingDelete({ kind: 'term', id: t.id, label: t.term })}
        />
      )}

      {selectedWorkspace && activeTab === 'disclaimers' && (
        <WorkspaceDisclaimersTab
          disclaimers={disclaimers}
          canManage={canManageWorkspace}
          onAddDisclaimerClick={() => {
            setActionError(null);
            setIsAddDiscOpen(true);
          }}
          onDeleteDisclaimer={(d) => setPendingDelete({ kind: 'disclaimer', id: d.id, label: d.title })}
        />
      )}

      {selectedWorkspace && activeTab === 'assets' && (
        <WorkspaceAssetsTab
          assets={assets}
          canManage={canManageWorkspace}
          onUploadAssetClick={() => {
            setActionError(null);
            setIsUploadAssetOpen(true);
          }}
          onDownloadAsset={async (a) => {
            try {
              await api.downloadProtectedFile(a.file_url, a.file_name);
            } catch (err: unknown) {
              const apiErr = err as ApiError;
              setFeedback({ variant: 'error', message: apiErr.message || 'Asset download failed.' });
            }
          }}
          onDeleteAsset={(a) => setPendingDelete({ kind: 'asset', id: a.id, label: a.name })}
        />
      )}

      {selectedWorkspace && activeTab === 'team' && (
        <WorkspaceTeamTab
          members={members}
          canManage={canManageWorkspace}
          onAssignMember={async (email: string, role: WorkspaceRole) => {
            setFeedback(null);
            try {
              await api.assignWorkspaceMemberByEmail(selectedWorkspace.id, email, role);
              await loadWorkspaceDetails(selectedWorkspace.id);
              setFeedback({ variant: 'success', message: `Assigned ${email} as ${role.replace('_', ' ')}.` });
            } catch (err: unknown) {
              const apiErr = err as ApiError;
              setFeedback({ variant: 'error', message: apiErr.message || 'Failed to assign workspace member.' });
            }
          }}
          onRemoveMember={(m) =>
            setPendingDelete({
              kind: 'member',
              id: m.user_id,
              label: m.user?.full_name || m.user_id,
            })
          }
        />
      )}

      {isNewWsOpen && (
        <CreateWorkspaceModal
          isOpen={isNewWsOpen}
          onClose={() => setIsNewWsOpen(false)}
          isSubmitting={isSubmitting}
          error={actionError}
          onSubmit={async (data) => {
            setIsSubmitting(true);
            setActionError(null);
            try {
              const newWs = await api.createWorkspace({
                name: data.name,
                description: data.description || undefined,
                industry: data.industry,
                website: data.website || undefined,
              });
              const updatedList = await api.getWorkspaces();
              setWorkspaces(updatedList);
              setSelectedWorkspace(newWs);
              setIsNewWsOpen(false);
            } catch (err: unknown) {
              const apiErr = err as ApiError;
              setActionError(apiErr.message || 'Failed to create workspace.');
            } finally {
              setIsSubmitting(false);
            }
          }}
        />
      )}

      {isAddFactOpen && selectedWorkspace && (
        <AddFactModal
          isOpen={isAddFactOpen}
          onClose={() => setIsAddFactOpen(false)}
          defaultOwner={user?.full_name || 'Medical Affairs'}
          isSubmitting={isSubmitting}
          error={actionError}
          onSubmit={async (data) => {
            setIsSubmitting(true);
            setActionError(null);
            try {
              await api.createFact(selectedWorkspace.id, { ...data, version: '1.0' });
              setIsAddFactOpen(false);
              await loadWorkspaceDetails(selectedWorkspace.id);
            } catch (err: unknown) {
              const apiErr = err as ApiError;
              setActionError(apiErr.message || 'Failed to add approved fact.');
            } finally {
              setIsSubmitting(false);
            }
          }}
        />
      )}

      {isAddTermOpen && selectedWorkspace && (
        <AddTermModal
          isOpen={isAddTermOpen}
          onClose={() => setIsAddTermOpen(false)}
          isSubmitting={isSubmitting}
          error={actionError}
          onSubmit={async (data) => {
            setIsSubmitting(true);
            setActionError(null);
            try {
              await api.createTerm(selectedWorkspace.id, data);
              setIsAddTermOpen(false);
              await loadWorkspaceDetails(selectedWorkspace.id);
            } catch (err: unknown) {
              const apiErr = err as ApiError;
              setActionError(apiErr.message || 'Failed to add terminology rule.');
            } finally {
              setIsSubmitting(false);
            }
          }}
        />
      )}

      {isAddDiscOpen && selectedWorkspace && (
        <AddDisclaimerModal
          isOpen={isAddDiscOpen}
          onClose={() => setIsAddDiscOpen(false)}
          isSubmitting={isSubmitting}
          error={actionError}
          onSubmit={async (data) => {
            setIsSubmitting(true);
            setActionError(null);
            try {
              await api.createDisclaimer(selectedWorkspace.id, { ...data, version: '1.0' });
              setIsAddDiscOpen(false);
              await loadWorkspaceDetails(selectedWorkspace.id);
            } catch (err: unknown) {
              const apiErr = err as ApiError;
              setActionError(apiErr.message || 'Failed to add disclaimer.');
            } finally {
              setIsSubmitting(false);
            }
          }}
        />
      )}

      {isAddRuleOpen && selectedWorkspace && guidelines.length > 0 && (
        <AddRuleModal
          isOpen={isAddRuleOpen}
          onClose={() => setIsAddRuleOpen(false)}
          isSubmitting={isSubmitting}
          error={actionError}
          onSubmit={async (data) => {
            setIsSubmitting(true);
            setActionError(null);
            try {
              await api.addGuidelineRule(selectedWorkspace.id, guidelines[0].id, data);
              setIsAddRuleOpen(false);
              await loadWorkspaceDetails(selectedWorkspace.id);
            } catch (err: unknown) {
              const apiErr = err as ApiError;
              setActionError(apiErr.message || 'Failed to add rule.');
            } finally {
              setIsSubmitting(false);
            }
          }}
        />
      )}

      {isUploadAssetOpen && selectedWorkspace && (
        <UploadAssetModal
          isOpen={isUploadAssetOpen}
          onClose={() => setIsUploadAssetOpen(false)}
          isSubmitting={isSubmitting}
          error={actionError}
          onSubmit={async (data) => {
            setIsSubmitting(true);
            setActionError(null);
            try {
              const formData = new FormData();
              formData.append('name', data.name);
              formData.append('asset_type', data.asset_type);
              formData.append('file', data.file);
              await api.uploadAsset(selectedWorkspace.id, formData);
              setIsUploadAssetOpen(false);
              await loadWorkspaceDetails(selectedWorkspace.id);
            } catch (err: unknown) {
              const apiErr = err as ApiError;
              setActionError(apiErr.message || 'Asset upload failed.');
            } finally {
              setIsSubmitting(false);
            }
          }}
        />
      )}

      <ConfirmModal
        isOpen={pendingDelete !== null}
        onClose={() => setPendingDelete(null)}
        onConfirm={handleConfirmDelete}
        title="Confirm Removal"
        message={
          pendingDelete
            ? `Are you sure you want to remove "${pendingDelete.label}"? This action cannot be undone.`
            : ''
        }
        isLoading={isDeleting}
      />
    </div>
  );
};