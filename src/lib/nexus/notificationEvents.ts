import { nexusFetch } from './client';

// Push delivery / engagement funnel — nexus's /notification-events/admin/*.
// Events are reported by the radix app (JS + native Android) and by nexus
// itself for accept / reject. See nexus's NotificationEventService.

export type NotificationEventType = 'DELIVERED' | 'DISPLAYED' | 'OPENED' | 'ACCEPTED' | 'REJECTED' | 'DISMISSED' | 'TIMED_OUT';
export type NotificationEventSource = 'NATIVE' | 'NOTIFEE' | 'APP' | 'SERVER';
export type NotificationOutcome =
  | 'failed'
  | 'no_report'
  | 'delivered_not_opened'
  | 'opened_no_action'
  | 'accepted'
  | 'rejected'
  | 'dismissed'
  | 'timed_out';

export interface NexusEventUser {
  id: string;
  firstName: string | null;
  lastName: string | null;
  phoneNo: string;
  role: 'CUSTOMER' | 'PROVIDER' | 'ADMIN';
}

export interface NexusNotificationEvent {
  id: string;
  notificationId: string | null;
  userId: string;
  complaintId: string | null;
  event: NotificationEventType;
  source: NotificationEventSource;
  meta: Record<string, string | number | boolean> | null;
  occurredAt: string;
  createdAt: string;
}

export interface NexusTrackedNotification {
  id: string;
  userId: string;
  complaintId: string | null;
  title: string;
  body: string;
  type: string;
  status: 'PENDING' | 'SENT' | 'FAILED';
  metadata: Record<string, unknown> | null;
  isRead: boolean;
  createdAt: string;
  user: NexusEventUser;
  complaint: { id: string; title: string; stage: string } | null;
  events: NexusNotificationEvent[];
}

export interface NotificationFunnelStats {
  sent: number;
  failed: number;
  delivered: number;
  displayed: number;
  opened: number;
  accepted: number;
  rejected: number;
  dismissed: number;
  timedOut: number;
  noReport: number;
}

export interface NotificationFunnelPage {
  notifications: NexusTrackedNotification[];
  total: number;
  page: number;
  limit: number;
  stats: NotificationFunnelStats;
}

export interface NexusLoggedEvent extends NexusNotificationEvent {
  user: NexusEventUser;
  complaint: { id: string; title: string } | null;
  notification: { id: string; title: string; type: string; status: string; createdAt: string } | null;
}

export interface NotificationEventLogPage {
  events: NexusLoggedEvent[];
  total: number;
  page: number;
  limit: number;
}

export interface NotificationFunnelQuery {
  search?: string;
  userId?: string;
  complaintId?: string;
  role?: string;
  type?: string;
  status?: string;
  outcome?: NotificationOutcome | string;
  trackedOnly?: 'true' | 'false';
  from?: string;
  to?: string;
  page?: number;
  limit?: number;
}

export interface NotificationEventLogQuery {
  search?: string;
  userId?: string;
  complaintId?: string;
  notificationId?: string;
  event?: string;
  source?: string;
  unlinkedOnly?: 'true' | 'false';
  from?: string;
  to?: string;
  page?: number;
  limit?: number;
}

function toQueryString(query: object): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== '') params.set(key, String(value));
  }
  const qs = params.toString();
  return qs ? `?${qs}` : '';
}

// Not cached: this is live tracking data an admin is usually checking right now.
export async function fetchNotificationFunnel(query: NotificationFunnelQuery): Promise<NotificationFunnelPage> {
  const res = await nexusFetch(`/notification-events/admin/notifications${toQueryString(query)}`);
  const body = (await res.json()) as { data: NotificationFunnelPage };
  return body.data;
}

export async function fetchNotificationEventLog(query: NotificationEventLogQuery): Promise<NotificationEventLogPage> {
  const res = await nexusFetch(`/notification-events/admin/events${toQueryString(query)}`);
  const body = (await res.json()) as { data: NotificationEventLogPage };
  return body.data;
}
