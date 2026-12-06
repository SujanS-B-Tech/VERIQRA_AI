import React, { useState } from 'react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import type {
  RuleCategory,
  RuleType,
  RuleSeverity,
  FactStatus,
  TermType,
  DisclaimerType,
  AssetType,
} from '../../types/api';

interface ModalErrorProps {
  error: string | null;
}

const ModalError: React.FC<ModalErrorProps> = ({ error }) =>
  error ? (
    <div role="alert" className="p-3 rounded-lg bg-rose-950/50 border border-rose-800 text-xs text-rose-300">
      {error}
    </div>
  ) : null;

interface CreateWorkspaceModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: { name: string; description: string; industry: string; website: string }) => Promise<void>;
  isSubmitting: boolean;
  error: string | null;
}

export const CreateWorkspaceModal: React.FC<CreateWorkspaceModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  isSubmitting,
  error,
}) => {
  const [name, setName] = useState('');
  const [industry, setIndustry] = useState('Healthcare & Biotech');
  const [description, setDescription] = useState('');
  const [website, setWebsite] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSubmit({ name, description, industry, website });
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Create Brand Workspace"
      maxWidth="md"
      footer={
        <>
          <Button type="button" variant="outline" size="sm" onClick={onClose}>Cancel</Button>
          <Button type="submit" form="create-ws-form" variant="copper" size="sm" isLoading={isSubmitting}>
            Create Workspace
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <ModalError error={error} />
        <form id="create-ws-form" onSubmit={handleSubmit} className="space-y-3.5 text-xs">
          <div>
            <label htmlFor="ws-create-name" className="font-medium text-ivory-200">Brand Name</label>
            <input
              id="ws-create-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. AcuHealth Biopharma"
              className="w-full bg-charcoal-950 border border-charcoal-750 rounded-lg px-3 py-2 text-ivory-100 mt-1 focus:outline-none focus:border-forest-600"
            />
          </div>
          <div>
            <label htmlFor="ws-create-industry" className="font-medium text-ivory-200">Industry / Sector</label>
            <input
              id="ws-create-industry"
              type="text"
              required
              value={industry}
              onChange={(e) => setIndustry(e.target.value)}
              placeholder="e.g. Healthcare & Biotech"
              className="w-full bg-charcoal-950 border border-charcoal-750 rounded-lg px-3 py-2 text-ivory-100 mt-1 focus:outline-none focus:border-forest-600"
            />
          </div>
          <div>
            <label htmlFor="ws-create-desc" className="font-medium text-ivory-200">Description</label>
            <textarea
              id="ws-create-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
              placeholder="Brand mission, market focus, and scope"
              className="w-full bg-charcoal-950 border border-charcoal-750 rounded-lg px-3 py-2 text-ivory-100 mt-1 focus:outline-none focus:border-forest-600"
            />
          </div>
          <div>
            <label htmlFor="ws-create-website" className="font-medium text-ivory-200">Brand Website</label>
            <input
              id="ws-create-website"
              type="url"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              placeholder="https://brand.com"
              className="w-full bg-charcoal-950 border border-charcoal-750 rounded-lg px-3 py-2 text-ivory-100 mt-1 focus:outline-none focus:border-forest-600"
            />
          </div>
        </form>
      </div>
    </Modal>
  );
};

interface AddFactModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultOwner: string;
  onSubmit: (data: {
    title: string;
    statement: string;
    source_name: string;
    source_url_or_ref: string;
    status: FactStatus;
    responsible_owner: string;
  }) => Promise<void>;
  isSubmitting: boolean;
  error: string | null;
}

export const AddFactModal: React.FC<AddFactModalProps> = ({
  isOpen,
  onClose,
  defaultOwner,
  onSubmit,
  isSubmitting,
  error,
}) => {
  const [title, setTitle] = useState('');
  const [statement, setStatement] = useState('');
  const [sourceName, setSourceName] = useState('');
  const [sourceRef, setSourceRef] = useState('');
  const [status, setStatus] = useState<FactStatus>('verified');
  const [owner, setOwner] = useState(defaultOwner || 'Medical Affairs');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSubmit({
      title,
      statement,
      source_name: sourceName,
      source_url_or_ref: sourceRef,
      status,
      responsible_owner: owner,
    });
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Add Approved Factual Claim"
      maxWidth="lg"
      footer={
        <>
          <Button type="button" variant="outline" size="sm" onClick={onClose}>Cancel</Button>
          <Button type="submit" form="add-fact-form" variant="copper" size="sm" isLoading={isSubmitting}>
            Register Fact
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <ModalError error={error} />
        <form id="add-fact-form" onSubmit={handleSubmit} className="space-y-3.5 text-xs">
          <div>
            <label htmlFor="fact-title" className="font-medium text-ivory-200">Claim Title</label>
            <input
              id="fact-title"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Clinical Trial Response Rate"
              className="w-full bg-charcoal-950 border border-charcoal-750 rounded-lg px-3 py-2 text-ivory-100 mt-1 focus:outline-none focus:border-forest-600"
            />
          </div>
          <div>
            <label htmlFor="fact-statement" className="font-medium text-ivory-200">Exact Approved Factual Statement</label>
            <textarea
              id="fact-statement"
              required
              rows={3}
              value={statement}
              onChange={(e) => setStatement(e.target.value)}
              placeholder="e.g. AcuBio-412 achieved an 87.4% objective response rate in Phase III trials."
              className="w-full bg-charcoal-950 border border-charcoal-750 rounded-lg px-3 py-2 text-ivory-100 mt-1 focus:outline-none focus:border-forest-600"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="fact-source" className="font-medium text-ivory-200">Source Name</label>
              <input
                id="fact-source"
                type="text"
                required
                value={sourceName}
                onChange={(e) => setSourceName(e.target.value)}
                placeholder="e.g. New England Journal of Medicine"
                className="w-full bg-charcoal-950 border border-charcoal-750 rounded-lg px-3 py-2 text-ivory-100 mt-1 focus:outline-none focus:border-forest-600"
              />
            </div>
            <div>
              <label htmlFor="fact-ref" className="font-medium text-ivory-200">Source URL or Doc Ref</label>
              <input
                id="fact-ref"
                type="text"
                required
                value={sourceRef}
                onChange={(e) => setSourceRef(e.target.value)}
                placeholder="e.g. https://doi.org/... or REF-009"
                className="w-full bg-charcoal-950 border border-charcoal-750 rounded-lg px-3 py-2 text-ivory-100 mt-1 focus:outline-none focus:border-forest-600"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="fact-status" className="font-medium text-ivory-200">Verification Status</label>
              <select
                id="fact-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as FactStatus)}
                className="w-full bg-charcoal-950 border border-charcoal-750 rounded-lg px-3 py-2 text-ivory-100 mt-1 focus:outline-none focus:border-forest-600"
              >
                <option value="verified">Verified (ClaimGuard Approved)</option>
                <option value="pending_verification">Pending Verification</option>
                <option value="expired">Expired</option>
              </select>
            </div>
            <div>
              <label htmlFor="fact-owner" className="font-medium text-ivory-200">Responsible Owner</label>
              <input
                id="fact-owner"
                type="text"
                required
                value={owner}
                onChange={(e) => setOwner(e.target.value)}
                className="w-full bg-charcoal-950 border border-charcoal-750 rounded-lg px-3 py-2 text-ivory-100 mt-1 focus:outline-none focus:border-forest-600"
              />
            </div>
          </div>
        </form>
      </div>
    </Modal>
  );
};

interface AddTermModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: {
    term: string;
    term_type: TermType;
    preferred_alternative: string;
    context_notes: string;
    severity: RuleSeverity;
  }) => Promise<void>;
  isSubmitting: boolean;
  error: string | null;
}

export const AddTermModal: React.FC<AddTermModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  isSubmitting,
  error,
}) => {
  const [term, setTerm] = useState('');
  const [termType, setTermType] = useState<TermType>('prohibited_word');
  const [preferredAlt, setPreferredAlt] = useState('');
  const [notes, setNotes] = useState('');
  const [severity, setSeverity] = useState<RuleSeverity>('critical');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSubmit({
      term,
      term_type: termType,
      preferred_alternative: preferredAlt,
      context_notes: notes,
      severity,
    });
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Add Terminology Rule"
      maxWidth="md"
      footer={
        <>
          <Button type="button" variant="outline" size="sm" onClick={onClose}>Cancel</Button>
          <Button type="submit" form="add-term-form" variant="copper" size="sm" isLoading={isSubmitting}>
            Save Rule
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <ModalError error={error} />
        <form id="add-term-form" onSubmit={handleSubmit} className="space-y-3.5 text-xs">
          <div>
            <label htmlFor="term-word" className="font-medium text-ivory-200">Word / Phrase</label>
            <input
              id="term-word"
              type="text"
              required
              value={term}
              onChange={(e) => setTerm(e.target.value)}
              placeholder="e.g. miracle cure"
              className="w-full bg-charcoal-950 border border-charcoal-750 rounded-lg px-3 py-2 text-ivory-100 mt-1 focus:outline-none focus:border-forest-600"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="term-type" className="font-medium text-ivory-200">Classification</label>
              <select
                id="term-type"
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
              <label htmlFor="term-severity" className="font-medium text-ivory-200">Severity</label>
              <select
                id="term-severity"
                value={severity}
                onChange={(e) => setSeverity(e.target.value as RuleSeverity)}
                className="w-full bg-charcoal-950 border border-charcoal-750 rounded-lg px-3 py-2 text-ivory-100 mt-1 focus:outline-none focus:border-forest-600"
              >
                <option value="critical">Critical</option>
                <option value="high">High</option>
                <option value="medium">Medium</option>
              </select>
            </div>
          </div>
          <div>
            <label htmlFor="term-alt" className="font-medium text-ivory-200">Preferred Alternative</label>
            <input
              id="term-alt"
              type="text"
              value={preferredAlt}
              onChange={(e) => setPreferredAlt(e.target.value)}
              placeholder="e.g. targeted biologic therapy"
              className="w-full bg-charcoal-950 border border-charcoal-750 rounded-lg px-3 py-2 text-ivory-100 mt-1 focus:outline-none focus:border-forest-600"
            />
          </div>
          <div>
            <label htmlFor="term-notes" className="font-medium text-ivory-200">Context Notes</label>
            <textarea
              id="term-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              placeholder="Reasoning, regulatory rationale, or scope"
              className="w-full bg-charcoal-950 border border-charcoal-750 rounded-lg px-3 py-2 text-ivory-100 mt-1 focus:outline-none focus:border-forest-600"
            />
          </div>
        </form>
      </div>
    </Modal>
  );
};

interface AddDisclaimerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: {
    title: string;
    disclaimer_type: DisclaimerType;
    statement: string;
    target_channels: string[];
  }) => Promise<void>;
  isSubmitting: boolean;
  error: string | null;
}

export const AddDisclaimerModal: React.FC<AddDisclaimerModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  isSubmitting,
  error,
}) => {
  const [title, setTitle] = useState('');
  const [discType, setDiscType] = useState<DisclaimerType>('mandatory');
  const [statement, setStatement] = useState('');
  const [channelsInput, setChannelsInput] = useState('landing_page, social_media');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const channels = channelsInput.split(',').map((c) => c.trim()).filter(Boolean);
    await onSubmit({
      title,
      disclaimer_type: discType,
      statement,
      target_channels: channels,
    });
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Add Brand Disclaimer"
      maxWidth="md"
      footer={
        <>
          <Button type="button" variant="outline" size="sm" onClick={onClose}>Cancel</Button>
          <Button type="submit" form="add-disc-form" variant="copper" size="sm" isLoading={isSubmitting}>
            Save Disclaimer
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <ModalError error={error} />
        <form id="add-disc-form" onSubmit={handleSubmit} className="space-y-3.5 text-xs">
          <div>
            <label htmlFor="disc-title" className="font-medium text-ivory-200">Disclaimer Title</label>
            <input
              id="disc-title"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Mandatory FDA Therapeutic Notice"
              className="w-full bg-charcoal-950 border border-charcoal-750 rounded-lg px-3 py-2 text-ivory-100 mt-1 focus:outline-none focus:border-forest-600"
            />
          </div>
          <div>
            <label htmlFor="disc-type" className="font-medium text-ivory-200">Disclaimer Classification</label>
            <select
              id="disc-type"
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
            <label htmlFor="disc-statement" className="font-medium text-ivory-200">Legal Statement Text</label>
            <textarea
              id="disc-statement"
              required
              rows={3}
              value={statement}
              onChange={(e) => setStatement(e.target.value)}
              placeholder="Exact legal wording required..."
              className="w-full bg-charcoal-950 border border-charcoal-750 rounded-lg px-3 py-2 text-ivory-100 mt-1 focus:outline-none focus:border-forest-600"
            />
          </div>
          <div>
            <label htmlFor="disc-channels" className="font-medium text-ivory-200">
              Target Marketing Channels (comma separated)
            </label>
            <input
              id="disc-channels"
              type="text"
              value={channelsInput}
              onChange={(e) => setChannelsInput(e.target.value)}
              placeholder="landing_page, social_media, print"
              className="w-full bg-charcoal-950 border border-charcoal-750 rounded-lg px-3 py-2 text-ivory-100 mt-1 focus:outline-none focus:border-forest-600"
            />
          </div>
        </form>
      </div>
    </Modal>
  );
};

interface AddRuleModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: {
    category: RuleCategory;
    rule_type: RuleType;
    severity: RuleSeverity;
    title: string;
    instruction: string;
    examples_positive: string;
    examples_negative: string;
  }) => Promise<void>;
  isSubmitting: boolean;
  error: string | null;
}

export const AddRuleModal: React.FC<AddRuleModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  isSubmitting,
  error,
}) => {
  const [category, setCategory] = useState<RuleCategory>('tone');
  const [ruleType, setRuleType] = useState<RuleType>('mandatory');
  const [severity, setSeverity] = useState<RuleSeverity>('high');
  const [title, setTitle] = useState('');
  const [instruction, setInstruction] = useState('');
  const [positive, setPositive] = useState('');
  const [negative, setNegative] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSubmit({
      category,
      rule_type: ruleType,
      severity,
      title,
      instruction,
      examples_positive: positive,
      examples_negative: negative,
    });
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Add Brand Guideline Rule"
      maxWidth="lg"
      footer={
        <>
          <Button type="button" variant="outline" size="sm" onClick={onClose}>Cancel</Button>
          <Button type="submit" form="add-rule-form" variant="copper" size="sm" isLoading={isSubmitting}>
            Add Rule
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <ModalError error={error} />
        <form id="add-rule-form" onSubmit={handleSubmit} className="space-y-3.5 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="rule-cat" className="font-medium text-ivory-200">Category</label>
              <select
                id="rule-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value as RuleCategory)}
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
              <label htmlFor="rule-type" className="font-medium text-ivory-200">Type</label>
              <select
                id="rule-type"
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
              <label htmlFor="rule-sev" className="font-medium text-ivory-200">Severity</label>
              <select
                id="rule-sev"
                value={severity}
                onChange={(e) => setSeverity(e.target.value as RuleSeverity)}
                className="w-full bg-charcoal-950 border border-charcoal-750 rounded-lg px-3 py-2 text-ivory-100 mt-1 focus:outline-none focus:border-forest-600"
              >
                <option value="critical">Critical</option>
                <option value="high">High</option>
                <option value="medium">Medium</option>
              </select>
            </div>
          </div>
          <div>
            <label htmlFor="rule-title" className="font-medium text-ivory-200">Rule Title</label>
            <input
              id="rule-title"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Active Clinical Voice"
              className="w-full bg-charcoal-950 border border-charcoal-750 rounded-lg px-3 py-2 text-ivory-100 mt-1 focus:outline-none focus:border-forest-600"
            />
          </div>
          <div>
            <label htmlFor="rule-inst" className="font-medium text-ivory-200">Instruction Directive</label>
            <textarea
              id="rule-inst"
              required
              rows={2}
              value={instruction}
              onChange={(e) => setInstruction(e.target.value)}
              placeholder="Clear requirement statement for the writer and validator..."
              className="w-full bg-charcoal-950 border border-charcoal-750 rounded-lg px-3 py-2 text-ivory-100 mt-1 focus:outline-none focus:border-forest-600"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="rule-pos" className="font-medium text-ivory-200">Positive Example</label>
              <input
                id="rule-pos"
                type="text"
                value={positive}
                onChange={(e) => setPositive(e.target.value)}
                placeholder="Approved phrasing..."
                className="w-full bg-charcoal-950 border border-charcoal-750 rounded-lg px-3 py-2 text-ivory-100 mt-1 focus:outline-none focus:border-forest-600"
              />
            </div>
            <div>
              <label htmlFor="rule-neg" className="font-medium text-ivory-200">Negative Example</label>
              <input
                id="rule-neg"
                type="text"
                value={negative}
                onChange={(e) => setNegative(e.target.value)}
                placeholder="Non-compliant phrasing..."
                className="w-full bg-charcoal-950 border border-charcoal-750 rounded-lg px-3 py-2 text-ivory-100 mt-1 focus:outline-none focus:border-forest-600"
              />
            </div>
          </div>
        </form>
      </div>
    </Modal>
  );
};

interface UploadAssetModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: { name: string; asset_type: AssetType; file: File }) => Promise<void>;
  isSubmitting: boolean;
  error: string | null;
}

export const UploadAssetModal: React.FC<UploadAssetModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  isSubmitting,
  error,
}) => {
  const [name, setName] = useState('');
  const [assetType, setAssetType] = useState<AssetType>('logo');
  const [file, setFile] = useState<File | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) return;
    await onSubmit({ name, asset_type: assetType, file });
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Upload Brand Asset"
      maxWidth="md"
      footer={
        <>
          <Button type="button" variant="outline" size="sm" onClick={onClose}>Cancel</Button>
          <Button type="submit" form="upload-asset-form" variant="copper" size="sm" isLoading={isSubmitting}>
            Upload File
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <ModalError error={error} />
        <form id="upload-asset-form" onSubmit={handleSubmit} className="space-y-3.5 text-xs">
          <div>
            <label htmlFor="asset-name" className="font-medium text-ivory-200">Asset Name</label>
            <input
              id="asset-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Master Logo SVG"
              className="w-full bg-charcoal-950 border border-charcoal-750 rounded-lg px-3 py-2 text-ivory-100 mt-1 focus:outline-none focus:border-forest-600"
            />
          </div>
          <div>
            <label htmlFor="asset-type" className="font-medium text-ivory-200">Asset Type</label>
            <select
              id="asset-type"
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
            <label htmlFor="asset-file" className="font-medium text-ivory-200">
              File (.png, .jpg, .svg, .webp, .pdf, .docx, .json)
            </label>
            <input
              id="asset-file"
              type="file"
              required
              accept=".png,.jpg,.jpeg,.svg,.webp,.pdf,.docx,.json"
              onChange={(e) => setFile(e.target.files ? e.target.files[0] : null)}
              className="w-full bg-charcoal-950 border border-charcoal-750 rounded-lg p-2 text-ivory-100 mt-1 file:mr-3 file:py-1 file:px-2.5 file:rounded file:border-0 file:text-xs file:font-semibold file:bg-forest-800 file:text-ivory-50 hover:file:bg-forest-700"
            />
          </div>
        </form>
      </div>
    </Modal>
  );
};
