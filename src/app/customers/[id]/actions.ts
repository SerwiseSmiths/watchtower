'use server';

import { requireRootSession } from '@/lib/auth/require-root-session';

import { redirect } from 'next/navigation';
import { revalidatePath, updateTag } from 'next/cache';
import {
  fetchCustomer,
  updateCustomer,
  deleteCustomer,
  createCustomerAddress,
  updateCustomerAddress,
  archiveCustomerAddress,
  restoreCustomerAddress,
  moveCustomerAddress,
  type MoveAddressInput,
  type NexusCustomerDetail,
  type NexusCustomerAddress,
  type UpdateCustomerInput,
  type CustomerAddressInput,
} from '@/lib/nexus/customers';
import { autocompleteAddress, fetchPlaceDetails, reverseGeocodeAddress, type AddressPrediction } from '@/lib/nexus/geocode';
import { logAudit } from '@/lib/audit/log';
import { errorMessage, type ActionResult } from '@/lib/action-result';
import { ACCOUNT_DELETION_DISABLED, isAccountDeletionEnabled } from '@/lib/account-deletion';
import {
  listAllDevicesForCustomer,
  setDeviceAddressForCustomer,
  type NexusDeviceSummary,
} from '@/lib/nexus/devices';

export async function searchAddressAction(query: string, near?: { lat: number; lng: number }): Promise<AddressPrediction[]> {
  await requireRootSession();
  return autocompleteAddress(query, near);
}

export async function reverseGeocodeAction(lat: number, lng: number): Promise<AddressPrediction | null> {
  await requireRootSession();
  return reverseGeocodeAddress(lat, lng);
}

export async function placeDetailsAction(placeId: string): Promise<AddressPrediction | null> {
  await requireRootSession();
  return fetchPlaceDetails(placeId).catch(() => null);
}

export async function updateCustomerAction(id: string, input: UpdateCustomerInput): Promise<NexusCustomerDetail> {
  await requireRootSession();
  const before = await fetchCustomer(id).catch(() => null);
  const customer = await updateCustomer(id, input);
  revalidatePath(`/customers/${id}`);
  updateTag('customers');
  updateTag(`customer:${id}`);
  await logAudit({
    module: 'customer',
    action: 'UPDATE',
    entityId: id,
    entityLabel: [customer.firstName, customer.lastName].filter(Boolean).join(' ') || customer.phoneNo,
    before: before ? { ...before } : undefined,
    after: { ...customer },
  });
  return customer;
}

/** Goes back to the list on success — the customer's own page no longer exists. */
export async function deleteCustomerAction(id: string): Promise<ActionResult> {
  await requireRootSession();
  if (!isAccountDeletionEnabled()) return { ok: false, error: ACCOUNT_DELETION_DISABLED };
  const before = await fetchCustomer(id).catch(() => null);
  try {
    await deleteCustomer(id);
  } catch (err) {
    return { ok: false, error: errorMessage(err) };
  }
  await logAudit({
    module: 'customer',
    action: 'DELETE',
    entityId: id,
    entityLabel: before ? [before.firstName, before.lastName].filter(Boolean).join(' ') || before.phoneNo : null,
    before: before ? { ...before } : undefined,
  });
  revalidatePath('/customers');
  updateTag('customers');
  updateTag(`customer:${id}`);
  redirect('/customers');
}

export async function createAddressAction(customerId: string, input: CustomerAddressInput): Promise<NexusCustomerAddress> {
  await requireRootSession();
  const address = await createCustomerAddress(customerId, input);
  revalidatePath(`/customers/${customerId}`);
  updateTag(`customer:${customerId}`);
  await logAudit({
    module: 'customer-address',
    action: 'CREATE',
    entityId: address.id,
    entityLabel: address.title || `${address.houseNo}, ${address.societyName}`,
    after: { ...address },
  });
  return address;
}

export async function updateAddressAction(
  customerId: string,
  addressId: string,
  input: Partial<CustomerAddressInput>,
): Promise<NexusCustomerAddress> {
  await requireRootSession();
  const beforeCustomer = await fetchCustomer(customerId).catch(() => null);
  const before = beforeCustomer?.addresses.find((a) => a.id === addressId) ?? null;
  const address = await updateCustomerAddress(customerId, addressId, input);
  revalidatePath(`/customers/${customerId}`);
  updateTag(`customer:${customerId}`);
  await logAudit({
    module: 'customer-address',
    action: 'UPDATE',
    entityId: addressId,
    entityLabel: address.title || `${address.houseNo}, ${address.societyName}`,
    before: before ? { ...before } : undefined,
    after: { ...address },
  });
  return address;
}

// Archive, restore and move return a result instead of throwing: nexus refuses them for
// business reasons (a job still open at the address, …) and production Next.js would
// hide a thrown message.

export async function archiveAddressAction(customerId: string, addressId: string): Promise<ActionResult> {
  await requireRootSession();
  try {
    await archiveCustomerAddress(customerId, addressId);
  } catch (err) {
    return { ok: false, error: errorMessage(err) };
  }
  revalidatePath(`/customers/${customerId}`);
  updateTag(`customer:${customerId}`);
  await logAudit({
    module: 'customer-address',
    action: 'UPDATE',
    entityId: addressId,
    changes: { isDeleted: { old: false, new: true }, archiveReason: { old: null, new: 'ARCHIVED' } },
  });
  return { ok: true, data: null };
}

export async function restoreAddressAction(customerId: string, addressId: string): Promise<ActionResult> {
  await requireRootSession();
  try {
    await restoreCustomerAddress(customerId, addressId);
  } catch (err) {
    return { ok: false, error: errorMessage(err) };
  }
  revalidatePath(`/customers/${customerId}`);
  updateTag(`customer:${customerId}`);
  await logAudit({ module: 'customer-address', action: 'UPDATE', entityId: addressId, changes: { isDeleted: { old: true, new: false } } });
  return { ok: true, data: null };
}

/** The choices in the move dialog: devices at the address, and devices with no address
 *  (which can be placed at the new home in the same move). */
export async function devicesAtAddressAction(
  customerId: string,
  addressId: string,
): Promise<ActionResult<{ here: NexusDeviceSummary[]; unassigned: NexusDeviceSummary[] }>> {
  await requireRootSession();
  try {
    const all = await listAllDevicesForCustomer(customerId);
    return {
      ok: true,
      data: {
        here: all.filter((d) => d.address?.id === addressId),
        unassigned: all.filter((d) => !d.address),
      },
    };
  } catch (err) {
    return { ok: false, error: errorMessage(err) };
  }
}

export async function setDeviceAddressAction(customerId: string, deviceId: string, addressId: string): Promise<ActionResult> {
  await requireRootSession();
  try {
    await setDeviceAddressForCustomer(customerId, deviceId, addressId);
  } catch (err) {
    return { ok: false, error: errorMessage(err) };
  }
  revalidatePath(`/customers/${customerId}`);
  updateTag(`customer:${customerId}`);
  await logAudit({
    module: 'customer-device',
    action: 'UPDATE',
    entityId: deviceId,
    changes: { addressId: { old: null, new: addressId } },
  });
  return { ok: true, data: null };
}

export async function moveAddressAction(customerId: string, fromAddressId: string, input: MoveAddressInput): Promise<ActionResult> {
  await requireRootSession();
  try {
    await moveCustomerAddress(customerId, fromAddressId, input);
  } catch (err) {
    return { ok: false, error: errorMessage(err) };
  }
  revalidatePath(`/customers/${customerId}`);
  updateTag(`customer:${customerId}`);
  await logAudit({
    module: 'customer-address',
    action: 'UPDATE',
    entityId: fromAddressId,
    entityLabel: 'Move house',
    changes: {
      devicesMovedTo: { old: fromAddressId, new: input.toAddressId },
      deviceIds: { old: null, new: input.deviceIds ?? 'all at this address' },
      archiveOld: { old: null, new: input.archiveOld ?? true },
      ...(input.note && { note: { old: null, new: input.note } }),
    },
  });
  return { ok: true, data: null };
}
