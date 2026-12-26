import { redirect } from 'next/navigation';
import { getRootSession } from '@/lib/auth/require-root-session';
import { listStaticOtps } from '@/lib/nexus/staticOtps';
import StaticOtpsView from './StaticOtpsView';

export default async function StaticOtpsPage() {
  if (!(await getRootSession())) redirect('/');

  return <StaticOtpsView rows={await listStaticOtps()} />;
}
