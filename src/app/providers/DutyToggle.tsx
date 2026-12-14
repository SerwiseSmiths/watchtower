'use client';

import { useOptimistic, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { setProviderDutyAction } from './actions';

/**
 * On/Off duty pill for a provider. Only on-duty providers are auto-offered
 * complaints (any hour). Switching off withdraws their unanswered offers,
 * which nexus re-offers to someone else; accepted jobs stay theirs.
 */
export default function DutyToggle({
  provider,
  isOnDuty,
  disabled = false,
  onChange,
}: {
  provider: { id: string; firstName: string | null; lastName: string | null; phoneNo: string };
  isOnDuty: boolean;
  /** e.g. an inactive provider can't be put on duty */
  disabled?: boolean;
  onChange?: (isOnDuty: boolean) => void;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  // Shows the new state immediately; falls back to the server's `isOnDuty`
  // (fresh after router.refresh) once the transition ends — so a failure
  // rolls back on its own.
  const [value, setOptimisticValue] = useOptimistic(isOnDuty);

  function toggle(e: React.MouseEvent) {
    e.stopPropagation(); // rows open the drawer on click
    if (pending || (disabled && !value)) return;
    const next = !value;
    if (!next && !window.confirm('Switch this provider off duty? Any job offer they have not answered will go to another provider.')) {
      return;
    }
    setError(null);
    startTransition(async () => {
      setOptimisticValue(next);
      const result = await setProviderDutyAction(provider, next);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      onChange?.(result.data.isOnDuty);
      router.refresh();
    });
  }

  const on = value;
  return (
    <button
      type="button"
      onClick={toggle}
      disabled={pending || (disabled && !on)}
      title={error ?? (on ? 'On duty — receives job offers. Click to switch off.' : 'Off duty — no job offers. Click to switch on.')}
      aria-pressed={on}
      className="d-inline-flex align-items-center"
      style={{
        gap: 6,
        border: `1px solid ${error ? '#E53935' : on ? '#0C8D6E' : '#B7B7B7'}`,
        background: on ? '#E7F6F1' : '#F5F5F5',
        color: on ? '#0C8D6E' : '#757575',
        borderRadius: 20,
        padding: '2px 9px',
        fontSize: 10,
        fontWeight: 700,
        letterSpacing: '-0.03em',
        cursor: pending || (disabled && !on) ? 'default' : 'pointer',
        opacity: pending ? 0.6 : 1,
      }}
    >
      <span style={{ width: 7, height: 7, borderRadius: '50%', background: on ? '#0C8D6E' : '#B7B7B7' }} />
      {on ? 'On duty' : 'Off duty'}
    </button>
  );
}
