'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import dynamic from 'next/dynamic';
import { dmSans } from '../tickets/fonts';
import RootSidebar from '@/components/RootSidebar';
import type { ActionResult } from '@/lib/action-result';
import type { NexusLocationPoint, NexusProviderLocations } from '@/lib/nexus/providerLocations';
import { fetchProviderLocationsAction, fetchProviderRouteAction } from './actions';
import {
  STATE_COLOR,
  STATE_LABEL,
  formatTime,
  istDay,
  locationState,
  providerName,
  stateDetail,
  type LocationState,
} from './locationState';

const ProviderMap = dynamic(() => import('./ProviderMap'), { ssr: false });

const REFRESH_MS = 30_000;
// Matches nexus's LOCATION_RETENTION_DAYS.
const HISTORY_DAYS = 30;
const STATES: LocationState[] = ['live', 'stale', 'off'];

const labelStyle: CSSProperties = { fontSize: 11, fontWeight: 600, letterSpacing: '-0.03em', color: '#757575' };
const nameStyle: CSSProperties = { fontSize: 13, fontWeight: 700, letterSpacing: '-0.03em', color: '#181818' };

interface LoadedRoute {
  key: string;
  points: NexusLocationPoint[];
  error: string | null;
}

export default function ProviderMapView({
  initial,
  initialSelectedId,
}: {
  initial: ActionResult<NexusProviderLocations>;
  initialSelectedId: string | null;
}) {
  const [data, setData] = useState<NexusProviderLocations | null>(initial.ok ? initial.data : null);
  const [error, setError] = useState<string | null>(initial.ok ? null : initial.error);
  // null until mounted: the server's clock would not match the browser's.
  const [now, setNow] = useState<number | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(initialSelectedId);
  const [date, setDate] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [route, setRoute] = useState<LoadedRoute | null>(null);

  const today = now ? istDay(now) : null;
  const day = date ?? today;
  const routeKey = selectedId && day ? `${selectedId}:${day}` : null;
  const wantedRoute = useRef<string | null>(null);
  useEffect(() => {
    wantedRoute.current = routeKey;
  }, [routeKey]);

  const loadRoute = useCallback(async (id: string, forDay: string) => {
    const key = `${id}:${forDay}`;
    const result = await fetchProviderRouteAction(id, forDay).catch(
      (): ActionResult<NexusLocationPoint[]> => ({ ok: false, error: 'Could not load the route' }),
    );
    // The admin may have picked someone else meanwhile.
    if (wantedRoute.current !== key) return;
    setRoute((prev) =>
      result.ok
        ? { key, points: result.data, error: null }
        : { key, points: prev?.key === key ? prev.points : [], error: result.error },
    );
  }, []);

  const refresh = useCallback(async () => {
    const result = await fetchProviderLocationsAction().catch(
      (): ActionResult<NexusProviderLocations> => ({ ok: false, error: 'Could not refresh locations' }),
    );
    setNow(Date.now());
    if (result.ok) {
      setData(result.data);
      setError(null);
    } else {
      // Keep showing the last known positions, with the error above them.
      setError(result.error);
    }
  }, []);

  useEffect(() => {
    setNow(Date.now());
    const tick = () => {
      if (document.visibilityState === 'visible') void refresh();
    };
    const timer = setInterval(tick, REFRESH_MS);
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [refresh]);

  // Reload when the selection changes and, for today, when a new position arrives.
  const selected = data?.providers.find((p) => p.id === selectedId) ?? null;
  const latestAt = day === today ? selected?.position?.recordedAt : undefined;
  useEffect(() => {
    if (selectedId && day) void loadRoute(selectedId, day);
  }, [selectedId, day, latestAt, loadRoute]);

  const rows = useMemo(
    () =>
      (data?.providers ?? []).map((provider) => ({
        provider,
        state: locationState(provider, now ?? 0, data?.staleAfterSeconds ?? 300),
      })),
    [data, now],
  );
  const needle = query.trim().toLowerCase();
  const visible = rows.filter(
    ({ provider }) => !needle || providerName(provider).toLowerCase().includes(needle) || provider.phoneNo.includes(needle),
  );
  const loadedRoute = route && route.key === routeKey ? route : null;

  const select = (id: string | null) => {
    setSelectedId(id);
    setDate(null);
  };

  return (
    <div className={dmSans.className} style={{ minHeight: '100vh', background: '#F2F2F2', display: 'flex' }}>
      <RootSidebar />

      <main className="flex-grow-1 d-flex flex-column" style={{ padding: '44px 40px 24px', height: '100vh', minWidth: 0 }}>
        <div className="d-flex justify-content-between align-items-end mb-3">
          <h1 className="mb-0" style={{ fontSize: 28, fontWeight: 700, letterSpacing: '-0.03em', color: '#181818' }}>
            Provider Map
          </h1>
          <div className="d-flex" style={{ gap: 16 }}>
            {now &&
              STATES.map((s) => (
                <span key={s} className="d-flex align-items-center" style={{ ...labelStyle, gap: 6 }}>
                  <span style={{ width: 9, height: 9, borderRadius: '50%', background: STATE_COLOR[s] }} />
                  {STATE_LABEL[s]} ({rows.filter((r) => r.state === s).length})
                </span>
              ))}
          </div>
        </div>

        {error && (
          <div role="alert" className="mb-3" style={{ background: '#FDECEA', color: '#B3261E', borderRadius: 6, padding: '10px 14px', fontSize: 13, fontWeight: 600 }}>
            {error}
            {data ? '. Showing the last known positions.' : ''}
          </div>
        )}

        <div className="d-flex flex-grow-1" style={{ gap: 16, minHeight: 0 }}>
          <section className="d-flex flex-column" style={{ width: 300, flexShrink: 0, background: '#fff', borderRadius: 6, overflow: 'hidden' }}>
            <input
              type="search"
              aria-label="Search on-duty providers"
              placeholder="Search name or phone"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              style={{ border: 'none', borderBottom: '1px solid #E5E5E5', padding: '12px 14px', fontSize: 13, color: '#181818', background: '#fff' }}
            />
            <div style={{ overflowY: 'auto' }}>
              {now && visible.map(({ provider, state }) => (
                <button
                  key={provider.id}
                  type="button"
                  aria-pressed={provider.id === selectedId}
                  onClick={() => select(provider.id === selectedId ? null : provider.id)}
                  className="d-flex w-100 text-start"
                  style={{
                    gap: 10,
                    border: 'none',
                    borderBottom: '1px solid #F0F0F0',
                    background: provider.id === selectedId ? '#F2F2F2' : '#fff',
                    padding: '12px 14px',
                  }}
                >
                  <span style={{ width: 9, height: 9, borderRadius: '50%', marginTop: 5, flexShrink: 0, background: STATE_COLOR[state] }} />
                  <span>
                    <span className="d-block" style={nameStyle}>{providerName(provider)}</span>
                    <span className="d-block" style={labelStyle}>{provider.phoneNo}</span>
                    <span className="d-block" style={{ ...labelStyle, color: STATE_COLOR[state] }}>{stateDetail(provider, state, now)}</span>
                  </span>
                </button>
              ))}
              {data && visible.length === 0 && (
                <div style={{ ...labelStyle, padding: 14 }}>
                  {rows.length === 0 ? 'No provider is on duty right now.' : 'No on-duty provider matches.'}
                </div>
              )}
            </div>
          </section>

          <section className="d-flex flex-column flex-grow-1" style={{ minWidth: 0 }}>
            {selectedId && now && day && (
              <div className="d-flex align-items-center flex-wrap mb-2" style={{ gap: 12, background: '#fff', borderRadius: 6, padding: '10px 14px' }}>
                <span style={nameStyle}>{selected ? providerName(selected) : data ? 'This provider is off duty' : 'Selected provider'}</span>
                <label className="d-flex align-items-center" style={{ ...labelStyle, gap: 6 }}>
                  Route on
                  <input
                    type="date"
                    value={day}
                    min={istDay(now, HISTORY_DAYS)}
                    max={istDay(now)}
                    onChange={(e) => setDate(e.target.value || null)}
                    style={{ border: '1px solid #B7B7B7', borderRadius: 4, padding: '4px 8px', fontSize: 12, color: '#181818', background: '#fff' }}
                  />
                </label>
                <span role="status" style={{ ...labelStyle, color: loadedRoute?.error ? '#B3261E' : labelStyle.color }}>
                  {!loadedRoute
                    ? 'Loading route…'
                    : loadedRoute.error
                      ? loadedRoute.error
                      : loadedRoute.points.length === 0
                        ? 'No route recorded on this day'
                        : `${formatTime(loadedRoute.points[0].recordedAt)} to ${formatTime(loadedRoute.points[loadedRoute.points.length - 1].recordedAt)}`}
                </span>
                <button type="button" onClick={() => select(null)} className="ms-auto" style={{ border: 'none', background: 'none', fontSize: 12, fontWeight: 700, color: '#181818' }}>
                  Show all
                </button>
              </div>
            )}
            <div className="flex-grow-1" style={{ minHeight: 320, position: 'relative', zIndex: 0 }}>
              {now && (
                <ProviderMap
                  providers={rows}
                  selectedId={selectedId}
                  route={loadedRoute?.points ?? []}
                  viewKey={routeKey ? `${routeKey}:${loadedRoute ? 'loaded' : 'loading'}` : 'all'}
                  now={now}
                  onSelect={select}
                />
              )}
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
