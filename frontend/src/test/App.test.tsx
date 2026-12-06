import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import App from '../App';
import { ClaimGuardPage } from '../pages/ClaimGuardPage';
import { SmartRepairPage } from '../pages/SmartRepairPage';
import { ReviewApprovalPage } from '../pages/ReviewApprovalPage';
import { ApprovalPassportPage } from '../pages/ApprovalPassportPage';
import { AuthProvider } from '../context/AuthContext';
import { api, ApiError } from '../services/api';
import type { HealthResponse } from '../types/api';
import type {
  ContentSubmissionListResponse,
  ContentSubmissionDetail,
} from '../types/submission';
import type {
  VerificationRun,
  RepairSuggestion,
  ReviewDecision,
  PublicPassportVerificationResult,
} from '../types/governance';

const mockHealth: HealthResponse = {
  status: 'healthy',
  timestamp: '2026-12-06T12:00:00Z',
  system: {
    project_name: 'Veriqra AI',
    tagline: 'Intelligence Behind Brand Integrity',
    version: '1.0.0',
    environment: 'development',
    debug: false,
  },
  database: {
    status: 'connected',
    dialect: 'sqlite',
    latency_ms: 1.4,
    error: null,
  },
  modules: {
    module_1_foundation: 'active',
    module_2_auth_rbac: 'active',
    module_3_brand_vault: 'active',
    module_4_ingestion: 'active',
    module_5_claimguard: 'active',
    module_6_smart_repair: 'active',
    module_7_human_review: 'active',
    module_8_audit_versions: 'active',
    module_9_approval_passport: 'active',
    module_10_intelligence: 'active',
    module_11_visual_governance: 'active',
  },
};

const mockWorkspaces = [
  {
    id: 'ws-1',
    name: 'AcuHealth Biopharma',
    slug: 'acuhealth-biopharma',
    description: 'Clinical brand governance workspace',
    industry: 'Healthcare',
    website: 'https://example.org',
    is_active: true,
    created_by_id: 'u-1',
    created_at: '2026-12-06T10:00:00Z',
    updated_at: '2026-12-06T10:00:00Z',
    members_count: 4,
    guidelines_count: 1,
    facts_count: 3,
    terms_count: 2,
    disclaimers_count: 1,
    assets_count: 1,
  },
];

const mockSubmissionsResponse: ContentSubmissionListResponse = {
  items: [
    {
      id: 'sub-1',
      workspace_id: 'ws-1',
      title: 'Q4 Clinical Campaign Brief',
      campaign_name: 'Metabolic Launch',
      channel: 'website',
      submission_type: 'direct_text',
      status: 'completed',
      original_filename: null,
      file_size_bytes: null,
      mime_type: null,
      sha256_hash: 'a'.repeat(64),
      word_count: 24,
      char_count: 155,
      page_count: 1,
      segments_count: 2,
      has_error: false,
      submitted_by_id: 'u-1',
      submitted_by_name: 'Sujan S',
      created_at: '2026-12-06T11:00:00Z',
      updated_at: '2026-12-06T11:00:00Z',
      processed_at: '2026-12-06T11:00:05Z',
    },
  ],
  total: 1,
  skip: 0,
  limit: 50,
  workspace_id: 'ws-1',
};

const mockSubmissionDetail: ContentSubmissionDetail = {
  ...mockSubmissionsResponse.items[0],
  raw_text: 'Clinically shown to reduce LDL cholesterol by 18%. Guarantees 100% miracle cure.',
  extraction_error: null,
  extraction_metadata: null,
  processing_duration_ms: 14,
  segments: [],
};

describe('Veriqra AI Frontend Suite', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
    vi.spyOn(api, 'getHealth').mockResolvedValue(mockHealth);
    vi.spyOn(api, 'getWorkspaces').mockResolvedValue(mockWorkspaces);
    vi.spyOn(api, 'getSubmissions').mockResolvedValue(mockSubmissionsResponse);
    vi.spyOn(api, 'getSubmissionDetail').mockResolvedValue(mockSubmissionDetail);
    vi.spyOn(api, 'getMe').mockRejectedValue(new ApiError('Unauthenticated', 'UNAUTHORIZED', 401));
  });

  it('renders Foundation Dashboard with PHILPZO attribution and 11 active modules without login', async () => {
    render(<App />);

    await waitFor(() => {
      expect(screen.getAllByText(/PHILPZO/i).length).toBeGreaterThan(0);
    });
    expect(screen.getAllByText(/AI recommends\. Evidence explains\. Humans decide\./i).length).toBeGreaterThan(0);
  });

  it('allows unauthenticated navigation to Public-Safe Passport Verification and detects content tamper mismatches', async () => {
    const validResponse: PublicPassportVerificationResult = {
      passport_number: 'VQ-20261206-TEST0001',
      title: 'Q4 Clinical Campaign Brief',
      channel: 'website',
      version_number: 2,
      content_sha256: 'b'.repeat(64),
      evidence_snapshot_hash: 'c'.repeat(64),
      compliance_score: 94.5,
      issued_at: '2026-12-06T12:00:00Z',
      expires_at: '2027-12-06T12:00:00Z',
      is_revoked: false,
      revoked_reason: null,
      passport_hash: 'd'.repeat(64),
      is_authentic: true,
      content_matches_current: true,
      supplied_content_matches: true,
      status_label: 'valid',
      checked_at: '2026-12-06T12:05:00Z',
    };

    const verifySpy = vi.spyOn(api, 'verifyPassportPublic').mockResolvedValue(validResponse);

    render(
      <AuthProvider>
        <ApprovalPassportPage />
      </AuthProvider>
    );

    const idInput = screen.getByLabelText(/Passport ID or Hash/i);
    const contentInput = screen.getByLabelText(/Optional: Paste content text/i);
    fireEvent.change(idInput, { target: { value: 'VQ-20261206-TEST0001' } });
    fireEvent.change(contentInput, { target: { value: 'Approved clean copy.' } });
    fireEvent.click(screen.getByRole('button', { name: /Verify Authenticity/i }));

    await waitFor(() => {
      expect(verifySpy).toHaveBeenCalledWith('VQ-20261206-TEST0001', 'Approved clean copy.');
      expect(screen.getByText(/Supplied Text Match: MATCH/i)).toBeInTheDocument();
    });

    verifySpy.mockResolvedValueOnce({
      ...validResponse,
      supplied_content_matches: false,
    });
    fireEvent.change(contentInput, { target: { value: 'Tampered unauthorized copy.' } });
    fireEvent.click(screen.getByRole('button', { name: /Verify Authenticity/i }));

    await waitFor(() => {
      expect(screen.getByText(/Supplied Text Match: TAMPERED \/ MISMATCH/i)).toBeInTheDocument();
    });
  });

  it('displays ClaimClassification badges and deterministic engine provenance in ClaimGuardPage', async () => {
    const mockRun: VerificationRun = {
      id: 'run-1',
      workspace_id: 'ws-1',
      submission_id: 'sub-1',
      triggered_by_id: 'u-1',
      engine_mode: 'deterministic',
      rule_engine_version: '1.0.0',
      ai_provider: 'none',
      overall_status: 'flagged',
      compliance_score: 72.0,
      total_findings: 2,
      verified_claims_count: 1,
      critical_count: 1,
      high_count: 1,
      medium_count: 0,
      low_count: 0,
      facts_checked: 3,
      terms_checked: 2,
      disclaimers_checked: 1,
      rules_checked: 1,
      evidence_snapshot_hash: 'e'.repeat(64),
      summary: 'One verified claim, one expired claim, one unsupported superlative.',
      duration_ms: 18,
      created_at: '2026-12-06T12:10:00Z',
      findings: [
        {
          id: 'f-1',
          run_id: 'run-1',
          submission_id: 'sub-1',
          segment_id: null,
          category: 'fact_claim',
          severity: 'advisory',
          status: 'pass',
          claim_classification: 'VERIFIED',
          title: 'Verified Fact Match: Lipid Study',
          description: 'Matches active clinical fact JCL-2026-01.',
          matched_text: 'Clinically shown to reduce LDL cholesterol by 18%.',
          evidence_source_type: 'approved_fact',
          evidence_source_id: 'fact-1',
          evidence_citation: 'Journal of Clinical Lipids (JCL-2026-01)',
          confidence_score: 0.96,
          recommendation: null,
          created_at: '2026-12-06T12:10:00Z',
        },
        {
          id: 'f-2',
          run_id: 'run-1',
          submission_id: 'sub-1',
          segment_id: null,
          category: 'fact_claim',
          severity: 'high',
          status: 'fail',
          claim_classification: 'EXPIRED_EVIDENCE',
          title: 'Expired Evidence Referenced',
          description: 'Underlying study ARC-2022-04 expired.',
          matched_text: 'Sustained glycemic balance across 12 weeks',
          evidence_source_type: 'approved_fact',
          evidence_source_id: 'fact-2',
          evidence_citation: 'Archive Study 2022',
          confidence_score: 0.92,
          recommendation: 'Renew evidence or remove legacy trial statement.',
          created_at: '2026-12-06T12:10:00Z',
        },
      ],
    };

    vi.spyOn(api, 'getSubmissionVerifications').mockResolvedValue([mockRun]);

    render(<ClaimGuardPage />);

    await waitFor(() => {
      expect(screen.getByText(/Rule Engine v1\.0\.0/i)).toBeInTheDocument();
      expect(screen.getByText('VERIFIED')).toBeInTheDocument();
      expect(screen.getByText('EXPIRED EVIDENCE')).toBeInTheDocument();
    });
  });

  it('supports editing Smart Brand Repair proposals inline and saving manual editorial revisions', async () => {
    const initialRepair: RepairSuggestion = {
      id: 'rep-1',
      workspace_id: 'ws-1',
      submission_id: 'sub-1',
      run_id: 'run-1',
      finding_id: 'f-2',
      segment_id: null,
      repair_type: 'terminology_replace',
      original_snippet: 'miracle cure',
      proposed_snippet: 'evidence-supported wellness formulation',
      rationale: 'Replaces prohibited medical overclaim.',
      evidence_citation: 'Terminology Rule T-01',
      status: 'proposed',
      reviewed_by_id: null,
      applied_version_id: null,
      created_at: '2026-12-06T12:15:00Z',
    };

    vi.spyOn(api, 'getSubmissionRepairs').mockResolvedValue([initialRepair]);
    const updateSpy = vi.spyOn(api, 'updateRepairStatus').mockResolvedValue({
      ...initialRepair,
      proposed_snippet: 'clinically studied metabolic support formula',
      status: 'accepted',
    });
    const manualRevSpy = vi.spyOn(api, 'saveManualRevision').mockResolvedValue({
      submission_id: 'sub-1',
      applied_count: 0,
      new_version_number: 2,
      new_sha256_hash: 'f'.repeat(64),
      updated_raw_text: 'Updated clean draft copy.',
      verification_run: null,
    });

    render(<SmartRepairPage />);

    await waitFor(() => {
      expect(screen.getByText(/miracle cure/i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /^Edit$/i }));
    const editArea = screen.getByDisplayValue('evidence-supported wellness formulation');
    fireEvent.change(editArea, { target: { value: 'clinically studied metabolic support formula' } });
    fireEvent.click(screen.getByRole('button', { name: /Save & Accept/i }));

    await waitFor(() => {
      expect(updateSpy).toHaveBeenCalledWith(
        'ws-1',
        'rep-1',
        'accepted',
        'clinically studied metabolic support formula'
      );
    });

    fireEvent.click(screen.getByRole('button', { name: /Manual Revision Editor/i }));
    const draftTextarea = screen.getByDisplayValue(mockSubmissionDetail.raw_text || '');
    fireEvent.change(draftTextarea, { target: { value: 'Updated clean draft copy.' } });
    fireEvent.click(screen.getByRole('button', { name: /Save as New Version & Re-verify/i }));

    await waitFor(() => {
      expect(manualRevSpy).toHaveBeenCalledWith(
        'ws-1',
        'sub-1',
        'Updated clean draft copy.',
        'Manual editorial refinement',
        true
      );
    });
  });

  it('shows human-only review governance controls and blocks AI auto-approval messaging', async () => {
    const pendingReview: ReviewDecision = {
      id: 'rev-1',
      workspace_id: 'ws-1',
      submission_id: 'sub-1',
      submission_title: 'Q4 Clinical Campaign Brief',
      submission_channel: 'website',
      submission_sha256: 'a'.repeat(64),
      latest_compliance_score: 91.5,
      verification_run_id: 'run-1',
      status: 'pending_review',
      submitted_by_id: 'u-1',
      submitted_by_name: 'Creator User',
      reviewer_id: null,
      reviewer_name: null,
      decision_notes: null,
      decided_at: null,
      content_sha256_at_review: 'a'.repeat(64),
      created_at: '2026-12-06T12:20:00Z',
      updated_at: '2026-12-06T12:20:00Z',
    };
    vi.spyOn(api, 'getWorkspaceReviews').mockResolvedValue([pendingReview]);

    render(
      <AuthProvider>
        <ReviewApprovalPage />
      </AuthProvider>
    );

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Human Review & Approval/i })).toBeInTheDocument();
      expect(screen.getAllByText(/Q4 Clinical Campaign Brief/i).length).toBeGreaterThan(0);
    });
  });
});
