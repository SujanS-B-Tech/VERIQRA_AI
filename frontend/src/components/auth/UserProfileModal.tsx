import React, { useState } from 'react';
import { useAuth } from '../../context/useAuth';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import { Modal } from '../ui/Modal';
import { api, ApiError } from '../../services/api';
import { User, Mail, Shield, Calendar, Key, Check } from 'lucide-react';

interface UserProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const UserProfileModal: React.FC<UserProfileModalProps> = ({ isOpen, onClose }) => {
  const { user, refreshUser } = useAuth();
  const [fullName, setFullName] = useState(user?.full_name || '');
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!user) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setError(null);
    setSaveSuccess(false);
    try {
      await api.updateProfile({ full_name: fullName });
      await refreshUser();
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 2000);
    } catch (err: unknown) {
      const apiErr = err as ApiError;
      setError(apiErr.message || 'Failed to update profile.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={user.full_name}
      subtitle={user.email}
      maxWidth="md"
      icon={
        <div className="w-10 h-10 rounded-full bg-forest-800 border border-forest-600/70 flex items-center justify-center font-bold text-ivory-50 text-sm">
          {user.full_name.charAt(0).toUpperCase()}
        </div>
      }
      footer={
        <>
          <Button type="button" variant="outline" size="sm" onClick={onClose}>
            Close
          </Button>
          <Button type="submit" form="profile-edit-form" variant="primary" size="sm" isLoading={isSaving}>
            Save Changes
          </Button>
        </>
      }
    >
      <form id="profile-edit-form" onSubmit={handleSave} className="space-y-4">
        {error && (
          <div role="alert" className="p-3 rounded-lg bg-rose-950/50 border border-rose-800 text-xs text-rose-300">
            {error}
          </div>
        )}

        {saveSuccess && (
          <div role="status" className="p-3 rounded-lg bg-emerald-950/50 border border-emerald-800 text-xs text-emerald-300 flex items-center gap-2">
            <Check className="w-4 h-4 text-emerald-400" />
            <span>Profile updated successfully.</span>
          </div>
        )}

        <div className="space-y-1.5">
          <label htmlFor="profile-full-name" className="text-xs font-medium text-ivory-200">
            Full Name
          </label>
          <div className="relative">
            <User className="w-4 h-4 text-charcoal-500 absolute left-3 top-2.5" />
            <input
              id="profile-full-name"
              type="text"
              required
              minLength={2}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full bg-charcoal-950 border border-charcoal-750 rounded-lg pl-9 pr-3 py-2 text-xs text-ivory-100 focus:outline-none focus:border-forest-600"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="profile-email" className="text-xs font-medium text-charcoal-400">
            Email Address (Read-only)
          </label>
          <div className="relative">
            <Mail className="w-4 h-4 text-charcoal-600 absolute left-3 top-2.5" />
            <input
              id="profile-email"
              type="email"
              disabled
              value={user.email}
              className="w-full bg-charcoal-950/50 border border-charcoal-800 rounded-lg pl-9 pr-3 py-2 text-xs text-charcoal-400 cursor-not-allowed"
            />
          </div>
        </div>

        <div className="p-3.5 rounded-xl bg-charcoal-950/60 border border-charcoal-800 space-y-2.5 text-xs">
          <div className="flex justify-between items-center">
            <span className="text-charcoal-400 flex items-center gap-1.5">
              <Shield className="w-3.5 h-3.5 text-forest-400" />
              Governance Role
            </span>
            <Badge variant="forest">
              {user.role.replace('_', ' ').toUpperCase()}
            </Badge>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-charcoal-400 flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-copper-400" />
              Joined On
            </span>
            <span className="font-mono text-ivory-200 text-[11px]">
              {new Date(user.created_at).toLocaleDateString()}
            </span>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-charcoal-400 flex items-center gap-1.5">
              <Key className="w-3.5 h-3.5 text-charcoal-500" />
              User ID
            </span>
            <span className="font-mono text-charcoal-400 text-[10px] truncate max-w-[180px]">
              {user.id}
            </span>
          </div>
        </div>
      </form>
    </Modal>
  );
};
