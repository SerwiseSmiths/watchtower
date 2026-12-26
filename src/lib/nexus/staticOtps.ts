import { nexusFetch } from './client';

/** A number that logs in to serwise, radix and the website with a fixed OTP instead of an
 *  SMS — see StaticOtp in nexus's schema.prisma. Doesn't affect watchtower's own login. */
export interface NexusStaticOtp {
  id: string;
  phoneNo: string;
  otp: string;
  label: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface StaticOtpInput {
  phoneNo: string;
  otp: string;
  label: string | null;
  isActive: boolean;
}

const jsonInit = (method: string, body: unknown): RequestInit => ({
  method,
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
});

export async function listStaticOtps(): Promise<NexusStaticOtp[]> {
  const body = await (await nexusFetch('/static-otps')).json();
  return body.data.staticOtps as NexusStaticOtp[];
}

export async function createStaticOtp(input: StaticOtpInput): Promise<NexusStaticOtp> {
  const body = await (await nexusFetch('/static-otps', jsonInit('POST', input))).json();
  return body.data.staticOtp as NexusStaticOtp;
}

export async function updateStaticOtp(id: string, input: Partial<StaticOtpInput>): Promise<NexusStaticOtp> {
  const body = await (await nexusFetch(`/static-otps/${encodeURIComponent(id)}`, jsonInit('PATCH', input))).json();
  return body.data.staticOtp as NexusStaticOtp;
}

export async function deleteStaticOtp(id: string): Promise<void> {
  await nexusFetch(`/static-otps/${encodeURIComponent(id)}`, { method: 'DELETE' });
}
