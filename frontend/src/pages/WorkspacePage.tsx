import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import { Card, CardHeader, CardTitle, CardContent } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { api, ApiError } from '../services/api';
import type {
  Workspace,
  BrandGuideline,
  ApprovedFact,
  TerminologyRule,
  Disclaimer,
  BrandAsset,
  RuleCategory,
  RuleType,
  RuleSeverity,
  FactStatus,
  TermType,
  DisclaimerType,
  AssetType,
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
  CheckCircle2,
  XCircle,
  Trash2,
  X,
  Upload,
  Palette,
  Sparkles,
} from 'lucide-react';

export const WorkspacePage: React.FC = () => {
  const { user } = useAuth();
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [selectedWorkspace, setSelectedWorkspace] = useState<Workspace | null>(null);
  const [activeTab, setActiveTab] = useState<'guidelines' | 'facts' | 'terms' | 'disclaimers' | 'assets' | 'team'>('guidelines');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Data per workspace
  const [guidelines, setGuidelines] = useState<BrandGuideline[]>([]);
  const [facts, setFacts] = useState<ApprovedFact[]>([]);
  const [terms, setTerms] = useState<TerminologyRule[]>([]);
  const [disclaimers, setDisclaimers] = useState<Disclaimer[]>([]);
  const [assets, setAssets] = useState<BrandAsset[]>([]);

  // Modals state
  const [isNewWsOpen, setIsNewWsOpen] = useState(false);
  const [isAddRuleOpen, setIsAddRuleOpen] = useState(false);
  const [isAddFactOpen, setIsAddFactOpen] = useState(false);
  const [isAddTermOpen, setIsAddTermOpen] = useState(false);
  const [isAddDiscOpen, setIsAddDiscOpen] = useState(false);
  const [isUploadAssetOpen, setIsUploadAssetOpen] = useState(false);

  // Form states
  const [wsName, setWsName] = useState('');
  const [wsDesc, setWsDesc] = useState('');
  const [wsIndustry, setWsIndustry] = useState('Healthcare & Biotech');
  const [wsWebsite, setWsWebsite] = useState('');

  // Fact Form
  const [factTitle, setFactTitle] = useState('');
  const [factStatement, setFactStatement] = useState('');
  const [factSource, setFactSource] = useState('');
  const [factRef, setFactRef] = useState('');
  const [factStatus, setFactStatus] = useState<FactStatus>('verified');
  const [factOwner, setFactOwner] = useState(user?.full_name || 'Medical Affairs');

  // Term Form
  const [termText, setTermText] = useState('');
  const [termType, setTermType] = useState<TermType>('prohibited_word');
  const [termAlt, setTermAlt] = useState('');
  const [termNotes, setTermNotes] = useState('');
  const [termSeverity, setTermSeverity] = useState<RuleSeverity>('critical');

  // Disclaimer Form
  const [discTitle, setDiscTitle] = useState('');
  const [discType, setDiscType] = useState<DisclaimerType>('mandatory');
  const [discStatement, setDiscStatement] = useState('');
  const [discChannels, setDiscChannels] = useState('landing_page, social_media');

  // Rule Form
  const [ruleCategory, setRuleCategory] = useState<RuleCategory>('tone');
  const [ruleType, setRuleType] = useState<RuleType>('mandatory');
  const [ruleSeverity, setRuleSeverity] = useState<RuleSeverity>('high');
  const [ruleTitle, setRuleTitle] = useState('');
  const [ruleInstruction, setRuleInstruction] = useState('');
  const [rulePositive, setRulePositive] = useState('');
  const [ruleNegative, setRuleNegative] = useState('');

  // Asset Upload
  const [assetName, setAssetName] = useState('');
  const [assetType, setAssetType] = useState<AssetType>('logo');
  const [uploadFile, setUploadFile] = useState<File | null>(null);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const fetchWorkspaces = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await api.getWorkspaces();
      setWorkspaces(data);
      if (data.length > 0 && !selectedWorkspace) {
        setSelectedWorkspace(data[0]);
      }
    } catch (err: unknown) {
      const apiErr = err as ApiError;
      setError(apiErr.message || 'Failed to load brand workspaces.');
    } finally {
      setIsLoading(false);
    }
  }, [selectedWorkspace]);

  useEffect(() => {
    fetchWorkspaces();
  }, [fetchWorkspaces]);

  const loadWorkspaceDetails = useCallback(async (wsId: string) => {
    try {
      const [gData, fData, tData, dData, aData] = await Promise.all([
        api.getGuidelines(wsId),
        api.getFacts(wsId),
        api.getTerms(wsId),
        api.getDisclaimers(wsId),
        api.getAssets(wsId),
      ]);
      setGuidelines(gData);
      setFacts(fData);
      setTerms(tData);
      setDisclaimers(dData);
      setAssets(aData);
    } catch (err: unknown) {
      const apiErr = err as ApiError;
      console.error('Failed to load workspace data:', apiErr);
    }
  }, []);

  useEffect(() => {
    if (selectedWorkspace) {
      loadWorkspaceDetails(selectedWorkspace.id);
    }
  }, [selectedWorkspace, loadWorkspaceDetails]);

  // Submit Handlers
  const handleCreateWorkspace = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setActionError(null);
    try {
      const newWs = await api.createWorkspace({
        name: wsName,
        description: wsDesc,
        industry: wsIndustry,
        website: wsWebsite,
      });
      setIsNewWsOpen(false);
      setWsName('');
      setWsDesc('');
      setWsWebsite('');
      await fetchWorkspaces();
      setSelectedWorkspace(newWs);
    } catch (err: unknown) {
      const apiErr = err as ApiError;
      setActionError(apiErr.message || 'Failed to create workspace.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAddFact = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedWorkspace) return;
    setIsSubmitting(true);
    setActionError(null);
    try {
      await api.createFact(selectedWorkspace.id, {
        title: factTitle,
        statement: factStatement,
        source_name: factSource,
        source_url_or_ref: factRef,
        status: factStatus,
        responsible_owner: factOwner,
        version: '1.0',
      });
      setIsAddFactOpen(false);
      setFactTitle('');
      setFactStatement('');
      setFactSource('');
      setFactRef('');
      loadWorkspaceDetails(selectedWorkspace.id);
    } catch (err: unknown) {
      const apiErr = err as ApiError;
      setActionError(apiErr.message || 'Failed to add approved fact.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAddTerm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedWorkspace) return;
    setIsSubmitting(true);
    setActionError(null);
    try {
      await api.createTerm(selectedWorkspace.id, {
        term: termText,
        term_type: termType,
        preferred_alternative: termAlt,
        context_notes: termNotes,
        severity: termSeverity,
      });
      setIsAddTermOpen(false);
      setTermText('');
      setTermAlt('');
      setTermNotes('');
      loadWorkspaceDetails(selectedWorkspace.id);
    } catch (err: unknown) {
      const apiErr = err as ApiError;
      setActionError(apiErr.message || 'Failed to add terminology rule.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAddDisclaimer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedWorkspace) return;
    setIsSubmitting(true);
    setActionError(null);
    try {
      const channels = discChannels.split(',').map((c) => c.trim()).filter(Boolean);
      await api.createDisclaimer(selectedWorkspace.id, {
        title: discTitle,
        disclaimer_type: discType,
        statement: discStatement,
        target_channels: channels,
        version: '1.0',
      });
      setIsAddDiscOpen(false);
      setDiscTitle('');
      setDiscStatement('');
      loadWorkspaceDetails(selectedWorkspace.id);
    } catch (err: unknown) {
      const apiErr = err as ApiError;
      setActionError(apiErr.message || 'Failed to add disclaimer.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAddRule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedWorkspace || guidelines.length === 0) return;
    setIsSubmitting(true);
    setActionError(null);
    try {
      const guideId = guidelines[0].id;
      await api.addGuidelineRule(selectedWorkspace.id, guideId, {
        category: ruleCategory,
        rule_type: ruleType,
        severity: ruleSeverity,
        title: ruleTitle,
        instruction: ruleInstruction,
        examples_positive: rulePositive,
        examples_negative: ruleNegative,
      });
      setIsAddRuleOpen(false);
      setRuleTitle('');
      setRuleInstruction('');
      setRulePositive('');
      setRuleNegative('');
      loadWorkspaceDetails(selectedWorkspace.id);
    } catch (err: unknown) {
      const apiErr = err as ApiError;
      setActionError(apiErr.message || 'Failed to add rule.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUploadAsset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedWorkspace || !uploadFile) return;
    setIsSubmitting(true);
    setActionError(null);
    try {
      const formData = new FormData();
      formData.append('name', assetName);
      formData.append('asset_type', assetType);
      formData.append('file', uploadFile);

      await api.uploadAsset(selectedWorkspace.id, formData);
      setIsUploadAssetOpen(false);
      setAssetName('');
      setUploadFile(null);
      loadWorkspaceDetails(selectedWorkspace.id);
    } catch (err: unknown) {
      const apiErr = err as ApiError;
      setActionError(apiErr.message || 'Asset upload failed.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteFact = async (factId: string) => {
    if (!selectedWorkspace || !confirm('Delete this approved fact?')) return;
    try {
      await api.deleteFact(selectedWorkspace.id, factId);
      loadWorkspaceDetails(selectedWorkspace.id);
    } catch (err: unknown) {
      const apiErr = err as ApiError;
      alert(`Error deleting fact: ${apiErr.message}`);
    }
  };

  const handleDeleteTerm = async (termId: string) => {
    if (!selectedWorkspace || !confirm('Delete this terminology rule?')) return;
    try {
      await api.deleteTerm(selectedWorkspace.id, termId);
      loadWorkspaceDetails(selectedWorkspace.id);
    } catch (err: unknown) {
      const apiErr = err as ApiError;
      alert(`Error deleting term: ${apiErr.message}`);
    }
  };

  const isManagerOrAdmin = user?.role === 'admin' || user?.role === 'brand_manager';

  if (isLoading && workspaces.length === 0) {
    return (
      <div className="py-24 text-center space-y-3">
        <div className="w-8 h-8 mx-auto border-2 border-forest-600 border-t-transparent rounded-full animate-spin" />
        <p className="text-xs text-charcoal-400">Loading brand workspaces and guidelines...</p>
      </div>
    );
  }

  return (
    <div className="space-y-8 animate-fade-in">
      {error && (
        <div className="p-4 rounded-xl bg-rose-950/40 border border-rose-800 text-xs text-rose-300">
          {error}
        </div>
      )}
      {/* Top Workspace Selector & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-2xl bg-charcoal-900 border border-charcoal-800 shadow-md">
        <div className="flex items-center gap-3.5 flex-1 min-w-0">
          <div className="w-11 h-11 rounded-xl bg-forest-800 border border-forest-600/70 flex items-center justify-center font-bold text-ivory-50 text-base shadow-sm shrink-0">
            <Building2 className="w-5 h-5 text-ivory-50" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-[11px] uppercase font-bold text-charcoal-400">Current Workspace:</span>
              <select
                value={selectedWorkspace?.id || ''}
                onChange={(e) => {
                  const ws = workspaces.find((w) => w.id === e.target.value);
                  if (ws) setSelectedWorkspace(ws);
                }}
                className="bg-charcoal-950 border border-charcoal-750 font-semibold text-ivory-100 text-sm rounded-lg px-3 py-1.5 focus:outline-none focus:border-forest-600"
              >
                {workspaces.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name} ({w.industry})
                  </option>
                ))}
              </select>
            </div>
            {selectedWorkspace?.description && (
              <p className="text-xs text-charcoal-300 truncate mt-1 max-w-xl">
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
              className="text-xs text-copper-400 hover:text-copper-300 flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-charcoal-950 border border-charcoal-800"
            >
              <Globe className="w-3.5 h-3.5" />
              <span>Website</span>
              <ExternalLink className="w-3 h-3 text-charcoal-500" />
            </a>
          )}

          {isManagerOrAdmin && (
            <Button
              variant="copper"
              size="sm"
              onClick={() => setIsNewWsOpen(true)}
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
          <div className="p-3.5 rounded-xl bg-charcoal-900 border border-charcoal-800 flex items-center justify-between">
            <div>
              <p className="text-[10px] uppercase font-bold text-charcoal-400">Brand Rules</p>
              <p className="text-lg font-bold text-ivory-100 mt-0.5">
                {guidelines.reduce((acc, g) => acc + g.rules.length, 0)}
              </p>
            </div>
            <BookOpen className="w-5 h-5 text-forest-400" />
          </div>

          <div className="p-3.5 rounded-xl bg-charcoal-900 border border-charcoal-800 flex items-center justify-between">
            <div>
              <p className="text-[10px] uppercase font-bold text-charcoal-400">Verified Facts</p>
              <p className="text-lg font-bold text-emerald-400 mt-0.5">
                {facts.filter((f) => f.is_valid).length}
              </p>
            </div>
            <FileCheck2 className="w-5 h-5 text-emerald-400" />
          </div>

          <div className="p-3.5 rounded-xl bg-charcoal-900 border border-charcoal-800 flex items-center justify-between">
            <div>
              <p className="text-[10px] uppercase font-bold text-charcoal-400">Terminology Rules</p>
              <p className="text-lg font-bold text-ivory-100 mt-0.5">{terms.length}</p>
            </div>
            <AlertOctagon className="w-5 h-5 text-copper-400" />
          </div>

          <div className="p-3.5 rounded-xl bg-charcoal-900 border border-charcoal-800 flex items-center justify-between">
            <div>
              <p className="text-[10px] uppercase font-bold text-charcoal-400">Disclaimers</p>
              <p className="text-lg font-bold text-ivory-100 mt-0.5">{disclaimers.length}</p>
            </div>
            <FileText className="w-5 h-5 text-charcoal-300" />
          </div>

          <div className="p-3.5 rounded-xl bg-charcoal-900 border border-charcoal-800 flex items-center justify-between">
            <div>
              <p className="text-[10px] uppercase font-bold text-charcoal-400">Brand Assets</p>
              <p className="text-lg font-bold text-ivory-100 mt-0.5">{assets.length}</p>
            </div>
            <ImageIcon className="w-5 h-5 text-forest-300" />
          </div>
        </div>
      )}

      {/* Main Tabbed Management Navigation */}
      <div className="border-b border-charcoal-800 flex gap-2 overflow-x-auto pb-1 text-xs select-none">
        {[
          { id: 'guidelines', label: 'Brand Guidelines & Tone', icon: BookOpen, count: guidelines.reduce((a, b) => a + b.rules.length, 0) },
          { id: 'facts', label: 'Approved Facts Vault', icon: FileCheck2, count: facts.length },
          { id: 'terms', label: 'Terminology & Lexicon', icon: AlertOctagon, count: terms.length },
          { id: 'disclaimers', label: 'Disclaimers & Legal', icon: FileText, count: disclaimers.length },
          { id: 'assets', label: 'Brand Asset Library', icon: Palette, count: assets.length },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-lg font-semibold transition-all shrink-0 ${
                isActive
                  ? 'bg-forest-900/80 text-forest-200 border border-forest-700/60 shadow-sm'
                  : 'text-charcoal-400 hover:text-ivory-100 hover:bg-charcoal-850'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
              <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-charcoal-800 text-charcoal-300">
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* --- TAB 1: GUIDELINES & RULES --- */}
      {activeTab === 'guidelines' && (
        <div className="space-y-6 animate-fade-in">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-ivory-50">Editorial Tone & Brand Rules</h2>
              <p className="text-xs text-charcoal-400">
                Categorized rules that ClaimGuard evaluates for style, voice, and compliance.
              </p>
            </div>
            {isManagerOrAdmin && (
              <Button
                variant="copper"
                size="sm"
                onClick={() => setIsAddRuleOpen(true)}
                leftIcon={<Plus className="w-4 h-4" />}
              >
                Add Rule
              </Button>
            )}
          </div>

          {guidelines.map((g) => (
            <Card key={g.id}>
              <CardHeader>
                <div className="flex items-center gap-2.5">
                  <Badge variant="forest">v{g.version}</Badge>
                  <CardTitle>{g.name}</CardTitle>
                </div>
                <span className="text-[11px] font-mono text-charcoal-400">
                  Effective from {new Date(g.effective_from).toLocaleDateString()}
                </span>
              </CardHeader>
              <CardContent className="space-y-3">
                {g.rules.length === 0 ? (
                  <p className="text-xs text-charcoal-500 py-4 text-center">No rules added to this guideline yet.</p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                    {g.rules.map((rule) => {
                      const severityColor: Record<RuleSeverity, string> = {
                        critical: 'bg-rose-950/80 text-rose-300 border-rose-800',
                        high: 'bg-amber-950/80 text-amber-300 border-amber-800',
                        medium: 'bg-copper-950/80 text-copper-300 border-copper-800',
                        low: 'bg-charcoal-800 text-charcoal-300 border-charcoal-700',
                        advisory: 'bg-sky-950/80 text-sky-300 border-sky-800',
                      };

                      return (
                        <div
                          key={rule.id}
                          className="p-4 rounded-xl bg-charcoal-950/60 border border-charcoal-800 space-y-2.5"
                        >
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-semibold text-ivory-100 flex items-center gap-1.5">
                              <Sparkles className="w-3.5 h-3.5 text-forest-400" />
                              {rule.title}
                            </span>
                            <div className="flex items-center gap-1.5">
                              <span className={`text-[10px] uppercase font-bold px-2 py-0.5 rounded border ${severityColor[rule.severity]}`}>
                                {rule.severity}
                              </span>
                              <Badge variant="charcoal" size="sm">
                                {rule.rule_type}
                              </Badge>
                            </div>
                          </div>
                          <p className="text-xs text-charcoal-300 leading-relaxed">{rule.instruction}</p>
                          {(rule.examples_positive || rule.examples_negative) && (
                            <div className="pt-2 border-t border-charcoal-800/80 space-y-1 text-[11px] font-mono">
                              {rule.examples_positive && (
                                <p className="text-emerald-400/90 truncate">{rule.examples_positive}</p>
                              )}
                              {rule.examples_negative && (
                                <p className="text-rose-400/90 truncate">{rule.examples_negative}</p>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* --- TAB 2: APPROVED FACTS (EVIDENCE VAULT) --- */}
      {activeTab === 'facts' && (
        <div className="space-y-6 animate-fade-in">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-ivory-50">Approved Facts Repository</h2>
              <p className="text-xs text-charcoal-400">
                Ground-truth claims and citations. ClaimGuard references only active verified facts to prevent hallucinations.
              </p>
            </div>
            {isManagerOrAdmin && (
              <Button
                variant="copper"
                size="sm"
                onClick={() => setIsAddFactOpen(true)}
                leftIcon={<Plus className="w-4 h-4" />}
              >
                Add Approved Fact
              </Button>
            )}
          </div>

          <div className="space-y-3">
            {facts.length === 0 ? (
              <Card>
                <CardContent className="py-8 text-center text-charcoal-500 text-xs">
                  No approved facts registered for this workspace.
                </CardContent>
              </Card>
            ) : (
              facts.map((fact) => (
                <div
                  key={fact.id}
                  className={`p-4 rounded-xl border transition-all ${
                    fact.is_valid
                      ? 'bg-charcoal-900 border-charcoal-800'
                      : 'bg-rose-950/20 border-rose-900/60 opacity-80'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-charcoal-800 text-xs">
                    <div className="flex items-center gap-2.5">
                      {fact.is_valid ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                      ) : (
                        <XCircle className="w-4 h-4 text-rose-400" />
                      )}
                      <span className="font-semibold text-ivory-100">{fact.title}</span>
                      <span className="text-[10px] font-mono text-charcoal-400">v{fact.version}</span>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded border ${
                        fact.status === 'verified'
                          ? 'bg-emerald-950/80 text-emerald-400 border-emerald-800'
                          : fact.status === 'expired'
                          ? 'bg-rose-950/80 text-rose-400 border-rose-800'
                          : 'bg-amber-950/80 text-amber-400 border-amber-800'
                      }`}>
                        {fact.status.replace('_', ' ')}
                      </span>
                      {isManagerOrAdmin && (
                        <button
                          onClick={() => handleDeleteFact(fact.id)}
                          className="text-charcoal-500 hover:text-rose-400 p-1"
                          title="Delete Fact"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  <p className="text-xs text-ivory-100 my-2 font-medium leading-relaxed">
                    &ldquo;{fact.statement}&rdquo;
                  </p>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 text-[11px] text-charcoal-400 font-mono">
                    <div className="flex items-center gap-2 truncate">
                      <span>Source: <strong className="text-ivory-200">{fact.source_name}</strong></span>
                      <span>({fact.source_url_or_ref})</span>
                    </div>
                    <div>Owner: <span className="text-copper-400">{fact.responsible_owner}</span></div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* --- TAB 3: TERMINOLOGY & LEXICON --- */}
      {activeTab === 'terms' && (
        <div className="space-y-6 animate-fade-in">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-ivory-50">Brand Terminology & Prohibited Lexicon</h2>
              <p className="text-xs text-charcoal-400">
                Deterministic dictionary of required trademarks, preferred spellings, and prohibited marketing jargon.
              </p>
            </div>
            {isManagerOrAdmin && (
              <Button
                variant="copper"
                size="sm"
                onClick={() => setIsAddTermOpen(true)}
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
                      {isManagerOrAdmin && <th className="px-6 py-3 font-semibold text-right">Action</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-charcoal-800 text-ivory-200">
                    {terms.map((t) => (
                      <tr key={t.id} className="hover:bg-charcoal-850/40">
                        <td className="px-6 py-3 font-mono font-semibold text-ivory-100">
                          {t.term}
                        </td>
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
                        <td className="px-6 py-3 text-charcoal-300 text-[11px] max-w-xs truncate">
                          {t.context_notes || '—'}
                        </td>
                        {isManagerOrAdmin && (
                          <td className="px-6 py-3 text-right">
                            <button
                              onClick={() => handleDeleteTerm(t.id)}
                              className="text-charcoal-500 hover:text-rose-400 p-1"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* --- TAB 4: DISCLAIMERS & LEGAL --- */}
      {activeTab === 'disclaimers' && (
        <div className="space-y-6 animate-fade-in">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-ivory-50">Mandatory & Channel-Specific Disclaimers</h2>
              <p className="text-xs text-charcoal-400">
                Required legal notices and promotional footnotes enforced during content approval.
              </p>
            </div>
            {isManagerOrAdmin && (
              <Button
                variant="copper"
                size="sm"
                onClick={() => setIsAddDiscOpen(true)}
                leftIcon={<Plus className="w-4 h-4" />}
              >
                Add Disclaimer
              </Button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {disclaimers.map((d) => (
              <Card key={d.id}>
                <CardHeader>
                  <div className="flex items-center gap-2">
                    <Badge variant="copper" size="sm">{d.disclaimer_type}</Badge>
                    <CardTitle className="text-sm">{d.title}</CardTitle>
                  </div>
                  <span className="text-[10px] font-mono text-charcoal-400">v{d.version}</span>
                </CardHeader>
                <CardContent className="space-y-3">
                  <p className="text-xs text-charcoal-300 italic bg-charcoal-950 p-3 rounded-lg border border-charcoal-800 leading-relaxed">
                    &ldquo;{d.statement}&rdquo;
                  </p>
                  {d.target_channels && d.target_channels.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {d.target_channels.map((ch, idx) => (
                        <span key={idx} className="text-[10px] bg-charcoal-800 text-charcoal-300 px-2 py-0.5 rounded font-mono">
                          {ch}
                        </span>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* --- TAB 5: BRAND ASSETS LIBRARY --- */}
      {activeTab === 'assets' && (
        <div className="space-y-6 animate-fade-in">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-ivory-50">Brand Assets & Visual Specifications</h2>
              <p className="text-xs text-charcoal-400">
                Logos, hex color palettes, and typography rules for visual compliance audits.
              </p>
            </div>
            {isManagerOrAdmin && (
              <Button
                variant="copper"
                size="sm"
                onClick={() => setIsUploadAssetOpen(true)}
                leftIcon={<Upload className="w-4 h-4" />}
              >
                Upload Asset
              </Button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {assets.map((a) => (
              <Card key={a.id}>
                <CardHeader>
                  <div className="flex items-center gap-2">
                    <Badge variant="forest" size="sm">{a.asset_type}</Badge>
                    <CardTitle className="text-sm truncate">{a.name}</CardTitle>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  {/* Color Palette Visualizer */}
                  {a.asset_type === 'color_palette' && a.meta_data && (
                    <div className="space-y-2">
                      <div className="flex rounded-lg overflow-hidden h-12 border border-charcoal-750">
                        {Object.entries(a.meta_data).map(([key, val]) => (
                          <div
                            key={key}
                            style={{ backgroundColor: String(val) }}
                            title={`${key}: ${val}`}
                            className="flex-1 cursor-pointer hover:opacity-90 transition-opacity"
                          />
                        ))}
                      </div>
                      <div className="grid grid-cols-2 gap-1 text-[11px] font-mono text-charcoal-400">
                        {Object.entries(a.meta_data).map(([key, val]) => (
                          <div key={key} className="truncate">
                            <span className="capitalize">{key}</span>: <span className="text-ivory-200">{String(val)}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Logo or Image Preview */}
                  {(a.asset_type === 'logo' || a.asset_type === 'brand_image') && (
                    <div className="h-32 rounded-lg bg-charcoal-950 border border-charcoal-800 flex items-center justify-center p-2 overflow-hidden">
                      {a.file_url.startsWith('http') ? (
                        <img src={a.file_url} alt={a.name} className="max-h-full object-contain" />
                      ) : (
                        <div className="text-center text-charcoal-500 font-mono text-xs">
                          <ImageIcon className="w-8 h-8 mx-auto mb-1 text-charcoal-600" />
                          <span>{a.file_name}</span>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Typography Preview */}
                  {a.asset_type === 'typography' && a.meta_data && (
                    <div className="p-3 rounded-lg bg-charcoal-950 border border-charcoal-800 font-mono text-xs space-y-1.5 text-charcoal-300">
                      <div>Heading: <span className="text-ivory-100 font-bold">{String(a.meta_data.heading_font || 'Inter')}</span></div>
                      <div>Body: <span className="text-ivory-100">{String(a.meta_data.body_font || 'Inter')}</span></div>
                    </div>
                  )}

                  <div className="flex justify-between items-center text-[10px] text-charcoal-400 font-mono pt-2 border-t border-charcoal-800">
                    <span>{(a.file_size_bytes / 1024).toFixed(1)} KB</span>
                    <span className="truncate max-w-[120px]">{a.file_name}</span>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* --- CREATE WORKSPACE MODAL --- */}
      {isNewWsOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-charcoal-950/80 backdrop-blur-md">
          <div className="w-full max-w-md rounded-2xl bg-charcoal-900 border border-charcoal-750 shadow-2xl p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-charcoal-800 pb-3">
              <h3 className="font-semibold text-ivory-100 text-base">Create Brand Workspace</h3>
              <button onClick={() => setIsNewWsOpen(false)} className="text-charcoal-400 hover:text-ivory-100">
                <X className="w-4 h-4" />
              </button>
            </div>
            {actionError && <div className="p-3 rounded-lg bg-rose-950/50 border border-rose-800 text-xs text-rose-300">{actionError}</div>}
            <form onSubmit={handleCreateWorkspace} className="space-y-3.5 text-xs">
              <div>
                <label className="font-medium text-ivory-200">Brand Name</label>
                <input
                  type="text"
                  required
                  value={wsName}
                  onChange={(e) => setWsName(e.target.value)}
                  placeholder="e.g. AcuHealth Biopharma"
                  className="w-full bg-charcoal-950 border border-charcoal-750 rounded-lg px-3 py-2 text-ivory-100 mt-1 focus:outline-none focus:border-forest-600"
                />
              </div>
              <div>
                <label className="font-medium text-ivory-200">Industry / Sector</label>
                <input
                  type="text"
                  required
                  value={wsIndustry}
                  onChange={(e) => setWsIndustry(e.target.value)}
                  placeholder="e.g. Healthcare & Biotech"
                  className="w-full bg-charcoal-950 border border-charcoal-750 rounded-lg px-3 py-2 text-ivory-100 mt-1 focus:outline-none focus:border-forest-600"
                />
              </div>
              <div>
                <label className="font-medium text-ivory-200">Description</label>
                <textarea
                  value={wsDesc}
                  onChange={(e) => setWsDesc(e.target.value)}
                  rows={2}
                  placeholder="Brand mission, market focus, and scope"
                  className="w-full bg-charcoal-950 border border-charcoal-750 rounded-lg px-3 py-2 text-ivory-100 mt-1 focus:outline-none focus:border-forest-600"
                />
              </div>
              <div>
                <label className="font-medium text-ivory-200">Brand Website</label>
                <input
                  type="url"
                  value={wsWebsite}
                  onChange={(e) => setWsWebsite(e.target.value)}
                  placeholder="https://brand.com"
                  className="w-full bg-charcoal-950 border border-charcoal-750 rounded-lg px-3 py-2 text-ivory-100 mt-1 focus:outline-none focus:border-forest-600"
                />
              </div>
              <div className="pt-2 flex justify-end gap-2">
                <Button type="button" variant="outline" size="sm" onClick={() => setIsNewWsOpen(false)}>Cancel</Button>
                <Button type="submit" variant="copper" size="sm" isLoading={isSubmitting}>Create Workspace</Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* --- ADD FACT MODAL --- */}
      {isAddFactOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-charcoal-950/80 backdrop-blur-md">
          <div className="w-full max-w-lg rounded-2xl bg-charcoal-900 border border-charcoal-750 shadow-2xl p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-charcoal-800 pb-3">
              <h3 className="font-semibold text-ivory-100 text-base">Add Approved Factual Claim</h3>
              <button onClick={() => setIsAddFactOpen(false)} className="text-charcoal-400 hover:text-ivory-100"><X className="w-4 h-4" /></button>
            </div>
            {actionError && <div className="p-3 rounded-lg bg-rose-950/50 border border-rose-800 text-xs text-rose-300">{actionError}</div>}
            <form onSubmit={handleAddFact} className="space-y-3.5 text-xs">
              <div>
                <label className="font-medium text-ivory-200">Claim Title</label>
                <input
                  type="text"
                  required
                  value={factTitle}
                  onChange={(e) => setFactTitle(e.target.value)}
                  placeholder="e.g. Clinical Trial Response Rate"
                  className="w-full bg-charcoal-950 border border-charcoal-750 rounded-lg px-3 py-2 text-ivory-100 mt-1 focus:outline-none focus:border-forest-600"
                />
              </div>
              <div>
                <label className="font-medium text-ivory-200">Exact Approved Factual Statement</label>
                <textarea
                  required
                  rows={3}
                  value={factStatement}
                  onChange={(e) => setFactStatement(e.target.value)}
                  placeholder="e.g. AcuBio-412 achieved an 87.4% objective response rate in Phase III trials."
                  className="w-full bg-charcoal-950 border border-charcoal-750 rounded-lg px-3 py-2 text-ivory-100 mt-1 focus:outline-none focus:border-forest-600"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-medium text-ivory-200">Source Name</label>
                  <input
                    type="text"
                    required
                    value={factSource}
                    onChange={(e) => setFactSource(e.target.value)}
                    placeholder="e.g. New England Journal of Medicine"
                    className="w-full bg-charcoal-950 border border-charcoal-750 rounded-lg px-3 py-2 text-ivory-100 mt-1 focus:outline-none focus:border-forest-600"
                  />
                </div>
                <div>
                  <label className="font-medium text-ivory-200">Source URL or Doc Ref</label>
                  <input
                    type="text"
                    required
                    value={factRef}
                    onChange={(e) => setFactRef(e.target.value)}
                    placeholder="e.g. https://doi.org/... or REF-009"
                    className="w-full bg-charcoal-950 border border-charcoal-750 rounded-lg px-3 py-2 text-ivory-100 mt-1 focus:outline-none focus:border-forest-600"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-medium text-ivory-200">Verification Status</label>
                  <select
                    value={factStatus}
                    onChange={(e) => setFactStatus(e.target.value as FactStatus)}
                    className="w-full bg-charcoal-950 border border-charcoal-750 rounded-lg px-3 py-2 text-ivory-100 mt-1 focus:outline-none focus:border-forest-600"
                  >
                    <option value="verified">Verified (ClaimGuard Approved)</option>
                    <option value="pending_verification">Pending Verification</option>
                    <option value="expired">Expired</option>
                  </select>
                </div>
                <div>
                  <label className="font-medium text-ivory-200">Responsible Owner</label>
                  <input
                    type="text"
                    required
                    value={factOwner}
                    onChange={(e) => setFactOwner(e.target.value)}
                    className="w-full bg-charcoal-950 border border-charcoal-750 rounded-lg px-3 py-2 text-ivory-100 mt-1 focus:outline-none focus:border-forest-600"
                  />
                </div>
              </div>
              <div className="pt-2 flex justify-end gap-2">
                <Button type="button" variant="outline" size="sm" onClick={() => setIsAddFactOpen(false)}>Cancel</Button>
                <Button type="submit" variant="copper" size="sm" isLoading={isSubmitting}>Register Fact</Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* --- ADD TERMINOLOGY MODAL --- */}
      {isAddTermOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-charcoal-950/80 backdrop-blur-md">
          <div className="w-full max-w-md rounded-2xl bg-charcoal-900 border border-charcoal-750 shadow-2xl p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-charcoal-800 pb-3">
              <h3 className="font-semibold text-ivory-100 text-base">Add Terminology Rule</h3>
              <button onClick={() => setIsAddTermOpen(false)} className="text-charcoal-400 hover:text-ivory-100"><X className="w-4 h-4" /></button>
            </div>
            {actionError && <div className="p-3 rounded-lg bg-rose-950/50 border border-rose-800 text-xs text-rose-300">{actionError}</div>}
            <form onSubmit={handleAddTerm} className="space-y-3.5 text-xs">
              <div>
                <label className="font-medium text-ivory-200">Word / Phrase</label>
                <input
                  type="text"
                  required
                  value={termText}
                  onChange={(e) => setTermText(e.target.value)}
                  placeholder="e.g. miracle cure"
                  className="w-full bg-charcoal-950 border border-charcoal-750 rounded-lg px-3 py-2 text-ivory-100 mt-1 focus:outline-none focus:border-forest-600"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-medium text-ivory-200">Classification</label>
                  <select
                    value={termType}
                    onChange={(e) => setTermType(e.target.value as TermType)}
                    className="w-full bg-charcoal-950 border border-charcoal-750 rounded-lg px-3 py-2 text-ivory-100 mt-1 focus:outline-none focus:border-forest-600"
                  >
                    <option value="prohibited_word">Prohibited Word</option>
                    <option value="approved_term">Approved Trademark</option>
                    <option value="preferred_spelling">Preferred Spelling</option>
                    <option value="required_phrase">Required Phrase</option>
                  </select>
                </div>
                <div>
                  <label className="font-medium text-ivory-200">Severity</label>
                  <select
                    value={termSeverity}
                    onChange={(e) => setTermSeverity(e.target.value as RuleSeverity)}
                    className="w-full bg-charcoal-950 border border-charcoal-750 rounded-lg px-3 py-2 text-ivory-100 mt-1 focus:outline-none focus:border-forest-600"
                  >
                    <option value="critical">Critical</option>
                    <option value="high">High</option>
                    <option value="medium">Medium</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="font-medium text-ivory-200">Preferred Alternative</label>
                <input
                  type="text"
                  value={termAlt}
                  onChange={(e) => setTermAlt(e.target.value)}
                  placeholder="e.g. targeted biologic therapy"
                  className="w-full bg-charcoal-950 border border-charcoal-750 rounded-lg px-3 py-2 text-ivory-100 mt-1 focus:outline-none focus:border-forest-600"
                />
              </div>
              <div>
                <label className="font-medium text-ivory-200">Context Notes</label>
                <textarea
                  value={termNotes}
                  onChange={(e) => setTermNotes(e.target.value)}
                  rows={2}
                  placeholder="Reasoning, regulatory rationale, or scope"
                  className="w-full bg-charcoal-950 border border-charcoal-750 rounded-lg px-3 py-2 text-ivory-100 mt-1 focus:outline-none focus:border-forest-600"
                />
              </div>
              <div className="pt-2 flex justify-end gap-2">
                <Button type="button" variant="outline" size="sm" onClick={() => setIsAddTermOpen(false)}>Cancel</Button>
                <Button type="submit" variant="copper" size="sm" isLoading={isSubmitting}>Save Rule</Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* --- ADD DISCLAIMER MODAL --- */}
      {isAddDiscOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-charcoal-950/80 backdrop-blur-md">
          <div className="w-full max-w-md rounded-2xl bg-charcoal-900 border border-charcoal-750 shadow-2xl p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-charcoal-800 pb-3">
              <h3 className="font-semibold text-ivory-100 text-base">Add Brand Disclaimer</h3>
              <button onClick={() => setIsAddDiscOpen(false)} className="text-charcoal-400 hover:text-ivory-100"><X className="w-4 h-4" /></button>
            </div>
            {actionError && <div className="p-3 rounded-lg bg-rose-950/50 border border-rose-800 text-xs text-rose-300">{actionError}</div>}
            <form onSubmit={handleAddDisclaimer} className="space-y-3.5 text-xs">
              <div>
                <label className="font-medium text-ivory-200">Disclaimer Title</label>
                <input
                  type="text"
                  required
                  value={discTitle}
                  onChange={(e) => setDiscTitle(e.target.value)}
                  placeholder="e.g. Mandatory FDA Therapeutic Notice"
                  className="w-full bg-charcoal-950 border border-charcoal-750 rounded-lg px-3 py-2 text-ivory-100 mt-1 focus:outline-none focus:border-forest-600"
                />
              </div>
              <div>
                <label className="font-medium text-ivory-200">Disclaimer Classification</label>
                <select
                  value={discType}
                  onChange={(e) => setDiscType(e.target.value as DisclaimerType)}
                  className="w-full bg-charcoal-950 border border-charcoal-750 rounded-lg px-3 py-2 text-ivory-100 mt-1 focus:outline-none focus:border-forest-600"
                >
                  <option value="mandatory">Mandatory</option>
                  <option value="promotional">Promotional</option>
                  <option value="legal_notice">Legal Notice</option>
                  <option value="channel_specific">Channel Specific</option>
                </select>
              </div>
              <div>
                <label className="font-medium text-ivory-200">Legal Statement Text</label>
                <textarea
                  required
                  rows={3}
                  value={discStatement}
                  onChange={(e) => setDiscStatement(e.target.value)}
                  placeholder="Exact legal wording required..."
                  className="w-full bg-charcoal-950 border border-charcoal-750 rounded-lg px-3 py-2 text-ivory-100 mt-1 focus:outline-none focus:border-forest-600"
                />
              </div>
              <div>
                <label className="font-medium text-ivory-200">Target Marketing Channels (comma separated)</label>
                <input
                  type="text"
                  value={discChannels}
                  onChange={(e) => setDiscChannels(e.target.value)}
                  placeholder="landing_page, social_media, print"
                  className="w-full bg-charcoal-950 border border-charcoal-750 rounded-lg px-3 py-2 text-ivory-100 mt-1 focus:outline-none focus:border-forest-600"
                />
              </div>
              <div className="pt-2 flex justify-end gap-2">
                <Button type="button" variant="outline" size="sm" onClick={() => setIsAddDiscOpen(false)}>Cancel</Button>
                <Button type="submit" variant="copper" size="sm" isLoading={isSubmitting}>Save Disclaimer</Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* --- ADD RULE MODAL --- */}
      {isAddRuleOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-charcoal-950/80 backdrop-blur-md">
          <div className="w-full max-w-lg rounded-2xl bg-charcoal-900 border border-charcoal-750 shadow-2xl p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-charcoal-800 pb-3">
              <h3 className="font-semibold text-ivory-100 text-base">Add Brand Guideline Rule</h3>
              <button onClick={() => setIsAddRuleOpen(false)} className="text-charcoal-400 hover:text-ivory-100"><X className="w-4 h-4" /></button>
            </div>
            {actionError && <div className="p-3 rounded-lg bg-rose-950/50 border border-rose-800 text-xs text-rose-300">{actionError}</div>}
            <form onSubmit={handleAddRule} className="space-y-3.5 text-xs">
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="font-medium text-ivory-200">Category</label>
                  <select
                    value={ruleCategory}
                    onChange={(e) => setRuleCategory(e.target.value as RuleCategory)}
                    className="w-full bg-charcoal-950 border border-charcoal-750 rounded-lg px-3 py-2 text-ivory-100 mt-1 focus:outline-none focus:border-forest-600"
                  >
                    <option value="tone">Tone</option>
                    <option value="language">Language</option>
                    <option value="messaging">Messaging</option>
                    <option value="visual_identity">Visual Identity</option>
                    <option value="accessibility">Accessibility</option>
                  </select>
                </div>
                <div>
                  <label className="font-medium text-ivory-200">Type</label>
                  <select
                    value={ruleType}
                    onChange={(e) => setRuleType(e.target.value as RuleType)}
                    className="w-full bg-charcoal-950 border border-charcoal-750 rounded-lg px-3 py-2 text-ivory-100 mt-1 focus:outline-none focus:border-forest-600"
                  >
                    <option value="mandatory">Mandatory</option>
                    <option value="prohibited">Prohibited</option>
                    <option value="recommended">Recommended</option>
                  </select>
                </div>
                <div>
                  <label className="font-medium text-ivory-200">Severity</label>
                  <select
                    value={ruleSeverity}
                    onChange={(e) => setRuleSeverity(e.target.value as RuleSeverity)}
                    className="w-full bg-charcoal-950 border border-charcoal-750 rounded-lg px-3 py-2 text-ivory-100 mt-1 focus:outline-none focus:border-forest-600"
                  >
                    <option value="critical">Critical</option>
                    <option value="high">High</option>
                    <option value="medium">Medium</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="font-medium text-ivory-200">Rule Title</label>
                <input
                  type="text"
                  required
                  value={ruleTitle}
                  onChange={(e) => setRuleTitle(e.target.value)}
                  placeholder="e.g. Active Clinical Voice"
                  className="w-full bg-charcoal-950 border border-charcoal-750 rounded-lg px-3 py-2 text-ivory-100 mt-1 focus:outline-none focus:border-forest-600"
                />
              </div>
              <div>
                <label className="font-medium text-ivory-200">Instruction Directive</label>
                <textarea
                  required
                  rows={2}
                  value={ruleInstruction}
                  onChange={(e) => setRuleInstruction(e.target.value)}
                  placeholder="Clear requirement statement for the writer and validator..."
                  className="w-full bg-charcoal-950 border border-charcoal-750 rounded-lg px-3 py-2 text-ivory-100 mt-1 focus:outline-none focus:border-forest-600"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-medium text-ivory-200">Positive Example</label>
                  <input
                    type="text"
                    value={rulePositive}
                    onChange={(e) => setRulePositive(e.target.value)}
                    placeholder="Approved phrasing..."
                    className="w-full bg-charcoal-950 border border-charcoal-750 rounded-lg px-3 py-2 text-ivory-100 mt-1 focus:outline-none focus:border-forest-600"
                  />
                </div>
                <div>
                  <label className="font-medium text-ivory-200">Negative Example</label>
                  <input
                    type="text"
                    value={ruleNegative}
                    onChange={(e) => setRuleNegative(e.target.value)}
                    placeholder="Non-compliant phrasing..."
                    className="w-full bg-charcoal-950 border border-charcoal-750 rounded-lg px-3 py-2 text-ivory-100 mt-1 focus:outline-none focus:border-forest-600"
                  />
                </div>
              </div>
              <div className="pt-2 flex justify-end gap-2">
                <Button type="button" variant="outline" size="sm" onClick={() => setIsAddRuleOpen(false)}>Cancel</Button>
                <Button type="submit" variant="copper" size="sm" isLoading={isSubmitting}>Add Rule</Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* --- UPLOAD ASSET MODAL --- */}
      {isUploadAssetOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-charcoal-950/80 backdrop-blur-md">
          <div className="w-full max-w-md rounded-2xl bg-charcoal-900 border border-charcoal-750 shadow-2xl p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-charcoal-800 pb-3">
              <h3 className="font-semibold text-ivory-100 text-base">Upload Brand Asset</h3>
              <button onClick={() => setIsUploadAssetOpen(false)} className="text-charcoal-400 hover:text-ivory-100"><X className="w-4 h-4" /></button>
            </div>
            {actionError && <div className="p-3 rounded-lg bg-rose-950/50 border border-rose-800 text-xs text-rose-300">{actionError}</div>}
            <form onSubmit={handleUploadAsset} className="space-y-3.5 text-xs">
              <div>
                <label className="font-medium text-ivory-200">Asset Name</label>
                <input
                  type="text"
                  required
                  value={assetName}
                  onChange={(e) => setAssetName(e.target.value)}
                  placeholder="e.g. Master Logo SVG"
                  className="w-full bg-charcoal-950 border border-charcoal-750 rounded-lg px-3 py-2 text-ivory-100 mt-1 focus:outline-none focus:border-forest-600"
                />
              </div>
              <div>
                <label className="font-medium text-ivory-200">Asset Type</label>
                <select
                  value={assetType}
                  onChange={(e) => setAssetType(e.target.value as AssetType)}
                  className="w-full bg-charcoal-950 border border-charcoal-750 rounded-lg px-3 py-2 text-ivory-100 mt-1 focus:outline-none focus:border-forest-600"
                >
                  <option value="logo">Logo</option>
                  <option value="brand_image">Brand Image</option>
                  <option value="color_palette">Color Palette</option>
                  <option value="typography">Typography</option>
                  <option value="promotional_asset">Promotional Asset</option>
                </select>
              </div>
              <div>
                <label className="font-medium text-ivory-200">File (.png, .jpg, .svg, .webp, .pdf, .json)</label>
                <input
                  type="file"
                  required
                  onChange={(e) => setUploadFile(e.target.files ? e.target.files[0] : null)}
                  className="w-full bg-charcoal-950 border border-charcoal-750 rounded-lg p-2 text-ivory-100 mt-1 file:mr-3 file:py-1 file:px-2.5 file:rounded file:border-0 file:text-xs file:font-semibold file:bg-forest-800 file:text-ivory-50 hover:file:bg-forest-700"
                />
              </div>
              <div className="pt-2 flex justify-end gap-2">
                <Button type="button" variant="outline" size="sm" onClick={() => setIsUploadAssetOpen(false)}>Cancel</Button>
                <Button type="submit" variant="copper" size="sm" isLoading={isSubmitting}>Upload File</Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
