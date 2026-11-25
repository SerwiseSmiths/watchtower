import type {
  NexusNotificationEvent,
  NexusTrackedNotification,
  NotificationEventSource,
  NotificationEventType,
  NotificationOutcome,
} from '@/lib/nexus/notificationEvents';

// Labels / colours / derived state for the notification-event funnel — shared
// by the /notifications page and the per-ticket / per-user modals.

export const EVENT_ORDER: NotificationEventType[] = ['DELIVERED', 'DISPLAYED', 'OPENED', 'ACCEPTED', 'REJECTED', 'DISMISSED', 'TIMED_OUT'];

export const EVENT_LABELS: Record<NotificationEventType, string> = {
  DELIVERED: 'Delivered',
  DISPLAYED: 'Shown',
  OPENED: 'Opened',
  ACCEPTED: 'Accepted',
  REJECTED: 'Rejected',
  DISMISSED: 'Dismissed',
  TIMED_OUT: 'Timed out',
};

export const EVENT_HELP: Record<NotificationEventType, string> = {
  DELIVERED: 'The phone received the push',
  DISPLAYED: 'A notification / ringer / popup was put on screen',
  OPENED: 'The recipient tapped it',
  ACCEPTED: 'Job accepted (recorded by nexus)',
  REJECTED: 'Job rejected (recorded by nexus)',
  DISMISSED: 'Swiped away without acting',
  TIMED_OUT: 'Rang until the timeout with no response',
};

export const EVENT_COLORS: Record<NotificationEventType, { bg: string; color: string }> = {
  DELIVERED: { bg: '#EAF2FC', color: '#0D67CE' },
  DISPLAYED: { bg: '#EEF0FF', color: '#4F46E5' },
  OPENED: { bg: '#FFF6E5', color: '#B76E00' },
  ACCEPTED: { bg: '#E7F7EF', color: '#0C8D6E' },
  REJECTED: { bg: '#FDECEC', color: '#E53935' },
  DISMISSED: { bg: '#F2F2F2', color: '#454545' },
  TIMED_OUT: { bg: '#FDECEC', color: '#B42318' },
};

export const SOURCE_LABELS: Record<NotificationEventSource, string> = {
  NATIVE: 'Native alert',
  NOTIFEE: 'JS fallback',
  APP: 'App',
  SERVER: 'Nexus',
};

const CTA_LABELS: Record<string, string> = {
  body: 'notification body',
  accept: '“Accept” button',
  view: '“View” button',
  popup: 'in-app popup',
  notification: 'notification “Accept”',
  overlay: 'floating card',
  overlay_open: 'floating card “Open app”',
  call: 'floating card “Call Now”',
  location: 'floating card “Location”',
};

export const OUTCOME_LABELS: Record<NotificationOutcome | 'pending', string> = {
  failed: 'Send failed',
  no_report: 'No device report',
  delivered_not_opened: 'Delivered, not opened',
  opened_no_action: 'Opened, no action',
  accepted: 'Accepted',
  rejected: 'Rejected',
  dismissed: 'Dismissed',
  timed_out: 'Timed out',
  pending: 'Sending…',
};

export const OUTCOME_COLORS: Record<NotificationOutcome | 'pending', { bg: string; color: string }> = {
  failed: { bg: '#FDECEC', color: '#E53935' },
  no_report: { bg: '#F2F2F2', color: '#7A7A7A' },
  delivered_not_opened: { bg: '#EAF2FC', color: '#0D67CE' },
  opened_no_action: { bg: '#FFF6E5', color: '#B76E00' },
  accepted: { bg: '#E7F7EF', color: '#0C8D6E' },
  rejected: { bg: '#FDECEC', color: '#E53935' },
  dismissed: { bg: '#F2F2F2', color: '#454545' },
  timed_out: { bg: '#FDECEC', color: '#B42318' },
  pending: { bg: '#F2F2F2', color: '#7A7A7A' },
};

/** Where a notification ended up — the furthest meaningful step reached. */
export function outcomeOf(n: Pick<NexusTrackedNotification, 'status' | 'events'>): NotificationOutcome | 'pending' {
  if (n.status === 'FAILED') return 'failed';
  const has = (e: NotificationEventType) => n.events.some((ev) => ev.event === e);
  if (has('ACCEPTED')) return 'accepted';
  if (has('REJECTED')) return 'rejected';
  if (has('OPENED')) return 'opened_no_action';
  if (has('TIMED_OUT')) return 'timed_out';
  if (has('DISMISSED')) return 'dismissed';
  if (has('DELIVERED') || has('DISPLAYED')) return 'delivered_not_opened';
  return n.status === 'PENDING' ? 'pending' : 'no_report';
}

export function isJobOffer(n: Pick<NexusTrackedNotification, 'metadata'>): boolean {
  return n.metadata?.event === 'complaint_assigned';
}

export function personName(u: { firstName: string | null; lastName: string | null; phoneNo: string }): string {
  return `${u.firstName ?? ''} ${u.lastName ?? ''}`.trim() || u.phoneNo;
}

export function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
  });
}

/** "+12s" / "+3m 05s" / "+2h 10m" from the send time to an event. */
export function formatDelay(fromIso: string, toIso: string): string {
  const s = Math.round((new Date(toIso).getTime() - new Date(fromIso).getTime()) / 1000);
  if (s < 0) return `${s}s`;
  if (s < 60) return `+${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `+${m}m ${String(s % 60).padStart(2, '0')}s`;
  const h = Math.floor(m / 60);
  if (h < 48) return `+${h}h ${String(m % 60).padStart(2, '0')}m`;
  return `+${Math.floor(h / 24)}d`;
}

/** Human-readable detail for an event's meta bag. */
export function describeMeta(e: Pick<NexusNotificationEvent, 'event' | 'meta'>): string[] {
  const m = e.meta ?? {};
  const out: string[] = [];
  if (typeof m.cta === 'string') {
    const label = CTA_LABELS[m.cta] ?? m.cta;
    out.push(e.event === 'ACCEPTED' || e.event === 'REJECTED' ? `via ${label}` : `tapped ${label}`);
  }
  if (typeof m.surface === 'string') out.push(`as ${m.surface === 'popup' ? 'in-app popup' : m.surface}`);
  if (m.overlay === true) out.push('with floating card');
  if (m.channel === 'socket') out.push('via realtime socket');
  if (m.channel === 'pending') out.push('held out-of-hours, shown on app open');
  if (typeof m.appState === 'string') out.push(`app ${m.appState}`);
  if (m.screenOn === false) out.push('screen off');
  if (m.screenOn === true && m.locked === true) out.push('screen on, locked');
  if (m.screenOn === true && m.locked === false) out.push('screen on, unlocked');
  if (m.launch === 'cold') out.push('cold start');
  return out;
}
