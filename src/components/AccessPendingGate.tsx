import React, { useState } from 'react';
import { CheckCircle2, Clock, Loader2, LogOut, RefreshCw, ShieldAlert, Upload } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { AdminKeyButton } from './AdminKeyButton';
import { WhatsAppContactButton } from './WhatsAppContactButton';

interface AccessPendingGateProps {
  onAdminUnlocked?: () => void;
  onClose?: () => void;
}

export const AccessPendingGate: React.FC<AccessPendingGateProps> = ({
  onAdminUnlocked,
  onClose,
}) => {
  const {
    profile,
    user,
    myPaymentRequests,
    submitInstaPayRequest,
    refreshProfile,
    signOut,
  } = useAuth();

  const [fullName, setFullName] = useState(profile?.full_name ?? '');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [referenceCode, setReferenceCode] = useState('');
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const status = profile?.access_status ?? 'pending';
  const expiredDate = profile?.access_expires_at
    ? new Date(profile.access_expires_at).toLocaleDateString(undefined, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      })
    : null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setSubmitting(true);
    try {
      const res = await submitInstaPayRequest({
        fullName,
        phoneNumber,
        referenceCode,
        receiptFile,
      });
      if (res.error) {
        setError(res.error);
      } else {
        setSuccess(
          'Receipt submitted with status pending. As soon as an admin approves it, your 90-day curriculum unlocks here automatically without refreshing.'
        );
        setPhoneNumber('');
        setReferenceCode('');
        setReceiptFile(null);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await refreshProfile();
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-8 sm:py-12">
      <div className="mx-auto max-w-3xl space-y-6">
        {/* Top bar */}
        <div className="flex items-center justify-between gap-4">
          <span className="font-display text-lg font-bold tracking-tight text-slate-900">Cadence</span>
          <div className="flex items-center gap-2">
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                className="inline-flex h-10 items-center rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                Back to Preview
              </button>
            )}
            <button
              type="button"
              onClick={handleRefresh}
              disabled={refreshing}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} aria-hidden="true" />
              Refresh Status
            </button>
            <button
              type="button"
              onClick={() => void signOut()}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              Sign Out
            </button>
          </div>
        </div>

        {/* Status Card */}
        <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 space-y-3">
          <div className="flex items-center gap-2 text-xs font-medium">
            {status === 'expired' ? (
              <ShieldAlert className="h-4 w-4 text-amber-600" aria-hidden="true" />
            ) : status === 'rejected' ? (
              <ShieldAlert className="h-4 w-4 text-red-600" aria-hidden="true" />
            ) : (
              <Clock className="h-4 w-4 text-indigo-600" aria-hidden="true" />
            )}
            <span
              className={
                status === 'expired'
                  ? 'text-amber-700'
                  : status === 'rejected'
                  ? 'text-red-700'
                  : 'text-indigo-700'
              }
            >
              Access status: {status.charAt(0).toUpperCase() + status.slice(1)}
            </span>
            <span className="text-slate-300" aria-hidden="true">·</span>
            <span className="text-slate-500">{user?.email}</span>
          </div>

          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            {status === 'expired'
              ? 'Your 90-day access has expired'
              : status === 'rejected'
              ? 'Your previous payment could not be verified'
              : 'Activate your 90-day English access'}
          </h1>
          <p className="text-sm leading-relaxed text-slate-600 max-w-xl">
            {status === 'expired' && expiredDate
              ? `Your previous 90-day window ended on ${expiredDate}. Your personalized 90-day roadmap is safely preserved—submit a new 350 EGP InstaPay receipt below to unlock Days 8–90 again instantly once approved.`
              : 'Transfer 350 EGP via InstaPay and upload your receipt screenshot below to unlock Days 8–90 of your personalized roadmap. Days 1–7 remain free while your request is reviewed, and this screen unlocks automatically via Supabase Realtime once approved.'}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
          {/* Submission Form */}
          <form
            onSubmit={handleSubmit}
            className="md:col-span-7 rounded-3xl border border-slate-200 bg-white p-6 space-y-4"
          >
            <h2 className="font-display text-lg font-semibold text-slate-900">
              Submit InstaPay Receipt (350 EGP)
            </h2>

            <div>
              <label htmlFor="gate-name" className="block text-xs font-medium text-slate-700 mb-1">
                Full name on InstaPay
              </label>
              <input
                id="gate-name"
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g., Nadia Hassan"
                className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="gate-phone" className="block text-xs font-medium text-slate-700 mb-1">
                Phone number
              </label>
              <input
                id="gate-phone"
                type="tel"
                required
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
                placeholder="+20 100 000 0000"
                className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="gate-ref" className="block text-xs font-medium text-slate-700 mb-1">
                InstaPay reference code (optional)
              </label>
              <input
                id="gate-ref"
                type="text"
                value={referenceCode}
                onChange={(e) => setReferenceCode(e.target.value)}
                placeholder="Reference number from transfer"
                className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Receipt screenshot (PNG, JPG, WebP, or PDF)
              </label>
              <label className="flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-3 text-xs font-medium text-slate-600 hover:border-indigo-400 hover:text-indigo-700 transition-colors">
                <Upload className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="truncate">{receiptFile ? receiptFile.name : 'Upload receipt screenshot'}</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,application/pdf"
                  className="sr-only"
                  onChange={(e) => setReceiptFile(e.target.files?.[0] ?? null)}
                />
              </label>
            </div>

            {error && (
              <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                {error}
              </p>
            )}
            {success && (
              <p className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900">
                <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{success}</span>
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 transition-colors"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              Submit for Approval (350 EGP)
            </button>
          </form>

          {/* Live Payment Requests */}
          <div className="md:col-span-5 rounded-3xl border border-slate-200 bg-white p-6 space-y-4">
            <h2 className="font-display text-lg font-semibold text-slate-900">Your Requests</h2>
            {myPaymentRequests.length === 0 ? (
              <p className="text-sm text-slate-500">
                No payment requests submitted yet. Once uploaded, status updates appear here in real time.
              </p>
            ) : (
              <div className="space-y-3">
                {myPaymentRequests.map((req) => (
                  <div
                    key={req.id}
                    className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-900 tabular-nums">
                        {req.amount_egp} EGP
                      </span>
                      <span
                        className={`font-medium ${
                          req.status === 'approved'
                            ? 'text-emerald-700'
                            : req.status === 'rejected'
                            ? 'text-red-700'
                            : 'text-indigo-700'
                        }`}
                      >
                        {req.status.charAt(0).toUpperCase() + req.status.slice(1)}
                      </span>
                    </div>
                    <p className="text-slate-600">{req.full_name} · {req.phone_number}</p>
                    <p className="text-slate-400 tabular-nums">
                      {new Date(req.created_at).toLocaleString()}
                    </p>
                    {req.admin_note && (
                      <p className="pt-1 text-red-700">Note: {req.admin_note}</p>
                    )}
                  </div>
                ))}
              </div>
            )}
            <div className="pt-2 border-t border-slate-100 space-y-2">
              <p className="text-xs text-slate-500">Need help with your InstaPay payment?</p>
              <WhatsAppContactButton variant="inline" />
            </div>
          </div>
        </div>
      </div>

      <AdminKeyButton onUnlocked={() => onAdminUnlocked?.()} />
    </div>
  );
};
