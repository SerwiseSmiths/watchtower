import { nexusFetch } from './client';

export type DeviceTypeKey = 'MASTER_PURIFIER' | 'AIR_CONDITIONER' | 'FRIDGE' | 'WASHING_MACHINE' | 'GEYSER';

export interface NexusProvider {
  id: string;
  firstName: string | null;
  lastName: string | null;
  phoneNo: string;
  email: string | null;
  avatar: string | null;
}

export interface NexusProviderAddress {
  houseNo?: string;
  addressLineOne?: string;
  addressLineTwo?: string;
  area?: string;
  city?: string;
  state?: string;
  pinCode?: string;
  country?: string;
  latitude?: number | string;
  longitude?: number | string;
}

export interface NexusProviderStats {
  complaintSuccess: number;
  overdue: number;
  walletBalance: number;
}

export interface NexusProviderBankAccount {
  bankName: string;
  accountNumber: string;
  ifscCode: string;
  accountHolderName: string;
  isApproved: boolean;
  approvedAt: string | null;
  lastChangedAt: string;
}

export interface NexusDeviceTypeGroupSummary {
  key: string;
  name: string;
  deviceTypes: DeviceTypeKey[];
}

export interface NexusProviderDetail {
  id: string;
  firstName: string | null;
  lastName: string | null;
  phoneNo: string;
  email: string | null;
  avatar: string | null;
  isActive: boolean;
  skillGroups: NexusDeviceTypeGroupSummary[];
  currentAddress: NexusProviderAddress | null;
  aadharAddress: NexusProviderAddress | null;
  adminNotes: string | null;
  /** Duty switch — only on-duty providers are auto-offered complaints (any hour). */
  isOnDuty: boolean;
  dutyChangedAt: string | null;
  providerTierId: string | null;
  providerTierName: string | null;
  providerTierColor: string | null;
  bankAccount: NexusProviderBankAccount | null;
  createdAt: string;
  updatedAt: string;
  stats: NexusProviderStats;
}

export interface ProviderBankAccountInput {
  bankName: string;
  accountNumber: string;
  ifscCode: string;
  accountHolderName: string;
}

export interface ProviderInput {
  firstName: string;
  lastName: string;
  phoneNo: string;
  email?: string;
  // Resolved to skillGroups server-side — picking any one device type from a
  // multi-type group grants the whole group as a skill (see nexus's
  // DeviceTypeGroupService.resolveGroupIdsForDeviceTypes).
  deviceTypes?: DeviceTypeKey[];
  currentAddress?: NexusProviderAddress;
  aadharAddress?: NexusProviderAddress;
  adminNotes?: string;
  providerTierId?: string | null;
  imageBase64?: string;
  imageMimeType?: string;
  bankAccount?: ProviderBankAccountInput;
  /** Create only: turn this existing customer into the provider instead of creating a new account. */
  convertCustomerId?: string;
}

/** The account that already holds a phone number. */
export interface NexusPhoneAccount {
  id: string;
  role: 'CUSTOMER' | 'PROVIDER' | 'ADMIN';
  isDeleted: boolean;
  firstName: string | null;
  lastName: string | null;
  email: string | null;
  avatar: string | null;
  walletBalance: number;
  /** What stops a customer being converted, e.g. "2 open bookings". Empty when they can be. */
  conversionBlockers: string[];
}

export async function lookupPhone(phoneNo: string): Promise<NexusPhoneAccount | null> {
  const res = await nexusFetch(`/user/phone-lookup?phoneNo=${encodeURIComponent(phoneNo)}`);
  const body = await res.json();
  return body.data.account as NexusPhoneAccount | null;
}

/** Lists active providers for a reassignment picker — nexus's ADMIN-only /user/providers. */
export async function listProviders(search?: string): Promise<NexusProvider[]> {
  const query = search ? `?search=${encodeURIComponent(search)}` : '';
  const res = await nexusFetch(`/user/providers${query}`, {}, { tags: ['providers'] });
  const body = await res.json();
  return body.data.providers as NexusProvider[];
}

/** Full provider detail + stats (complaintSuccess, overdue, walletBalance) for the Providers table. */
export async function fetchAllProviders(search?: string): Promise<NexusProviderDetail[]> {
  const params = new URLSearchParams({ withStats: 'true' });
  if (search) params.set('search', search);
  const res = await nexusFetch(`/user/providers?${params.toString()}`, {}, { tags: ['providers'] });
  const body = await res.json();
  return body.data.providers as NexusProviderDetail[];
}

export async function fetchProvider(id: string): Promise<NexusProviderDetail> {
  const res = await nexusFetch(`/user/providers/${id}`, {}, { tags: ['providers', `provider:${id}`] });
  const body = await res.json();
  return body.data.provider as NexusProviderDetail;
}

export async function createProvider(input: ProviderInput): Promise<NexusProviderDetail> {
  const res = await nexusFetch('/user/providers', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  const body = await res.json();
  return body.data.provider as NexusProviderDetail;
}

export async function updateProvider(id: string, input: Partial<ProviderInput> & { isActive?: boolean }): Promise<NexusProviderDetail> {
  const res = await nexusFetch(`/user/providers/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  const body = await res.json();
  return body.data.provider as NexusProviderDetail;
}

/** Soft delete; frees the phone number and re-offers their unanswered jobs. Throws nexus's
 *  reason when refused (accepted job still open, unpaid payout request). */
export async function deleteProvider(id: string): Promise<void> {
  await nexusFetch(`/user/providers/${id}`, { method: 'DELETE' });
}

export async function approveProviderBankAccount(id: string): Promise<NexusProviderBankAccount> {
  const res = await nexusFetch(`/user/providers/${id}/bank-account/approve`, { method: 'PATCH' });
  const body = await res.json();
  return body.data.bankAccount as NexusProviderBankAccount;
}

// ─── Duty switch ─────────────────────────────────────────────────────────────

export type DutyActor = 'PROVIDER' | 'ADMIN' | 'AUTO';

export interface NexusDutySession {
  id: string;
  startedAt: string;
  endedAt: string | null;
  startedBy: DutyActor;
  endedBy: DutyActor | null;
}

export interface NexusProviderDuty {
  isOnDuty: boolean;
  dutyChangedAt: string | null;
  /** Start of the current on-duty stretch; null while off duty. */
  onDutySince: string | null;
  /** Offers let expire in a row — enough of them switches the provider off automatically. */
  consecutiveMissedOffers: number;
  sessions: NexusDutySession[];
}

export async function fetchProviderDuty(id: string, days = 30): Promise<NexusProviderDuty> {
  const res = await nexusFetch(`/user/providers/${id}/duty?days=${days}`);
  const body = await res.json();
  return body.data as NexusProviderDuty;
}

// Same effect as the provider's own switch in radix: off withdraws their
// unanswered offers (re-offered to others); on offers them waiting complaints.
export async function setProviderDuty(id: string, isOnDuty: boolean): Promise<Omit<NexusProviderDuty, 'sessions'>> {
  const res = await nexusFetch(`/user/providers/${id}/duty`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ isOnDuty }),
  });
  const body = await res.json();
  return body.data as Omit<NexusProviderDuty, 'sessions'>;
}
