export type VerificationStatus = 'pending' | 'passed' | 'flagged' | 'failed';
export type FindingSeverity = 'critical' | 'high' | 'medium' | 'low' | 'advisory';
export type FindingCategory = 'fact_claim' | 'terminology' | 'disclaimer' | 'guideline' | 'tone';
export type FindingStatus = 'pass' | 'warning' | 'fail';
export type ClaimClassification =
  | 'VERIFIED'
  | 'UNSUPPORTED'
  | 'CONTRADICTED'
  | 'EXPIRED_EVIDENCE'
  | 'REQUIRES_HUMAN_REVIEW';

export interface VerificationFinding {
  id: string;
  run_id: string;
  submission_id: string;
  segment_id?: string | null;
  category: FindingCategory;
  severity: FindingSeverity;
  status: FindingStatus;
  claim_classification: ClaimClassification;
  title: string;
  description: string;
  matched_text?: string | null;
  evidence_source_type?: string | null;
  evidence_source_id?: string | null;
  evidence_citation?: string | null;
  confidence_score: number;
  recommendation?: string | null;
  created_at: string;
}

export interface VerificationRun {
  id: string;
  workspace_id: string;
  submission_id: string;
  triggered_by_id?: string | null;
  engine_mode: string;
  rule_engine_version: string;
  ai_provider: string;
  overall_status: VerificationStatus;
  compliance_score: number;
  total_findings: number;
  verified_claims_count: number;
  critical_count: number;
  high_count: number;
  medium_count: number;
  low_count: number;
  facts_checked: number;
  terms_checked: number;
  disclaimers_checked: number;
  rules_checked: number;
  evidence_snapshot_hash: string;
  summary?: string | null;
  duration_ms: number;
  created_at: string;
  findings: VerificationFinding[];
}

export type RepairStatus = 'proposed' | 'accepted' | 'rejected' | 'applied';
export type RepairType =
  | 'terminology_replace'
  | 'trademark_fix'
  | 'disclaimer_append'
  | 'claim_alignment'
  | 'tone_adjustment';

export interface RepairSuggestion {
  id: string;
  workspace_id: string;
  submission_id: string;
  run_id: string;
  finding_id: string;
  segment_id?: string | null;
  repair_type: RepairType;
  original_snippet: string;
  proposed_snippet: string;
  rationale: string;
  evidence_citation?: string | null;
  status: RepairStatus;
  reviewed_by_id?: string | null;
  applied_version_id?: string | null;
  created_at: string;
}

export interface RepairApplyResponse {
  submission_id: string;
  applied_count: number;
  new_version_number: number;
  new_sha256_hash: string;
  updated_raw_text: string;
  verification_run?: VerificationRun | null;
}

export type ReviewStatus = 'draft' | 'pending_review' | 'changes_requested' | 'approved' | 'rejected';

export interface ReviewDecision {
  id: string;
  workspace_id: string;
  submission_id: string;
  submission_title?: string | null;
  submission_channel?: string | null;
  submission_sha256?: string | null;
  latest_compliance_score?: number | null;
  verification_run_id?: string | null;
  status: ReviewStatus;
  submitted_by_id?: string | null;
  submitted_by_name?: string | null;
  reviewer_id?: string | null;
  reviewer_name?: string | null;
  decision_notes?: string | null;
  decided_at?: string | null;
  content_sha256_at_review: string;
  created_at: string;
  updated_at: string;
}

export interface SubmissionVersion {
  id: string;
  workspace_id: string;
  submission_id: string;
  version_number: number;
  raw_text: string;
  sha256_hash: string;
  word_count: number;
  char_count: number;
  change_summary: string;
  source_event: string;
  created_by_id?: string | null;
  created_by_name?: string | null;
  created_at: string;
}

export interface VersionDiffResponse {
  submission_id: string;
  from_version: number;
  to_version: number;
  unified_diff: string[];
  from_sha256: string;
  to_sha256: string;
}

export interface AuditLogEntry {
  id: string;
  workspace_id?: string | null;
  actor_id?: string | null;
  actor_email?: string | null;
  action: string;
  entity_type: string;
  entity_id?: string | null;
  summary: string;
  details?: Record<string, unknown> | null;
  previous_hash: string;
  entry_hash: string;
  created_at: string;
}

export interface AuditChainVerification {
  workspace_id: string;
  total_entries: number;
  is_valid: boolean;
  broken_entry_id?: string | null;
  latest_hash?: string | null;
}

export interface ApprovalPassport {
  id: string;
  workspace_id: string;
  submission_id: string;
  review_decision_id?: string | null;
  verification_run_id?: string | null;
  passport_number: string;
  title: string;
  channel: string;
  version_number: number;
  content_sha256: string;
  evidence_snapshot_hash: string;
  compliance_score: number;
  issued_by_id?: string | null;
  issued_by_name: string;
  issued_at: string;
  expires_at?: string | null;
  is_revoked: boolean;
  revoked_reason?: string | null;
  passport_hash: string;
  signature_hmac: string;
  created_at: string;
}

export interface PassportVerificationResult {
  passport_id: string;
  passport_number: string;
  is_authentic: boolean;
  content_matches_current: boolean;
  is_revoked: boolean;
  is_expired: boolean;
  status_label: string;
  checked_at: string;
  passport: ApprovalPassport;
}

export interface PublicPassportVerificationResult {
  passport_number: string;
  title: string;
  channel: string;
  version_number: number;
  content_sha256: string;
  evidence_snapshot_hash: string;
  compliance_score: number;
  issued_at: string;
  expires_at?: string | null;
  is_revoked: boolean;
  revoked_reason?: string | null;
  passport_hash: string;
  is_authentic: boolean;
  content_matches_current: boolean;
  supplied_content_matches?: boolean | null;
  status_label: string;
  checked_at: string;
}

export interface IntelligenceDashboard {
  workspace_id: string;
  workspace_name: string;
  total_submissions: number;
  verified_submissions: number;
  avg_compliance_score?: number | null;
  pass_rate_percent: number;
  approved_submissions: number;
  pending_review_count: number;
  issued_passports_count: number;
  total_repairs_applied: number;
  fact_vault_health: Record<string, number>;
  findings_by_category: { key: string; count: number }[];
  findings_by_severity: { key: string; count: number }[];
  channel_metrics: {
    channel: string;
    submissions: number;
    avg_score?: number | null;
    approved_count: number;
  }[];
  recent_score_trend: {
    run_id: string;
    submission_title: string;
    compliance_score: number;
    total_findings: number;
    timestamp: string;
  }[];
  top_flagged_titles: { key: string; count: number }[];
}

export type VisualCheckStatus = 'passed' | 'warning' | 'failed';

export interface DominantColorItem {
  hex: string;
  ratio: number;
  closest_brand_hex?: string | null;
  closest_brand_name?: string | null;
  distance?: number | null;
  is_aligned: boolean;
}

export interface VisualGovernanceCheck {
  id: string;
  workspace_id: string;
  submission_id: string;
  submission_title?: string | null;
  checked_by_id?: string | null;
  status: VisualCheckStatus;
  visual_score: number;
  image_width: number;
  image_height: number;
  aspect_ratio: string;
  dominant_colors: DominantColorItem[];
  matched_palette_colors: string[];
  color_compliance_score: number;
  contrast_ratio: number;
  resolution_passed: boolean;
  findings: string[];
  recommendations: string[];
  created_at: string;
}

export interface CampaignSummaryItem {
  campaign_name: string;
  submission_count: number;
  channels: string[];
  avg_compliance_score?: number | null;
  approved_count: number;
  passport_count: number;
  visual_checks_count: number;
  consistency_status: string;
  notes: string[];
}
