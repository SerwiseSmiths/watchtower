import { redirect, unstable_rethrow } from 'next/navigation';
import { getRootSession } from '@/lib/auth/require-root-session';
import { listStaticOtps, type NexusStaticOtp } from '@/lib/nexus/staticOtps';
import StaticOtpsView from './StaticOtpsView';

export default async function StaticOtpsPage() {
  if (!(await getRootSession())) redirect('/');

  let rows: NexusStaticOtp[] | null = null;
  try {
    rows = await listStaticOtps();
  } catch (err) {
    // nexusFetch redirects to sign-out on a 401; that has to pass through.
    unstable_rethrow(err);
    console.error('Failed to load static OTPs', err);
  }

  return <StaticOtpsView rows={rows} />;
}
