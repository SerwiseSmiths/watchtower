import { nexusFetch } from './client';

export type NexusLocationStatus = 'ACTIVE' | 'PERMISSION_DENIED' | 'GPS_OFF';

export interface NexusLocationPoint {
  lat: number;
  lng: number;
  /** Radius in metres; null when the phone didn't report it. */
  accuracy: number | null;
  recordedAt: string;
}

export interface NexusProviderLocation {
  id: string;
  firstName: string | null;
  lastName: string | null;
  phoneNo: string;
  avatar: string | null;
  onDutySince: string | null;
  /** null: never reported a location (e.g. an older app version). */
  status: NexusLocationStatus | null;
  statusAt: string | null;
  position: NexusLocationPoint | null;
}

export interface NexusProviderLocations {
  providers: NexusProviderLocation[];
  staleAfterSeconds: number;
}

/** Every on-duty provider with their latest position. Never cached: it's a live view. */
export async function fetchProviderLocations(): Promise<NexusProviderLocations> {
  const res = await nexusFetch('/user/providers/locations');
  const body = await res.json();
  return body.data as NexusProviderLocations;
}

/** One IST day of a provider's route (nexus keeps 30 days). */
export async function fetchProviderRoute(id: string, date: string): Promise<NexusLocationPoint[]> {
  const res = await nexusFetch(`/user/providers/${encodeURIComponent(id)}/route?date=${encodeURIComponent(date)}`);
  const body = await res.json();
  return body.data.points as NexusLocationPoint[];
}
