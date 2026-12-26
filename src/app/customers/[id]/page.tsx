import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { ROOT_SESSION_COOKIE_NAME, verifyRootSession } from '@/lib/auth/root-session';
import { fetchCustomer, fetchCustomerAddressTransfers } from '@/lib/nexus/customers';
import { listAllDevicesForCustomer } from '@/lib/nexus/devices';
import { isAccountDeletionEnabled } from '@/lib/account-deletion';
import CustomerDetailView from './CustomerDetailView';

export default async function CustomerDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const cookieStore = await cookies();
  const token = cookieStore.get(ROOT_SESSION_COOKIE_NAME)?.value;
  const session = token ? verifyRootSession(token) : null;

  if (!session) redirect('/');

  const [customer, transfers, devices] = await Promise.all([
    fetchCustomer(id),
    fetchCustomerAddressTransfers(id),
    listAllDevicesForCustomer(id).catch(() => []),
  ]);

  return (
    <CustomerDetailView
      customer={customer}
      transfers={transfers}
      unassignedDevices={devices.filter((d) => !d.address)}
      canDelete={isAccountDeletionEnabled()}
    />
  );
}
