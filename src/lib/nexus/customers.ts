import { nexusFetch } from './client';

export interface NexusCustomerAddress {
  id: string;
  title: string | null;
  houseNo: string;
  societyName: string;
  addressLineOne: string | null;
  addressLineTwo: string | null;
  area: string | null;
  pinCode: string | null;
  city: string | null;
  state: string | null;
  country: string;
  // nexus returns numbers since 2026-11-27; older responses sent strings.
  latitude: number | string | null;
  longitude: number | string | null;
  directionNote: string | null;
  isDeleted: boolean;
  /** Why it was archived. Null while active, and on addresses archived before 2026-12-19. */
  archiveReason: AddressArchiveReason | null;
  archivedAt: string | null;
  createdAt: string;
}

/** MOVED: the customer moved house. ARCHIVED: set aside by them or an admin. DELETED: the customer's own delete. */
export type AddressArchiveReason = 'MOVED' | 'ARCHIVED' | 'DELETED';

/** One move house: devices went from one of the customer's addresses to another. */
export interface NexusAddressTransfer {
  id: string;
  fromAddress: NexusCustomerAddress;
  toAddress: NexusCustomerAddress;
  deviceIds: string[];
  /** A user id, or "watchtower-admin" for moves made here. */
  actorId: string;
  actorRole: 'CUSTOMER' | 'PROVIDER' | 'ADMIN';
  note: string | null;
  createdAt: string;
}

export interface MoveAddressInput {
  toAddressId: string;
  /** Omitted = every device at the old address. */
  deviceIds?: string[];
  /** Archive the old address as MOVED. Nexus defaults to true. */
  archiveOld?: boolean;
  note?: string;
}

export interface NexusCustomerListItem {
  id: string;
  firstName: string | null;
  lastName: string | null;
  phoneNo: string;
  email: string | null;
  avatar: string | null;
  createdAt: string;
  pinCode: string | null;
  location: string | null;
  walletBalance: number;
}

export interface NexusCustomerDetail {
  id: string;
  firstName: string | null;
  lastName: string | null;
  phoneNo: string;
  email: string | null;
  avatar: string | null;
  createdAt: string;
  updatedAt: string;
  addresses: NexusCustomerAddress[];
  walletBalance: number;
}

export async function fetchAllCustomers(search?: string): Promise<NexusCustomerListItem[]> {
  const query = search ? `?search=${encodeURIComponent(search)}` : '';
  const res = await nexusFetch(`/user/customers${query}`, {}, { tags: ['customers'] });
  const body = await res.json();
  return body.data.customers as NexusCustomerListItem[];
}

export async function fetchCustomer(id: string): Promise<NexusCustomerDetail> {
  const res = await nexusFetch(`/user/customers/${id}`, {}, { tags: ['customers', `customer:${id}`] });
  const body = await res.json();
  return body.data.customer as NexusCustomerDetail;
}

export interface CreateCustomerInput {
  firstName: string;
  lastName: string;
  phoneNo: string;
  email?: string;
}

export async function createCustomer(input: CreateCustomerInput): Promise<NexusCustomerDetail> {
  const res = await nexusFetch('/user/customers', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  const body = await res.json();
  return body.data.customer as NexusCustomerDetail;
}

export interface UpdateCustomerInput {
  firstName?: string;
  lastName?: string;
  phoneNo?: string;
  /** '' removes it */
  email?: string;
  imageBase64?: string;
  imageMimeType?: string;
}

export async function updateCustomer(id: string, input: UpdateCustomerInput): Promise<NexusCustomerDetail> {
  const res = await nexusFetch(`/user/customers/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  const body = await res.json();
  return body.data.customer as NexusCustomerDetail;
}

/** Soft delete; frees the phone number. Throws nexus's reason when refused (open ticket, …). */
export async function deleteCustomer(id: string): Promise<void> {
  await nexusFetch(`/user/customers/${id}`, { method: 'DELETE' });
}

export interface CustomerAddressInput {
  title?: string;
  houseNo: string;
  societyName: string;
  addressLineOne?: string;
  addressLineTwo?: string;
  area?: string;
  pinCode?: string;
  city?: string;
  state?: string;
  country?: string;
  latitude?: number | string;
  longitude?: number | string;
  directionNote?: string;
}

export async function createCustomerAddress(customerId: string, input: CustomerAddressInput): Promise<NexusCustomerAddress> {
  const res = await nexusFetch(`/user/customers/${customerId}/addresses`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  const body = await res.json();
  return body.data.address as NexusCustomerAddress;
}

export async function updateCustomerAddress(
  customerId: string,
  addressId: string,
  input: Partial<CustomerAddressInput>,
): Promise<NexusCustomerAddress> {
  const res = await nexusFetch(`/user/customers/${customerId}/addresses/${addressId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  const body = await res.json();
  return body.data.address as NexusCustomerAddress;
}

export async function archiveCustomerAddress(customerId: string, addressId: string): Promise<void> {
  await nexusFetch(`/user/customers/${customerId}/addresses/${addressId}/archive`, { method: 'PATCH' });
}

export async function restoreCustomerAddress(customerId: string, addressId: string): Promise<void> {
  await nexusFetch(`/user/customers/${customerId}/addresses/${addressId}/restore`, { method: 'PATCH' });
}

/** Move house: the customer's devices go from `fromAddressId` to `input.toAddressId`, and the
 *  old address is archived as MOVED unless archiveOld is false. Throws nexus's message on a
 *  rule violation (open job, device not at that address, …). */
export async function moveCustomerAddress(customerId: string, fromAddressId: string, input: MoveAddressInput): Promise<void> {
  await nexusFetch(`/user/customers/${customerId}/addresses/${fromAddressId}/move`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
}

export async function fetchCustomerAddressTransfers(customerId: string): Promise<NexusAddressTransfer[]> {
  const res = await nexusFetch(`/user/customers/${customerId}/address-transfers`, {}, { tags: [`customer:${customerId}`] });
  const body = await res.json();
  return body.data.transfers as NexusAddressTransfer[];
}
