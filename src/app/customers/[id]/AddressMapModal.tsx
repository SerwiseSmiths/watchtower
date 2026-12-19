'use client';

import { useEffect, useRef, useState, type CSSProperties } from 'react';
import dynamic from 'next/dynamic';
import type { NexusCustomerAddress, CustomerAddressInput } from '@/lib/nexus/customers';
import type { AddressPrediction } from '@/lib/nexus/geocode';
import { searchAddressAction, reverseGeocodeAction, placeDetailsAction } from './actions';

const AddressMap = dynamic(() => import('./AddressMap'), { ssr: false });

// Default center — Surat, matching this project's primary service area — used
// only until the admin searches or drops the pin somewhere real.
const DEFAULT_LAT = 21.1702;
const DEFAULT_LNG = 72.8311;

type SaveAs = 'Home' | 'Office' | 'Other';

const inputStyle: CSSProperties = {
  width: '100%',
  background: '#E5E5E5',
  border: '1px solid #E5E5E5',
  borderRadius: 6,
  padding: '11px',
  fontSize: 14,
  fontWeight: 600,
  letterSpacing: '-0.03em',
  color: '#000000',
  outline: 'none',
};

const labelStyle: CSSProperties = { fontSize: 12, fontWeight: 600, letterSpacing: '-0.03em', color: '#454545', marginBottom: 4 };

type DerivedLocation = { area?: string; city?: string; state?: string; country?: string; pinCode?: string };

/** Prefers the structured fields nexus extracts from Ola's reverse-geocode
 *  address_components; falls back to splitting the free-text address (Indian
 *  addresses end "…, City, State, 395007, India", so the pincode is pulled out
 *  first or every field shifts by one). */
function deriveLocation(prediction: AddressPrediction): DerivedLocation {
  const parts = (prediction.secondaryText || prediction.description).split(',').map((p) => p.trim()).filter(Boolean);
  const pinIndex = parts.findIndex((p) => /^\d{6}$/.test(p));
  const pinFromText = pinIndex >= 0 ? parts.splice(pinIndex, 1)[0] : undefined;
  return {
    area: prediction.area,
    city: prediction.city ?? parts[parts.length - 3] ?? parts[0],
    state: prediction.state ?? parts[parts.length - 2],
    country: prediction.country ?? parts[parts.length - 1],
    pinCode: prediction.pinCode ?? pinFromText,
  };
}

export default function AddressMapModal({
  initial,
  onSave,
  onDelete,
  onCancel,
  saving,
}: {
  initial: Partial<NexusCustomerAddress>;
  onSave: (input: CustomerAddressInput) => void;
  onDelete?: () => void;
  onCancel: () => void;
  saving: boolean;
}) {
  const [saveAs, setSaveAs] = useState<SaveAs>((initial.title as SaveAs) ?? 'Home');
  const [houseNo, setHouseNo] = useState(initial.houseNo ?? '');
  // Same field layout as serwise's SaveAddressModal: the typed street goes in
  // societyName, the full map-resolved address goes in addressLineOne.
  const [street, setStreet] = useState(initial.societyName && initial.societyName !== initial.houseNo ? initial.societyName : '');
  const [autofillText, setAutofillText] = useState(
    initial.addressLineOne && initial.city && initial.addressLineOne.includes(initial.city)
      ? initial.addressLineOne
      : [initial.addressLineOne, initial.area, initial.city, initial.state].filter(Boolean).join(', '),
  );
  const [placeName, setPlaceName] = useState('');
  const streetTyped = useRef(false);
  const [directionNote, setDirectionNote] = useState(initial.directionNote ?? '');
  const [lat, setLat] = useState(initial.latitude ? Number(initial.latitude) : DEFAULT_LAT);
  const [lng, setLng] = useState(initial.longitude ? Number(initial.longitude) : DEFAULT_LNG);
  // False while the map only shows the default city view — that point is never saved as the address
  const [located, setLocated] = useState(Boolean(initial.latitude && initial.longitude));
  const [moved, setMoved] = useState(false);
  const [location, setLocation] = useState<DerivedLocation>({
    area: initial.area ?? undefined,
    city: initial.city ?? undefined,
    state: initial.state ?? undefined,
    country: initial.country ?? undefined,
    pinCode: initial.pinCode ?? undefined,
  });

  const [resolving, setResolving] = useState(false);
  const [query, setQuery] = useState('');
  const [predictions, setPredictions] = useState<AddressPrediction[]>([]);
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Only the newest search / location lookup may update the form; late answers are dropped
  const searchSeq = useRef(0);
  const lookupSeq = useRef(0);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (boxRef.current && !boxRef.current.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  function handleSearchChange(text: string) {
    setQuery(text);
    cancelSearch();
    const seq = searchSeq.current;
    debounceRef.current = setTimeout(async () => {
      const results = await searchAddressAction(text, { lat, lng });
      if (seq !== searchSeq.current) return;
      setPredictions(results);
      setOpen(results.length > 0);
    }, 300);
  }

  function cancelSearch() {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    searchSeq.current++;
  }

  function movePin(newLat: number, newLng: number) {
    setLat(newLat);
    setLng(newLng);
    setLocated(true);
    setMoved(true);
  }

  async function selectPrediction(prediction: AddressPrediction) {
    cancelSearch();
    const seq = ++lookupSeq.current;
    movePin(prediction.lat, prediction.lng);
    setAutofillText(prediction.description);
    setPlaceName(prediction.mainText);
    if (!streetTyped.current) setStreet(prediction.mainText);
    setLocation(deriveLocation(prediction));
    setQuery('');
    setPredictions([]);
    setOpen(false);
    // Autocomplete carries no structured fields — place details returns the
    // exact point plus city/state/pincode.
    setResolving(true);
    try {
      const details = await placeDetailsAction(prediction.placeId);
      const structured = details ?? (await reverseGeocodeAction(prediction.lat, prediction.lng));
      if (seq !== lookupSeq.current) return;
      if (details) movePin(details.lat, details.lng);
      if (structured) setLocation(deriveLocation({ ...structured, secondaryText: prediction.secondaryText, description: prediction.description }));
    } finally {
      if (seq === lookupSeq.current) setResolving(false);
    }
  }

  async function handleMapChange(newLat: number, newLng: number) {
    const seq = ++lookupSeq.current;
    movePin(newLat, newLng);
    setResolving(true);
    try {
      const prediction = await reverseGeocodeAction(newLat, newLng).catch(() => null);
      if (seq !== lookupSeq.current) return;
      // No match: clear the old place rather than pair its text with the new pin
      setAutofillText(prediction?.description ?? '');
      setPlaceName(prediction?.mainText ?? '');
      setLocation(prediction ? deriveLocation(prediction) : {});
    } finally {
      if (seq === lookupSeq.current) setResolving(false);
    }
  }

  function submit() {
    // On edit, a part the new location doesn't have is blanked so the old one isn't left behind
    const part = (value?: string) => value || (initial.id && moved ? '' : undefined);
    onSave({
      title: saveAs,
      houseNo,
      societyName: street.trim() || placeName || houseNo || 'Address',
      addressLineOne: part(autofillText),
      area: part(location.area),
      city: part(location.city),
      state: part(location.state),
      country: location.country,
      pinCode: part(location.pinCode),
      ...(located && { latitude: String(lat), longitude: String(lng) }),
      directionNote: directionNote || undefined,
    });
  }

  // A new address needs a real location; old ones saved without one can still be edited
  const canSave = houseNo.trim().length > 0 && !resolving && (located || Boolean(initial.id));

  const heading = initial.id ? 'Edit Address' : 'Add Address';

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 60, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(0,0,0,0.45)' }}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={heading}
        style={{ width: 772, maxHeight: '96vh', overflowY: 'auto', background: '#FFFFFF', border: '2px solid #E5E5E5', borderRadius: 10, padding: 20 }}
      >
        <div className="d-flex justify-content-between align-items-center" style={{ marginBottom: 15 }}>
          <span style={{ fontSize: 22, fontWeight: 700, letterSpacing: '-0.03em', color: '#181818', lineHeight: 1.2 }}>{heading}</span>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close"
            className="d-flex align-items-center justify-content-center"
            style={{ width: 32, height: 32, background: '#F2F2F2', border: 'none', borderRadius: '50%', flexShrink: 0 }}
          >
            <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
              <path d="M1 1l10 10M11 1L1 11" stroke="#181818" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        <div className="d-flex" style={{ gap: 19 }}>
          <div style={{ width: 375, height: 502, borderRadius: 5, position: 'relative', flexShrink: 0 }}>
            {/* Leaflet panes/controls use z-index 400–1000; isolate them so the
                search overlay below can sit on top once tiles load. */}
            <div style={{ position: 'absolute', inset: 0, zIndex: 0, isolation: 'isolate' }}>
              <AddressMap lat={lat} lng={lng} onChange={handleMapChange} />
            </div>

            <div
              ref={boxRef}
              style={{ position: 'absolute', top: 15, left: 15, right: 15, zIndex: 1 }}
            >
              <div className="d-flex align-items-center" style={{ background: '#FFFFFF', borderRadius: 5, padding: '12px 15px', gap: 9, boxShadow: '0 2px 8px rgba(0,0,0,0.15)' }}>
                <svg width="17" height="17" viewBox="0 0 17 17" fill="none" aria-hidden="true" style={{ flexShrink: 0 }}>
                  <circle cx="7" cy="7" r="5.5" stroke="#000" strokeWidth="2" />
                  <path d="M11 11l4.5 4.5" stroke="#000" strokeWidth="2" strokeLinecap="round" />
                </svg>
                <input
                  type="text"
                  value={query}
                  onChange={(e) => handleSearchChange(e.target.value)}
                  onFocus={() => predictions.length > 0 && setOpen(true)}
                  placeholder="Search Address"
                  style={{ border: 'none', outline: 'none', background: 'transparent', fontSize: 16, fontWeight: 600, letterSpacing: '-0.03em', width: '100%' }}
                />
              </div>
              {open && (
                <div style={{ background: '#FFFFFF', borderRadius: 6, boxShadow: '0 8px 24px rgba(0,0,0,0.15)', marginTop: 4, maxHeight: 220, overflowY: 'auto' }}>
                  {predictions.map((p) => (
                    <button
                      key={p.placeId}
                      type="button"
                      onClick={() => selectPrediction(p)}
                      className="d-block w-100 text-start"
                      style={{ background: 'none', border: 'none', padding: '8px 15px', fontSize: 12 }}
                    >
                      <div style={{ color: '#000', fontWeight: 600 }}>{p.mainText}</div>
                      <div style={{ color: '#B7B7B7', fontSize: 10 }}>{p.secondaryText}</div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="d-flex flex-column" style={{ width: 334, gap: 15 }}>
            <div>
              <div style={labelStyle}>Save As</div>
              <div className="d-flex" style={{ gap: 5 }}>
                {(['Home', 'Office', 'Other'] as SaveAs[]).map((option) => (
                  <button
                    key={option}
                    type="button"
                    onClick={() => setSaveAs(option)}
                    style={{
                      flex: 1,
                      background: saveAs === option ? '#181818' : '#E5E5E5',
                      color: saveAs === option ? '#FFF' : '#454545',
                      border: 'none',
                      borderRadius: 5,
                      padding: '9px 0',
                      fontSize: 12,
                      fontWeight: 600,
                      letterSpacing: '-0.03em',
                    }}
                  >
                    {option}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div style={labelStyle}>House / Flat / Floor / Building No.</div>
              <input value={houseNo} onChange={(e) => setHouseNo(e.target.value)} style={inputStyle} />
            </div>

            <div>
              <div style={labelStyle}>Street / Road / Area Name</div>
              <input value={street} onChange={(e) => { streetTyped.current = true; setStreet(e.target.value); }} style={inputStyle} />
            </div>

            <div>
              <div style={labelStyle}>Location Autofill Box</div>
              <div style={{ ...inputStyle, minHeight: 60, color: autofillText ? '#000' : '#B7B7B7' }}>
                {autofillText || 'Search or drop the pin to fill this in'}
              </div>
            </div>

            <div>
              <div style={labelStyle}>Direction Note</div>
              <textarea
                value={directionNote}
                onChange={(e) => setDirectionNote(e.target.value)}
                rows={2}
                style={{ ...inputStyle, resize: 'none' }}
              />
            </div>

            <div className="d-flex" style={{ gap: 6, marginTop: 'auto' }}>
              {onDelete && (
                <button
                  type="button"
                  onClick={onDelete}
                  aria-label="Delete address"
                  className="d-flex align-items-center justify-content-center"
                  style={{ width: 50, height: 55, background: '#FFC3C3', border: 'none', borderRadius: 5, flexShrink: 0 }}
                >
                  <svg width="16" height="20" viewBox="0 0 16 20" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <path d="M1 5h14M6 1h4a1 1 0 0 1 1 1v3H5V2a1 1 0 0 1 1-1ZM3 5h10l-1 13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1L3 5Z"
                      stroke="#FF0000" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </button>
              )}
              <button
                type="button"
                onClick={submit}
                disabled={!canSave || saving}
                className="flex-grow-1"
                style={{ height: 55, background: '#000000', color: '#FFFFFF', border: 'none', borderRadius: 5, fontSize: 16, fontWeight: 700, letterSpacing: '-0.03em', opacity: !canSave || saving ? 0.5 : 1 }}
              >
                {saving ? 'Saving…' : 'Save Address'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
