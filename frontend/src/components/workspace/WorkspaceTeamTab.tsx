import React, { useState } from 'react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../ui/Card';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import type { WorkspaceMember, WorkspaceRole } from '../../types/api';
import { Users, UserPlus, Shield, ShieldX, Briefcase } from 'lucide-react';

interface WorkspaceTeamTabProps {
  members: WorkspaceMember[];
  canManage: boolean;
  onAssignMember: (email: string, role: WorkspaceRole) => Promise<void>;
  onRemoveMember: (member: WorkspaceMember) => void;
}

const ROLE_LABELS: Record<WorkspaceRole, { label: string; description: string; icon: React.ComponentType<{ className?: string }> }> = {
  brand_manager: {
    label: 'Brand Manager',
    description: 'Can manage content, verify claims, and approve submissions',
    icon: Briefcase,
  },
  content_creator: {
    label: 'Content Creator',
    description: 'Can submit brand content for verification',
    icon: Users,
  },
  reviewer: {
    label: 'Reviewer',
    description: 'Can approve or reject content in Module 7',
    icon: Shield,
  },
};

export const WorkspaceTeamTab: React.FC<WorkspaceTeamTabProps> = ({
  members,
  canManage,
  onAssignMember,
  onRemoveMember,
}) => {
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<WorkspaceRole>('content_creator');
  const [isAssigning, setIsAssigning] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setIsAssigning(true);
    try {
      await onAssignMember(email.trim(), role);
      setEmail('');
    } finally {
      setIsAssigning(false);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h2 className="text-base font-semibold text-ivory-50">Workspace Access &amp; Governance Members</h2>
        <p className="text-xs text-ink-300">
          Workspace isolation restricts brand guidelines, facts, and submissions exclusively to assigned members with defined governance roles.
        </p>
      </div>

      {canManage && (
        <Card variant="elevated">
          <CardHeader>
            <div>
              <CardTitle className="text-sm">
                <UserPlus className="w-4 h-4 text-amber-400" />
                <span>Assign User to Workspace</span>
              </CardTitle>
              <CardDescription>
                Grant an existing Veriqra user access with a workspace-specific governance role.
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-end text-xs">
              <div className="flex-1 space-y-1">
                <label htmlFor="ws-member-email" className="font-medium text-ivory-200">
                  User Email Address
                </label>
                <input
                  id="ws-member-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="colleague@veriqra.ai"
                  className="w-full bg-ink-950 border border-ink-750 rounded-lg px-3 py-2 text-ivory-100 focus:outline-none focus:border-verdant-600"
                />
              </div>
              <div className="sm:w-52 space-y-1">
                <label htmlFor="ws-member-role" className="font-medium text-ivory-200">
                  Workspace Role
                </label>
                <select
                  id="ws-member-role"
                  value={role}
                  onChange={(e) => setRole(e.target.value as WorkspaceRole)}
                  className="w-full bg-ink-950 border border-ink-750 rounded-lg px-3 py-2 text-ivory-100 focus:outline-none focus:border-verdant-600"
                >
                  {(['brand_manager', 'content_creator', 'reviewer'] as WorkspaceRole[]).map((r) => (
                    <option key={r} value={r} className="bg-ink-900">
                      {ROLE_LABELS[r].label}
                    </option>
                  ))}
                </select>
                <p className="text-[10px] text-ink-400 mt-1">
                  {ROLE_LABELS[role].description}
                </p>
              </div>
              <Button type="submit" variant="copper" size="md" isLoading={isAssigning}>
                Assign Member
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-sm">
            <Users className="w-4 h-4 text-verdant-400" />
            <span>Assigned Members ({members.length})</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-ink-950/60 text-ink-300 border-b border-ink-800 uppercase tracking-wider text-[10px]">
                <tr>
                  <th className="px-6 py-3 font-semibold">Member</th>
                  <th className="px-6 py-3 font-semibold">Role</th>
                  <th className="px-6 py-3 font-semibold">Assigned On</th>
                  {canManage && <th className="px-6 py-3 font-semibold text-right">Action</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-800 text-ivory-200">
                {members.length === 0 ? (
                  <tr>
                    <td colSpan={canManage ? 4 : 3} className="px-6 py-8 text-center text-ink-300">
                      <ShieldX className="w-6 h-6 mx-auto mb-2 text-ink-400" />
                      <p>No members assigned to this workspace.</p>
                      <p className="text-[11px] mt-1">Share the workspace selector with team members to invite them.</p>
                    </td>
                  </tr>
                ) : (
                  members.map((m) => {
                    const roleInfo = ROLE_LABELS[m.role];
                    const RoleIcon = roleInfo.icon;
                    return (
                      <tr key={m.id} className="hover:bg-ink-850/40 transition-colors">
                        <td className="px-6 py-3">
                          <p className="font-semibold text-ivory-100">{m.user?.full_name || m.user_id}</p>
                          {m.user?.email && (
                            <p className="text-[11px] font-mono text-ink-400">{m.user.email}</p>
                          )}
                        </td>
                        <td className="px-6 py-3">
                          <div className="flex items-center gap-1.5">
                            <RoleIcon className="w-3.5 h-3.5 text-ink-300" />
                            <Badge
                              variant={
                                m.role === 'brand_manager'
                                  ? 'amber'
                                  : m.role === 'reviewer'
                                    ? 'verdant'
                                    : 'charcoal'
                              }
                              size="sm"
                            >
                              {roleInfo.label}
                            </Badge>
                          </div>
                        </td>
                        <td className="px-6 py-3 font-mono text-[11px] text-ink-300">
                          {new Date(m.created_at).toLocaleDateString()}
                        </td>
                        {canManage && (
                          <td className="px-6 py-3 text-right">
                            <button
                              type="button"
                              onClick={() => onRemoveMember(m)}
                              aria-label={`Remove ${m.user?.full_name || m.user_id}`}
                              className="text-ink-300 hover:text-scarlet-400 p-1 rounded hover:bg-ink-800"
                            >
                              <ShieldX className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        )}
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};