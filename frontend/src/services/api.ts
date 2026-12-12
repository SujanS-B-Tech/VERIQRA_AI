import type {
  HealthResponse,
  ReadinessResponse,
  ApiErrorResponse,
  User,
  UserRole,
  LoginCredentials,
  RegisterData,
  BootstrapStatusResponse,
  BootstrapAdminData,
  TokenResponse,
  Workspace,
  WorkspaceMember,
  WorkspaceRole,
  BrandGuideline,
  GuidelineRule,
  ApprovedFact,
  TerminologyRule,
  Disclaimer,
  BrandAsset,
} from '../types/api';
import type {
  ContentSubmissionListResponse,
  ContentSubmissionDetail,
  CreateTextSubmissionPayload,
} from '../types/submission';
import type {
  VerificationRun,
  RepairSuggestion,
  RepairStatus,
  RepairApplyResponse,
  ReviewDecision,
  ReviewStatus,
  SubmissionVersion,
  VersionDiffResponse,
  AuditLogEntry,
  AuditChainVerification,
  ApprovalPassport,
  PassportVerificationResult,
  PublicPassportVerificationResult,
  IntelligenceDashboard,
  VisualGovernanceCheck,
  CampaignSummaryItem,
} from '../types/governance';

const API_BASE_URL = import.meta.env.VITE_API_URL || '';
const TOKEN_STORAGE_KEY = 'veriqra_access_token';

export class ApiError extends Error {
  code: string;
  statusCode: number;
  details?: unknown;
  timestamp?: string;

  constructor(message: string, code: string, statusCode: number, details?: unknown, timestamp?: string) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.statusCode = statusCode;
    this.details = details;
    this.timestamp = timestamp;
  }
}

let activeToken: string | null = localStorage.getItem(TOKEN_STORAGE_KEY);

export function getStoredToken(): string | null {
  return activeToken;
}

export function setStoredToken(token: string | null): void {
  activeToken = token;
  if (token) {
    localStorage.setItem(TOKEN_STORAGE_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers || {});
  headers.set('Accept', 'application/json');

  if (activeToken && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${activeToken}`);
  }

  // Do not set Content-Type if body is FormData
  if (options.body && typeof options.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
  });

  if (response.status === 204) {
    return null as unknown as T;
  }

  const contentType = response.headers.get('content-type');
  const isJson = contentType && contentType.includes('application/json');

  if (!response.ok) {
    if (isJson) {
      try {
        const errorData: ApiErrorResponse = await response.json();
        throw new ApiError(
          errorData.error.message || 'Server error occurred',
          errorData.error.code || 'UNKNOWN_ERROR',
          response.status,
          errorData.error.details,
          errorData.error.timestamp
        );
      } catch (e) {
        if (e instanceof ApiError) throw e;
      }
    }
    throw new ApiError(
      `HTTP error: ${response.status} ${response.statusText}`,
      'HTTP_ERROR',
      response.status
    );
  }

  return response.json() as Promise<T>;
}

export const api = {
  // System Health Endpoints
  getHealth(): Promise<HealthResponse> {
    return request<HealthResponse>('/api/v1/health');
  },

  getReadiness(): Promise<ReadinessResponse> {
    return request<ReadinessResponse>('/api/v1/health/ready');
  },

  simulateError(errorType: 'bad_request' | 'not_found' | 'unhandled'): Promise<unknown> {
    return request<unknown>(`/api/v1/health/simulate-error?error_type=${errorType}`);
  },

  // Authentication Endpoints
  bootstrapStatus(): Promise<BootstrapStatusResponse> {
    return request<BootstrapStatusResponse>('/api/v1/auth/bootstrap-status');
  },

  async bootstrapAdmin(data: BootstrapAdminData): Promise<TokenResponse> {
    const res = await request<TokenResponse>('/api/v1/auth/bootstrap-admin', {
      method: 'POST',
      body: JSON.stringify(data),
    });
    setStoredToken(res.access_token);
    return res;
  },

  async register(data: RegisterData): Promise<TokenResponse> {
    const res = await request<TokenResponse>('/api/v1/auth/register', {
      method: 'POST',
      body: JSON.stringify(data),
    });
    setStoredToken(res.access_token);
    return res;
  },

  async login(credentials: LoginCredentials): Promise<TokenResponse> {
    const res = await request<TokenResponse>('/api/v1/auth/login', {
      method: 'POST',
      body: JSON.stringify(credentials),
    });
    setStoredToken(res.access_token);
    return res;
  },

  logout(): void {
    const token = getStoredToken();
    if (token) {
      fetch(`${API_BASE_URL}/api/v1/auth/logout`, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          Authorization: `Bearer ${token}`,
        },
      }).catch(() => {});
    }
    setStoredToken(null);
  },

  getMe(): Promise<User> {
    return request<User>('/api/v1/auth/me');
  },

  updateProfile(data: { full_name?: string; avatar_url?: string }): Promise<User> {
    return request<User>('/api/v1/auth/profile', {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },

  // User Management
  getUsers(): Promise<User[]> {
    return request<User[]>('/api/v1/auth/users');
  },

  createUser(data: { email: string; password: string; full_name: string; role: UserRole }): Promise<User> {
    return request<User>('/api/v1/auth/users', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  updateUserRole(userId: string, role: UserRole): Promise<User> {
    return request<User>(`/api/v1/auth/users/${userId}/role`, {
      method: 'PATCH',
      body: JSON.stringify({ role }),
    });
  },

  toggleUserStatus(userId: string, isActive: boolean): Promise<User> {
    return request<User>(`/api/v1/auth/users/${userId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ is_active: isActive }),
    });
  },

  testRoleAccess(role: UserRole): Promise<{ status: string; role: string; message: string }> {
    const endpointMap: Record<UserRole, string> = {
      admin: '/api/v1/auth/test/admin-only',
      brand_manager: '/api/v1/auth/test/brand-manager-only',
      content_creator: '/api/v1/auth/test/content-creator-only',
      reviewer: '/api/v1/auth/test/reviewer-only',
    };
    return request<{ status: string; role: string; message: string }>(endpointMap[role]);
  },

  // --- Module 3: Workspaces & Brand Guidelines ---

  getWorkspaces(): Promise<Workspace[]> {
    return request<Workspace[]>('/api/v1/workspaces');
  },

  createWorkspace(data: { name: string; description?: string; industry?: string; website?: string }): Promise<Workspace> {
    return request<Workspace>('/api/v1/workspaces', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  getWorkspace(workspaceId: string): Promise<Workspace> {
    return request<Workspace>(`/api/v1/workspaces/${workspaceId}`);
  },

  updateWorkspace(workspaceId: string, data: Partial<Workspace>): Promise<Workspace> {
    return request<Workspace>(`/api/v1/workspaces/${workspaceId}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },

  archiveWorkspace(workspaceId: string): Promise<Workspace> {
    return request<Workspace>(`/api/v1/workspaces/${workspaceId}/archive`, {
      method: 'PATCH',
    });
  },

  getWorkspaceMembers(workspaceId: string): Promise<WorkspaceMember[]> {
    return request<WorkspaceMember[]>(`/api/v1/workspaces/${workspaceId}/members`);
  },

  assignWorkspaceMember(workspaceId: string, userId: string, role: WorkspaceRole): Promise<WorkspaceMember> {
    return request<WorkspaceMember>(`/api/v1/workspaces/${workspaceId}/members`, {
      method: 'POST',
      body: JSON.stringify({ user_id: userId, role }),
    });
  },

  assignWorkspaceMemberByEmail(workspaceId: string, email: string, role: WorkspaceRole): Promise<WorkspaceMember> {
    return request<WorkspaceMember>(`/api/v1/workspaces/${workspaceId}/members`, {
      method: 'POST',
      body: JSON.stringify({ email, role }),
    });
  },

  removeWorkspaceMember(workspaceId: string, userId: string): Promise<void> {
    return request<void>(`/api/v1/workspaces/${workspaceId}/members/${userId}`, {
      method: 'DELETE',
    });
  },

  // Guidelines
  getGuidelines(workspaceId: string): Promise<BrandGuideline[]> {
    return request<BrandGuideline[]>(`/api/v1/workspaces/${workspaceId}/guidelines`);
  },

  createGuideline(workspaceId: string, data: { name: string; version?: string; effective_from?: string }): Promise<BrandGuideline> {
    return request<BrandGuideline>(`/api/v1/workspaces/${workspaceId}/guidelines`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  addGuidelineRule(workspaceId: string, guidelineId: string, data: Partial<GuidelineRule>): Promise<GuidelineRule> {
    return request<GuidelineRule>(`/api/v1/workspaces/${workspaceId}/guidelines/${guidelineId}/rules`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  // Approved Facts
  getFacts(workspaceId: string, onlyVerified = false): Promise<ApprovedFact[]> {
    return request<ApprovedFact[]>(`/api/v1/workspaces/${workspaceId}/facts?only_verified=${onlyVerified}`);
  },

  createFact(workspaceId: string, data: Partial<ApprovedFact>): Promise<ApprovedFact> {
    return request<ApprovedFact>(`/api/v1/workspaces/${workspaceId}/facts`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  updateFact(workspaceId: string, factId: string, data: Partial<ApprovedFact>): Promise<ApprovedFact> {
    return request<ApprovedFact>(`/api/v1/workspaces/${workspaceId}/facts/${factId}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },

  deleteFact(workspaceId: string, factId: string): Promise<void> {
    return request<void>(`/api/v1/workspaces/${workspaceId}/facts/${factId}`, {
      method: 'DELETE',
    });
  },

  // Terminology
  getTerms(workspaceId: string): Promise<TerminologyRule[]> {
    return request<TerminologyRule[]>(`/api/v1/workspaces/${workspaceId}/terms`);
  },

  createTerm(workspaceId: string, data: Partial<TerminologyRule>): Promise<TerminologyRule> {
    return request<TerminologyRule>(`/api/v1/workspaces/${workspaceId}/terms`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  updateTerm(workspaceId: string, termId: string, data: Partial<TerminologyRule>): Promise<TerminologyRule> {
    return request<TerminologyRule>(`/api/v1/workspaces/${workspaceId}/terms/${termId}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },

  deleteTerm(workspaceId: string, termId: string): Promise<void> {
    return request<void>(`/api/v1/workspaces/${workspaceId}/terms/${termId}`, {
      method: 'DELETE',
    });
  },

  // Disclaimers
  getDisclaimers(workspaceId: string): Promise<Disclaimer[]> {
    return request<Disclaimer[]>(`/api/v1/workspaces/${workspaceId}/disclaimers`);
  },

  createDisclaimer(workspaceId: string, data: Partial<Disclaimer>): Promise<Disclaimer> {
    return request<Disclaimer>(`/api/v1/workspaces/${workspaceId}/disclaimers`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  updateDisclaimer(workspaceId: string, disclaimerId: string, data: Partial<Disclaimer>): Promise<Disclaimer> {
    return request<Disclaimer>(`/api/v1/workspaces/${workspaceId}/disclaimers/${disclaimerId}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },

  deleteDisclaimer(workspaceId: string, disclaimerId: string): Promise<void> {
    return request<void>(`/api/v1/workspaces/${workspaceId}/disclaimers/${disclaimerId}`, {
      method: 'DELETE',
    });
  },

  // Assets
  getAssets(workspaceId: string): Promise<BrandAsset[]> {
    return request<BrandAsset[]>(`/api/v1/workspaces/${workspaceId}/assets`);
  },

  createAsset(workspaceId: string, data: Partial<BrandAsset>): Promise<BrandAsset> {
    return request<BrandAsset>(`/api/v1/workspaces/${workspaceId}/assets`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  uploadAsset(workspaceId: string, formData: FormData): Promise<BrandAsset> {
    return request<BrandAsset>(`/api/v1/workspaces/${workspaceId}/assets/upload`, {
      method: 'POST',
      body: formData,
    });
  },

  deleteAsset(workspaceId: string, assetId: string): Promise<void> {
    return request<void>(`/api/v1/workspaces/${workspaceId}/assets/${assetId}`, {
      method: 'DELETE',
    });
  },

  // Content Submissions & Document Processing
  getSubmissions(
    workspaceId: string,
    params: {
      query?: string;
      channel?: string;
      status?: string;
      submission_type?: string;
      skip?: number;
      limit?: number;
    } = {}
  ): Promise<ContentSubmissionListResponse> {
    const searchParams = new URLSearchParams();
    if (params.query) searchParams.set('query', params.query);
    if (params.channel) searchParams.set('channel', params.channel);
    if (params.status) searchParams.set('status', params.status);
    if (params.submission_type) searchParams.set('submission_type', params.submission_type);
    if (params.skip !== undefined) searchParams.set('skip', params.skip.toString());
    if (params.limit !== undefined) searchParams.set('limit', params.limit.toString());

    const qs = searchParams.toString();
    const endpoint = `/api/v1/workspaces/${workspaceId}/submissions${qs ? `?${qs}` : ''}`;
    return request<ContentSubmissionListResponse>(endpoint);
  },

  createDirectTextSubmission(
    workspaceId: string,
    payload: CreateTextSubmissionPayload
  ): Promise<ContentSubmissionDetail> {
    return request<ContentSubmissionDetail>(`/api/v1/workspaces/${workspaceId}/submissions/text`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  uploadSubmissionDocument(
    workspaceId: string,
    formData: FormData
  ): Promise<ContentSubmissionDetail> {
    return request<ContentSubmissionDetail>(`/api/v1/workspaces/${workspaceId}/submissions/upload`, {
      method: 'POST',
      body: formData,
    });
  },

  getSubmissionDetail(workspaceId: string, submissionId: string): Promise<ContentSubmissionDetail> {
    return request<ContentSubmissionDetail>(`/api/v1/workspaces/${workspaceId}/submissions/${submissionId}`);
  },

  retrySubmission(workspaceId: string, submissionId: string): Promise<ContentSubmissionDetail> {
    return request<ContentSubmissionDetail>(
      `/api/v1/workspaces/${workspaceId}/submissions/${submissionId}/retry`,
      { method: 'POST' }
    );
  },

  deleteSubmission(
    workspaceId: string,
    submissionId: string
  ): Promise<{ message: string; submission_id: string }> {
    return request<{ message: string; submission_id: string }>(
      `/api/v1/workspaces/${workspaceId}/submissions/${submissionId}`,
      { method: 'DELETE' }
    );
  },

  getSubmissionDownloadUrl(workspaceId: string, submissionId: string): string {
    return `${API_BASE_URL}/api/v1/workspaces/${workspaceId}/submissions/${submissionId}/download`;
  },

  getDocsUrl(): string {
    return `${API_BASE_URL || 'http://127.0.0.1:8000'}/docs`;
  },

  async downloadProtectedFile(pathOrUrl: string, fallbackFilename: string): Promise<void> {
    const targetUrl = pathOrUrl.startsWith('http') ? pathOrUrl : `${API_BASE_URL}${pathOrUrl}`;
    const headers = new Headers();
    if (activeToken) {
      headers.set('Authorization', `Bearer ${activeToken}`);
    }
    const response = await fetch(targetUrl, { headers });
    if (!response.ok) {
      throw new ApiError(
        `Download failed (${response.status} ${response.statusText})`,
        'DOWNLOAD_FAILED',
        response.status
      );
    }
    const blob = await response.blob();
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = fallbackFilename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(objectUrl);
  },

  downloadSubmission(workspaceId: string, submissionId: string, filename: string): Promise<void> {
    return this.downloadProtectedFile(
      `/api/v1/workspaces/${workspaceId}/submissions/${submissionId}/download`,
      filename
    );
  },

  // --- Module 5: ClaimGuard AI Verification ---
  runClaimGuardVerification(workspaceId: string, submissionId: string, engineMode = 'deterministic'): Promise<VerificationRun> {
    return request<VerificationRun>(`/api/v1/workspaces/${workspaceId}/submissions/${submissionId}/verify`, {
      method: 'POST',
      body: JSON.stringify({ engine_mode: engineMode }),
    });
  },

  getSubmissionVerifications(workspaceId: string, submissionId: string): Promise<VerificationRun[]> {
    return request<VerificationRun[]>(`/api/v1/workspaces/${workspaceId}/submissions/${submissionId}/verifications`);
  },

  getVerificationRun(workspaceId: string, runId: string): Promise<VerificationRun> {
    return request<VerificationRun>(`/api/v1/workspaces/${workspaceId}/verifications/${runId}`);
  },

  // --- Module 6: Smart Brand Repair ---
  generateRepairs(workspaceId: string, runId: string): Promise<RepairSuggestion[]> {
    return request<RepairSuggestion[]>(`/api/v1/workspaces/${workspaceId}/verifications/${runId}/repairs/generate`, {
      method: 'POST',
    });
  },

  getSubmissionRepairs(workspaceId: string, submissionId: string): Promise<RepairSuggestion[]> {
    return request<RepairSuggestion[]>(`/api/v1/workspaces/${workspaceId}/submissions/${submissionId}/repairs`);
  },

  updateRepairStatus(
    workspaceId: string,
    repairId: string,
    status: RepairStatus,
    proposedSnippet?: string
  ): Promise<RepairSuggestion> {
    return request<RepairSuggestion>(`/api/v1/workspaces/${workspaceId}/repairs/${repairId}`, {
      method: 'PATCH',
      body: JSON.stringify({ status, proposed_snippet: proposedSnippet }),
    });
  },

  saveManualRevision(
    workspaceId: string,
    submissionId: string,
    rawText: string,
    changeSummary = 'Manual editorial revision',
    reverify = true
  ): Promise<RepairApplyResponse> {
    return request<RepairApplyResponse>(`/api/v1/workspaces/${workspaceId}/submissions/${submissionId}/revisions`, {
      method: 'POST',
      body: JSON.stringify({ raw_text: rawText, change_summary: changeSummary, reverify }),
    });
  },

  applyRepairs(workspaceId: string, submissionId: string, repairIds?: string[], reverify = true): Promise<RepairApplyResponse> {
    return request<RepairApplyResponse>(`/api/v1/workspaces/${workspaceId}/submissions/${submissionId}/repairs/apply`, {
      method: 'POST',
      body: JSON.stringify({ repair_ids: repairIds, reverify }),
    });
  },

  // --- Module 7: Human Review & Approval ---
  getWorkspaceReviews(workspaceId: string, statusFilter?: ReviewStatus): Promise<ReviewDecision[]> {
    const qs = statusFilter ? `?status=${statusFilter}` : '';
    return request<ReviewDecision[]>(`/api/v1/workspaces/${workspaceId}/reviews${qs}`);
  },

  submitForReview(workspaceId: string, submissionId: string, verificationRunId?: string, notes?: string): Promise<ReviewDecision> {
    return request<ReviewDecision>(`/api/v1/workspaces/${workspaceId}/submissions/${submissionId}/submit-review`, {
      method: 'POST',
      body: JSON.stringify({ verification_run_id: verificationRunId, notes }),
    });
  },

  recordReviewDecision(
    workspaceId: string,
    submissionId: string,
    payload: {
      decision: ReviewStatus;
      decision_notes: string;
      verification_run_id?: string;
      issue_passport_on_approve?: boolean;
    }
  ): Promise<ReviewDecision> {
    return request<ReviewDecision>(`/api/v1/workspaces/${workspaceId}/submissions/${submissionId}/review`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  // --- Module 8: Version History & Audit Logs ---
  getSubmissionVersions(workspaceId: string, submissionId: string): Promise<SubmissionVersion[]> {
    return request<SubmissionVersion[]>(`/api/v1/workspaces/${workspaceId}/submissions/${submissionId}/versions`);
  },

  getSubmissionVersionDiff(
    workspaceId: string,
    submissionId: string,
    fromVersion: number,
    toVersion: number
  ): Promise<VersionDiffResponse> {
    return request<VersionDiffResponse>(
      `/api/v1/workspaces/${workspaceId}/submissions/${submissionId}/versions/diff?from_version=${fromVersion}&to_version=${toVersion}`
    );
  },

  getAuditLogs(workspaceId: string, limit = 100): Promise<AuditLogEntry[]> {
    return request<AuditLogEntry[]>(`/api/v1/workspaces/${workspaceId}/audit-logs?limit=${limit}`);
  },

  verifyAuditChain(workspaceId: string): Promise<AuditChainVerification> {
    return request<AuditChainVerification>(`/api/v1/workspaces/${workspaceId}/audit-logs/verify-chain`);
  },

  // --- Module 9: SHA-256 Approval Passports ---
  getWorkspacePassports(workspaceId: string): Promise<ApprovalPassport[]> {
    return request<ApprovalPassport[]>(`/api/v1/workspaces/${workspaceId}/passports`);
  },

  issuePassport(workspaceId: string, submissionId: string, expiresInDays = 365): Promise<ApprovalPassport> {
    return request<ApprovalPassport>(`/api/v1/workspaces/${workspaceId}/submissions/${submissionId}/passport`, {
      method: 'POST',
      body: JSON.stringify({ expires_in_days: expiresInDays }),
    });
  },

  verifyWorkspacePassport(workspaceId: string, passportId: string): Promise<PassportVerificationResult> {
    return request<PassportVerificationResult>(`/api/v1/workspaces/${workspaceId}/passports/${passportId}/verify`);
  },

  verifyPassportByHash(passportHash: string): Promise<PassportVerificationResult> {
    return request<PassportVerificationResult>(`/api/v1/passports/verify/${encodeURIComponent(passportHash)}`);
  },

  verifyPassportPublic(identifier: string, contentText?: string): Promise<PublicPassportVerificationResult> {
    return request<PublicPassportVerificationResult>('/api/v1/passports/verify', {
      method: 'POST',
      body: JSON.stringify({
        identifier,
        content_text: contentText && contentText.trim() ? contentText : undefined,
      }),
    });
  },

  revokePassport(workspaceId: string, passportId: string, reason: string): Promise<ApprovalPassport> {
    return request<ApprovalPassport>(`/api/v1/workspaces/${workspaceId}/passports/${passportId}/revoke`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    });
  },

  // --- Module 10: Brand Intelligence ---
  getWorkspaceIntelligence(workspaceId: string): Promise<IntelligenceDashboard> {
    return request<IntelligenceDashboard>(`/api/v1/workspaces/${workspaceId}/intelligence`);
  },

  // --- Module 11: Visual & Campaign Governance ---
  getVisualChecks(workspaceId: string): Promise<VisualGovernanceCheck[]> {
    return request<VisualGovernanceCheck[]>(`/api/v1/workspaces/${workspaceId}/visual-checks`);
  },

  runVisualCheck(workspaceId: string, submissionId: string): Promise<VisualGovernanceCheck> {
    return request<VisualGovernanceCheck>(`/api/v1/workspaces/${workspaceId}/submissions/${submissionId}/visual-check`, {
      method: 'POST',
    });
  },

  getCampaignGovernance(workspaceId: string): Promise<CampaignSummaryItem[]> {
    return request<CampaignSummaryItem[]>(`/api/v1/workspaces/${workspaceId}/campaigns`);
  },
};
