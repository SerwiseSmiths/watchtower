'use server';

import { requireRootSession } from '@/lib/auth/require-root-session';
import { errorMessage, type ActionResult } from '@/lib/action-result';
import {
  fetchNotificationEventLog,
  fetchNotificationFunnel,
  type NexusLoggedEvent,
  type NotificationFunnelPage,
} from '@/lib/nexus/notificationEvents';

export interface NotificationEventsScope {
  complaintId?: string;
  userId?: string;
}

export interface ScopedNotificationEvents {
  funnel: NotificationFunnelPage;
  // Events nexus couldn't tie to a specific push (socket-only / out-of-hours
  // deliveries) — still part of this ticket's / user's story.
  unlinked: NexusLoggedEvent[];
}

/** Notifications (with their event funnel) for one ticket or one user — backs the
 *  "Notification events" modal on tickets, customers and providers. */
export async function loadNotificationEvents(
  scope: NotificationEventsScope,
  page = 1,
): Promise<ActionResult<ScopedNotificationEvents>> {
  await requireRootSession();
  if (!scope.complaintId && !scope.userId) return { ok: false, error: 'Nothing to load' };
  try {
    const [funnel, unlinked] = await Promise.all([
      fetchNotificationFunnel({ ...scope, page, limit: 20 }),
      fetchNotificationEventLog({ ...scope, unlinkedOnly: 'true', limit: 100 }),
    ]);
    return { ok: true, data: { funnel, unlinked: unlinked.events } };
  } catch (err) {
    return { ok: false, error: errorMessage(err) };
  }
}
