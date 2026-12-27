'use client';

import { useState, type CSSProperties, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import RootSidebar from '@/components/RootSidebar';
import type { ActionResult } from '@/lib/action-result';
import type { NexusStaticOtp, StaticOtpInput } from '@/lib/nexus/staticOtps';
import { dmSans } from '../tickets/fonts';
import { createStaticOtpAction, deleteStaticOtpAction, updateStaticOtpAction } from './actions';

const inputStyle: CSSProperties = {
  width: '100%',
  background: '#EFEFEF',
  border: '1px solid #E5E5E5',
  borderRadius: 6,
  padding: '11px',
  fontSize: 14,
  fontWeight: 600,
  letterSpacing: '-0.03em',
  color: '#000000',
};
const fieldLabelStyle: CSSProperties = { display: 'block', fontSize: 12, fontWeight: 600, letterSpacing: '-0.03em', color: '#454545', marginBottom: 4 };
const labelStyle: CSSProperties = { fontSize: 10, fontWeight: 600, letterSpacing: '-0.03em', color: '#B7B7B7' };
const cellStyle: CSSProperties = { fontSize: 12, fontWeight: 600, letterSpacing: '-0.03em', color: '#000000' };
const errorStyle: CSSProperties = { color: '#E53935', fontSize: 12, fontWeight: 600 };
const smallButtonStyle: CSSProperties = { border: 'none', borderRadius: 5, padding: '6px 14px', fontSize: 11, fontWeight: 600, letterSpacing: '-0.03em', color: '#FFFFFF' };

const EMPTY_FORM = { phoneNo: '', otp: '', label: '' };
const digits = (value: string, max: number) => value.replace(/\D/g, '').slice(0, max);

/** `rows` is null when the list couldn't be loaded, so that never reads as "no static OTPs". */
export default function StaticOtpsView({ rows }: { rows: NexusStaticOtp[] | null }) {
  const router = useRouter();
  /** null = form closed, 'new' = adding, otherwise the id being edited. */
  const [editing, setEditing] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function openForm(row?: NexusStaticOtp) {
    setEditing(row?.id ?? 'new');
    setForm(row ? { phoneNo: row.phoneNo, otp: row.otp, label: row.label ?? '' } : EMPTY_FORM);
    setError(null);
  }

  function closeForm() {
    setEditing(null);
    setError(null);
  }

  async function run(action: () => Promise<ActionResult>): Promise<boolean> {
    setBusy(true);
    setError(null);
    try {
      const result = await action();
      if (!result.ok) {
        setError(result.error);
        return false;
      }
      router.refresh();
      return true;
    } catch {
      setError('Something went wrong. Please try again.');
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    if (form.phoneNo.length !== 10) return setError('Phone number must be 10 digits');
    if (form.otp.length !== 6) return setError('OTP must be 6 digits');

    const input: Omit<StaticOtpInput, 'isActive'> = { phoneNo: form.phoneNo, otp: form.otp, label: form.label.trim() || null };
    const saved = await run(() =>
      editing && editing !== 'new' ? updateStaticOtpAction(editing, input) : createStaticOtpAction({ ...input, isActive: true }),
    );
    if (saved) closeForm();
  }

  function handleDelete(row: NexusStaticOtp) {
    if (!window.confirm(`Remove the static OTP for ${row.phoneNo}? It will get a real SMS code from now on.`)) return;
    void run(() => deleteStaticOtpAction(row.id));
  }

  return (
    <div className={dmSans.className} style={{ minHeight: '100vh', minWidth: 'fit-content', background: '#F2F2F2', display: 'flex' }}>
      <RootSidebar />

      <main className="flex-grow-1" style={{ padding: '44px 40px' }}>
        <div className="d-flex justify-content-between align-items-center mb-3">
          <div>
            <h1 style={{ fontSize: 28, fontWeight: 700, letterSpacing: '-0.03em', color: '#181818' }}>Static OTPs</h1>
            <div style={{ fontSize: 12, fontWeight: 500, letterSpacing: '-0.03em', color: '#7A7A7A', marginTop: 2, maxWidth: 620 }}>
              These numbers log in to the customer app, provider app and website with a fixed code, and no SMS is sent. Anyone who knows the code
              can log in as that number, so only add test numbers.
            </div>
          </div>
          <button
            type="button"
            onClick={() => openForm()}
            disabled={rows === null}
            style={{ opacity: rows === null ? 0.6 : 1, background: '#181818', color: '#FFFFFF', borderRadius: 5, padding: '10px 16px', fontSize: 12, fontWeight: 500, letterSpacing: '-0.03em', border: 'none' }}
          >
            + Add Number
          </button>
        </div>

        {editing !== null && (
          <div
            onClick={closeForm}
            style={{ position: 'fixed', inset: 0, zIndex: 50, background: 'rgba(0,0,0,0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
          >
            <form
              onSubmit={handleSave}
              onClick={(e) => e.stopPropagation()}
              style={{ width: 420, maxHeight: '90vh', overflowY: 'auto', background: '#FFFFFF', borderRadius: 10, padding: '20px 25px' }}
            >
              <div className="d-flex justify-content-between align-items-center mb-3">
                <span style={{ fontSize: 22, fontWeight: 700, letterSpacing: '-0.03em', color: '#181818' }}>
                  {editing === 'new' ? 'Add Static OTP' : 'Edit Static OTP'}
                </span>
                <button type="button" aria-label="Close" onClick={closeForm} style={{ background: 'none', border: 'none', fontSize: 18, color: '#B7B7B7', lineHeight: 1 }}>
                  ×
                </button>
              </div>

              <label className="mb-3 d-block">
                <span style={fieldLabelStyle}>Phone number</span>
                <input
                  autoFocus
                  inputMode="numeric"
                  value={form.phoneNo}
                  onChange={(e) => setForm((p) => ({ ...p, phoneNo: digits(e.target.value, 10) }))}
                  style={inputStyle}
                  placeholder="10 digits, without +91"
                />
              </label>
              <label className="mb-3 d-block">
                <span style={fieldLabelStyle}>OTP</span>
                <input
                  inputMode="numeric"
                  autoComplete="off"
                  value={form.otp}
                  onChange={(e) => setForm((p) => ({ ...p, otp: digits(e.target.value, 6) }))}
                  style={inputStyle}
                  placeholder="6 digits"
                />
              </label>
              <label className="mb-3 d-block">
                <span style={fieldLabelStyle}>Label (optional)</span>
                <input
                  maxLength={100}
                  value={form.label}
                  onChange={(e) => setForm((p) => ({ ...p, label: e.target.value }))}
                  style={inputStyle}
                  placeholder="e.g. Play Store review"
                />
              </label>

              {error && <div className="mb-3" role="alert" style={errorStyle}>{error}</div>}

              <button
                type="submit"
                disabled={busy}
                className="w-100"
                style={{ background: '#181818', color: '#FFFFFF', border: 'none', borderRadius: 6, padding: '13px', fontSize: 14, fontWeight: 600, letterSpacing: '-0.03em', opacity: busy ? 0.6 : 1 }}
              >
                {busy ? 'Saving…' : 'Save'}
              </button>
            </form>
          </div>
        )}

        {error && editing === null && <div className="mb-3" role="alert" style={errorStyle}>{error}</div>}

        <div style={{ background: '#FFFFFF', border: '1px solid #E5E5E5', borderRadius: 5, overflow: 'hidden' }}>
          <div className="d-flex align-items-center" style={{ padding: '0 13px', height: 35, borderBottom: '1px solid #E5E5E5' }}>
            <div style={{ width: 150, ...labelStyle }}>Phone number</div>
            <div style={{ width: 110, ...labelStyle }}>OTP</div>
            <div style={{ width: 260, ...labelStyle }}>Label</div>
            <div style={{ width: 100, ...labelStyle }}>Status</div>
            <div style={{ width: 260, ...labelStyle }}>Actions</div>
          </div>

          {rows === null && (
            <div className="d-flex align-items-center justify-content-center" role="alert" style={{ height: 80, gap: 12, ...errorStyle }}>
              Couldn&apos;t load static OTPs.
              <button type="button" onClick={() => router.refresh()} style={{ ...smallButtonStyle, background: '#181818' }}>
                Try again
              </button>
            </div>
          )}

          {rows?.length === 0 && (
            <div className="d-flex align-items-center justify-content-center" style={{ height: 80, ...labelStyle }}>
              No static OTPs. Every number gets a real SMS code.
            </div>
          )}

          {rows?.map((row, i) => (
            <div
              key={row.id}
              className="d-flex align-items-center"
              style={{ padding: '0 13px', height: 44, borderBottom: i === rows.length - 1 ? 'none' : '1px solid #E5E5E5' }}
            >
              <div style={{ width: 150, ...cellStyle }}>{row.phoneNo}</div>
              <div style={{ width: 110, ...cellStyle }}>{row.otp}</div>
              <div className="text-truncate" title={row.label ?? undefined} style={{ width: 260, paddingRight: 12, ...cellStyle, fontWeight: 400, color: '#454545' }}>
                {row.label ?? '—'}
              </div>
              <div style={{ width: 100, ...cellStyle, color: row.isActive ? '#1E8E3E' : '#7A7A7A' }}>{row.isActive ? 'On' : 'Off'}</div>
              <div className="d-flex" style={{ width: 260, gap: 8, opacity: busy ? 0.6 : 1 }}>
                <button type="button" disabled={busy} onClick={() => openForm(row)} style={{ ...smallButtonStyle, background: '#181818' }}>
                  Edit
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void run(() => updateStaticOtpAction(row.id, { isActive: !row.isActive }))}
                  style={{ ...smallButtonStyle, background: '#7A7A7A' }}
                >
                  {row.isActive ? 'Turn off' : 'Turn on'}
                </button>
                <button type="button" disabled={busy} onClick={() => handleDelete(row)} style={{ ...smallButtonStyle, background: '#FF5E5E' }}>
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
