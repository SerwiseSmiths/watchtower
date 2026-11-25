import type { NexusTrackedNotification, NotificationEventType } from '@/lib/nexus/notificationEvents';
import { EVENT_LABELS, OUTCOME_COLORS, OUTCOME_LABELS, outcomeOf } from './funnel';

const STEPS: NotificationEventType[] = ['DELIVERED', 'DISPLAYED', 'OPENED'];

/** Compact "Delivered · Shown · Opened" ticks for a table row. */
export function FunnelSteps({ notification }: { notification: Pick<NexusTrackedNotification, 'events'> }) {
  return (
    <div className="d-flex" style={{ gap: 4 }}>
      {STEPS.map((step) => {
        const reached = notification.events.some((e) => e.event === step);
        return (
          <span
            key={step}
            title={reached ? `${EVENT_LABELS[step]} ✓` : `Not ${EVENT_LABELS[step].toLowerCase()}`}
            style={{
              fontSize: 10,
              fontWeight: 700,
              borderRadius: 4,
              padding: '2px 6px',
              background: reached ? '#E7F7EF' : '#F2F2F2',
              color: reached ? '#0C8D6E' : '#B7B7B7',
            }}
          >
            {reached ? '✓' : '·'} {EVENT_LABELS[step]}
          </span>
        );
      })}
    </div>
  );
}

export function OutcomeBadge({ notification }: { notification: Pick<NexusTrackedNotification, 'status' | 'events'> }) {
  const outcome = outcomeOf(notification);
  const c = OUTCOME_COLORS[outcome];
  return (
    <span style={{ background: c.bg, color: c.color, borderRadius: 4, padding: '3px 8px', fontSize: 10, fontWeight: 700, whiteSpace: 'nowrap' }}>
      {OUTCOME_LABELS[outcome]}
    </span>
  );
}
