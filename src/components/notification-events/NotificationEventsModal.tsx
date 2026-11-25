'use client';

import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import NextLink from 'next/link';
import { loadNotificationEvents, type NotificationEventsScope, type ScopedNotificationEvents } from '@/app/notifications/actions';
import type { NexusTrackedNotification } from '@/lib/nexus/notificationEvents';
import NotificationTimeline from './NotificationTimeline';
import { FunnelSteps, OutcomeBadge } from './FunnelSteps';
import { EVENT_COLORS, EVENT_LABELS, SOURCE_LABELS, describeMeta, formatDateTime, isJobOffer, personName } from './funnel';

/** Every push sent for one ticket (or to one user), each expandable into its
 *  delivered → shown → opened → accepted/rejected timeline. */
// Mounted only while open (see NotificationEventsButton), so it loads on mount.
export default function NotificationEventsModal({
  onClose,
  scope,
  title,
}: {
  onClose: () => void;
  scope: NotificationEventsScope;
  title: string;
}) {
  const [data, setData] = useState<ScopedNotificationEvents | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [expanded, setExpanded] = useState<string | null>(null);

  const { complaintId, userId } = scope;

  const applyResult = useCallback((result: Awaited<ReturnType<typeof loadNotificationEvents>>, p: number) => {
    setLoading(false);
    if (result.ok) {
      setData(result.data);
      setPage(p);
      setError(null);
      // Open the newest job offer by default — it's what you usually came to check.
      const firstOffer = result.data.funnel.notifications.find(isJobOffer) ?? result.data.funnel.notifications[0];
      setExpanded(firstOffer?.id ?? null);
    } else {
      setError(result.error);
    }
  }, []);

  // Refresh / paging (event handlers).
  const load = async (p: number) => {
    setLoading(true);
    applyResult(await loadNotificationEvents({ complaintId, userId }, p), p);
  };

  useEffect(() => {
    let cancelled = false;
    loadNotificationEvents({ complaintId, userId }, 1).then((result) => {
      if (!cancelled) applyResult(result, 1);
    });
    return () => {
      cancelled = true;
    };
  }, [complaintId, userId, applyResult]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  // Portaled: the ticket panel / provider drawer this opens from use CSS
  // transforms, which would otherwise trap a position:fixed overlay inside them.
  if (typeof document === 'undefined') return null;

  const fullViewHref = `/notifications?${new URLSearchParams(complaintId ? { complaintId } : { userId: userId ?? '' }).toString()}`;
  const notifications = data?.funnel.notifications ?? [];
  const total = data?.funnel.total ?? 0;
  const pageCount = data ? Math.max(1, Math.ceil(total / data.funnel.limit)) : 1;

  return createPortal(
    <div onClick={onClose} style={{ position: 'fixed', inset: 0, zIndex: 70, background: 'rgba(0,0,0,0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <div
        onClick={(e) => e.stopPropagation()}
        style={{ width: 720, maxWidth: '100%', maxHeight: '85vh', display: 'flex', flexDirection: 'column', background: '#FFFFFF', borderRadius: 10 }}
      >
        <div className="d-flex justify-content-between align-items-start" style={{ padding: '18px 22px', borderBottom: '1px solid #F2F2F2' }}>
          <div>
            <div style={{ fontSize: 18, fontWeight: 700, letterSpacing: '-0.03em', color: '#181818' }}>Notification events</div>
            <div style={{ fontSize: 11, color: '#7A7A7A' }}>{title}</div>
          </div>
          <div className="d-flex align-items-center" style={{ gap: 12 }}>
            <NextLink href={fullViewHref} style={{ fontSize: 11, fontWeight: 600, color: '#0D67CE', textDecoration: 'none' }}>
              Open full view ↗
            </NextLink>
            <button type="button" onClick={() => void load(page)} disabled={loading} style={smallBtn}>
              {loading ? 'Loading…' : 'Refresh'}
            </button>
            <button type="button" onClick={onClose} aria-label="Close" style={{ background: 'none', border: 'none', fontSize: 20, color: '#B7B7B7', lineHeight: 1 }}>
              ×
            </button>
          </div>
        </div>

        {data && <StatsStrip stats={data.funnel.stats} total={total} />}

        <div className="tw-thin-scroll" style={{ overflowY: 'auto', padding: '10px 22px 18px' }}>
          {error && <div style={{ color: '#E53935', fontSize: 12, fontWeight: 600, padding: '10px 0' }}>{error}</div>}
          {!data && loading && <div style={{ fontSize: 12, color: '#B7B7B7', padding: '20px 0' }}>Loading…</div>}
          {data && notifications.length === 0 && data.unlinked.length === 0 && (
            <div style={{ fontSize: 12, color: '#B7B7B7', padding: '20px 0' }}>No notifications sent yet.</div>
          )}

          {notifications.map((n) => (
            <NotificationRow
              key={n.id}
              n={n}
              showRecipient={!userId}
              showTicket={!complaintId}
              expanded={expanded === n.id}
              onToggle={() => setExpanded(expanded === n.id ? null : n.id)}
            />
          ))}

          {pageCount > 1 && (
            <div className="d-flex justify-content-end align-items-center" style={{ gap: 8, marginTop: 10 }}>
              <button type="button" disabled={page <= 1 || loading} onClick={() => void load(page - 1)} style={smallBtn}>Prev</button>
              <span style={{ fontSize: 11, color: '#7A7A7A' }}>Page {page} of {pageCount}</span>
              <button type="button" disabled={page >= pageCount || loading} onClick={() => void load(page + 1)} style={smallBtn}>Next</button>
            </div>
          )}

          {data && data.unlinked.length > 0 && (
            <div style={{ marginTop: 18 }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: '#181818' }}>Events not tied to a specific push</div>
              <div style={{ fontSize: 11, color: '#7A7A7A', marginBottom: 8 }}>
                Deliveries over the realtime socket or out-of-hours jobs shown on app open — no push was matched.
              </div>
              {data.unlinked.map((e) => (
                <div key={e.id} className="d-flex align-items-center" style={{ gap: 10, padding: '6px 0', borderBottom: '1px solid #F2F2F2' }}>
                  <span style={{ ...badge, background: EVENT_COLORS[e.event].bg, color: EVENT_COLORS[e.event].color }}>{EVENT_LABELS[e.event]}</span>
                  <span style={{ fontSize: 11, color: '#454545', flex: 1 }}>
                    {[SOURCE_LABELS[e.source], ...describeMeta(e)].join(' · ')}
                    {!userId && ` · ${personName(e.user)}`}
                  </span>
                  <span style={{ fontSize: 11, color: '#7A7A7A', whiteSpace: 'nowrap' }}>{formatDateTime(e.occurredAt)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}

function NotificationRow({
  n,
  showRecipient,
  showTicket,
  expanded,
  onToggle,
}: {
  n: NexusTrackedNotification;
  showRecipient: boolean;
  showTicket: boolean;
  expanded: boolean;
  onToggle: () => void;
}) {
  return (
    <div style={{ border: '1px solid #E5E5E5', borderRadius: 8, marginTop: 8 }}>
      <button
        type="button"
        onClick={onToggle}
        className="d-flex align-items-center w-100 text-start"
        style={{ gap: 10, background: 'none', border: 'none', padding: '10px 12px' }}
      >
        <span style={{ fontSize: 10, color: '#B7B7B7', width: 10 }}>{expanded ? '▾' : '▸'}</span>
        <div className="flex-grow-1" style={{ minWidth: 0 }}>
          <div className="d-flex align-items-center" style={{ gap: 6 }}>
            <span style={{ fontSize: 12, fontWeight: 700, color: '#181818', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{n.title}</span>
            {isJobOffer(n) && <span style={{ ...badge, background: '#181818', color: '#FFF' }}>Job offer</span>}
          </div>
          <div style={{ fontSize: 11, color: '#7A7A7A' }}>
            {formatDateTime(n.createdAt)}
            {showRecipient && ` · to ${personName(n.user)} (${n.user.role.toLowerCase()})`}
            {showTicket && n.complaint && ` · ${n.complaint.title}`}
          </div>
        </div>
        <FunnelSteps notification={n} />
        <OutcomeBadge notification={n} />
      </button>
      {expanded && (
        <div style={{ padding: '4px 14px 14px 34px' }}>
          <div style={{ fontSize: 11, color: '#454545', marginBottom: 10 }}>{n.body}</div>
          <NotificationTimeline notification={n} />
        </div>
      )}
    </div>
  );
}

function StatsStrip({ stats, total }: { stats: ScopedNotificationEvents['funnel']['stats']; total: number }) {
  const items: [string, number][] = [
    ['Sent', total],
    ['Delivered', stats.delivered],
    ['Opened', stats.opened],
    ['Accepted', stats.accepted],
    ['Rejected', stats.rejected],
    ['Timed out', stats.timedOut],
    ['No report', stats.noReport],
  ];
  return (
    <div className="d-flex flex-wrap" style={{ gap: 6, padding: '10px 22px 0' }}>
      {items.map(([label, value]) => (
        <span key={label} style={{ background: '#F7F7F7', borderRadius: 6, padding: '5px 10px', fontSize: 11, color: '#454545' }}>
          {label} <strong style={{ color: '#181818' }}>{value}</strong>
        </span>
      ))}
    </div>
  );
}

const smallBtn = { background: '#F2F2F2', border: 'none', borderRadius: 5, padding: '5px 12px', fontSize: 11, fontWeight: 600, color: '#181818' } as const;
const badge = { borderRadius: 4, padding: '2px 7px', fontSize: 10, fontWeight: 700, whiteSpace: 'nowrap' } as const;
