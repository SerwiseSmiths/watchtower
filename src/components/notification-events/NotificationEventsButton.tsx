'use client';

import { useState, type CSSProperties } from 'react';
import type { NotificationEventsScope } from '@/app/notifications/actions';
import NotificationEventsModal from './NotificationEventsModal';

/** "Notification events" button + modal, for a ticket ({ complaintId }) or a
 *  user ({ userId }). `variant` matches the surrounding page's button style. */
export default function NotificationEventsButton({
  scope,
  title,
  variant = 'outline',
  style,
}: {
  scope: NotificationEventsScope;
  title: string;
  variant?: 'outline' | 'block';
  style?: CSSProperties;
}) {
  const [open, setOpen] = useState(false);

  const base: CSSProperties =
    variant === 'block'
      ? { width: '100%', background: '#FFFFFF', color: '#181818', border: '1px solid #E5E5E5', borderRadius: 5, padding: '8px', fontSize: 10, fontWeight: 600, letterSpacing: '-0.03em' }
      : { background: '#E5E5E5', color: '#181818', border: 'none', borderRadius: 5, padding: '6px 14px', fontSize: 10, fontWeight: 600 };

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} style={{ ...base, ...style }}>
        Notification events
      </button>
      {open && <NotificationEventsModal onClose={() => setOpen(false)} scope={scope} title={title} />}
    </>
  );
}
