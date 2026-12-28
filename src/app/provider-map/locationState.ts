import type { NexusProviderLocation } from '@/lib/nexus/providerLocations';

export type LocationState = 'live' | 'stale' | 'off';

export const STATE_LABEL: Record<LocationState, string> = {
  live: 'Live',
  stale: 'Not updating',
  off: 'Location off',
};

export const STATE_COLOR: Record<LocationState, string> = {
  live: '#0C8D6E',
  stale: '#E08A00',
  off: '#E53935',
};

export function locationState(p: NexusProviderLocation, now: number, staleAfterSeconds: number): LocationState {
  if (p.status === 'PERMISSION_DENIED' || p.status === 'GPS_OFF') return 'off';
  if (!p.position || now - new Date(p.position.recordedAt).getTime() > staleAfterSeconds * 1000) return 'stale';
  return 'live';
}

export function providerName(p: NexusProviderLocation): string {
  return [p.firstName, p.lastName].filter(Boolean).join(' ') || p.phoneNo;
}

export function initials(p: NexusProviderLocation): string {
  return ((p.firstName?.trim()[0] ?? '') + (p.lastName?.trim()[0] ?? '')).toUpperCase() || p.phoneNo.slice(-2);
}

export function timeAgo(iso: string, now: number): string {
  const minutes = Math.max(0, Math.floor((now - new Date(iso).getTime()) / 60_000));
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  return hours < 24 ? `${hours} h ${minutes % 60} min ago` : `${Math.floor(hours / 24)} d ago`;
}

export function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kolkata' });
}

/** Calendar day in IST, `daysAgo` days back, as YYYY-MM-DD. */
export function istDay(now: number, daysAgo = 0): string {
  return new Date(now + 5.5 * 3_600_000 - daysAgo * 86_400_000).toISOString().slice(0, 10);
}

/** What the admin should know when there is no live position. */
export function stateDetail(p: NexusProviderLocation, state: LocationState, now: number): string {
  if (p.status === 'PERMISSION_DENIED') return 'Provider has not allowed location';
  if (p.status === 'GPS_OFF') return "Phone's location is switched off";
  if (!p.position) return 'No location received yet';
  return `${state === 'live' ? 'Updated' : 'Last seen'} ${timeAgo(p.position.recordedAt, now)}`;
}
