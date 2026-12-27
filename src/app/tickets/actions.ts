'use server';

import { requireRootSession } from '@/lib/auth/require-root-session';

import { revalidatePath, updateTag } from 'next/cache';
import { errorMessage, type ActionResult } from '@/lib/action-result';
import { setComplaintStage, linkDeviceToComplaint, assignProvider, respondToQuote, addQuote, createComplaint, reopenComplaint, nudgeComplaintOnWhatsApp, recordCashPayment, completeService, type CashCollectedBy, type CreateComplaintInput, type NexusComplaint, type AddQuoteItemInput } from '@/lib/nexus/complaints';
import { addDeviceForCustomer, listDevicesForCustomer, type DeviceKey, type NexusDeviceSummary } from '@/lib/nexus/devices';
import { listProviders, type NexusProvider } from '@/lib/nexus/providers';
import { fetchAllCustomers, fetchCustomer, type NexusCustomerListItem, type NexusCustomerDetail } from '@/lib/nexus/customers';
import { listParts, getPart, type NexusServicePart } from '@/lib/nexus/parts';
import { logAudit } from '@/lib/audit/log';
import { NexusError } from '@/lib/nexus/client';
import { fetchWhatsAppStatus, startWhatsAppPairing, logoutWhatsApp, type WhatsAppStatus } from '@/lib/nexus/whatsapp';

export async function bypassEntrance(complaintId: string) {
  await requireRootSession();
  await setComplaintStage(complaintId, 'QR_VALIDATED');
  revalidatePath('/tickets');
  updateTag('complaints');
  await logAudit({ module: 'ticket', action: 'UPDATE', entityId: complaintId, changes: { stage: { old: 'ENTRANCE', new: 'QR_VALIDATED' } } });
}

// WhatsApp, quote and cash actions return an ActionResult instead of throwing so the UI
// gets nexus's actual reason (see lib/action-result.ts).

/** Nudges the customer on WhatsApp to track an open ticket in the app. Nexus owns
 *  the message, the closed-ticket check, and the actual WhatsApp send. */
export async function nudgeCustomerOnWhatsApp(complaintId: string): Promise<ActionResult & { notConnected?: boolean }> {
  await requireRootSession();
  try {
    await nudgeComplaintOnWhatsApp(complaintId);
  } catch (err) {
    const error = errorMessage(err);
    // Also covers the number being unlinked from the phone since the page loaded.
    const status = await fetchWhatsAppStatus().catch(() => null);
    return { ok: false, error, notConnected: status ? !status.connected : false };
  }
  revalidatePath('/tickets');
  updateTag('complaints');
  await logAudit({
    module: 'ticket',
    action: 'UPDATE',
    entityId: complaintId,
    changes: { whatsappNudge: { old: null, new: new Date().toISOString() } },
  });
  return { ok: true, data: null };
}

export async function getWhatsAppStatusAction(): Promise<ActionResult<WhatsAppStatus>> {
  await requireRootSession();
  try {
    return { ok: true, data: await fetchWhatsAppStatus() };
  } catch (err) {
    return { ok: false, error: errorMessage(err) };
  }
}

export async function startWhatsAppPairingAction(phone: string): Promise<ActionResult<{ code: string }>> {
  await requireRootSession();
  try {
    const code = await startWhatsAppPairing(phone);
    await logAudit({ module: 'whatsapp', action: 'UPDATE', entityId: 'sender', changes: { linkStarted: { old: null, new: phone } } });
    return { ok: true, data: { code } };
  } catch (err) {
    return { ok: false, error: errorMessage(err) };
  }
}

export async function logoutWhatsAppAction(): Promise<ActionResult> {
  await requireRootSession();
  try {
    const before = await fetchWhatsAppStatus().catch(() => null);
    await logoutWhatsApp();
    await logAudit({ module: 'whatsapp', action: 'UPDATE', entityId: 'sender', changes: { number: { old: before?.number ?? null, new: null } } });
    return { ok: true, data: null };
  } catch (err) {
    return { ok: false, error: errorMessage(err) };
  }
}

export interface AddApplianceInput {
  complaintId: string;
  customerId: string;
  addressId: string | null;
  deviceKey: DeviceKey;
  metadata: Record<string, unknown>;
}

/** Creates the device for the customer, then links it to this ticket — the same two
 *  effects a provider gets from radix's add-appliance flow followed by identifying
 *  the device on-site. */
export async function addAppliance(input: AddApplianceInput) {
  await requireRootSession();
  const device = await addDeviceForCustomer({
    targetUserId: input.customerId,
    deviceKey: input.deviceKey,
    addressId: input.addressId ?? undefined,
    metadata: input.metadata,
  });
  await linkDeviceToComplaint(input.complaintId, device.id);
  revalidatePath('/tickets');
  updateTag('complaints');
  await logAudit({ module: 'ticket', action: 'UPDATE', entityId: input.complaintId, changes: { device: { old: null, new: device.deviceKey } } });
}

export async function fetchCustomerDevices(customerId: string, deviceKey: DeviceKey): Promise<NexusDeviceSummary[]> {
  await requireRootSession();
  return listDevicesForCustomer(customerId, deviceKey);
}

export async function linkExistingAppliance(complaintId: string, deviceId: string, deviceKey: string) {
  await requireRootSession();
  await linkDeviceToComplaint(complaintId, deviceId);
  revalidatePath('/tickets');
  updateTag('complaints');
  await logAudit({ module: 'ticket', action: 'UPDATE', entityId: complaintId, changes: { device: { old: null, new: deviceKey } } });
}

export async function fetchProviders(search?: string): Promise<NexusProvider[]> {
  await requireRootSession();
  return listProviders(search);
}

export async function reassignProvider(complaintId: string, providerId: string, force = false) {
  await requireRootSession();
  await assignProvider(complaintId, providerId, force);
  revalidatePath('/tickets');
  updateTag('complaints');
  await logAudit({
    module: 'ticket',
    action: 'UPDATE',
    entityId: complaintId,
    changes: {
      providerId: { old: null, new: providerId },
      ...(force && { assignmentMode: { old: null, new: 'FORCE' } }),
    },
  });
}

export async function respondToQuoteAction(
  complaintId: string,
  approved: boolean,
  rejectionReason?: string,
): Promise<ActionResult> {
  await requireRootSession();
  try {
    await respondToQuote(complaintId, approved, rejectionReason);
  } catch (err) {
    return { ok: false, error: errorMessage(err) };
  }
  revalidatePath('/tickets');
  updateTag('complaints');
  await logAudit({
    module: 'ticket',
    action: 'UPDATE',
    entityId: complaintId,
    changes: { quoteStatus: { old: 'PENDING', new: approved ? 'APPROVED' : 'REJECTED' }, ...(rejectionReason && { rejectionReason: { old: null, new: rejectionReason } }) },
  });
  return { ok: true, data: null };
}

export async function fetchServiceParts(deviceType?: string): Promise<NexusServicePart[]> {
  await requireRootSession();
  return listParts(deviceType);
}

export async function fetchServicePart(documentId: string): Promise<NexusServicePart | null> {
  await requireRootSession();
  return getPart(documentId);
}

/** `previousTotal` = editing a pending quote (nexus §6.7) — recorded as the audit entry's old value. */
export async function addQuoteAction(
  complaintId: string,
  items: AddQuoteItemInput[],
  notes?: string,
  previousTotal?: number,
): Promise<ActionResult<NexusComplaint>> {
  await requireRootSession();
  let complaint: NexusComplaint;
  try {
    complaint = await addQuote(complaintId, items, notes);
  } catch (err) {
    return { ok: false, error: errorMessage(err) };
  }
  revalidatePath('/tickets');
  updateTag('complaints');
  // Read the total nexus actually persisted, not what these items summed to
  // client-side — catalogue items get re-priced from the CMS server-side, so
  // the submitted total and the real one can differ.
  const totalAmount = complaint.quote?.totalAmount ?? items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
  await logAudit({
    module: 'ticket',
    action: 'UPDATE',
    entityId: complaintId,
    changes: { quote: { old: previousTotal ?? null, new: totalAmount } },
  });
  return { ok: true, data: complaint };
}

export async function searchCustomers(search?: string): Promise<NexusCustomerListItem[]> {
  await requireRootSession();
  return fetchAllCustomers(search);
}

export async function fetchCustomerDetail(customerId: string): Promise<NexusCustomerDetail> {
  await requireRootSession();
  return fetchCustomer(customerId);
}

export async function createTicketAction(input: CreateComplaintInput): Promise<NexusComplaint[]> {
  await requireRootSession();
  const complaints = await createComplaint(input);
  revalidatePath('/tickets');
  updateTag('complaints');
  for (const complaint of complaints) {
    await logAudit({ module: 'ticket', action: 'CREATE', entityId: complaint.id, entityLabel: complaint.title, after: { ...complaint } });
  }
  return complaints;
}

export async function cancelTicketAction(complaintId: string, reason?: string) {
  await requireRootSession();
  await setComplaintStage(complaintId, 'REJECTED', reason);
  revalidatePath('/tickets');
  updateTag('complaints');
  await logAudit({
    module: 'ticket',
    action: 'UPDATE',
    entityId: complaintId,
    changes: { stage: { old: null, new: 'REJECTED' }, ...(reason && { rejectionReason: { old: null, new: reason } }) },
  });
}

/** Provider finished the repair but didn't mark it in radix — moves IN_PROGRESS → PAYMENT. */
export async function completeWorkAction(complaintId: string): Promise<ActionResult> {
  await requireRootSession();
  try {
    await completeService(complaintId);
  } catch (err) {
    return { ok: false, error: errorMessage(err) };
  }
  revalidatePath('/tickets');
  updateTag('complaints');
  await logAudit({ module: 'ticket', action: 'UPDATE', entityId: complaintId, changes: { stage: { old: 'IN_PROGRESS', new: 'PAYMENT' } } });
  return { ok: true, data: null };
}

/** Cash payment for what's still due, received by the office (COMPANY) or by the provider on-site (PROVIDER).
 *  Returns a result (not a throw) so the UI can show nexus's actual reason — e.g. the customer
 *  already paid the provider's UPI QR. */
export async function recordCashPaymentAction(
  complaintId: string,
  amount: number,
  collectedBy: CashCollectedBy,
  note?: string,
): Promise<ActionResult> {
  await requireRootSession();
  try {
    await recordCashPayment(complaintId, collectedBy, amount, note);
  } catch (err) {
    return { ok: false, error: errorMessage(err) };
  }
  revalidatePath('/tickets');
  updateTag('complaints');
  await logAudit({
    module: 'ticket',
    action: 'UPDATE',
    entityId: complaintId,
    changes: {
      stage: { old: 'PAYMENT', new: 'COMPLETED' },
      cashPayment: { old: null, new: amount },
      cashCollectedBy: { old: null, new: collectedBy },
      ...(note && { cashPaymentNote: { old: null, new: note } }),
    },
  });
  return { ok: true, data: null };
}

/** Reopen result. When the ticket's address has since been archived (the customer moved),
 *  nexus refuses with ADDRESS_ARCHIVED and the customer's active addresses come back as
 *  `addresses`, so the admin can pick where the new visit goes and retry with `addressId`. */
export type ReopenResult =
  | { ok: true; data: null }
  | { ok: false; error: string; addresses?: { id: string; label: string }[] };

export async function reopenTicketAction(complaintId: string, customerId: string, addressId?: string): Promise<ReopenResult> {
  await requireRootSession();
  let complaint: NexusComplaint;
  try {
    complaint = await reopenComplaint(complaintId, addressId);
  } catch (err) {
    const error = errorMessage(err);
    const archived = err instanceof NexusError && (err.data as { code?: string } | null)?.code === 'ADDRESS_ARCHIVED';
    if (!archived) return { ok: false, error };
    const customer = await fetchCustomer(customerId).catch(() => null);
    const addresses = (customer?.addresses ?? [])
      .filter((a) => !a.isDeleted)
      .map((a) => ({ id: a.id, label: [a.title, a.houseNo, a.societyName].map((s) => s?.trim()).filter(Boolean).join(', ') }));
    return { ok: false, error, addresses };
  }
  revalidatePath('/tickets');
  updateTag('complaints');
  await logAudit({
    module: 'ticket',
    action: 'CREATE',
    entityId: complaint.id,
    entityLabel: complaint.title,
    after: { ...complaint, reopenedFromComplaintId: complaintId },
  });
  return { ok: true, data: null };
}
