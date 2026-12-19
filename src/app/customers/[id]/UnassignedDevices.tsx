'use client';

import { useState, type CSSProperties } from 'react';
import { useRouter } from 'next/navigation';
import type { NexusCustomerAddress } from '@/lib/nexus/customers';
import type { NexusDeviceSummary } from '@/lib/nexus/devices';
import { setDeviceAddressAction } from './actions';
import { deviceLabel } from './MoveAddressModal';

const mutedStyle: CSSProperties = { fontSize: 12, fontWeight: 600, letterSpacing: '-0.03em', color: '#8A8A8A' };

const addressLabel = (a: NexusCustomerAddress) =>
  [a.title, a.houseNo, a.societyName].map((s) => s?.trim()).filter(Boolean).join(', ');

/** Devices saved without an address, each with a picker to place it at one of the
 *  customer's active addresses. Hidden when there are none. */
export default function UnassignedDevices({
  customerId,
  devices,
  addresses,
}: {
  customerId: string;
  devices: NexusDeviceSummary[];
  /** The customer's active addresses. */
  addresses: NexusCustomerAddress[];
}) {
  const router = useRouter();
  const [choice, setChoice] = useState<Record<string, string>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (devices.length === 0) return null;

  async function place(deviceId: string) {
    const addressId = choice[deviceId] ?? addresses[0]?.id;
    if (!addressId) return;
    setSavingId(deviceId);
    setError(null);
    const res = await setDeviceAddressAction(customerId, deviceId, addressId);
    setSavingId(null);
    if (!res.ok) setError(res.error);
    else router.refresh();
  }

  return (
    <div style={{ marginTop: 24 }}>
      <div style={{ fontSize: 15, fontWeight: 700, letterSpacing: '-0.03em', color: '#000', marginBottom: 4 }}>
        Devices without an address
      </div>
      <div style={{ ...mutedStyle, marginBottom: 10 }}>
        {addresses.length === 0 ? 'Add an address first to place these devices.' : 'Choose where each device is installed.'}
      </div>
      {error && <div role="alert" style={{ fontSize: 12, fontWeight: 600, color: '#E53935', marginBottom: 8 }}>{error}</div>}
      <div className="d-flex flex-column" style={{ gap: 8 }}>
        {devices.map((d) => (
          <div key={d.id} className="d-flex align-items-center" style={{ gap: 10, fontSize: 12 }}>
            <span style={{ flex: 1, fontWeight: 600 }}>{deviceLabel(d)}</span>
            {addresses.length > 0 && (
              <>
                <select
                  value={choice[d.id] ?? addresses[0].id}
                  onChange={(e) => setChoice((c) => ({ ...c, [d.id]: e.target.value }))}
                  aria-label={`Address for ${deviceLabel(d)}`}
                  className="form-select form-select-sm"
                  style={{ width: 240, fontSize: 12 }}
                >
                  {addresses.map((a) => (
                    <option key={a.id} value={a.id}>{addressLabel(a)}</option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={savingId === d.id}
                  onClick={() => place(d.id)}
                  style={{ background: '#181818', color: '#FFF', border: 'none', borderRadius: 5, padding: '6px 12px', fontSize: 10, fontWeight: 600 }}
                >
                  {savingId === d.id ? 'Saving…' : 'Place'}
                </button>
              </>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
