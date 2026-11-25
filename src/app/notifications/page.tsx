import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { getRootSession } from '@/lib/auth/require-root-session';
import { errorMessage } from '@/lib/action-result';
import {
  fetchNotificationEventLog,
  fetchNotificationFunnel,
  type NotificationEventLogPage,
  type NotificationFunnelPage,
} from '@/lib/nexus/notificationEvents';
import NotificationsView, { type NotificationFilters } from './NotificationsView';

const PAGE_SIZE = 25;
const EVENT_PAGE_SIZE = 50;

export default async function NotificationsPage({ searchParams }: { searchParams: Promise<NotificationFilters> }) {
  const session = await getRootSession();
  if (!session) redirect('/');

  const filters = await searchParams;
  const view = filters.view === 'events' ? 'events' : 'notifications';
  const page = Math.max(1, Number(filters.page) || 1);

  let funnel: NotificationFunnelPage | null = null;
  let eventLog: NotificationEventLogPage | null = null;
  let error: string | null = null;

  try {
    if (view === 'notifications') {
      funnel = await fetchNotificationFunnel({
        search: filters.search,
        userId: filters.userId,
        complaintId: filters.complaintId,
        role: filters.role,
        type: filters.type,
        status: filters.status,
        outcome: filters.outcome,
        trackedOnly: filters.trackedOnly === 'true' ? 'true' : undefined,
        from: filters.from,
        to: filters.to,
        page,
        limit: PAGE_SIZE,
      });
    } else {
      eventLog = await fetchNotificationEventLog({
        search: filters.search,
        userId: filters.userId,
        complaintId: filters.complaintId,
        event: filters.event,
        source: filters.source,
        unlinkedOnly: filters.unlinkedOnly === 'true' ? 'true' : undefined,
        from: filters.from,
        to: filters.to,
        page,
        limit: EVENT_PAGE_SIZE,
      });
    }
  } catch (err) {
    error = errorMessage(err);
  }

  return (
    <Suspense fallback={null}>
      <NotificationsView view={view} filters={filters} page={page} funnel={funnel} eventLog={eventLog} error={error} />
    </Suspense>
  );
}
