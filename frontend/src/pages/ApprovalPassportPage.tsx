import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../context/useAuth';
import { api, ApiError } from '../services/api';
import type {
  ApprovalPassport,
  PassportVerificationResult,
  PublicPassportVerificationResult,
} from '../types/governance';
import { WorkspaceSubmissionBar } from '../components/governance/WorkspaceSubmissionBar';
import { Card, CardHeader, CardTitle, CardContent } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { AlertBanner } from '../components/ui/AlertBanner';
import { Stamp, ShieldCheck, CheckCircle2, AlertTriangle, Copy, Download } from 'lucide-react';

export const ApprovalPassportPage: React.FC = () => {
  const { user, isAuthenticated } = useAuth();
  const [workspaceId, setWorkspaceId] = useState('');
  const [submissionId, setSubmissionId] = useState('');
  const [passports, setPassports] = useState<ApprovalPassport[]>([]);
  const [verificationResult, setVerificationResult] = useState<
    PassportVerificationResult | PublicPassportVerificationResult | null
  >(null);
  const [lookupIdentifier, setLookupIdentifier] = useState('');
  const [lookupContentText, setLookupContentText] = useState('');
  const [isIssuing, setIsIssuing] = useState(false);
  const [feedback, setFeedback] = useState<{ variant: 'error' | 'success'; message: string } | null>(null);

  const loadPassports = useCallback(async (wsId: string) => {
    if (!wsId || !isAuthenticated) return;
    try {
      const data = await api.getWorkspacePassports(wsId);
      setPassports(data);
    } catch (err: unknown) {
      const apiErr = err as ApiError;
      setFeedback({ variant: 'error', message: apiErr.message || 'Failed to load approval passports.' });
    }
  }, [isAuthenticated]);

  useEffect(() => {
    if (!workspaceId || !isAuthenticated) return;
    let active = true;
    api
      .getWorkspacePassports(workspaceId)
      .then((data) => {
        if (active) setPassports(data);
      })
      .catch((err: unknown) => {
        if (!active) return;
        const apiErr = err as ApiError;
        setFeedback({ variant: 'error', message: apiErr.message || 'Failed to load approval passports.' });
      });
    return () => {
      active = false;
    };
  }, [workspaceId, isAuthenticated]);

  const handleIssue = async () => {
    if (!workspaceId || !submissionId) return;
    setIsIssuing(true);
    setFeedback(null);
    try {
      const p = await api.issuePassport(workspaceId, submissionId);
      await loadPassports(workspaceId);
      setFeedback({
        variant: 'success',
        message: `Issued SHA-256 Approval Passport ${p.passport_number}.`,
      });
    } catch (err: unknown) {
      const apiErr = err as ApiError;
      setFeedback({ variant: 'error', message: apiErr.message || 'Could not issue passport.' });
    } finally {
      setIsIssuing(false);
    }
  };

  const handleVerifyPassport = async (passportId: string) => {
    if (!workspaceId) return;
    try {
      const res = await api.verifyWorkspacePassport(workspaceId, passportId);
      setVerificationResult(res);
    } catch (err: unknown) {
      const apiErr = err as ApiError;
      setFeedback({ variant: 'error', message: apiErr.message || 'Verification check failed.' });
    }
  };

  const handleVerifyPublic = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lookupIdentifier.trim()) return;
    setFeedback(null);
    try {
      const res = await api.verifyPassportPublic(lookupIdentifier.trim(), lookupContentText);
      setVerificationResult(res);
    } catch (err: unknown) {
      const apiErr = err as ApiError;
      setVerificationResult(null);
      setFeedback({ variant: 'error', message: apiErr.message || 'Passport identifier or hash not found.' });
    }
  };

  const handleExportJson = (p: ApprovalPassport) => {
    const blob = new Blob([JSON.stringify(p, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${p.passport_number}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const canIssue = user?.role === 'admin' || user?.role === 'brand_manager' || user?.role === 'reviewer';
  const suppliedMatch =
    verificationResult && 'supplied_content_matches' in verificationResult
      ? verificationResult.supplied_content_matches
      : null;
  const isPassportAllValid = Boolean(
    verificationResult && verificationResult.status_label === 'valid' && suppliedMatch !== false
  );

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5 mb-1">
            <h1 className="text-2xl font-bold text-ivory-50 tracking-tight">SHA-256 Approval Passports</h1>
            <Badge variant="forest">Module 9 Active</Badge>
          </div>
          <p className="text-xs text-charcoal-300">
            Cryptographic tamper-evident certificates binding human sign-off, evidence snapshot, and canonical content SHA-256 digest.
          </p>
        </div>

        {isAuthenticated && canIssue && (
          <Button
            variant="copper"
            size="md"
            disabled={!workspaceId || !submissionId}
            isLoading={isIssuing}
            onClick={handleIssue}
            leftIcon={<Stamp className="w-4 h-4" />}
          >
            Issue Passport for Approved Asset
          </Button>
        )}
      </div>

      {isAuthenticated && (
        <WorkspaceSubmissionBar
          selectedWorkspaceId={workspaceId}
          onWorkspaceChange={(ws) => {
            setWorkspaceId(ws);
            setSubmissionId('');
          }}
          selectedSubmissionId={submissionId}
          onSubmissionChange={setSubmissionId}
          onError={(msg) => setFeedback({ variant: 'error', message: msg })}
        />
      )}

      {feedback && (
        <AlertBanner variant={feedback.variant} message={feedback.message} onDismiss={() => setFeedback(null)} />
      )}

      {/* Public-Safe Passport & Tamper Verifier */}
      <Card>
        <CardHeader>
          <CardTitle className="text-sm">
            <ShieldCheck className="w-4 h-4 text-forest-400" />
            <span>Public-Safe Passport &amp; Content Integrity Verifier</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleVerifyPublic} className="space-y-3 text-xs">
            <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
              <label htmlFor="passport-hash-verify" className="font-semibold text-ivory-200 shrink-0">
                Passport ID or Hash:
              </label>
              <input
                id="passport-hash-verify"
                type="text"
                required
                value={lookupIdentifier}
                onChange={(e) => setLookupIdentifier(e.target.value)}
                placeholder="e.g. VQ-20261206-XXXXXXXX or 64-char passport_hash"
                className="flex-1 bg-charcoal-950 border border-charcoal-750 rounded-lg px-3 py-2 font-mono text-ivory-100 focus:outline-none focus:border-forest-600"
              />
              <Button type="submit" variant="primary" size="sm" leftIcon={<ShieldCheck className="w-3.5 h-3.5" />}>
                Verify Authenticity
              </Button>
            </div>
            <div>
              <label htmlFor="passport-content-compare" className="block text-[11px] text-charcoal-400 mb-1">
                Optional: Paste content text to check if its SHA-256 fingerprint matches the approved passport (tamper detection)
              </label>
              <textarea
                id="passport-content-compare"
                rows={3}
                value={lookupContentText}
                onChange={(e) => setLookupContentText(e.target.value)}
                placeholder="Paste candidate text to verify whether it matches the approved content SHA-256..."
                className="w-full bg-charcoal-950 border border-charcoal-750 rounded-lg p-2.5 font-mono text-ivory-100 focus:outline-none focus:border-forest-600"
              />
            </div>
          </form>
        </CardContent>
      </Card>

      {verificationResult && (
        <div
          className={`p-4 rounded-xl border text-xs space-y-2 ${
            isPassportAllValid
              ? 'bg-emerald-950/40 border-emerald-800 text-emerald-200'
              : 'bg-rose-950/40 border-rose-800 text-rose-200'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-semibold">
              {isPassportAllValid ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-rose-400" />
              )}
              <span>
                Passport {verificationResult.passport_number}: Status = {verificationResult.status_label.toUpperCase()}
              </span>
            </div>
            <span className="font-mono text-[11px]">
              HMAC Authentic: {verificationResult.is_authentic ? 'YES' : 'NO'} &bull; Matches Stored Content:{' '}
              {verificationResult.content_matches_current ? 'YES' : 'NO'}
              {suppliedMatch !== null && suppliedMatch !== undefined && (
                <> &bull; Supplied Text Match: {suppliedMatch ? 'MATCH' : 'TAMPERED / MISMATCH'}</>
              )}
            </span>
          </div>
          {'content_sha256' in verificationResult && (
            <p className="font-mono text-[11px] text-charcoal-300">
              Approved Content SHA-256: {verificationResult.content_sha256}
            </p>
          )}
        </div>
      )}

      {!isAuthenticated ? (
        <Card>
          <CardContent className="py-8 text-center text-xs text-charcoal-400">
            Public verification checks passport authenticity and content SHA-256 integrity without exposing private workspace documents. Sign in to issue or manage workspace passports.
          </CardContent>
        </Card>
      ) : passports.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center space-y-3">
            <Stamp className="w-10 h-10 text-forest-400 mx-auto" />
            <h3 className="text-base font-semibold text-ivory-100">No Passports Issued Yet</h3>
            <p className="text-xs text-charcoal-400 max-w-md mx-auto">
              Approve a submission in Module 7 (Human Review &amp; Approval) to automatically mint a cryptographic SHA-256 Approval Passport.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {passports.map((p) => (
            <Card key={p.id} variant="forest-accent">
              <CardHeader>
                <div>
                  <div className="flex items-center gap-2">
                    <Badge variant={p.is_revoked ? 'danger' : 'success'} size="sm">
                      {p.is_revoked ? 'REVOKED' : 'CERTIFIED'}
                    </Badge>
                    <span className="font-mono text-xs text-copper-300 font-semibold">{p.passport_number}</span>
                  </div>
                  <CardTitle className="mt-1 text-base">{p.title}</CardTitle>
                </div>
                <div className="text-right text-[11px] font-mono text-charcoal-400">
                  <div>v{p.version_number}</div>
                  <div className="text-emerald-400">{p.compliance_score}/100</div>
                </div>
              </CardHeader>
              <CardContent className="space-y-3 text-xs">
                <div className="p-3 rounded-lg bg-charcoal-950 border border-charcoal-800 space-y-1.5 font-mono text-[11px]">
                  <div className="flex justify-between gap-2">
                    <span className="text-charcoal-400">Content SHA-256:</span>
                    <span className="text-ivory-200 truncate max-w-[240px]">{p.content_sha256}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-charcoal-400">Passport Digest:</span>
                    <span className="text-copper-300 truncate max-w-[240px]">{p.passport_hash}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-charcoal-400">HMAC Signature:</span>
                    <span className="text-forest-300 truncate max-w-[240px]">{p.signature_hmac}</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-charcoal-300">
                  <span>Signed by: <strong className="text-ivory-100">{p.issued_by_name}</strong></span>
                  <span>Issued: {new Date(p.issued_at).toLocaleDateString()}</span>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-charcoal-800">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      navigator.clipboard.writeText(p.passport_hash);
                      setFeedback({ variant: 'success', message: `Copied passport hash for ${p.passport_number}.` });
                    }}
                    leftIcon={<Copy className="w-3.5 h-3.5" />}
                  >
                    Copy Hash
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleExportJson(p)}
                    leftIcon={<Download className="w-3.5 h-3.5" />}
                  >
                    Export JSON
                  </Button>
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => handleVerifyPassport(p.id)}
                    leftIcon={<ShieldCheck className="w-3.5 h-3.5" />}
                  >
                    Verify Integrity
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};
