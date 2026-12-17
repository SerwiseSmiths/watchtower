'use server';

import { requireRootSession } from '@/lib/auth/require-root-session';

import { revalidatePath, updateTag } from 'next/cache';
import { createCustomer, type NexusCustomerDetail, type CreateCustomerInput } from '@/lib/nexus/customers';
import { logAudit } from '@/lib/audit/log';
import { errorMessage, type ActionResult } from '@/lib/action-result';

export async function createCustomerAction(input: CreateCustomerInput): Promise<ActionResult> {
  await requireRootSession();
  let customer: NexusCustomerDetail;
  try {
    customer = await createCustomer(input);
  } catch (err) {
    return { ok: false, error: errorMessage(err) };
  }
  revalidatePath('/customers');
  updateTag('customers');
  await logAudit({
    module: 'customer',
    action: 'CREATE',
    entityId: customer.id,
    entityLabel: [customer.firstName, customer.lastName].filter(Boolean).join(' ') || customer.phoneNo,
    after: { ...customer },
  });
  return { ok: true, data: null };
}
