import React, { useState } from 'react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../ui/Card';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import type { WorkspaceMember, WorkspaceRole } from '../../types/api';
import { Users, UserPlus, Trash2 } from 'lucide-react';

interface WorkspaceTeamTabProps {
  members: WorkspaceMember[];
  canManage: boolean;
  onAssignMember: (email: string, role: WorkspaceRole) => Promise<void>;
  onRemoveMember: (member: WorkspaceMember) => void;
}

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
        <p className="text-xs text-charcoal-400">
          Workspace isolation restricts brand guidelines, facts, and submissions exclusively to assigned members.
        </p>
      </div>

      {canManage && (
        <Card>
          <CardHeader>
            <div>
              <CardTitle className="text-sm">
                <UserPlus className="w-4 h-4 text-copper-400" />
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
                  className="w-full bg-charcoal-950 border border-charcoal-750 rounded-lg px-3 py-2 text-ivory-100 focus:outline-none focus:border-forest-600"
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
                  className="w-full bg-charcoal-950 border border-charcoal-750 rounded-lg px-3 py-2 text-ivory-100 focus:outline-none focus:border-forest-600"
                >
                  <option value="brand_manager">Brand Manager</option>
                  <option value="content_creator">Content Creator</option>
                  <option value="reviewer">Reviewer</option>
                </select>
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
            <Users className="w-4 h-4 text-forest-400" />
            <span>Assigned Members ({members.length})</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-charcoal-950/60 text-charcoal-400 border-b border-charcoal-800 uppercase tracking-wider text-[10px]">
                <tr>
                  <th className="px-6 py-3 font-semibold">Member</th>
                  <th className="px-6 py-3 font-semibold">Workspace Role</th>
                  <th className="px-6 py-3 font-semibold">Assigned On</th>
                  {canManage && <th className="px-6 py-3 font-semibold text-right">Action</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-charcoal-800 text-ivory-200">
                {members.length === 0 ? (
                  <tr>
                    <td colSpan={canManage ? 4 : 3} className="px-6 py-8 text-center text-charcoal-500">
                      No members assigned to this workspace.
                    </td>
                  </tr>
                ) : (
                  members.map((m) => (
                    <tr key={m.id} className="hover:bg-charcoal-850/40">
                      <td className="px-6 py-3">
                        <p className="font-semibold text-ivory-100">{m.user?.full_name || m.user_id}</p>
                        {m.user?.email && (
                          <p className="text-[11px] font-mono text-charcoal-400">{m.user.email}</p>
                        )}
                      </td>
                      <td className="px-6 py-3">
                        <Badge
                          variant={
                            m.role === 'brand_manager'
                              ? 'copper'
                              : m.role === 'reviewer'
                                ? 'success'
                                : 'charcoal'
                          }
                          size="sm"
                        >
                          {m.role.replace('_', ' ')}
                        </Badge>
                      </td>
                      <td className="px-6 py-3 font-mono text-[11px] text-charcoal-400">
                        {new Date(m.created_at).toLocaleDateString()}
                      </td>
                      {canManage && (
                        <td className="px-6 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => onRemoveMember(m)}
                            aria-label={`Remove ${m.user?.full_name || m.user_id}`}
                            className="text-charcoal-500 hover:text-rose-400 p-1 rounded hover:bg-charcoal-800"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
