import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { HealthDataSource } from './HealthDataSource';
import { SampleDataSource } from './SampleDataSource';
import { ExportDataSource, hasBundledExport } from './ExportDataSource';
import { Profile } from './types';
import { ScoredDay, scoreDays } from '../scoring/scores';

type HealthState = {
  loading: boolean;
  error: string | null;
  source: HealthDataSource;
  days: ScoredDay[];
  profile: Profile | null;
  today: ScoredDay | null;
  setSource: (s: HealthDataSource) => void;
  reload: () => void;
};

const Ctx = createContext<HealthState | null>(null);

function defaultSource(): HealthDataSource {
  // Use the person's own Apple Health export when one has been bundled,
  // otherwise the sample data.
  return hasBundledExport() ? new ExportDataSource() : new SampleDataSource();
}

export function HealthProvider({ children }: { children: React.ReactNode }) {
  const [source, setSource] = useState<HealthDataSource>(defaultSource);
  const [days, setDays] = useState<ScoredDay[]>([]);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    (async () => {
      try {
        const [raw, prof] = await Promise.all([source.getDays(), source.getProfile()]);
        if (!alive) return;
        setProfile(prof);
        setDays(scoreDays(raw, prof));
        setError(null);
      } catch (e) {
        if (alive) setError(e instanceof Error ? e.message : String(e));
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [source, nonce]);

  const reload = useCallback(() => setNonce((n) => n + 1), []);
  const value = useMemo<HealthState>(
    () => ({ loading, error, source, days, profile, today: days[days.length - 1] ?? null, setSource, reload }),
    [loading, error, source, days, profile, reload],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useHealth(): HealthState {
  const v = useContext(Ctx);
  if (!v) throw new Error('useHealth must be used inside HealthProvider');
  return v;
}
