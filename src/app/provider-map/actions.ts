'use server';

import { requireRootSession } from '@/lib/auth/require-root-session';
import { errorMessage, type ActionResult } from '@/lib/action-result';
import {
  fetchProviderLocations,
  fetchProviderRoute,
  type NexusLocationPoint,
  type NexusProviderLocations,
} from '@/lib/nexus/providerLocations';

export async function fetchProviderLocationsAction(): Promise<ActionResult<NexusProviderLocations>> {
  await requireRootSession();
  try {
    return { ok: true, data: await fetchProviderLocations() };
  } catch (err) {
    return { ok: false, error: errorMessage(err) };
  }
}

export async function fetchProviderRouteAction(id: string, date: string): Promise<ActionResult<NexusLocationPoint[]>> {
  await requireRootSession();
  try {
    return { ok: true, data: await fetchProviderRoute(id, date) };
  } catch (err) {
    return { ok: false, error: errorMessage(err) };
  }
}
