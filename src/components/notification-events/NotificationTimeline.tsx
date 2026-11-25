import type { NexusNotificationEvent, NexusTrackedNotification } from '@/lib/nexus/notificationEvents';
import { EVENT_COLORS, EVENT_HELP, EVENT_LABELS, SOURCE_LABELS, describeMeta, formatDateTime, formatDelay } from './funnel';

/** Vertical timeline of one push: "sent by nexus", then every reported event
 *  in the order it happened on the device, with the delay since sending. */
export default function NotificationTimeline({
  notification,
}: {
  notification: Pick<NexusTrackedNotification, 'createdAt' | 'status' | 'events'>;
}) {
  const sentOk = notification.status !== 'FAILED';
  return (
    <div className="d-flex flex-column" style={{ gap: 0 }}>
      <TimelineRow
        dotColor={sentOk ? '#181818' : '#E53935'}
        label={sentOk ? 'Sent' : 'Send failed'}
        detail={sentOk ? 'Handed to Firebase by nexus' : 'No device token, or Firebase refused every token'}
        time={formatDateTime(notification.createdAt)}
        delay=""
        isLast={notification.events.length === 0}
      />
      {notification.events.map((e, i) => (
        <EventRow key={e.id} event={e} sentAt={notification.createdAt} isLast={i === notification.events.length - 1} />
      ))}
      {notification.events.length === 0 && sentOk && (
        <div style={{ fontSize: 11, color: '#7A7A7A', paddingLeft: 22, marginTop: 4 }}>
          No report from the device yet — it may be offline, the app may be on an old build, or the push never arrived.
        </div>
      )}
    </div>
  );
}

function EventRow({ event, sentAt, isLast }: { event: NexusNotificationEvent; sentAt: string; isLast: boolean }) {
  const details = [`${SOURCE_LABELS[event.source]}`, ...describeMeta(event)];
  return (
    <TimelineRow
      dotColor={EVENT_COLORS[event.event].color}
      label={EVENT_LABELS[event.event]}
      title={EVENT_HELP[event.event]}
      detail={details.join(' · ')}
      time={formatDateTime(event.occurredAt)}
      delay={formatDelay(sentAt, event.occurredAt)}
      isLast={isLast}
    />
  );
}

function TimelineRow({
  dotColor,
  label,
  title,
  detail,
  time,
  delay,
  isLast,
}: {
  dotColor: string;
  label: string;
  title?: string;
  detail: string;
  time: string;
  delay: string;
  isLast: boolean;
}) {
  return (
    <div className="d-flex" style={{ gap: 12 }} title={title}>
      <div className="d-flex flex-column align-items-center" style={{ width: 10, flexShrink: 0 }}>
        <span style={{ width: 10, height: 10, borderRadius: '50%', background: dotColor, marginTop: 4 }} />
        {!isLast && <span style={{ width: 2, flex: 1, background: '#E5E5E5', minHeight: 18 }} />}
      </div>
      <div className="flex-grow-1" style={{ paddingBottom: isLast ? 0 : 12 }}>
        <div className="d-flex justify-content-between align-items-baseline" style={{ gap: 10 }}>
          <span style={{ fontSize: 12, fontWeight: 700, color: '#181818' }}>{label}</span>
          <span style={{ fontSize: 11, color: '#7A7A7A', whiteSpace: 'nowrap' }}>
            {delay && <strong style={{ color: '#181818', marginRight: 6 }}>{delay}</strong>}
            {time}
          </span>
        </div>
        <div style={{ fontSize: 11, color: '#454545' }}>{detail}</div>
      </div>
    </div>
  );
}
