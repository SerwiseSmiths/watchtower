'use client';

import { useState, type CSSProperties, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import NextLink from 'next/link';
import { dmSans } from '../tickets/fonts';
import RootSidebar from '@/components/RootSidebar';
import NotificationTimeline from '@/components/notification-events/NotificationTimeline';
import { FunnelSteps, OutcomeBadge } from '@/components/notification-events/FunnelSteps';
import {
  EVENT_COLORS,
  EVENT_HELP,
  EVENT_LABELS,
  EVENT_ORDER,
  OUTCOME_LABELS,
  SOURCE_LABELS,
  describeMeta,
  formatDateTime,
  isJobOffer,
  personName,
} from '@/components/notification-events/funnel';
import type {
  NexusLoggedEvent,
  NexusTrackedNotification,
  NotificationEventLogPage,
  NotificationFunnelPage,
  NotificationOutcome,
} from '@/lib/nexus/notificationEvents';

export interface NotificationFilters {
  view?: string;
  search?: string;
  userId?: string;
  complaintId?: string;
  role?: string;
  type?: string;
  status?: string;
  outcome?: string;
  trackedOnly?: string;
  event?: string;
  source?: string;
  unlinkedOnly?: string;
  from?: string;
  to?: string;
  page?: string;
}

const labelStyle: CSSProperties = { fontSize: 10, fontWeight: 600, letterSpacing: '-0.03em', color: '#B7B7B7' };
const cellStyle: CSSProperties = { fontSize: 12, fontWeight: 600, letterSpacing: '-0.03em', color: '#000000' };
const inputStyle: CSSProperties = {
  background: '#EFEFEF',
  border: '1px solid #E5E5E5',
  borderRadius: 6,
  padding: '8px 10px',
  fontSize: 12,
  fontWeight: 600,
  color: '#000000',
  outline: 'none',
};
const linkBtn: CSSProperties = { background: 'none', border: 'none', padding: 0, textAlign: 'left', cursor: 'pointer' };

const OUTCOMES: NotificationOutcome[] = ['failed', 'no_report', 'delivered_not_opened', 'opened_no_action', 'accepted', 'rejected', 'dismissed', 'timed_out'];

function buildHref(filters: NotificationFilters): string {
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(filters)) if (v) params.set(k, v);
  const qs = params.toString();
  return qs ? `/notifications?${qs}` : '/notifications';
}

export default function NotificationsView({
  view,
  filters,
  page,
  funnel,
  eventLog,
  error,
}: {
  view: 'notifications' | 'events';
  filters: NotificationFilters;
  page: number;
  funnel: NotificationFunnelPage | null;
  eventLog: NotificationEventLogPage | null;
  error: string | null;
}) {
  const router = useRouter();
  const [draft, setDraft] = useState<NotificationFilters>(filters);
  const [viewing, setViewing] = useState<NexusTrackedNotification | null>(null);

  // Applying filters always restarts at page 1; scope (userId / complaintId) and view carry over.
  const go = (next: NotificationFilters) => router.push(buildHref({ ...next, page: undefined }));
  const apply = (next: NotificationFilters) => go({ ...next, view: filters.view });
  const set = (patch: NotificationFilters) => setDraft((p) => ({ ...p, ...patch }));
  const scopeTo = (patch: NotificationFilters) => go({ view: filters.view, ...patch });
  const goToPage = (p: number) => router.push(buildHref({ ...filters, page: String(p) }));
  const switchView = (v: 'notifications' | 'events') =>
    router.push(buildHref({ view: v === 'events' ? 'events' : undefined, userId: filters.userId, complaintId: filters.complaintId }));

  const total = view === 'notifications' ? funnel?.total ?? 0 : eventLog?.total ?? 0;
  const pageSize = view === 'notifications' ? funnel?.limit ?? 25 : eventLog?.limit ?? 50;
  const pageCount = Math.max(1, Math.ceil(total / pageSize));

  // Name the scoped user / ticket from whatever rows are loaded.
  const scopedUser =
    filters.userId &&
    (funnel?.notifications.find((n) => n.userId === filters.userId)?.user ?? eventLog?.events.find((e) => e.userId === filters.userId)?.user);
  const scopedTicket =
    filters.complaintId &&
    (funnel?.notifications.find((n) => n.complaintId === filters.complaintId)?.complaint ??
      eventLog?.events.find((e) => e.complaintId === filters.complaintId)?.complaint);

  return (
    <div className={dmSans.className} style={{ minHeight: '100vh', minWidth: 'fit-content', background: '#F2F2F2', display: 'flex' }}>
      <RootSidebar />
      <main className="flex-grow-1" style={{ padding: '44px 40px' }}>
        <h1 className="mb-1" style={{ fontSize: 28, fontWeight: 700, letterSpacing: '-0.03em', color: '#181818' }}>Notifications</h1>
        <div className="mb-3" style={{ fontSize: 12, color: '#7A7A7A', maxWidth: 720 }}>
          Every push nexus sent, and what the recipient&apos;s phone reported back: delivered, shown, opened, and for job offers whether the
          provider accepted, rejected or let it time out. &ldquo;No device report&rdquo; means the phone never reported back — it may be off,
          offline, running an older app build, or the push never arrived.
        </div>

        <div className="d-flex mb-3" style={{ background: '#D2D2D2', borderRadius: 5, padding: 2, gap: 2, width: 'fit-content' }}>
          <ViewTab label="Notifications" active={view === 'notifications'} onClick={() => switchView('notifications')} />
          <ViewTab label="Event log" active={view === 'events'} onClick={() => switchView('events')} />
        </div>

        {(filters.userId || filters.complaintId) && (
          <div className="d-flex flex-wrap mb-2" style={{ gap: 6 }}>
            {filters.userId && (
              <ScopeChip
                label={`Recipient: ${scopedUser ? `${personName(scopedUser)} (${scopedUser.role.toLowerCase()})` : filters.userId.slice(-10)}`}
                onClear={() => go({ ...filters, userId: undefined })}
              />
            )}
            {filters.complaintId && (
              <ScopeChip
                label={`Ticket: ${scopedTicket ? scopedTicket.title : ''} #${filters.complaintId.slice(-10)}`}
                onClear={() => go({ ...filters, complaintId: undefined })}
              />
            )}
          </div>
        )}

        <div className="d-flex flex-wrap align-items-end mb-3" style={{ gap: 10, background: '#FFFFFF', border: '1px solid #E5E5E5', borderRadius: 8, padding: 15 }}>
          <Field label="Search (name, phone, title, ticket id)">
            <input
              type="text"
              value={draft.search ?? ''}
              onChange={(e) => set({ search: e.target.value || undefined })}
              onKeyDown={(e) => e.key === 'Enter' && apply(draft)}
              style={{ ...inputStyle, width: 240 }}
              placeholder="Search…"
            />
          </Field>

          {view === 'notifications' ? (
            <>
              <Field label="Recipient">
                <select value={draft.role ?? ''} onChange={(e) => set({ role: e.target.value || undefined })} style={inputStyle}>
                  <option value="">All</option>
                  <option value="PROVIDER">Providers</option>
                  <option value="CUSTOMER">Customers</option>
                </select>
              </Field>
              <Field label="Type">
                <select value={draft.type ?? ''} onChange={(e) => set({ type: e.target.value || undefined })} style={inputStyle}>
                  <option value="">All</option>
                  {['COMPLAINT', 'SERVICE', 'PAYMENT', 'GENERAL', 'SECURITY'].map((t) => (
                    <option key={t} value={t}>{t[0] + t.slice(1).toLowerCase()}</option>
                  ))}
                </select>
              </Field>
              <Field label="Send status">
                <select value={draft.status ?? ''} onChange={(e) => set({ status: e.target.value || undefined })} style={inputStyle}>
                  <option value="">All</option>
                  <option value="SENT">Sent</option>
                  <option value="FAILED">Failed</option>
                  <option value="PENDING">Pending</option>
                </select>
              </Field>
              <Field label="Outcome">
                <select value={draft.outcome ?? ''} onChange={(e) => set({ outcome: e.target.value || undefined })} style={inputStyle}>
                  <option value="">All</option>
                  {OUTCOMES.map((o) => <option key={o} value={o}>{OUTCOME_LABELS[o]}</option>)}
                </select>
              </Field>
              <label className="d-flex align-items-center" style={{ gap: 6, fontSize: 12, fontWeight: 600, color: '#181818', paddingBottom: 8 }}>
                <input type="checkbox" checked={draft.trackedOnly === 'true'} onChange={(e) => set({ trackedOnly: e.target.checked ? 'true' : undefined })} />
                With device reports only
              </label>
            </>
          ) : (
            <>
              <Field label="Event">
                <select value={draft.event ?? ''} onChange={(e) => set({ event: e.target.value || undefined })} style={inputStyle}>
                  <option value="">All</option>
                  {EVENT_ORDER.map((e) => <option key={e} value={e}>{EVENT_LABELS[e]}</option>)}
                </select>
              </Field>
              <Field label="Reported by">
                <select value={draft.source ?? ''} onChange={(e) => set({ source: e.target.value || undefined })} style={inputStyle}>
                  <option value="">All</option>
                  {(Object.keys(SOURCE_LABELS) as (keyof typeof SOURCE_LABELS)[]).map((s) => <option key={s} value={s}>{SOURCE_LABELS[s]}</option>)}
                </select>
              </Field>
              <label className="d-flex align-items-center" style={{ gap: 6, fontSize: 12, fontWeight: 600, color: '#181818', paddingBottom: 8 }}>
                <input type="checkbox" checked={draft.unlinkedOnly === 'true'} onChange={(e) => set({ unlinkedOnly: e.target.checked ? 'true' : undefined })} />
                Not tied to a push only
              </label>
            </>
          )}

          <Field label="From">
            <input type="date" value={draft.from ?? ''} onChange={(e) => set({ from: e.target.value || undefined })} style={inputStyle} />
          </Field>
          <Field label="To">
            <input type="date" value={draft.to ?? ''} onChange={(e) => set({ to: e.target.value || undefined })} style={inputStyle} />
          </Field>
          <button type="button" onClick={() => apply(draft)} style={{ background: '#181818', color: '#FFF', border: 'none', borderRadius: 6, padding: '9px 18px', fontSize: 12, fontWeight: 600 }}>
            Apply
          </button>
          <button
            type="button"
            onClick={() => {
              const kept = { userId: filters.userId, complaintId: filters.complaintId };
              setDraft(kept);
              apply(kept);
            }}
            style={{ background: 'transparent', color: '#B7B7B7', border: '1px solid #E5E5E5', borderRadius: 6, padding: '9px 18px', fontSize: 12, fontWeight: 600 }}
          >
            Clear
          </button>
        </div>

        {error && (
          <div className="mb-3" style={{ background: '#FDECEC', color: '#E53935', borderRadius: 6, padding: '10px 14px', fontSize: 12, fontWeight: 600 }}>
            Couldn&apos;t load from nexus: {error}
          </div>
        )}

        {view === 'notifications' && funnel && (
          <StatCards
            funnel={funnel}
            activeOutcome={filters.outcome}
            onPick={(outcome) => {
              setDraft((p) => ({ ...p, outcome }));
              apply({ ...filters, outcome });
            }}
          />
        )}

        {view === 'notifications' ? (
          <NotificationTable
            rows={funnel?.notifications ?? []}
            onView={setViewing}
            onScopeUser={(userId) => scopeTo({ userId })}
            onScopeTicket={(complaintId) => scopeTo({ complaintId })}
          />
        ) : (
          <EventTable
            rows={eventLog?.events ?? []}
            onScopeUser={(userId) => scopeTo({ userId })}
            onScopeTicket={(complaintId) => scopeTo({ complaintId })}
          />
        )}

        <div className="d-flex align-items-center justify-content-between mt-3">
          <span style={labelStyle}>{total} total {view === 'notifications' ? 'notifications' : 'events'}</span>
          <div className="d-flex align-items-center" style={{ gap: 10 }}>
            <button type="button" disabled={page <= 1} onClick={() => goToPage(page - 1)} style={{ ...pagerBtn, opacity: page <= 1 ? 0.5 : 1 }}>
              Prev
            </button>
            <span style={labelStyle}>Page {page} of {pageCount}</span>
            <button type="button" disabled={page >= pageCount} onClick={() => goToPage(page + 1)} style={{ ...pagerBtn, opacity: page >= pageCount ? 0.5 : 1 }}>
              Next
            </button>
          </div>
        </div>
      </main>

      {viewing && <DetailModal n={viewing} onClose={() => setViewing(null)} />}
    </div>
  );
}

const pagerBtn: CSSProperties = { background: '#FFFFFF', border: '1px solid #E5E5E5', borderRadius: 5, padding: '6px 14px', fontSize: 12, fontWeight: 600 };

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <div style={labelStyle}>{label}</div>
      {children}
    </div>
  );
}

function ViewTab({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      style={{ background: active ? '#FFFFFF' : 'transparent', border: 'none', borderRadius: 4, padding: '7px 18px', fontSize: 12, fontWeight: 600, color: active ? '#181818' : '#454545' }}
    >
      {label}
    </button>
  );
}

function ScopeChip({ label, onClear }: { label: string; onClear: () => void }) {
  return (
    <span className="d-flex align-items-center" style={{ gap: 6, background: '#181818', color: '#FFF', borderRadius: 500, padding: '5px 8px 5px 12px', fontSize: 11, fontWeight: 600 }}>
      {label}
      <button type="button" onClick={onClear} aria-label="Remove filter" style={{ background: 'rgba(255,255,255,0.2)', border: 'none', borderRadius: '50%', width: 18, height: 18, color: '#FFF', fontSize: 11, lineHeight: 1 }}>
        ×
      </button>
    </span>
  );
}

function pct(n: number, of: number): string {
  return of > 0 ? `${Math.round((n / of) * 100)}%` : '—';
}

function StatCards({
  funnel,
  activeOutcome,
  onPick,
}: {
  funnel: NotificationFunnelPage;
  activeOutcome?: string;
  onPick: (outcome: string | undefined) => void;
}) {
  const s = funnel.stats;
  const cards: { label: string; value: number; sub: string; outcome?: NotificationOutcome; color: string }[] = [
    { label: 'Sent', value: s.sent, sub: 'accepted by Firebase', color: '#181818' },
    { label: 'Send failed', value: s.failed, sub: 'no token / refused', outcome: 'failed', color: '#E53935' },
    { label: 'Delivered', value: s.delivered, sub: `${pct(s.delivered, s.sent)} of sent`, color: '#0D67CE' },
    { label: 'Shown', value: s.displayed, sub: `${pct(s.displayed, s.sent)} of sent`, color: '#4F46E5' },
    { label: 'Opened', value: s.opened, sub: `${pct(s.opened, s.sent)} of sent`, outcome: 'opened_no_action', color: '#B76E00' },
    { label: 'Accepted', value: s.accepted, sub: 'job offers', outcome: 'accepted', color: '#0C8D6E' },
    { label: 'Rejected', value: s.rejected, sub: 'job offers', outcome: 'rejected', color: '#E53935' },
    { label: 'Timed out', value: s.timedOut, sub: 'rang, no response', outcome: 'timed_out', color: '#B42318' },
    { label: 'No device report', value: s.noReport, sub: 'sent, never heard back', outcome: 'no_report', color: '#7A7A7A' },
  ];
  return (
    <div className="d-flex flex-wrap mb-3" style={{ gap: 8 }}>
      {cards.map((c) => {
        const active = !!c.outcome && activeOutcome === c.outcome;
        return (
          <button
            key={c.label}
            type="button"
            disabled={!c.outcome}
            title={c.outcome ? (active ? 'Clear this filter' : `Show only: ${OUTCOME_LABELS[c.outcome]}`) : undefined}
            onClick={() => c.outcome && onPick(active ? undefined : c.outcome)}
            className="text-start"
            style={{
              background: '#FFFFFF',
              border: active ? `2px solid ${c.color}` : '1px solid #E5E5E5',
              borderRadius: 8,
              padding: active ? '9px 13px' : '10px 14px',
              minWidth: 120,
              cursor: c.outcome ? 'pointer' : 'default',
            }}
          >
            <div style={labelStyle}>{c.label}</div>
            <div style={{ fontSize: 20, fontWeight: 700, color: c.color, letterSpacing: '-0.03em' }}>{c.value}</div>
            <div style={{ fontSize: 10, color: '#7A7A7A' }}>{c.sub}</div>
          </button>
        );
      })}
    </div>
  );
}

function RecipientCell({
  user,
  onScope,
}: {
  user: NexusTrackedNotification['user'];
  onScope: () => void;
}) {
  return (
    <div style={{ minWidth: 0 }}>
      <button type="button" onClick={onScope} title="Show only this recipient" style={{ ...linkBtn, ...cellStyle }}>
        {personName(user)}
      </button>
      <div style={{ fontSize: 10, color: '#7A7A7A' }}>
        {user.role.toLowerCase()} · {user.phoneNo}
        {user.role === 'CUSTOMER' && (
          <>
            {' · '}
            <NextLink href={`/customers/${user.id}`} style={{ color: '#0D67CE', textDecoration: 'none' }}>profile</NextLink>
          </>
        )}
      </div>
    </div>
  );
}

function NotificationTable({
  rows,
  onView,
  onScopeUser,
  onScopeTicket,
}: {
  rows: NexusTrackedNotification[];
  onView: (n: NexusTrackedNotification) => void;
  onScopeUser: (userId: string) => void;
  onScopeTicket: (complaintId: string) => void;
}) {
  return (
    <div style={{ background: '#FFFFFF', border: '1px solid #E5E5E5', borderRadius: 5, overflowX: 'auto' }}>
      <div className="d-flex align-items-center" style={{ padding: '0 13px', height: 35, borderBottom: '1px solid #E5E5E5', minWidth: 1100 }}>
        <div style={{ width: 160, ...labelStyle }}>Sent at</div>
        <div style={{ width: 200, ...labelStyle }}>Recipient</div>
        <div style={{ flex: 1, ...labelStyle }}>Notification</div>
        <div style={{ width: 250, ...labelStyle }}>Device funnel</div>
        <div style={{ width: 150, ...labelStyle }}>Outcome</div>
        <div style={{ width: 70, ...labelStyle }} />
      </div>

      {rows.length === 0 && <div className="d-flex align-items-center justify-content-center" style={{ height: 80, ...labelStyle }}>No notifications match these filters.</div>}

      {rows.map((n, i) => (
        <div key={n.id} className="d-flex align-items-center" style={{ padding: '8px 13px', minHeight: 54, borderBottom: i === rows.length - 1 ? 'none' : '1px solid #E5E5E5', minWidth: 1100 }}>
          <div style={{ width: 160, ...cellStyle, fontWeight: 400 }}>{formatDateTime(n.createdAt)}</div>
          <div style={{ width: 200, paddingRight: 10 }}>
            <RecipientCell user={n.user} onScope={() => onScopeUser(n.userId)} />
          </div>
          <div style={{ flex: 1, minWidth: 0, paddingRight: 10 }}>
            <div className="d-flex align-items-center" style={{ gap: 6 }}>
              <span style={{ ...cellStyle, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={n.body}>{n.title}</span>
              {isJobOffer(n) && <span style={{ background: '#181818', color: '#FFF', borderRadius: 4, padding: '2px 6px', fontSize: 9, fontWeight: 700 }}>JOB OFFER</span>}
            </div>
            <div style={{ fontSize: 10, color: '#7A7A7A' }}>
              {n.type.toLowerCase()}
              {n.complaint && (
                <>
                  {' · '}
                  <button type="button" onClick={() => onScopeTicket(n.complaint!.id)} title="Show only this ticket" style={{ ...linkBtn, fontSize: 10, color: '#0D67CE' }}>
                    {n.complaint.title} #{n.complaint.id.slice(-10)}
                  </button>
                </>
              )}
            </div>
          </div>
          <div style={{ width: 250 }}><FunnelSteps notification={n} /></div>
          <div style={{ width: 150 }}><OutcomeBadge notification={n} /></div>
          <div style={{ width: 70 }}>
            <button type="button" onClick={() => onView(n)} style={{ background: '#F2F2F2', border: 'none', borderRadius: 5, padding: '5px 12px', fontSize: 11, fontWeight: 600, color: '#181818' }}>
              View
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}

function EventTable({
  rows,
  onScopeUser,
  onScopeTicket,
}: {
  rows: NexusLoggedEvent[];
  onScopeUser: (userId: string) => void;
  onScopeTicket: (complaintId: string) => void;
}) {
  return (
    <div style={{ background: '#FFFFFF', border: '1px solid #E5E5E5', borderRadius: 5, overflowX: 'auto' }}>
      <div className="d-flex align-items-center" style={{ padding: '0 13px', height: 35, borderBottom: '1px solid #E5E5E5', minWidth: 1100 }}>
        <div style={{ width: 160, ...labelStyle }}>On device at</div>
        <div style={{ width: 110, ...labelStyle }}>Event</div>
        <div style={{ width: 110, ...labelStyle }}>Reported by</div>
        <div style={{ width: 200, ...labelStyle }}>Recipient</div>
        <div style={{ flex: 1, ...labelStyle }}>Notification / ticket</div>
        <div style={{ width: 260, ...labelStyle }}>Details</div>
      </div>

      {rows.length === 0 && <div className="d-flex align-items-center justify-content-center" style={{ height: 80, ...labelStyle }}>No events match these filters.</div>}

      {rows.map((e, i) => {
        const c = EVENT_COLORS[e.event];
        return (
          <div key={e.id} className="d-flex align-items-center" style={{ padding: '8px 13px', minHeight: 50, borderBottom: i === rows.length - 1 ? 'none' : '1px solid #E5E5E5', minWidth: 1100 }}>
            <div style={{ width: 160, ...cellStyle, fontWeight: 400 }} title={`Received by nexus ${formatDateTime(e.createdAt)}`}>{formatDateTime(e.occurredAt)}</div>
            <div style={{ width: 110 }}>
              <span title={EVENT_HELP[e.event]} style={{ background: c.bg, color: c.color, borderRadius: 4, padding: '3px 8px', fontSize: 10, fontWeight: 700 }}>{EVENT_LABELS[e.event]}</span>
            </div>
            <div style={{ width: 110, ...cellStyle, fontWeight: 400 }}>{SOURCE_LABELS[e.source]}</div>
            <div style={{ width: 200, paddingRight: 10 }}>
              <RecipientCell user={e.user} onScope={() => onScopeUser(e.userId)} />
            </div>
            <div style={{ flex: 1, minWidth: 0, paddingRight: 10 }}>
              <div style={{ ...cellStyle, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {e.notification?.title ?? <span style={{ color: '#B7B7B7' }}>Not tied to a push</span>}
              </div>
              {e.complaint && (
                <button type="button" onClick={() => onScopeTicket(e.complaint!.id)} title="Show only this ticket" style={{ ...linkBtn, fontSize: 10, color: '#0D67CE' }}>
                  {e.complaint.title} #{e.complaint.id.slice(-10)}
                </button>
              )}
            </div>
            <div style={{ width: 260, fontSize: 11, color: '#454545' }}>{describeMeta(e).join(' · ') || '—'}</div>
          </div>
        );
      })}
    </div>
  );
}

function DetailModal({ n, onClose }: { n: NexusTrackedNotification; onClose: () => void }) {
  return (
    <div onClick={onClose} style={{ position: 'fixed', inset: 0, zIndex: 50, background: 'rgba(0,0,0,0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <div onClick={(e) => e.stopPropagation()} style={{ width: 560, maxWidth: '100%', maxHeight: '85vh', overflowY: 'auto', background: '#FFFFFF', borderRadius: 10, padding: '20px 25px' }}>
        <div className="d-flex justify-content-between align-items-start mb-2">
          <div>
            <div style={{ fontSize: 18, fontWeight: 700, letterSpacing: '-0.03em', color: '#181818' }}>{n.title}</div>
            <div style={{ fontSize: 11, color: '#7A7A7A' }}>
              To {personName(n.user)} ({n.user.role.toLowerCase()}, {n.user.phoneNo}){n.complaint && ` · ${n.complaint.title} #${n.complaint.id.slice(-10)}`}
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" style={{ background: 'none', border: 'none', fontSize: 20, color: '#B7B7B7', lineHeight: 1 }}>
            ×
          </button>
        </div>
        <div className="d-flex align-items-center mb-3" style={{ gap: 8 }}>
          <OutcomeBadge notification={n} />
          <FunnelSteps notification={n} />
        </div>
        <div style={{ fontSize: 12, color: '#454545', background: '#F7F7F7', borderRadius: 6, padding: '8px 10px', marginBottom: 14 }}>{n.body}</div>
        <NotificationTimeline notification={n} />
        <div style={{ fontSize: 10, color: '#B7B7B7', marginTop: 14 }}>Notification id {n.id}</div>
      </div>
    </div>
  );
}
