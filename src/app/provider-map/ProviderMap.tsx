'use client';

import { useEffect, useRef } from 'react';
import { Circle, CircleMarker, MapContainer, Marker, Polyline, TileLayer, Tooltip, ZoomControl, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { NexusLocationPoint, NexusProviderLocation } from '@/lib/nexus/providerLocations';
import { STATE_COLOR, formatTime, initials, providerName, stateDetail, type LocationState } from './locationState';

// Surat: shown until there is a position to centre on.
const DEFAULT_CENTER: [number, number] = [21.1702, 72.8311];

export interface MapProvider {
  provider: NexusProviderLocation;
  state: LocationState;
}

const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

function markerIcon(p: NexusProviderLocation, state: LocationState, selected: boolean): L.DivIcon {
  const size = selected ? 42 : 34;
  return L.divIcon({
    className: '',
    html: `<div style="width:${size}px;height:${size}px;border-radius:50%;background:${STATE_COLOR[state]};color:#fff;border:3px solid ${selected ? '#181818' : '#fff'};box-shadow:0 2px 8px rgba(0,0,0,.35);display:flex;align-items:center;justify-content:center;font:700 12px sans-serif">${escapeHtml(initials(p))}</div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });
}

// Moves the map only when `viewKey` changes (first positions, another provider
// or another day), never on a background refresh while the admin is panning.
function FitView({ viewKey, points }: { viewKey: string; points: [number, number][] }) {
  const map = useMap();
  const fitted = useRef<string | null>(null);
  useEffect(() => {
    if (points.length === 0 || fitted.current === viewKey) return;
    fitted.current = viewKey;
    map.fitBounds(L.latLngBounds(points), { padding: [60, 60], maxZoom: 15 });
  }, [map, points, viewKey]);
  return null;
}

export default function ProviderMap({
  providers,
  selectedId,
  route,
  viewKey,
  now,
  onSelect,
}: {
  providers: MapProvider[];
  selectedId: string | null;
  route: NexusLocationPoint[];
  viewKey: string;
  now: number;
  onSelect: (id: string) => void;
}) {
  const path = route.map((p): [number, number] => [p.lat, p.lng]);
  const located = providers.filter((m) => m.provider.position);
  const focus = selectedId ? located.filter((m) => m.provider.id === selectedId) : located;
  const fitPoints = [...path, ...focus.map((m): [number, number] => [m.provider.position!.lat, m.provider.position!.lng])];

  return (
    <MapContainer center={DEFAULT_CENTER} zoom={12} style={{ width: '100%', height: '100%', borderRadius: 6 }} zoomControl={false}>
      <ZoomControl position="bottomright" />
      <TileLayer
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
      />

      {path.length > 1 && <Polyline positions={path} pathOptions={{ color: '#266BFF', weight: 4, opacity: 0.75 }} />}
      {route.map((p) => (
        <CircleMarker
          key={p.recordedAt}
          center={[p.lat, p.lng]}
          radius={4}
          pathOptions={{ color: '#266BFF', fillColor: '#fff', fillOpacity: 1, weight: 2 }}
        >
          <Tooltip>{formatTime(p.recordedAt)}</Tooltip>
        </CircleMarker>
      ))}

      {located.map(({ provider, state }) => {
        const position = provider.position!;
        const selected = provider.id === selectedId;
        return (
          <Marker
            key={provider.id}
            position={[position.lat, position.lng]}
            icon={markerIcon(provider, state, selected)}
            zIndexOffset={selected ? 1000 : 0}
            eventHandlers={{ click: () => onSelect(provider.id) }}
          >
            <Tooltip direction="top" offset={[0, -20]}>
              <strong>{providerName(provider)}</strong>
              <br />
              {stateDetail(provider, state, now)}
            </Tooltip>
          </Marker>
        );
      })}
      {focus.length === 1 && selectedId && focus[0].provider.position!.accuracy != null && (
        <Circle
          center={[focus[0].provider.position!.lat, focus[0].provider.position!.lng]}
          radius={focus[0].provider.position!.accuracy}
          pathOptions={{ color: STATE_COLOR[focus[0].state], weight: 1, fillOpacity: 0.08 }}
        />
      )}
      <FitView viewKey={viewKey} points={fitPoints} />
    </MapContainer>
  );
}
