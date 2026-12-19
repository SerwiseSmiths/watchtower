'use client';

import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { useRouter } from 'next/navigation';
import type { NexusCustomerDetail } from '@/lib/nexus/customers';
import { updateCustomerAction } from './actions';
import { PencilIcon } from './icons';

type Field = 'firstName' | 'lastName' | 'phoneNo' | 'email';

const FIELDS: { key: Field; label: string; type: string }[] = [
  { key: 'firstName', label: 'First Name', type: 'text' },
  { key: 'lastName', label: 'Last Name', type: 'text' },
  { key: 'phoneNo', label: 'Phone No.', type: 'tel' },
  { key: 'email', label: 'Mail ID (Optional)', type: 'email' },
];

const labelStyle: CSSProperties = {
  display: 'block',
  fontSize: 12,
  fontWeight: 600,
  lineHeight: '16px',
  letterSpacing: '-0.03em',
  color: '#454545',
  paddingLeft: 5,
  marginBottom: 3,
};

const buttonStyle: CSSProperties = {
  border: 'none',
  borderRadius: 5,
  padding: '8px 18px',
  fontSize: 12,
  fontWeight: 600,
  letterSpacing: '-0.03em',
};

/** 9824157811 → (91) 98241 57811 */
const formatPhone = (phone: string) => (/^\d{10}$/.test(phone) ? `(91) ${phone.slice(0, 5)} ${phone.slice(5)}` : phone);

/** Every field is read-only until its pencil is clicked. Save / Cancel appear while something is being edited. */
export default function BasicDetailsForm({ customer }: { customer: NexusCustomerDetail }) {
  const router = useRouter();
  // Only the fields being edited are in here
  const [draft, setDraft] = useState<Partial<Record<Field, string>>>({});
  const [focusField, setFocusField] = useState<Field | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputs = useRef<Partial<Record<Field, HTMLInputElement | null>>>({});

  useEffect(() => {
    if (focusField) inputs.current[focusField]?.focus();
  }, [focusField]);

  const editing = Object.keys(draft).length > 0;

  function startEditing(key: Field) {
    setDraft((d) => ({ ...d, [key]: d[key] ?? customer[key] ?? '' }));
    setFocusField(key);
  }

  function stopEditing() {
    setDraft({});
    setFocusField(null);
    setError(null);
  }

  async function save() {
    const changes: Partial<Record<Field, string>> = {};
    for (const { key } of FIELDS) {
      const value = draft[key]?.trim();
      if (value !== undefined && value !== (customer[key] ?? '')) changes[key] = value;
    }
    if (Object.keys(changes).length === 0) return stopEditing();
    if (changes.firstName === '') return setError('First name is required');
    if (changes.phoneNo !== undefined && !/^\d{10}$/.test(changes.phoneNo)) return setError('Phone number must be 10 digits');
    if (changes.email && !/^\S+@\S+\.\S+$/.test(changes.email)) return setError('Enter a valid mail ID');

    setSaving(true);
    setError(null);
    try {
      await updateCustomerAction(customer.id, changes);
      router.refresh();
      stopEditing();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save');
    } finally {
      setSaving(false);
    }
  }

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        if (editing && !saving) save();
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape' && !saving) stopEditing();
      }}
    >
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 15 }}>
        {FIELDS.map(({ key, label, type }) => {
          const active = draft[key] !== undefined;
          const saved = customer[key] ?? '';
          return (
            <div key={key}>
              <label htmlFor={`customer-${key}`} style={labelStyle}>
                {label}
              </label>
              <div
                className="d-flex align-items-center"
                style={{
                  height: 40,
                  background: '#FFFFFF',
                  border: `1px solid ${active ? '#181818' : '#E5E5E5'}`,
                  borderRadius: 5.5,
                  paddingLeft: 11,
                }}
              >
                <input
                  ref={(el) => {
                    inputs.current[key] = el;
                  }}
                  id={`customer-${key}`}
                  type={type}
                  readOnly={!active}
                  disabled={saving}
                  value={active ? draft[key] : key === 'phoneNo' ? formatPhone(saved) : saved}
                  onChange={(e) => setDraft((d) => ({ ...d, [key]: e.target.value }))}
                  style={{
                    flex: 1,
                    minWidth: 0,
                    border: 'none',
                    outline: 'none',
                    background: 'transparent',
                    padding: 0,
                    fontSize: 14,
                    fontWeight: 600,
                    letterSpacing: '-0.03em',
                    color: '#000',
                    cursor: active ? 'text' : 'default',
                  }}
                />
                <button
                  type="button"
                  onClick={() => startEditing(key)}
                  disabled={saving}
                  aria-label={`Edit ${label}`}
                  title={`Edit ${label}`}
                  className="d-flex align-items-center justify-content-center"
                  style={{
                    width: 36,
                    height: 38,
                    background: 'none',
                    border: 'none',
                    padding: 0,
                    visibility: active ? 'hidden' : 'visible',
                  }}
                >
                  <PencilIcon />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {error && (
        <div role="alert" style={{ color: '#E53935', fontSize: 12, fontWeight: 600, marginTop: 10 }}>
          {error}
        </div>
      )}

      {editing && (
        <div className="d-flex justify-content-end" style={{ gap: 8, marginTop: 12 }}>
          <button type="button" onClick={stopEditing} disabled={saving} style={{ ...buttonStyle, background: '#FFFFFF', color: '#181818' }}>
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            style={{ ...buttonStyle, background: '#181818', color: '#FFFFFF', opacity: saving ? 0.6 : 1 }}
          >
            {saving ? 'Saving…' : 'Save'}
          </button>
        </div>
      )}
    </form>
  );
}
