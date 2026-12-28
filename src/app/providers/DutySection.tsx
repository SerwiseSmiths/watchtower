'use client';

import { useCallback, useEffect, useState, type CSSProperties } from 'react';
import { fetchProviderDutyAction } from './actions';
import NextLink from 'next/link';
import DutyToggle from './DutyToggle';
import type { DutyActor, NexusProviderDuty } from '@/lib/nexus/providers';

const ACTOR_LABEL: Record<DutyActor, string> = {
  PROVIDER: 'provider',
  ADMIN: 'admin',
  AUTO: 'automatic',
};

const labelStyle: CSSProperties = { fontSize: 12, fontWeight: 600, letterSpacing: '-0.03em', color: '#B7B7B7' };
const textStyle: CSSProperties = { fontSize: 12, fontWeight: 600, letterSpacing: '-0.03em', color: '#000' };

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString('en-IN', {
    day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kolkata',
  });
}

function formatDuration(startIso: string, endIso: string | null): string {
  const ms = (endIso ? new Date(endIso).getTime() : Date.now()) - new Date(startIso).getTime();
  const totalMinutes = Math.max(0, Math.round(ms / 60000));
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return hours > 0 ? `${hours}h ${minutes}m` : `${minutes}m`;
}

// Distinct IST calendar days with any duty in the last 7 — the "days worked"
// nexus divides by when ranking providers for equal work.
function daysWorkedLastWeek(sessions: NexusProviderDuty['sessions']): number {
  const since = Date.now() - 7 * 24 * 60 * 60 * 1000;
  const dayKey = (t: number) => new Date(t + 5.5 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const days = new Set<string>();
  for (const s of sessions) {
    const start = Math.max(new Date(s.startedAt).getTime(), since);
    const end = s.endedAt ? new Date(s.endedAt).getTime() : Date.now();
    if (end < start) continue;
    for (let t = start; t <= end; t += 24 * 60 * 60 * 1000) days.add(dayKey(t));
    days.add(dayKey(end));
  }
  return days.size;
}

/** Duty switch + recent attendance, shown when editing an existing provider. */
export default function DutySection({
  provider,
  isActive,
}: {
  provider: { id: string; firstName: string | null; lastName: string | null; phoneNo: string };
  isActive: boolean;
}) {
  const [duty, setDuty] = useState<NexusProviderDuty | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    fetchProviderDutyAction(provider.id)
      .then((d) => {
        setDuty(d);
        setError(null);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load duty'));
  }, [provider.id]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="mb-4" style={{ background: '#F7F7F7', border: '1px solid #E5E5E5', borderRadius: 6, padding: '12px 14px' }}>
      <div className="d-flex justify-content-between align-items-center mb-2">
        <span style={{ fontSize: 14, fontWeight: 700, letterSpacing: '-0.03em', color: '#181818' }}>Duty</span>
        {duty && <DutyToggle provider={provider} isOnDuty={duty.isOnDuty} disabled={!isActive} onChange={load} />}
      </div>

      {error && <div style={{ ...labelStyle, color: '#E53935' }}>{error}</div>}
      {!duty && !error && <div style={labelStyle}>Loading…</div>}

      {duty && (
        <>
          <div className="d-flex flex-wrap mb-2" style={{ gap: 20 }}>
            <div>
              <div style={labelStyle}>{duty.isOnDuty ? 'On duty since' : 'Off duty since'}</div>
              <div style={textStyle}>
                {duty.isOnDuty && duty.onDutySince
                  ? formatDateTime(duty.onDutySince)
                  : duty.dutyChangedAt
                    ? formatDateTime(duty.dutyChangedAt)
                    : '—'}
              </div>
            </div>
            <div>
              <div style={labelStyle}>Days worked (last 7)</div>
              <div style={textStyle}>{daysWorkedLastWeek(duty.sessions)}</div>
            </div>
            <div>
              <div style={labelStyle}>Missed offers in a row</div>
              <div style={{ ...textStyle, color: duty.consecutiveMissedOffers > 0 ? '#E53935' : '#000' }}>
                {duty.consecutiveMissedOffers}
              </div>
            </div>
          </div>

          <NextLink
            href={`/provider-map?provider=${provider.id}`}
            className="d-inline-block mb-2"
            style={{ ...textStyle, color: '#266BFF', textDecoration: 'none' }}
          >
            View on map
          </NextLink>

          <div style={labelStyle} className="mb-1">Recent duty (last 30 days)</div>
          {duty.sessions.length === 0 ? (
            <div style={labelStyle}>No duty recorded.</div>
          ) : (
            <div style={{ maxHeight: 160, overflowY: 'auto' }}>
              {duty.sessions.map((s) => (
                <div key={s.id} className="d-flex justify-content-between" style={{ padding: '4px 0', borderBottom: '1px solid #EDEDED', gap: 12 }}>
                  <span style={textStyle}>
                    {formatDateTime(s.startedAt)} → {s.endedAt ? formatDateTime(s.endedAt) : <span style={{ color: '#0C8D6E' }}>now</span>}
                  </span>
                  <span style={{ ...labelStyle, whiteSpace: 'nowrap' }}>
                    {formatDuration(s.startedAt, s.endedAt)}
                    {s.endedBy ? ` · off by ${ACTOR_LABEL[s.endedBy]}` : ''}
                  </span>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
