import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../context/useAuth';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { StatusIndicator } from '../components/ui/StatusIndicator';
import { Modal } from '../components/ui/Modal';
import { AlertBanner } from '../components/ui/AlertBanner';
import { api, ApiError } from '../services/api';
import type { User, UserRole } from '../types/api';
import {
  Users,
  UserPlus,
  ShieldAlert,
  CheckCircle,
  XCircle,
  RefreshCw,
  Mail,
  User as UserIcon,
  Lock,
  Terminal,
  FileCheck2,
  Palette,
  Edit3,
} from 'lucide-react';

export const UserManagementPage: React.FC = () => {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState<User[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ variant: 'error' | 'success'; message: string } | null>(null);

  // New User Modal State
  const [isAddUserOpen, setIsAddUserOpen] = useState(false);
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newFullName, setNewFullName] = useState('');
  const [newRole, setNewRole] = useState<UserRole>('content_creator');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  // RBAC Live Prober State
  const [rbacTestOutput, setRbacTestOutput] = useState<{
    targetRole: UserRole;
    statusCode: number | string;
    success: boolean;
    message: string;
    timestamp: string;
  } | null>(null);
  const [isTestingRbac, setIsTestingRbac] = useState(false);

  const fetchUsers = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await api.getUsers();
      setUsers(data);
    } catch (err: unknown) {
      const apiErr = err as ApiError;
      setError(apiErr.message || 'Failed to retrieve user accounts.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    api
      .getUsers()
      .then((data) => {
        if (!active) return;
        setUsers(data);
        setError(null);
      })
      .catch((err: unknown) => {
        if (!active) return;
        const apiErr = err as ApiError;
        setError(apiErr.message || 'Failed to retrieve user accounts.');
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleRoleChange = async (userId: string, role: UserRole) => {
    setFeedback(null);
    try {
      const updated = await api.updateUserRole(userId, role);
      setUsers((prev) => prev.map((u) => (u.id === userId ? updated : u)));
      setFeedback({ variant: 'success', message: `Updated role for ${updated.full_name} to ${updated.role.replace('_', ' ')}.` });
    } catch (err: unknown) {
      const apiErr = err as ApiError;
      setFeedback({ variant: 'error', message: `Error updating role: ${apiErr.message}` });
    }
  };

  const handleStatusToggle = async (userId: string, currentStatus: boolean) => {
    setFeedback(null);
    try {
      const updated = await api.toggleUserStatus(userId, !currentStatus);
      setUsers((prev) => prev.map((u) => (u.id === userId ? updated : u)));
      setFeedback({
        variant: 'success',
        message: `${updated.full_name} account ${updated.is_active ? 'reactivated' : 'deactivated'}.`,
      });
    } catch (err: unknown) {
      const apiErr = err as ApiError;
      setFeedback({ variant: 'error', message: `Error changing status: ${apiErr.message}` });
    }
  };

  const handleCreateUserSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setModalError(null);
    try {
      await api.createUser({
        email: newEmail,
        password: newPassword,
        full_name: newFullName,
        role: newRole,
      });
      setIsAddUserOpen(false);
      setNewEmail('');
      setNewPassword('');
      setNewFullName('');
      await fetchUsers();
      setFeedback({ variant: 'success', message: 'User account provisioned successfully.' });
    } catch (err: unknown) {
      const apiErr = err as ApiError;
      setModalError(apiErr.message || 'Failed to create user account.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const runRbacProbe = async (targetRole: UserRole) => {
    setIsTestingRbac(true);
    try {
      const res = await api.testRoleAccess(targetRole);
      setRbacTestOutput({
        targetRole,
        statusCode: 200,
        success: true,
        message: res.message || 'Access granted.',
        timestamp: new Date().toLocaleTimeString(),
      });
    } catch (err: unknown) {
      const apiErr = err as ApiError;
      setRbacTestOutput({
        targetRole,
        statusCode: apiErr.statusCode || 403,
        success: false,
        message: apiErr.message || 'Access denied by backend RBAC policy.',
        timestamp: new Date().toLocaleTimeString(),
      });
    } finally {
      setIsTestingRbac(false);
    }
  };

  const isAdmin = currentUser?.role === 'admin';

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5 mb-1">
            <h1 className="text-2xl font-bold text-ivory-50 tracking-tight">
              User Management &amp; Governance RBAC
            </h1>
            <Badge variant="forest">Module 2 Active</Badge>
          </div>
          <p className="text-xs text-charcoal-300">
            Enforce role-based brand integrity permissions across the organization.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Button
            variant="outline"
            size="sm"
            onClick={fetchUsers}
            isLoading={isLoading}
            leftIcon={<RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />}
          >
            Refresh
          </Button>
          {isAdmin && (
            <Button
              variant="copper"
              size="sm"
              onClick={() => {
                setModalError(null);
                setIsAddUserOpen(true);
              }}
              leftIcon={<UserPlus className="w-3.5 h-3.5" />}
            >
              Add User
            </Button>
          )}
        </div>
      </div>

      {feedback && (
        <AlertBanner
          variant={feedback.variant}
          message={feedback.message}
          onDismiss={() => setFeedback(null)}
        />
      )}

      {/* Permission Warning if not Admin */}
      {!isAdmin && (
        <div className="rounded-xl border border-amber-800/70 bg-amber-950/30 p-4 flex items-start gap-3 text-xs text-amber-300">
          <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold text-amber-200">Limited Access Mode</p>
            <p>
              You are logged in as <span className="font-mono text-ivory-100">{currentUser?.role}</span>. You can view user directories, but only Administrators can create users, change roles, or toggle account status.
            </p>
          </div>
        </div>
      )}

      {/* Error state */}
      {error && (
        <AlertBanner variant="error" message={error} onDismiss={() => setError(null)} />
      )}

      {/* Users Table Card */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between w-full">
            <div>
              <CardTitle>
                <Users className="w-4 h-4 text-forest-400" />
                <span>Organization Stakeholders</span>
              </CardTitle>
              <CardDescription>
                Registered members and their assigned editorial and brand governance responsibilities.
              </CardDescription>
            </div>
            <span className="text-xs font-mono text-charcoal-400">
              Total: {users.length} Users
            </span>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-charcoal-950/60 text-charcoal-400 border-b border-charcoal-800 uppercase tracking-wider text-[10px]">
                <tr>
                  <th className="px-6 py-3 font-semibold">User</th>
                  <th className="px-6 py-3 font-semibold">Role</th>
                  <th className="px-6 py-3 font-semibold">Status</th>
                  <th className="px-6 py-3 font-semibold">Created</th>
                  {isAdmin && <th className="px-6 py-3 font-semibold text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-charcoal-800 text-ivory-200">
                {users.map((u) => {
                  const roleVariantMap: Record<UserRole, 'forest' | 'copper' | 'success' | 'charcoal'> = {
                    admin: 'forest',
                    brand_manager: 'copper',
                    reviewer: 'success',
                    content_creator: 'charcoal',
                  };

                  return (
                    <tr key={u.id} className="hover:bg-charcoal-850/40 transition-colors">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full bg-charcoal-800 border border-charcoal-700 flex items-center justify-center font-semibold text-ivory-100 text-xs shrink-0">
                            {u.full_name.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <p className="font-semibold text-ivory-100">{u.full_name}</p>
                            <p className="text-[11px] text-charcoal-400 font-mono">{u.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        {isAdmin && u.id !== currentUser?.id ? (
                          <select
                            aria-label={`Role for ${u.full_name}`}
                            value={u.role}
                            onChange={(e) => handleRoleChange(u.id, e.target.value as UserRole)}
                            className="bg-charcoal-950 border border-charcoal-750 text-ivory-100 text-xs rounded px-2 py-1 focus:outline-none focus:border-forest-600"
                          >
                            <option value="admin">Admin</option>
                            <option value="brand_manager">Brand Manager</option>
                            <option value="content_creator">Content Creator</option>
                            <option value="reviewer">Reviewer</option>
                          </select>
                        ) : (
                          <Badge variant={roleVariantMap[u.role]}>
                            {u.role.replace('_', ' ')}
                          </Badge>
                        )}
                      </td>
                      <td className="px-6 py-4">
                        <StatusIndicator
                          status={u.is_active ? 'online' : 'offline'}
                          label={u.is_active ? 'Active' : 'Deactivated'}
                          size="sm"
                        />
                      </td>
                      <td className="px-6 py-4 text-charcoal-400 font-mono text-[11px]">
                        {new Date(u.created_at).toLocaleDateString()}
                      </td>
                      {isAdmin && (
                        <td className="px-6 py-4 text-right">
                          {u.id !== currentUser?.id && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleStatusToggle(u.id, u.is_active)}
                              className={u.is_active ? 'text-rose-400 hover:text-rose-300' : 'text-emerald-400 hover:text-emerald-300'}
                            >
                              {u.is_active ? 'Deactivate' : 'Reactivate'}
                            </Button>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Interactive RBAC Verification Prober */}
      <Card variant="elevated">
        <CardHeader>
          <div>
            <CardTitle>
              <Terminal className="w-4 h-4 text-copper-400" />
              <span>Live Server-Side RBAC Enforcement Tester</span>
            </CardTitle>
            <CardDescription>
              Probe role-restricted backend endpoints with your current JWT ({currentUser?.role}) to verify strict server-side authorization enforcement.
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              variant="outline"
              size="sm"
              disabled={isTestingRbac}
              onClick={() => runRbacProbe('admin')}
            >
              Probe Admin Endpoint
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={isTestingRbac}
              onClick={() => runRbacProbe('brand_manager')}
            >
              Probe Brand Manager Endpoint
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={isTestingRbac}
              onClick={() => runRbacProbe('content_creator')}
            >
              Probe Content Creator Endpoint
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={isTestingRbac}
              onClick={() => runRbacProbe('reviewer')}
            >
              Probe Reviewer Endpoint
            </Button>
          </div>

          {rbacTestOutput && (
            <div className={`p-4 rounded-xl border font-mono text-xs space-y-1.5 transition-all ${
              rbacTestOutput.success
                ? 'bg-emerald-950/50 border-emerald-800 text-emerald-200'
                : 'bg-rose-950/50 border-rose-800 text-rose-200'
            }`}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  {rbacTestOutput.success ? (
                    <CheckCircle className="w-4 h-4 text-emerald-400" />
                  ) : (
                    <XCircle className="w-4 h-4 text-rose-400" />
                  )}
                  <span className="font-semibold uppercase">
                    Probe Target: {rbacTestOutput.targetRole}
                  </span>
                  <span className="px-2 py-0.5 rounded text-[10px] bg-charcoal-900 border border-charcoal-700">
                    HTTP {rbacTestOutput.statusCode}
                  </span>
                </div>
                <span className="text-[10px] text-charcoal-400">{rbacTestOutput.timestamp}</span>
              </div>
              <p className="pl-6">{rbacTestOutput.message}</p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Role-Permission Governance Matrix Card */}
      <Card>
        <CardHeader>
          <CardTitle>
            <ShieldAlert className="w-4 h-4 text-forest-400" />
            <span>Veriqra AI Governance Role-Permission Matrix</span>
          </CardTitle>
          <CardDescription>
            Architectural permissions matrix enforced on all endpoints per governance specifications.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-4 rounded-xl bg-charcoal-950/60 border border-forest-800/60 space-y-2">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-forest-400" />
                <h4 className="font-semibold text-ivory-100 text-sm">Administrator</h4>
              </div>
              <ul className="text-xs text-charcoal-300 space-y-1.5 list-disc pl-4">
                <li>Manage all users &amp; accounts</li>
                <li>Create, update &amp; deactivate accounts</li>
                <li>Assign &amp; modify governance roles</li>
                <li>Inspect system audit ledgers</li>
              </ul>
            </div>

            <div className="p-4 rounded-xl bg-charcoal-950/60 border border-copper-700/60 space-y-2">
              <div className="flex items-center gap-2">
                <Palette className="w-4 h-4 text-copper-400" />
                <h4 className="font-semibold text-ivory-100 text-sm">Brand Manager</h4>
              </div>
              <ul className="text-xs text-charcoal-300 space-y-1.5 list-disc pl-4">
                <li>Manage brand workspaces</li>
                <li>Author brand guidelines</li>
                <li>Manage approved claims &amp; facts</li>
                <li>Curate trademark terminology</li>
              </ul>
            </div>

            <div className="p-4 rounded-xl bg-charcoal-950/60 border border-charcoal-700 space-y-2">
              <div className="flex items-center gap-2">
                <Edit3 className="w-4 h-4 text-charcoal-300" />
                <h4 className="font-semibold text-ivory-100 text-sm">Content Creator</h4>
              </div>
              <ul className="text-xs text-charcoal-300 space-y-1.5 list-disc pl-4">
                <li>Access assigned workspaces</li>
                <li>Submit campaign copy &amp; docs</li>
                <li>Execute ClaimGuard AI checks</li>
                <li>Apply Smart Brand Repairs</li>
              </ul>
            </div>

            <div className="p-4 rounded-xl bg-charcoal-950/60 border border-emerald-800/60 space-y-2">
              <div className="flex items-center gap-2">
                <FileCheck2 className="w-4 h-4 text-emerald-400" />
                <h4 className="font-semibold text-ivory-100 text-sm">Human Reviewer</h4>
              </div>
              <ul className="text-xs text-charcoal-300 space-y-1.5 list-disc pl-4">
                <li>Access review queues</li>
                <li>Evaluate AI evidence &amp; findings</li>
                <li>Request revisions or reject</li>
                <li>Sign SHA-256 Approval Passports</li>
              </ul>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Add User Modal (Admin Only) */}
      <Modal
        isOpen={isAddUserOpen}
        onClose={() => setIsAddUserOpen(false)}
        title="Provision New User"
        maxWidth="md"
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIsAddUserOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              form="provision-user-form"
              variant="copper"
              size="sm"
              isLoading={isSubmitting}
            >
              Create User
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          {modalError && (
            <div role="alert" className="p-3 rounded-lg bg-rose-950/50 border border-rose-800 text-xs text-rose-300">
              {modalError}
            </div>
          )}

          <form id="provision-user-form" onSubmit={handleCreateUserSubmit} className="space-y-3.5">
            <div className="space-y-1">
              <label htmlFor="provision-full-name" className="text-xs font-medium text-ivory-200">
                Full Name
              </label>
              <div className="relative">
                <UserIcon className="w-4 h-4 text-charcoal-500 absolute left-3 top-2.5" />
                <input
                  id="provision-full-name"
                  type="text"
                  required
                  value={newFullName}
                  onChange={(e) => setNewFullName(e.target.value)}
                  placeholder="Jane Smith"
                  className="w-full bg-charcoal-950 border border-charcoal-750 rounded-lg pl-9 pr-3 py-2 text-xs text-ivory-100 focus:outline-none focus:border-forest-600"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label htmlFor="provision-email" className="text-xs font-medium text-ivory-200">
                Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-charcoal-500 absolute left-3 top-2.5" />
                <input
                  id="provision-email"
                  type="email"
                  required
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="jane@veriqra.ai"
                  className="w-full bg-charcoal-950 border border-charcoal-750 rounded-lg pl-9 pr-3 py-2 text-xs text-ivory-100 focus:outline-none focus:border-forest-600"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label htmlFor="provision-password" className="text-xs font-medium text-ivory-200">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-charcoal-500 absolute left-3 top-2.5" />
                <input
                  id="provision-password"
                  type="password"
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Min 8 characters"
                  className="w-full bg-charcoal-950 border border-charcoal-750 rounded-lg pl-9 pr-3 py-2 text-xs text-ivory-100 focus:outline-none focus:border-forest-600"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label htmlFor="provision-role" className="text-xs font-medium text-ivory-200">
                Assigned Governance Role
              </label>
              <select
                id="provision-role"
                value={newRole}
                onChange={(e) => setNewRole(e.target.value as UserRole)}
                className="w-full bg-charcoal-950 border border-charcoal-750 rounded-lg px-3 py-2 text-xs text-ivory-100 focus:outline-none focus:border-forest-600"
              >
                <option value="admin">Administrator</option>
                <option value="brand_manager">Brand Manager</option>
                <option value="content_creator">Content Creator</option>
                <option value="reviewer">Reviewer</option>
              </select>
            </div>
          </form>
        </div>
      </Modal>
    </div>
  );
};
