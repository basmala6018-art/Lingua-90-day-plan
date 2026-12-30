import React, { useMemo, useState } from 'react';
import { CheckCircle2, ExternalLink, Loader2, RefreshCw, ShieldAlert, XCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type { PaymentRequestStatus } from '../types/supabase';

export const AdminDashboard: React.FC = () => {
  const {
    profile,
    isAdmin,
    adminPasscodeActive,
    adminNotice,
    logoutAdminPasscode,
    adminPaymentRequests,
    approvePayment,
    rejectPayment,
    getReceiptSignedUrl,
    refreshProfile,
  } = useAuth();

  const [statusFilter, setStatusFilter] = useState<'all' | PaymentRequestStatus>('pending');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [rejectReasonById, setRejectReasonById] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const filtered = useMemo(() => {
    if (statusFilter === 'all') return adminPaymentRequests;
    return adminPaymentRequests.filter((r) => r.status === statusFilter);
  }, [adminPaymentRequests, statusFilter]);

  // Strict RBAC route guard backed by live Supabase role OR server-verified admin Bearer session
  if (!isAdmin && profile?.role !== 'admin' && !adminPasscodeActive) {
    return (
      <div className="rounded-3xl border border-amber-200 bg-amber-50 p-8 text-center space-y-2">
        <ShieldAlert className="h-7 w-7 text-amber-700 mx-auto" aria-hidden="true" />
        <h1 className="font-display text-xl font-bold text-amber-950">Admin Access Required</h1>
        <p className="text-sm text-amber-900">
          Sign in with a Supabase administrator account or unlock with your admin password.
        </p>
      </div>
    );
  }

  const pendingCount = adminPaymentRequests.filter((r) => r.status === 'pending').length;

  const handleApprove = async (id: string) => {
    setError(null);
    setFeedback(null);
    setBusyId(id);
    try {
      const res = await approvePayment(id);
      if (res.error) setError(res.error);
      else setFeedback('Payment approved atomically. User access activated for 90 days.');
    } finally {
      setBusyId(null);
    }
  };

  const handleReject = async (id: string) => {
    setError(null);
    setFeedback(null);
    setBusyId(id);
    try {
      const res = await rejectPayment(id, rejectReasonById[id]);
      if (res.error) setError(res.error);
      else setFeedback('Payment request marked rejected.');
    } finally {
      setBusyId(null);
    }
  };

  const handleViewReceipt = async (path: string) => {
    setError(null);
    const url = await getReceiptSignedUrl(path);
    if (!url) {
      setError('Could not generate a signed link for that receipt.');
      return;
    }
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.target = '_blank';
    anchor.rel = 'noopener noreferrer';
    anchor.click();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-indigo-700">Live Admin Queue · RBAC Protected</p>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-slate-900">
            InstaPay Payment Reviews
          </h1>
          <p className="mt-1 text-sm text-slate-600 tabular-nums">
            {pendingCount} pending verification · Approving runs atomic 90-day activation and unlocks the learner’s screen instantaneously.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={async () => {
              setRefreshing(true);
              await refreshProfile();
              setRefreshing(false);
            }}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} aria-hidden="true" />
            Sync Queue
          </button>
          {adminPasscodeActive && (
            <button
              type="button"
              onClick={() => void logoutAdminPasscode()}
              className="inline-flex h-10 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              Lock Admin
            </button>
          )}
        </div>
      </div>

      {adminNotice && (
        <div className="rounded-2xl border border-indigo-200 bg-indigo-50 p-4 text-xs leading-relaxed text-indigo-950">
          {adminNotice}
        </div>
      )}

      <div className="inline-flex items-center gap-1 rounded-xl bg-slate-100 p-1">
        {(['pending', 'approved', 'rejected', 'all'] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setStatusFilter(tab)}
            className={`rounded-lg px-3.5 py-2 text-xs font-medium capitalize transition-colors whitespace-nowrap shrink-0 ${
              statusFilter === tab
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {error && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-sm text-amber-900">
          {error}
        </div>
      )}
      {feedback && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-sm text-emerald-900">
          <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" aria-hidden="true" />
          <span>{feedback}</span>
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="rounded-3xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          No {statusFilter === 'all' ? '' : statusFilter} payment requests in the live queue.
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((req) => {
            const busy = busyId === req.id;
            return (
              <div
                key={req.id}
                className="rounded-3xl border border-slate-200 bg-white p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
                    <span
                      className={`font-semibold capitalize ${
                        req.status === 'approved'
                          ? 'text-emerald-700'
                          : req.status === 'rejected'
                          ? 'text-red-700'
                          : 'text-indigo-700'
                      }`}
                    >
                      {req.status}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums font-medium text-slate-800">{req.amount_egp} EGP</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{new Date(req.created_at).toLocaleString()}</span>
                  </div>
                  <h2 className="font-display text-lg font-semibold text-slate-900 truncate">
                    {req.full_name}
                  </h2>
                  <p className="text-sm text-slate-600 tabular-nums">
                    {req.phone_number}
                    {req.reference_code ? ` · Ref: ${req.reference_code}` : ''}
                  </p>
                  {req.receipt_path && (
                    <button
                      type="button"
                      onClick={() => void handleViewReceipt(req.receipt_path!)}
                      className="mt-1 inline-flex items-center gap-1.5 text-xs font-medium text-indigo-600 hover:text-indigo-800"
                    >
                      View receipt ({req.receipt_file_name || 'file'})
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}
                  {req.admin_note && (
                    <p className="text-xs text-red-700">Note: {req.admin_note}</p>
                  )}
                </div>

                {req.status === 'pending' && (
                  <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 shrink-0">
                    <input
                      type="text"
                      value={rejectReasonById[req.id] ?? ''}
                      onChange={(e) =>
                        setRejectReasonById((prev) => ({ ...prev, [req.id]: e.target.value }))
                      }
                      placeholder="Optional rejection note"
                      className="h-10 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none sm:w-48"
                    />
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleReject(req.id)}
                      className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50 whitespace-nowrap shrink-0"
                    >
                      <XCircle className="h-4 w-4" aria-hidden="true" />
                      Reject
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleApprove(req.id)}
                      className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 whitespace-nowrap shrink-0"
                    >
                      {busy ? (
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      ) : (
                        <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                      )}
                      Approve (+90 Days)
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
