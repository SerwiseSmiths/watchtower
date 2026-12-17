import { nexusFetch } from './client';

export interface AddressPrediction {
  placeId: string;
  description: string;
  mainText: string;
  secondaryText: string;
  lat: number;
  lng: number;
  types: string[];
  // Structured fields — only present on reverse-geocode and place-details results.
  area?: string;
  city?: string;
  state?: string;
  country?: string;
  pinCode?: string;
}

/** `near` ranks places around that point first (nexus defaults to Surat). */
export async function autocompleteAddress(input: string, near?: { lat: number; lng: number }): Promise<AddressPrediction[]> {
  if (input.trim().length < 3) return [];
  const bias = near ? `&lat=${near.lat}&lng=${near.lng}` : '';
  const res = await nexusFetch(`/address/autocomplete?input=${encodeURIComponent(input)}${bias}`);
  const body = await res.json();
  return body.data?.predictions ?? [];
}

export async function fetchPlaceDetails(placeId: string): Promise<AddressPrediction | null> {
  const res = await nexusFetch(`/address/place-details?placeId=${encodeURIComponent(placeId)}`);
  const body = await res.json();
  return body.data?.prediction ?? null;
}

export async function reverseGeocodeAddress(lat: number, lng: number): Promise<AddressPrediction | null> {
  const res = await nexusFetch(`/address/reverse-geocode?lat=${lat}&lng=${lng}`);
  const body = await res.json();
  return body.data?.prediction ?? null;
}
