import React, { useState } from 'react';
import { useAuth, DEMO_CREDENTIALS } from '../../context/AuthContext';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import { ApiError } from '../../services/api';
import type { UserRole } from '../../types/api';
import { X, Lock, Mail, User, Shield, AlertCircle, ArrowRight } from 'lucide-react';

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
  const { login, register, quickLogin } = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  
  // Login form state
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Register form state
  const [regFullName, setRegFullName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regRole, setRegRole] = useState<UserRole>('content_creator');

  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  if (!isOpen) return null;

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

  const handleDemoSwitch = async (email: string) => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      await quickLogin(email);
      onClose();
    } catch (err: unknown) {
      const apiErr = err as ApiError;
      setErrorMessage(apiErr.message || 'Demo login failed.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-charcoal-950/80 backdrop-blur-md animate-fade-in">
      <div className="w-full max-w-md rounded-2xl bg-charcoal-900 border border-charcoal-750 shadow-2xl overflow-hidden flex flex-col">
        {/* Modal Header */}
        <div className="p-6 border-b border-charcoal-800 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-forest-800 border border-forest-600/60 flex items-center justify-center">
              <Shield className="w-4 h-4 text-ivory-100" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-ivory-50">
                {mode === 'login' ? 'Sign In to Veriqra AI' : 'Create Governance Account'}
              </h2>
              <p className="text-xs text-charcoal-400">Intelligence Behind Brand Integrity</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-charcoal-400 hover:text-ivory-100 p-1.5 rounded-lg hover:bg-charcoal-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tab Switcher */}
        <div className="px-6 pt-4 flex gap-2">
          <button
            type="button"
            onClick={() => { setMode('login'); setErrorMessage(null); }}
            className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-colors ${
              mode === 'login'
                ? 'bg-forest-900/80 text-forest-200 border border-forest-700/60'
                : 'text-charcoal-400 hover:text-ivory-100 bg-charcoal-850'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => { setMode('register'); setErrorMessage(null); }}
            className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-colors ${
              mode === 'register'
                ? 'bg-forest-900/80 text-forest-200 border border-forest-700/60'
                : 'text-charcoal-400 hover:text-ivory-100 bg-charcoal-850'
            }`}
          >
            Register
          </button>
        </div>

        {/* Quick Demo Switcher Section (Critical for Hackathon Evaluation) */}
        <div className="px-6 pt-4">
          <div className="p-3.5 rounded-xl bg-charcoal-950/70 border border-charcoal-800 space-y-2">
            <div className="flex items-center justify-between text-[11px] font-semibold text-charcoal-400">
              <span>ONE-CLICK DEMO ACCOUNTS</span>
              <Badge variant="copper" size="sm">Pre-Seeded</Badge>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {Object.entries(DEMO_CREDENTIALS).map(([roleKey, data]) => (
                <button
                  key={roleKey}
                  type="button"
                  disabled={isLoading}
                  onClick={() => handleDemoSwitch(data.email)}
                  className="flex flex-col items-start p-2 rounded-lg bg-charcoal-850 hover:bg-charcoal-800 border border-charcoal-750 transition-colors text-left group"
                >
                  <span className="text-xs font-semibold text-ivory-100 group-hover:text-copper-400 transition-colors truncate w-full">
                    {data.name}
                  </span>
                  <span className="text-[10px] text-charcoal-400 uppercase font-mono tracking-tight">
                    {data.role.replace('_', ' ')}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Error Alert */}
        {errorMessage && (
          <div className="mx-6 mt-4 p-3 rounded-lg bg-rose-950/50 border border-rose-800/60 flex items-start gap-2.5 text-xs text-rose-300">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            <p>{errorMessage}</p>
          </div>
        )}

        {/* Form Body */}
        <div className="p-6 overflow-y-auto">
          {mode === 'login' ? (
            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-ivory-200">Email Address</label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-charcoal-500 absolute left-3 top-2.5" />
                  <input
                    type="email"
                    required
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    placeholder="user@veriqra.ai"
                    className="w-full bg-charcoal-950 border border-charcoal-750 rounded-lg pl-9 pr-3 py-2 text-xs text-ivory-100 placeholder-charcoal-500 focus:outline-none focus:border-forest-600 focus:ring-1 focus:ring-forest-600"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between items-center">
                  <label className="text-xs font-medium text-ivory-200">Password</label>
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-charcoal-500 absolute left-3 top-2.5" />
                  <input
                    type="password"
                    required
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="••••••••••••"
                    className="w-full bg-charcoal-950 border border-charcoal-750 rounded-lg pl-9 pr-3 py-2 text-xs text-ivory-100 placeholder-charcoal-500 focus:outline-none focus:border-forest-600 focus:ring-1 focus:ring-forest-600"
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
                <label className="text-xs font-medium text-ivory-200">Full Name</label>
                <div className="relative">
                  <User className="w-4 h-4 text-charcoal-500 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    required
                    value={regFullName}
                    onChange={(e) => setRegFullName(e.target.value)}
                    placeholder="Jane Doe"
                    className="w-full bg-charcoal-950 border border-charcoal-750 rounded-lg pl-9 pr-3 py-2 text-xs text-ivory-100 placeholder-charcoal-500 focus:outline-none focus:border-forest-600 focus:ring-1 focus:ring-forest-600"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-ivory-200">Work Email</label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-charcoal-500 absolute left-3 top-2.5" />
                  <input
                    type="email"
                    required
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    placeholder="jane@company.com"
                    className="w-full bg-charcoal-950 border border-charcoal-750 rounded-lg pl-9 pr-3 py-2 text-xs text-ivory-100 placeholder-charcoal-500 focus:outline-none focus:border-forest-600 focus:ring-1 focus:ring-forest-600"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-ivory-200">Password (min 8 chars)</label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-charcoal-500 absolute left-3 top-2.5" />
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    placeholder="••••••••••••"
                    className="w-full bg-charcoal-950 border border-charcoal-750 rounded-lg pl-9 pr-3 py-2 text-xs text-ivory-100 placeholder-charcoal-500 focus:outline-none focus:border-forest-600 focus:ring-1 focus:ring-forest-600"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-ivory-200">Requested Role</label>
                <select
                  value={regRole}
                  onChange={(e) => setRegRole(e.target.value as UserRole)}
                  className="w-full bg-charcoal-950 border border-charcoal-750 rounded-lg px-3 py-2 text-xs text-ivory-100 focus:outline-none focus:border-forest-600 focus:ring-1 focus:ring-forest-600"
                >
                  <option value="content_creator">Content Creator (Submit & verify content)</option>
                  <option value="reviewer">Reviewer (Audit & approve submissions)</option>
                </select>
                <p className="text-[10px] text-charcoal-400">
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
      </div>
    </div>
  );
};

