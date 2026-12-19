'use client';

import { useEffect, useRef, useState } from 'react';
import type { NexusCustomerAddress } from '@/lib/nexus/customers';
import { AddressIcon } from './icons';
import styles from './addressRow.module.css';

function addressLines(address: NexusCustomerAddress): { short: string; full: string } {
  // Older addresses repeat the house number as the society name
  const short = [...new Set([address.houseNo, address.societyName].map((s) => s.trim()).filter(Boolean))].join(', ');
  // Map-picked addresses (serwise + watchtower) store the full resolved address
  // in addressLineOne, already including city/state/pincode.
  if (address.addressLineOne && address.city && address.addressLineOne.includes(address.city)) {
    return { short, full: address.addressLineOne };
  }
  const full = [address.addressLineOne, address.addressLineTwo, address.area, address.city, address.state, address.pinCode]
    .filter(Boolean)
    .join(', ');
  return { short, full };
}

/** One saved address with its ⋮ menu. */
export default function AddressRow({
  address,
  actions,
  badge,
}: {
  address: NexusCustomerAddress;
  actions: { label: string; onSelect: () => void }[];
  /** Small label beside the title, e.g. why an archived address was archived. */
  badge?: string;
}) {
  const { short, full } = addressLines(address);
  const title = address.title || 'Address';
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div className="d-flex align-items-center justify-content-between" style={{ gap: 15 }}>
      <div className="d-flex align-items-start" style={{ gap: 15, minWidth: 0 }}>
        <AddressIcon title={address.title} />
        <div style={{ maxWidth: 466, letterSpacing: '-0.03em' }}>
          <div className="d-flex align-items-center" style={{ gap: 8 }}>
            <div style={{ fontSize: 15, fontWeight: 700, lineHeight: '20px', color: '#000' }}>{title}</div>
            {badge && (
              <span style={{ fontSize: 9, fontWeight: 600, color: '#454545', background: '#D2D2D2', borderRadius: 3, padding: '2px 6px' }}>
                {badge}
              </span>
            )}
          </div>
          <div style={{ fontSize: 12, fontWeight: 600, lineHeight: '16px', color: '#000' }}>{short}</div>
          <div style={{ fontSize: 10.5, fontWeight: 500, lineHeight: '12px', color: '#8A8A8A', marginTop: 2 }}>{full}</div>
        </div>
      </div>

      <div ref={menuRef} style={{ position: 'relative', flexShrink: 0 }}>
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-label={`Options for ${title}`}
          aria-haspopup="menu"
          aria-expanded={open}
          className="d-flex align-items-center justify-content-center"
          style={{ width: 32, height: 32, background: 'none', border: 'none', padding: 0 }}
        >
          <svg width="3" height="13" viewBox="0 0 3 13" fill={open ? '#181818' : '#8A8A8A'} aria-hidden="true">
            <circle cx="1.5" cy="1.5" r="1.5" />
            <circle cx="1.5" cy="6.5" r="1.5" />
            <circle cx="1.5" cy="11.5" r="1.5" />
          </svg>
        </button>
        {open && (
          <div role="menu" className={styles.menu}>
            {actions.map((a) => (
              <button
                key={a.label}
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  a.onSelect();
                }}
                className={styles.item}
              >
                {a.label}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
