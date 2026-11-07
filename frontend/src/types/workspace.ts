import type { User } from './auth';

export type WorkspaceRole = 'brand_manager' | 'content_creator' | 'reviewer';

export interface Workspace {
  id: string;
  name: string;
  slug: string;
  description?: string | null;
  industry: string;
  website?: string | null;
  is_active: boolean;
  created_by_id: string;
  created_at: string;
  updated_at: string;
  members_count: number;
  guidelines_count: number;
  facts_count: number;
  terms_count: number;
  disclaimers_count: number;
  assets_count: number;
}

export interface WorkspaceMember {
  id: string;
  workspace_id: string;
  user_id: string;
  role: WorkspaceRole;
  user?: User;
  created_at: string;
}

export type RuleCategory = 'tone' | 'language' | 'messaging' | 'terminology' | 'visual_identity' | 'accessibility';
export type RuleType = 'mandatory' | 'prohibited' | 'recommended' | 'discouraged';
export type RuleSeverity = 'critical' | 'high' | 'medium' | 'low' | 'advisory';

export interface GuidelineRule {
  id: string;
  guideline_id: string;
  category: RuleCategory;
  rule_type: RuleType;
  severity: RuleSeverity;
  title: string;
  instruction: string;
  examples_positive?: string | null;
  examples_negative?: string | null;
  is_active: boolean;
  created_at: string;
}

export interface BrandGuideline {
  id: string;
  workspace_id: string;
  name: string;
  version: string;
  is_active: boolean;
  effective_from: string;
  effective_to?: string | null;
  created_by_id: string;
  rules: GuidelineRule[];
  created_at: string;
}

export type FactStatus = 'verified' | 'pending_verification' | 'expired' | 'archived';

export interface ApprovedFact {
  id: string;
  workspace_id: string;
  title: string;
  statement: string;
  description?: string | null;
  source_name: string;
  source_url_or_ref: string;
  status: FactStatus;
  last_verified_date?: string | null;
  expiration_date?: string | null;
  responsible_owner: string;
  version: string;
  is_valid: boolean;
  created_at: string;
}

export type TermType = 'approved_term' | 'preferred_spelling' | 'prohibited_word' | 'required_phrase';

export interface TerminologyRule {
  id: string;
  workspace_id: string;
  term: string;
  term_type: TermType;
  preferred_alternative?: string | null;
  context_notes?: string | null;
  severity: RuleSeverity;
  is_active: boolean;
  created_at: string;
}

export type DisclaimerType = 'mandatory' | 'promotional' | 'legal_notice' | 'channel_specific';

export interface Disclaimer {
  id: string;
  workspace_id: string;
  title: string;
  disclaimer_type: DisclaimerType;
  statement: string;
  target_channels?: string[] | null;
  effective_from: string;
  version: string;
  is_active: boolean;
  created_at: string;
}

export type AssetType = 'logo' | 'brand_image' | 'color_palette' | 'typography' | 'promotional_asset';

export interface BrandAsset {
  id: string;
  workspace_id: string;
  name: string;
  asset_type: AssetType;
  file_url: string;
  file_name: string;
  file_size_bytes: number;
  mime_type: string;
  meta_data?: Record<string, unknown> | null;
  uploaded_by_id: string;
  created_at: string;
}
