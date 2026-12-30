import React, { useState } from 'react';
import {
  CheckCircle2,
  Loader2,
  LogOut,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type { LearnerState } from '../types/learning';
import { WhatsAppContactButton } from './WhatsAppContactButton';

interface SettingsDrawerProps {
  open: boolean;
  state: LearnerState;
  onClose: () => void;
  onRetakePlacement: () => void;
  onUpdateDailyGoal: (minutes: number) => void;
  onResetProgress: () => void;
  onOpenAdmin?: () => void;
}

export const SettingsDrawer: React.FC<SettingsDrawerProps> = ({
  open,
  state,
  onClose,
  onRetakePlacement,
  onUpdateDailyGoal,
  onResetProgress,
  onOpenAdmin,
}) => {
  const {
    isConfigured,
    user,
    profile,
    isAdmin,
    adminPasscodeActive,
    logoutAdminPasscode,
    myPaymentRequests,
    submitInstaPayRequest,
    refreshProfile,
    signOut,
  } = useAuth();

  const [fullName, setFullName] = useState(profile?.full_name ?? '');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [referenceCode, setReferenceCode] = useState('');
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [payLoading, setPayLoading] = useState(false);
  const [payError, setPayError] = useState<string | null>(null);
  const [paySuccess, setPaySuccess] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [syncing, setSyncing] = useState(false);

  if (!open) return null;

  const expiresFormatted = profile?.access_expires_at
    ? new Date(profile.access_expires_at).toLocaleDateString(undefined, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      })
    : 'Not activated';

  const handleInstaPaySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPayError(null);
    setPaySuccess(null);
    setPayLoading(true);
    try {
      const res = await submitInstaPayRequest({
        fullName,
        phoneNumber,
        referenceCode,
        receiptFile,
      });
      if (res.error) {
        setPayError(res.error);
      } else {
        setPaySuccess(
          'Submitted to Supabase with status pending. Status updates arrive live via Realtime.'
        );
        setPhoneNumber('');
        setReferenceCode('');
        setReceiptFile(null);
      }
    } finally {
      setPayLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-title"
    >
      <div className="h-full w-full max-w-md overflow-y-auto bg-white shadow-2xl border-l border-slate-200 flex flex-col">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white px-6 py-4">
          <h2 id="settings-title" className="font-display text-lg font-bold text-slate-900">
            Settings & Access
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-6 space-y-8 flex-1">
          {/* Live Supabase Account & RBAC Summary */}
          {isConfigured && user && profile ? (
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-sm font-semibold text-slate-900">
                  Live Account Status
                </h3>
                <button
                  type="button"
                  onClick={async () => {
                    setSyncing(true);
                    await refreshProfile();
                    setSyncing(false);
                  }}
                  className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-800"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />
                  Refresh
                </button>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-2 text-xs">
                <p className="font-semibold text-slate-900 truncate">{user.email}</p>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-slate-600">
                  <span>Role: <strong className="text-slate-900">{profile.role}</strong></span>
                  <span aria-hidden="true">·</span>
                  <span>
                    Access: <strong className="text-emerald-700">{profile.access_status}</strong>
                  </span>
                </div>
                <p className="text-slate-500 tabular-nums">Expires: {expiresFormatted}</p>
                <div className="flex flex-wrap items-center gap-2 pt-2">
                  {isAdmin && onOpenAdmin && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenAdmin();
                      }}
                      className="inline-flex h-9 items-center rounded-xl bg-indigo-600 px-3.5 text-xs font-semibold text-white hover:bg-indigo-700"
                    >
                      Open Admin Dashboard
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void signOut()}
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                  >
                    <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                    Sign Out
                  </button>
                </div>
              </div>
            </section>
          ) : (
            <section className="rounded-2xl border border-amber-200 bg-amber-50 p-4 space-y-1.5 text-xs text-amber-900">
              <p className="font-semibold">Supabase environment variables not set</p>
              <p className="leading-relaxed">
                Add <code className="font-mono">VITE_SUPABASE_URL</code> and{' '}
                <code className="font-mono">VITE_SUPABASE_ANON_KEY</code> in{' '}
                <strong>Settings &gt; Secrets</strong> and run{' '}
                <code className="font-mono">supabase/schema.sql</code> to enable live RBAC,
                Realtime unlock, and admin payment review.
              </p>
            </section>
          )}

          {/* Active Admin Session Controls (login itself is hidden behind the bottom-left key icon) */}
          {profile?.role !== 'admin' && adminPasscodeActive && (
            <section className="space-y-3 border-t border-slate-200 pt-6">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-sm font-semibold text-slate-900">
                  Admin Session
                </h3>
                <span className="text-xs font-medium text-emerald-700">Unlocked</span>
              </div>
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 space-y-3 text-xs text-emerald-900">
                <p className="leading-relaxed">
                  Admin session active in memory for this browser tab. Lock it when finished.
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  {onOpenAdmin && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenAdmin();
                      }}
                      className="inline-flex h-9 items-center rounded-xl bg-indigo-600 px-3.5 text-xs font-semibold text-white hover:bg-indigo-700"
                    >
                      Open Admin Dashboard
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void logoutAdminPasscode()}
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-emerald-300 bg-white px-3.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                    Lock Admin
                  </button>
                </div>
              </div>
            </section>
          )}

          {/* Placement & Level */}
          <section className="space-y-3">
            <h3 className="font-display text-sm font-semibold text-slate-900">Placement Level</h3>
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 flex items-center justify-between gap-4">
              <div>
                <p className="font-display text-xl font-bold text-indigo-700">
                  CEFR {state.cefrLevel}
                </p>
                <p className="text-xs text-slate-500 tabular-nums">
                  Unlocked through Day {state.unlockedUpToDay} · {state.xp} XP
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onRetakePlacement();
                }}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap shrink-0"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                Retake Test
              </button>
            </div>
          </section>

          {/* Daily Study Goal */}
          <section className="space-y-3">
            <h3 className="font-display text-sm font-semibold text-slate-900">Daily Study Goal</h3>
            <div className="grid grid-cols-3 gap-2">
              {[10, 20, 30].map((min) => (
                <button
                  key={min}
                  type="button"
                  onClick={() => onUpdateDailyGoal(min)}
                  className={`h-11 rounded-xl border text-sm font-medium tabular-nums transition-colors ${
                    state.dailyGoalMinutes === min
                      ? 'border-indigo-600 bg-indigo-50 text-indigo-800'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {min} min
                </button>
              ))}
            </div>
          </section>

          {/* InstaPay 350 EGP Verification (Supabase payment_requests only — zero local cache) */}
          {isConfigured && user && (
            <section className="space-y-3 border-t border-slate-200 pt-6">
              <div className="flex items-start gap-2.5">
                <ShieldCheck className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <h3 className="font-display text-sm font-semibold text-slate-900">
                    Renew / Verify InstaPay (350 EGP)
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-500">
                    Payment records are stored exclusively in Supabase with RLS enforcing{' '}
                    <code className="font-mono">status = pending</code> until an admin approves.
                  </p>
                </div>
              </div>

              <form onSubmit={handleInstaPaySubmit} className="space-y-3 pt-1">
                <div>
                  <label htmlFor="ip-name" className="block text-xs font-medium text-slate-700 mb-1">
                    Full Name on InstaPay
                  </label>
                  <input
                    id="ip-name"
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g., Nadia Hassan"
                    className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="ip-phone" className="block text-xs font-medium text-slate-700 mb-1">
                    Phone Number
                  </label>
                  <input
                    id="ip-phone"
                    type="tel"
                    required
                    value={phoneNumber}
                    onChange={(e) => setPhoneNumber(e.target.value)}
                    placeholder="+20 100 000 0000"
                    className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="ip-ref" className="block text-xs font-medium text-slate-700 mb-1">
                    Transfer Reference (Optional)
                  </label>
                  <input
                    id="ip-ref"
                    type="text"
                    value={referenceCode}
                    onChange={(e) => setReferenceCode(e.target.value)}
                    placeholder="InstaPay reference ID"
                    className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Receipt Screenshot (PNG, JPG, PDF)
                  </label>
                  <label className="flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-3 py-2.5 text-xs text-slate-600 hover:border-indigo-400 hover:text-indigo-700 transition-colors">
                    <Upload className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span className="truncate">{receiptFile ? receiptFile.name : 'Choose receipt image'}</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp,application/pdf"
                      className="sr-only"
                      onChange={(e) => setReceiptFile(e.target.files?.[0] ?? null)}
                    />
                  </label>
                </div>

                {payError && (
                  <p className="rounded-xl border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-900">
                    {payError}
                  </p>
                )}
                {paySuccess && (
                  <p className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-2.5 text-xs text-emerald-900">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{paySuccess}</span>
                  </p>
                )}

                <button
                  type="submit"
                  disabled={payLoading}
                  className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-slate-900 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                >
                  {payLoading && <Loader2 className="h-4 w-4 animate-spin" />}
                  Submit 350 EGP Receipt
                </button>
              </form>

              {myPaymentRequests.length > 0 && (
                <div className="pt-2 space-y-2">
                  <p className="text-xs font-medium text-slate-600">Recent Requests (Live)</p>
                  {myPaymentRequests.slice(0, 5).map((rec) => (
                    <div
                      key={rec.id}
                      className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs space-y-0.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-slate-900 tabular-nums">
                          {rec.amount_egp} EGP
                        </span>
                        <span
                          className={`font-medium capitalize ${
                            rec.status === 'approved'
                              ? 'text-emerald-700'
                              : rec.status === 'rejected'
                              ? 'text-red-700'
                              : 'text-indigo-700'
                          }`}
                        >
                          {rec.status}
                        </span>
                      </div>
                      <p className="text-slate-500 tabular-nums">
                        {new Date(rec.created_at).toLocaleString()}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* Contact Support via WhatsApp */}
          <section className="space-y-2.5 border-t border-slate-200 pt-6">
            <h3 className="font-display text-sm font-semibold text-slate-900">Need Help?</h3>
            <p className="text-xs text-slate-500">
              Questions about lessons, access, or InstaPay verification? Message us directly on WhatsApp.
            </p>
            <WhatsAppContactButton variant="inline" />
          </section>

          {/* Reset Learning Drills */}
          <section className="space-y-3 border-t border-slate-200 pt-6">
            <h3 className="font-display text-sm font-semibold text-slate-900">Drill History</h3>
            <p className="text-xs text-slate-500">
              Resets local drill checkmarks only. Role, access status, and payment history are always controlled by Supabase.
            </p>
            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 px-4 text-xs font-medium text-slate-600 hover:border-red-300 hover:text-red-700"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Reset local drill history
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onResetProgress();
                    setConfirmReset(false);
                    onClose();
                  }}
                  className="inline-flex h-10 items-center rounded-xl bg-red-600 px-4 text-xs font-semibold text-white hover:bg-red-700"
                >
                  Confirm Reset
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="inline-flex h-10 items-center rounded-xl border border-slate-200 px-4 text-xs font-medium text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
