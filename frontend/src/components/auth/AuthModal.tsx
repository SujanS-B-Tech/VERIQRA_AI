import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/useAuth';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import { Modal } from '../ui/Modal';
import { ApiError } from '../../services/api';
import type { UserRole } from '../../types/api';
import { Lock, Mail, User, Shield, AlertCircle, ArrowRight, ShieldCheck } from 'lucide-react';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialMode?: 'login' | 'register';
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  initialMode = 'login',
}) => {
  const { login, register, bootstrapStatus, bootstrapAdmin } = useAuth();
  const [mode, setMode] = useState<'login' | 'register' | 'bootstrap'>(initialMode);
  const [needsAdminSetup, setNeedsAdminSetup] = useState(false);

  // Login form state
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Register form state
  const [regFullName, setRegFullName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regRole, setRegRole] = useState<UserRole>('content_creator');

  // Initial admin bootstrap form state
  const [adminFullName, setAdminFullName] = useState('Organization Admin');
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');

  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    bootstrapStatus()
      .then((res) => {
        if (!active) return;
        const needsSetup = Boolean(res?.needs_admin_setup);
        setErrorMessage(null);
        setNeedsAdminSetup(needsSetup);
        setMode(needsSetup ? 'bootstrap' : initialMode);
      })
      .catch(() => {
        if (!active) return;
        setErrorMessage(null);
        setNeedsAdminSetup(false);
        setMode(initialMode);
      });

    return () => {
      active = false;
    };
  }, [isOpen, initialMode, bootstrapStatus]);

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setErrorMessage(null);
    try {
      await login({ email: loginEmail, password: loginPassword });
      onClose();
    } catch (err: unknown) {
      const apiErr = err as ApiError;
      setErrorMessage(apiErr.message || 'Authentication failed. Please verify credentials.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setErrorMessage(null);
    try {
      await register({
        full_name: regFullName,
        email: regEmail,
        password: regPassword,
        role: regRole,
      });
      onClose();
    } catch (err: unknown) {
      const apiErr = err as ApiError;
      setErrorMessage(apiErr.message || 'Registration failed. Please check inputs.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleBootstrapSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setErrorMessage(null);
    try {
      await bootstrapAdmin({
        full_name: adminFullName,
        email: adminEmail,
        password: adminPassword,
      });
      setNeedsAdminSetup(false);
      onClose();
    } catch (err: unknown) {
      const apiErr = err as ApiError;
      setErrorMessage(apiErr.message || 'Admin initialization failed. Please check inputs.');
      if (apiErr.statusCode === 403) {
        setNeedsAdminSetup(false);
        setMode('login');
      }
    } finally {
      setIsLoading(false);
    }
  };

  const modalTitle =
    mode === 'bootstrap'
      ? 'Initialize Organization Admin'
      : mode === 'login'
        ? 'Sign In to Veriqra AI'
        : 'Create Governance Account';

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={modalTitle}
      subtitle="Intelligence Behind Brand Integrity"
      maxWidth="md"
      icon={
        <div className="w-8 h-8 rounded-lg bg-verdant-800/60 border border-verdant-600/70 flex items-center justify-center">
          <Shield className="w-4 h-4 text-ivory-100" />
        </div>
      }
    >
      <div className="space-y-4">
        {needsAdminSetup && mode === 'bootstrap' ? (
          <div className="p-3.5 rounded-xl bg-verdant-950/40 border border-verdant-800/60 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-verdant-300">
                <ShieldCheck className="w-4 h-4 text-verdant-400" />
                Initialize Admin
              </span>
              <Badge variant="verdant" size="sm">First-Run Setup</Badge>
            </div>
            <p className="text-[11px] text-ink-300 leading-relaxed">
              No administrator account exists on this deployment yet. Create the initial Organization Admin account to unlock workspace setup and governance controls.
            </p>
          </div>
        ) : (
          <div className="flex gap-2" role="tablist" aria-label="Authentication mode">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              onClick={() => { setMode('login'); setErrorMessage(null); }}
              className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-colors ${
                mode === 'login'
                  ? 'bg-verdant-900/80 text-verdant-200 border border-verdant-700/60'
                  : 'text-ink-300 hover:text-ivory-100 bg-ink-850'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'register'}
              onClick={() => { setMode('register'); setErrorMessage(null); }}
              className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-colors ${
                mode === 'register'
                  ? 'bg-verdant-900/80 text-verdant-200 border border-verdant-700/60'
                  : 'text-ink-300 hover:text-ivory-100 bg-ink-850'
              }`}
            >
              Register
            </button>
          </div>
        )}

        {/* Error Alert */}
        {errorMessage && (
          <div role="alert" className="p-3 rounded-lg bg-scarlet-950/50 border border-scarlet-800/60 flex items-start gap-2.5 text-xs text-scarlet-300">
            <AlertCircle className="w-4 h-4 text-scarlet-400 shrink-0 mt-0.5" />
            <p>{errorMessage}</p>
          </div>
        )}

        {/* Form Body */}
        {mode === 'bootstrap' ? (
          <form onSubmit={handleBootstrapSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="auth-admin-name" className="text-xs font-medium text-ivory-200">
                Full Name
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-ink-500 absolute left-3 top-2.5" />
                <input
                  id="auth-admin-name"
                  type="text"
                  required
                  minLength={2}
                  value={adminFullName}
                  onChange={(e) => setAdminFullName(e.target.value)}
                  placeholder="Organization Admin"
                  className="w-full bg-ink-950 border border-ink-700 rounded-lg pl-9 pr-3 py-2 text-xs text-ivory-100 placeholder-ink-500 focus:outline-none focus:border-verdant-600 focus:ring-1 focus:ring-verdant-600"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="auth-admin-email" className="text-xs font-medium text-ivory-200">
                Admin Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-ink-500 absolute left-3 top-2.5" />
                <input
                  id="auth-admin-email"
                  type="email"
                  required
                  value={adminEmail}
                  onChange={(e) => setAdminEmail(e.target.value)}
                  placeholder="admin@company.com"
                  className="w-full bg-ink-950 border border-ink-700 rounded-lg pl-9 pr-3 py-2 text-xs text-ivory-100 placeholder-ink-500 focus:outline-none focus:border-verdant-600 focus:ring-1 focus:ring-verdant-600"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="auth-admin-password" className="text-xs font-medium text-ivory-200">
                Password (min 8 chars)
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-ink-500 absolute left-3 top-2.5" />
                <input
                  id="auth-admin-password"
                  type="password"
                  required
                  minLength={8}
                  value={adminPassword}
                  onChange={(e) => setAdminPassword(e.target.value)}
                  placeholder="&bull;&bull;&bull;&bull;&bull;&bull;&bull;&bull;&bull;&bull;"
                  className="w-full bg-ink-950 border border-ink-700 rounded-lg pl-9 pr-3 py-2 text-xs text-ivory-100 placeholder-ink-500 focus:outline-none focus:border-verdant-600 focus:ring-1 focus:ring-verdant-600"
                />
              </div>
            </div>

            <Button
              type="submit"
              variant="primary"
              className="w-full mt-2"
              isLoading={isLoading}
              rightIcon={<ArrowRight className="w-4 h-4" />}
            >
              Initialize Admin
            </Button>
          </form>
        ) : mode === 'login' ? (
          <form onSubmit={handleLoginSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="auth-login-email" className="text-xs font-medium text-ivory-200">
                Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-ink-500 absolute left-3 top-2.5" />
                <input
                  id="auth-login-email"
                  type="email"
                  required
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  placeholder="user@veriqra.ai"
                  className="w-full bg-ink-950 border border-ink-700 rounded-lg pl-9 pr-3 py-2 text-xs text-ivory-100 placeholder-ink-500 focus:outline-none focus:border-verdant-600 focus:ring-1 focus:ring-verdant-600"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="auth-login-password" className="text-xs font-medium text-ivory-200">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-ink-500 absolute left-3 top-2.5" />
                <input
                  id="auth-login-password"
                  type="password"
                  required
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="&bull;&bull;&bull;&bull;&bull;&bull;&bull;&bull;&bull;&bull;"
                  className="w-full bg-ink-950 border border-ink-700 rounded-lg pl-9 pr-3 py-2 text-xs text-ivory-100 placeholder-ink-500 focus:outline-none focus:border-verdant-600 focus:ring-1 focus:ring-verdant-600"
                />
              </div>
            </div>

            <Button
              type="submit"
              variant="primary"
              className="w-full mt-2"
              isLoading={isLoading}
              rightIcon={<ArrowRight className="w-4 h-4" />}
            >
              Sign In
            </Button>
          </form>
        ) : (
          <form onSubmit={handleRegisterSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="auth-reg-name" className="text-xs font-medium text-ivory-200">
                Full Name
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-ink-500 absolute left-3 top-2.5" />
                <input
                  id="auth-reg-name"
                  type="text"
                  required
                  value={regFullName}
                  onChange={(e) => setRegFullName(e.target.value)}
                  placeholder="Jane Doe"
                  className="w-full bg-ink-950 border border-ink-700 rounded-lg pl-9 pr-3 py-2 text-xs text-ivory-100 placeholder-ink-500 focus:outline-none focus:border-verdant-600 focus:ring-1 focus:ring-verdant-600"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="auth-reg-email" className="text-xs font-medium text-ivory-200">
                Work Email
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-ink-500 absolute left-3 top-2.5" />
                <input
                  id="auth-reg-email"
                  type="email"
                  required
                  value={regEmail}
                  onChange={(e) => setRegEmail(e.target.value)}
                  placeholder="jane@company.com"
                  className="w-full bg-ink-950 border border-ink-700 rounded-lg pl-9 pr-3 py-2 text-xs text-ivory-100 placeholder-ink-500 focus:outline-none focus:border-verdant-600 focus:ring-1 focus:ring-verdant-600"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="auth-reg-password" className="text-xs font-medium text-ivory-200">
                Password (min 8 chars)
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-ink-500 absolute left-3 top-2.5" />
                <input
                  id="auth-reg-password"
                  type="password"
                  required
                  minLength={8}
                  value={regPassword}
                  onChange={(e) => setRegPassword(e.target.value)}
                  placeholder="&bull;&bull;&bull;&bull;&bull;&bull;&bull;&bull;&bull;&bull;"
                  className="w-full bg-ink-950 border border-ink-700 rounded-lg pl-9 pr-3 py-2 text-xs text-ivory-100 placeholder-ink-500 focus:outline-none focus:border-verdant-600 focus:ring-1 focus:ring-verdant-600"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="auth-reg-role" className="text-xs font-medium text-ivory-200">
                Requested Role
              </label>
              <select
                id="auth-reg-role"
                value={regRole}
                onChange={(e) => setRegRole(e.target.value as UserRole)}
                className="w-full bg-ink-950 border border-ink-700 rounded-lg px-3 py-2 text-xs text-ivory-100 focus:outline-none focus:border-verdant-600 focus:ring-1 focus:ring-verdant-600"
              >
                <option value="content_creator" className="bg-ink-900">Content Creator (Submit &amp; verify content)</option>
                <option value="reviewer" className="bg-ink-900">Reviewer (Audit &amp; approve submissions)</option>
              </select>
              <p className="text-[10px] text-ink-400">
                *Admin and Brand Manager roles are assigned exclusively by organization administrators.
              </p>
            </div>

            <Button
              type="submit"
              variant="copper"
              className="w-full mt-2"
              isLoading={isLoading}
              rightIcon={<ArrowRight className="w-4 h-4" />}
            >
              Create Account
            </Button>
          </form>
        )}
      </div>
    </Modal>
  );
};
