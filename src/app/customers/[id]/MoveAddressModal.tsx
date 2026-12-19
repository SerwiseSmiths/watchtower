'use client';

import { useEffect, useState, type CSSProperties } from 'react';
import type { NexusCustomerAddress } from '@/lib/nexus/customers';
import type { NexusDeviceSummary } from '@/lib/nexus/devices';
import { devicesAtAddressAction, moveAddressAction } from './actions';

const labelStyle: CSSProperties = { fontSize: 12, fontWeight: 600, letterSpacing: '-0.03em', color: '#181818', marginBottom: 6 };
const mutedStyle: CSSProperties = { fontSize: 11, fontWeight: 500, letterSpacing: '-0.03em', color: '#8A8A8A' };

const addressLabel = (a: NexusCustomerAddress) =>
  [a.title, a.houseNo, a.societyName].map((s) => s?.trim()).filter(Boolean).join(', ');

/** "air_conditioner" + { company: "Daikin" } → "Air Conditioner · Daikin" */
export const deviceLabel = (d: NexusDeviceSummary) => {
  const name = d.deviceKey.split('_').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
  const company = typeof d.metadata?.company === 'string' ? d.metadata.company : '';
  return company ? `${name} · ${company}` : name;
};

/**
 * Move house: the customer's devices go from `from` to one of their other active
 * addresses, and `from` is archived as "Moved" (unless unticked). Past tickets stay
 * on the old address. Nexus enforces the rules (no open ticket there or on a
 * selected device); its message is shown as-is.
 */
export default function MoveAddressModal({
  customerId,
  from,
  targets,
  onClose,
  onMoved,
}: {
  customerId: string;
  from: NexusCustomerAddress;
  /** The customer's other active addresses. */
  targets: NexusCustomerAddress[];
  onClose: () => void;
  onMoved: () => void;
}) {
  const [toAddressId, setToAddressId] = useState(targets[0]?.id ?? '');
  const [devices, setDevices] = useState<NexusDeviceSummary[] | null>(null);
  // Devices with no address yet: offered, unticked, so they can be placed at the new home too.
  const [unassigned, setUnassigned] = useState<NexusDeviceSummary[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  // An already-archived address can't be archived again; only its devices move.
  const [archiveOld, setArchiveOld] = useState(!from.isDeleted);
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    devicesAtAddressAction(customerId, from.id).then((res) => {
      if (cancelled) return;
      if (!res.ok) {
        setError(res.error);
        setDevices([]);
        return;
      }
      setDevices(res.data.here);
      setUnassigned(res.data.unassigned);
      setSelected(new Set(res.data.here.map((d) => d.id)));
    });
    return () => {
      cancelled = true;
    };
  }, [customerId, from.id]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !saving && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose, saving]);

  function toggle(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  const nothingToDo = selected.size === 0 && !archiveOld;
  const canSubmit = !!toAddressId && devices !== null && !nothingToDo && !saving;

  async function submit() {
    if (!canSubmit || !devices) return;
    setSaving(true);
    setError(null);
    const res = await moveAddressAction(customerId, from.id, {
      toAddressId,
      deviceIds: [...selected],
      archiveOld,
      ...(note.trim() && { note: note.trim() }),
    });
    setSaving(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    onMoved();
  }

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 60, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(0,0,0,0.45)' }}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Move house"
        style={{ width: 480, maxHeight: '96vh', overflowY: 'auto', background: '#FFFFFF', border: '2px solid #E5E5E5', borderRadius: 10, padding: 20 }}
      >
        <div className="d-flex justify-content-between align-items-center" style={{ marginBottom: 6 }}>
          <span style={{ fontSize: 22, fontWeight: 700, letterSpacing: '-0.03em', color: '#181818', lineHeight: 1.2 }}>Move house</span>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label="Close"
            className="d-flex align-items-center justify-content-center"
            style={{ width: 32, height: 32, background: '#F2F2F2', border: 'none', borderRadius: '50%', flexShrink: 0 }}
          >
            <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
              <path d="M1 1l10 10M11 1L1 11" stroke="#181818" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </button>
        </div>
        <div style={{ ...mutedStyle, marginBottom: 18 }}>
          From <strong style={{ color: '#181818' }}>{addressLabel(from)}</strong>. Past tickets stay on this address.
        </div>

        {targets.length === 0 ? (
          <div style={{ ...mutedStyle, marginBottom: 18 }}>
            This customer has no other active address. Add the new address first, then move.
          </div>
        ) : (
          <>
            <label htmlFor="move-to" style={{ ...labelStyle, display: 'block' }}>Move to</label>
            <select
              id="move-to"
              value={toAddressId}
              onChange={(e) => setToAddressId(e.target.value)}
              className="form-select form-select-sm"
              style={{ marginBottom: 18, fontSize: 12 }}
            >
              {targets.map((a) => (
                <option key={a.id} value={a.id}>{addressLabel(a)}</option>
              ))}
            </select>

            <div style={labelStyle}>Devices to move</div>
            <div style={{ marginBottom: 18 }}>
              {devices === null && <div style={mutedStyle}>Loading devices…</div>}
              {devices?.length === 0 && <div style={mutedStyle}>No devices at this address.</div>}
              {devices?.map((d) => (
                <label key={d.id} className="d-flex align-items-center" style={{ gap: 8, fontSize: 12, padding: '4px 0', cursor: 'pointer' }}>
                  <input type="checkbox" checked={selected.has(d.id)} onChange={() => toggle(d.id)} />
                  {deviceLabel(d)}
                </label>
              ))}
              {unassigned.length > 0 && (
                <>
                  <div style={{ ...mutedStyle, marginTop: 10, marginBottom: 2 }}>Devices with no address — tick to place them at the new address</div>
                  {unassigned.map((d) => (
                    <label key={d.id} className="d-flex align-items-center" style={{ gap: 8, fontSize: 12, padding: '4px 0', cursor: 'pointer' }}>
                      <input type="checkbox" checked={selected.has(d.id)} onChange={() => toggle(d.id)} />
                      {deviceLabel(d)}
                    </label>
                  ))}
                </>
              )}
            </div>

            {!from.isDeleted && (
              <label className="d-flex align-items-start" style={{ gap: 8, fontSize: 12, marginBottom: 18, cursor: 'pointer' }}>
                <input type="checkbox" checked={archiveOld} onChange={(e) => setArchiveOld(e.target.checked)} style={{ marginTop: 2 }} />
                <span>
                  Archive the old address
                  <span style={{ ...mutedStyle, display: 'block' }}>Untick if the customer still uses it, e.g. a second home.</span>
                </span>
              </label>
            )}

            <label htmlFor="move-note" style={{ ...labelStyle, display: 'block' }}>
              Note <span style={mutedStyle}>(optional)</span>
            </label>
            <textarea
              id="move-note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={500}
              rows={2}
              className="form-control form-control-sm"
              style={{ fontSize: 12, marginBottom: 18 }}
            />
          </>
        )}

        {nothingToDo && targets.length > 0 && devices !== null && (
          <div style={{ ...mutedStyle, marginBottom: 12 }}>Select at least one device, or archive the old address.</div>
        )}
        {error && (
          <div role="alert" style={{ fontSize: 12, color: '#E53935', marginBottom: 12 }}>{error}</div>
        )}

        <div className="d-flex justify-content-end" style={{ gap: 8 }}>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            style={{ background: '#F2F2F2', color: '#181818', border: 'none', borderRadius: 5, padding: '8px 14px', fontSize: 12, fontWeight: 600 }}
          >
            Cancel
          </button>
          {targets.length > 0 && (
            <button
              type="button"
              onClick={submit}
              disabled={!canSubmit}
              style={{
                background: '#181818',
                color: '#FFF',
                border: 'none',
                borderRadius: 5,
                padding: '8px 14px',
                fontSize: 12,
                fontWeight: 600,
                opacity: canSubmit ? 1 : 0.5,
              }}
            >
              {saving ? 'Moving…' : 'Move'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
