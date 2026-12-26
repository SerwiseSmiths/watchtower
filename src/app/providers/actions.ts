'use server';

import { requireRootSession } from '@/lib/auth/require-root-session';

import { revalidatePath, updateTag } from 'next/cache';
import {
  createProvider,
  updateProvider,
  deleteProvider,
  fetchProvider,
  approveProviderBankAccount,
  fetchProviderDuty,
  lookupPhone,
  setProviderDuty,
  type NexusProviderDuty,
  type NexusProviderDetail,
  type NexusPhoneAccount,
  type ProviderInput,
} from '@/lib/nexus/providers';
import { listProviderTiers, type NexusProviderTier } from '@/lib/nexus/providerTiers';
import { autocompleteAddress, fetchPlaceDetails, type AddressPrediction } from '@/lib/nexus/geocode';
import { fetchProviderWalletHistory, payoutProviderWallet, type NexusWalletHistory } from '@/lib/nexus/wallet';
import { logAudit } from '@/lib/audit/log';
import { errorMessage, type ActionResult } from '@/lib/action-result';
import { ACCOUNT_DELETION_DISABLED, isAccountDeletionEnabled } from '@/lib/account-deletion';
import { updateProviderSignup, type NexusProviderSignup, type ProviderSignupStatus } from '@/lib/nexus/providerSignups';

function providerLabel(p: { firstName: string | null; lastName: string | null; phoneNo: string }): string {
  return [p.firstName, p.lastName].filter(Boolean).join(' ') || p.phoneNo;
}

export async function fetchProviderDetailAction(id: string): Promise<NexusProviderDetail> {
  await requireRootSession();
  return fetchProvider(id);
}

export async function fetchProviderTiersAction(): Promise<NexusProviderTier[]> {
  await requireRootSession();
  return listProviderTiers();
}

export async function lookupPhoneAction(phoneNo: string): Promise<NexusPhoneAccount | null> {
  await requireRootSession();
  return lookupPhone(phoneNo);
}

export async function createProviderAction(input: ProviderInput): Promise<ActionResult> {
  await requireRootSession();
  let provider: NexusProviderDetail;
  try {
    provider = await createProvider(input);
  } catch (err) {
    return { ok: false, error: errorMessage(err) };
  }
  revalidatePath('/providers');
  updateTag('providers');
  // nexus closes out any pending "Join Serwise" request for this phone number
  updateTag('provider-signups');
  if (input.convertCustomerId) {
    revalidatePath('/customers');
    updateTag('customers');
    updateTag(`customer:${provider.id}`);
  }
  await logAudit({
    module: 'provider',
    action: 'CREATE',
    entityId: provider.id,
    entityLabel: providerLabel(provider),
    after: { ...provider, ...(input.convertCustomerId && { convertedFrom: 'CUSTOMER' }) },
  });
  return { ok: true, data: null };
}

export async function updateProviderAction(
  id: string,
  input: Partial<ProviderInput> & { isActive?: boolean },
): Promise<ActionResult> {
  await requireRootSession();
  const before = await fetchProvider(id).catch(() => null);
  let provider: NexusProviderDetail;
  try {
    provider = await updateProvider(id, input);
  } catch (err) {
    return { ok: false, error: errorMessage(err) };
  }
  revalidatePath('/providers');
  updateTag('providers');
  updateTag(`provider:${id}`);
  await logAudit({
    module: 'provider',
    action: 'UPDATE',
    entityId: id,
    entityLabel: providerLabel(provider),
    before: before ? { ...before } : undefined,
    after: { ...provider },
  });
  return { ok: true, data: null };
}

export async function deleteProviderAction(id: string): Promise<ActionResult> {
  await requireRootSession();
  if (!isAccountDeletionEnabled()) return { ok: false, error: ACCOUNT_DELETION_DISABLED };
  const before = await fetchProvider(id).catch(() => null);
  try {
    await deleteProvider(id);
  } catch (err) {
    return { ok: false, error: errorMessage(err) };
  }
  revalidatePath('/providers');
  updateTag('providers');
  updateTag(`provider:${id}`);
  await logAudit({
    module: 'provider',
    action: 'DELETE',
    entityId: id,
    entityLabel: before ? providerLabel(before) : null,
    before: before ? { ...before } : undefined,
  });
  return { ok: true, data: null };
}

export async function setProviderSignupStatusAction(
  request: Pick<NexusProviderSignup, 'id' | 'firstName' | 'lastName' | 'phoneNo' | 'status'>,
  status: ProviderSignupStatus,
): Promise<NexusProviderSignup> {
  await requireRootSession();
  const updated = await updateProviderSignup(request.id, { status });
  revalidatePath('/providers');
  updateTag('provider-signups');
  await logAudit({
    module: 'provider-signup',
    action: 'UPDATE',
    entityId: request.id,
    entityLabel: [request.firstName, request.lastName].filter(Boolean).join(' ') || request.phoneNo,
    changes: { status: { old: request.status, new: status } },
  });
  return updated;
}

export async function searchAddressAction(query: string): Promise<AddressPrediction[]> {
  await requireRootSession();
  return autocompleteAddress(query);
}

export async function placeDetailsAction(placeId: string): Promise<AddressPrediction | null> {
  await requireRootSession();
  return fetchPlaceDetails(placeId).catch(() => null);
}

export async function approveProviderBankAccountAction(id: string): Promise<ActionResult> {
  await requireRootSession();
  try {
    await approveProviderBankAccount(id);
  } catch (err) {
    return { ok: false, error: errorMessage(err) };
  }
  revalidatePath('/providers');
  updateTag('providers');
  updateTag(`provider:${id}`);
  await logAudit({
    module: 'provider',
    action: 'UPDATE',
    entityId: id,
    entityLabel: 'Bank account approval',
    changes: { bankAccountApproved: { old: false, new: true } },
  });
  return { ok: true, data: null };
}

export async function fetchProviderLedgerAction(providerId: string, page = 1): Promise<NexusWalletHistory> {
  await requireRootSession();
  return fetchProviderWalletHistory(providerId, page);
}

export async function payoutProviderAction(
  providerId: string,
  amount: number,
  idempotencyKey: string,
  note?: string,
): Promise<ActionResult> {
  const session = await requireRootSession();
  try {
    await payoutProviderWallet(providerId, amount, idempotencyKey, note, `operator:${session.operatorId}`);
  } catch (err) {
    return { ok: false, error: errorMessage(err) };
  }
  revalidatePath('/providers');
  updateTag('providers');
  updateTag(`provider:${providerId}`);
  await logAudit({
    module: 'provider',
    action: 'UPDATE',
    entityId: providerId,
    entityLabel: 'Provider payout',
    changes: { walletPayout: { old: null, new: amount }, ...(note && { note: { old: null, new: note } }) },
  });
  return { ok: true, data: null };
}

export async function fetchProviderDutyAction(id: string): Promise<NexusProviderDuty> {
  await requireRootSession();
  return fetchProviderDuty(id);
}

// Switch a provider on/off duty on their behalf (e.g. they phoned in). Off
// withdraws their unanswered job offers, which nexus re-offers to others.
export async function setProviderDutyAction(
  provider: { id: string; firstName: string | null; lastName: string | null; phoneNo: string },
  isOnDuty: boolean,
): Promise<ActionResult<{ isOnDuty: boolean }>> {
  await requireRootSession();
  try {
    const duty = await setProviderDuty(provider.id, isOnDuty);
    revalidatePath('/providers');
    updateTag('providers');
    updateTag(`provider:${provider.id}`);
    await logAudit({
      module: 'provider',
      action: 'UPDATE',
      entityId: provider.id,
      entityLabel: providerLabel(provider),
      before: { isOnDuty: !isOnDuty },
      after: { isOnDuty: duty.isOnDuty },
    });
    return { ok: true, data: { isOnDuty: duty.isOnDuty } };
  } catch (err) {
    return { ok: false, error: errorMessage(err) };
  }
}
