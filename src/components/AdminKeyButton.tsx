import React, { useEffect, useState } from 'react';
import { KeyRound, X } from 'lucide-react';
import { AdminPasswordPanel } from './AdminPasswordPanel';

interface AdminKeyButtonProps {
  onUnlocked: () => void;
  aboveMobileNav?: boolean;
}

export const AdminKeyButton: React.FC<AdminKeyButtonProps> = ({
  onUnlocked,
  aboveMobileNav = false,
}) => {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Admin access key"
        title="Admin key"
        className={`fixed left-4 z-40 flex h-10 w-10 items-center justify-center rounded-full border border-slate-200/70 bg-white/75 text-slate-400 backdrop-blur-sm transition-all hover:border-slate-300 hover:bg-white hover:text-slate-700 hover:shadow-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
          aboveMobileNav ? 'bottom-20 md:bottom-4' : 'bottom-4'
        }`}
      >
        <KeyRound className="h-4 w-4" aria-hidden="true" />
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-key-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setOpen(false);
          }}
        >
          <div className="w-full max-w-sm rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <KeyRound className="h-4 w-4 text-indigo-600" aria-hidden="true" />
                <h2
                  id="admin-key-modal-title"
                  className="font-display text-base font-bold text-slate-900"
                >
                  Admin Access
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close admin access modal"
                className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <AdminPasswordPanel
              compact
              onSuccess={() => {
                setOpen(false);
                onUnlocked();
              }}
            />
          </div>
        </div>
      )}
    </>
  );
};
