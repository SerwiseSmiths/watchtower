'use server';

import { revalidatePath } from 'next/cache';
import { errorMessage, type ActionResult } from '@/lib/action-result';
import { diffFields, logAudit } from '@/lib/audit/log';
import { requireRootSession } from '@/lib/auth/require-root-session';
import {
  createStaticOtp,
  deleteStaticOtp,
  listStaticOtps,
  updateStaticOtp,
  type NexusStaticOtp,
  type StaticOtpInput,
} from '@/lib/nexus/staticOtps';

const MODULE = 'static-otp';

/** What the audit log keeps — never the code itself. */
const auditFields = ({ phoneNo, label, isActive }: NexusStaticOtp) => ({ phoneNo, label, isActive });

const findStaticOtp = async (id: string) => (await listStaticOtps()).find((row) => row.id === id);

export async function createStaticOtpAction(input: StaticOtpInput): Promise<ActionResult> {
  await requireRootSession();
  try {
    const created = await createStaticOtp(input);
    await logAudit({ module: MODULE, action: 'CREATE', entityId: created.id, entityLabel: created.phoneNo, after: auditFields(created) });
    revalidatePath('/static-otps');
    return { ok: true, data: null };
  } catch (err) {
    return { ok: false, error: errorMessage(err) };
  }
}

export async function updateStaticOtpAction(id: string, input: Partial<StaticOtpInput>): Promise<ActionResult> {
  await requireRootSession();
  try {
    const before = await findStaticOtp(id);
    const updated = await updateStaticOtp(id, input);
    await logAudit({
      module: MODULE,
      action: 'UPDATE',
      entityId: id,
      entityLabel: updated.phoneNo,
      changes: {
        ...diffFields(before && auditFields(before), auditFields(updated)),
        ...(before?.otp !== updated.otp && { otp: { old: '(hidden)', new: '(changed)' } }),
      },
    });
    revalidatePath('/static-otps');
    return { ok: true, data: null };
  } catch (err) {
    return { ok: false, error: errorMessage(err) };
  }
}

export async function deleteStaticOtpAction(id: string): Promise<ActionResult> {
  await requireRootSession();
  try {
    const before = await findStaticOtp(id);
    await deleteStaticOtp(id);
    await logAudit({ module: MODULE, action: 'DELETE', entityId: id, entityLabel: before?.phoneNo, before: before && auditFields(before) });
    revalidatePath('/static-otps');
    return { ok: true, data: null };
  } catch (err) {
    return { ok: false, error: errorMessage(err) };
  }
}
