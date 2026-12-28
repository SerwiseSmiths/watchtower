'use client';

import { useState } from 'react';
import { unstable_rethrow } from 'next/navigation';
import type { ActionResult } from '@/lib/action-result';

/** "Delete customer" / "Delete provider" with a confirmation dialog. */
export default function DeleteAccountButton({
  kind,
  name,
  walletBalance,
  onDelete,
  onDeleted,
}: {
  kind: 'customer' | 'provider';
  name: string;
  /** Formatted balance to warn about; omit when it's zero. */
  walletBalance?: string;
  onDelete: () => Promise<ActionResult>;
  /** Not called when the action redirects instead of returning. */
  onDeleted?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    setDeleting(true);
    setError(null);
    try {
      const res = await onDelete();
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setOpen(false);
      onDeleted?.();
    } catch (err) {
      unstable_rethrow(err); // an action that redirects on success rejects with the redirect
      setError(`Could not delete this ${kind}. Please try again.`);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setError(null);
          setOpen(true);
        }}
        style={{ background: 'transparent', color: '#E53935', border: '1px solid #E53935', borderRadius: 6, padding: '8px 14px', fontSize: 12, fontWeight: 600 }}
      >
        Delete {kind}
      </button>

      {open && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 60, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(0,0,0,0.45)' }}>
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Delete ${kind}`}
            style={{ width: 420, background: '#FFFFFF', border: '2px solid #E5E5E5', borderRadius: 10, padding: 20 }}
          >
            <div style={{ fontSize: 22, fontWeight: 700, letterSpacing: '-0.03em', color: '#181818', marginBottom: 8 }}>Delete {name}?</div>
            <div style={{ fontSize: 12, color: '#454545', marginBottom: 14 }}>
              This permanently erases their name, phone, email, photo and addresses{kind === 'provider' && ', bank details and location'}.
              Nobody can restore it. Past tickets and payments are kept without these details, and their phone number can be used
              for a new account.
            </div>
            {walletBalance && (
              <div style={{ fontSize: 12, fontWeight: 600, color: '#E53935', marginBottom: 14 }}>
                Their wallet balance is {walletBalance}. It won&apos;t carry over to a new account.
              </div>
            )}
            {error && (
              <div role="alert" style={{ fontSize: 12, fontWeight: 600, color: '#E53935', marginBottom: 14 }}>{error}</div>
            )}
            <div className="d-flex justify-content-end" style={{ gap: 8 }}>
              <button
                type="button"
                onClick={() => setOpen(false)}
                disabled={deleting}
                style={{ background: '#F2F2F2', color: '#181818', border: 'none', borderRadius: 5, padding: '8px 14px', fontSize: 12, fontWeight: 600 }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={submit}
                disabled={deleting}
                style={{ background: '#E53935', color: '#FFF', border: 'none', borderRadius: 5, padding: '8px 14px', fontSize: 12, fontWeight: 600, opacity: deleting ? 0.6 : 1 }}
              >
                {deleting ? 'Deleting…' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
