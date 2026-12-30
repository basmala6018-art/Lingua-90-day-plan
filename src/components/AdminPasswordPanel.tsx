import React, { useState } from 'react';
import { ArrowRight, KeyRound, Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

interface AdminPasswordPanelProps {
  onSuccess: () => void;
  compact?: boolean;
}

export const AdminPasswordPanel: React.FC<AdminPasswordPanelProps> = ({
  onSuccess,
  compact = false,
}) => {
  const { adminAuthMode, loginWithAdminPassword, claimFirstRunAdminPassword } = useAuth();
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isClaimMode = adminAuthMode === 'unclaimed';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (isClaimMode) {
      if (password.length < 8) {
        setError('Please choose an admin password with at least 8 characters.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
      setSubmitting(true);
      try {
        const res = await claimFirstRunAdminPassword(password);
        if (res.error) {
          setError(res.error);
        } else {
          setPassword('');
          setConfirmPassword('');
          onSuccess();
        }
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (!password) {
      setError('Please enter the admin password.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await loginWithAdminPassword(password);
      if (res.error) {
        setError(res.error);
      } else {
        setPassword('');
        onSuccess();
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className={compact ? 'space-y-3' : 'space-y-4'}>
      <div className="flex items-start gap-2.5">
        <KeyRound className="h-4 w-4 text-indigo-600 shrink-0 mt-0.5" aria-hidden="true" />
        <p className="text-xs leading-relaxed text-slate-600">
          {isClaimMode
            ? 'First-run setup: no ADMIN_PASSCODE secret is set on the server yet. Choose your admin password once to lock it (hashed with scrypt on the server), then go straight to the Admin page.'
            : 'Enter only your admin password to open the Admin Review Dashboard. Verified on the server with an in-memory session token.'}
        </p>
      </div>

      <div>
        <label htmlFor={compact ? 'admin-pw-compact' : 'admin-pw'} className="block text-xs font-medium text-slate-700 mb-1.5">
          {isClaimMode ? 'Set admin password' : 'Admin password'}
        </label>
        <input
          id={compact ? 'admin-pw-compact' : 'admin-pw'}
          type="password"
          required
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder={isClaimMode ? 'At least 8 characters' : 'Enter admin password'}
          className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-100"
        />
      </div>

      {isClaimMode && (
        <div>
          <label htmlFor={compact ? 'admin-pw-confirm-compact' : 'admin-pw-confirm'} className="block text-xs font-medium text-slate-700 mb-1.5">
            Confirm admin password
          </label>
          <input
            id={compact ? 'admin-pw-confirm-compact' : 'admin-pw-confirm'}
            type="password"
            required
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Re-enter password"
            className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-100"
          />
        </div>
      )}

      {error && (
        <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={submitting}
        className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-slate-900 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50 transition-colors"
      >
        {submitting ? (
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        ) : (
          <>
            {isClaimMode ? 'Claim Admin Password & Open Dashboard' : 'Open Admin Page'}
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </>
        )}
      </button>
    </form>
  );
};
