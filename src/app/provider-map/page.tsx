import { redirect } from 'next/navigation';
import { getRootSession } from '@/lib/auth/require-root-session';
import { fetchProviderLocationsAction } from './actions';
import ProviderMapView from './ProviderMapView';

export default async function ProviderMapPage({ searchParams }: { searchParams: Promise<{ provider?: string }> }) {
  const session = await getRootSession();
  if (!session) redirect('/');

  const [{ provider }, initial] = await Promise.all([searchParams, fetchProviderLocationsAction()]);
  return <ProviderMapView initial={initial} initialSelectedId={typeof provider === 'string' ? provider : null} />;
}
