import { useState, useEffect, useMemo, useCallback } from 'react';
import type { Konsolen, Spiele, MeineSammlung } from '@/types/app';
import { LivingAppsService } from '@/services/livingAppsService';

export function useDashboardData() {
  const [konsolen, setKonsolen] = useState<Konsolen[]>([]);
  const [spiele, setSpiele] = useState<Spiele[]>([]);
  const [meineSammlung, setMeineSammlung] = useState<MeineSammlung[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const fetchAll = useCallback(async () => {
    setError(null);
    try {
      const [konsolenData, spieleData, meineSammlungData] = await Promise.all([
        LivingAppsService.getKonsolen(),
        LivingAppsService.getSpiele(),
        LivingAppsService.getMeineSammlung(),
      ]);
      setKonsolen(konsolenData);
      setSpiele(spieleData);
      setMeineSammlung(meineSammlungData);
    } catch (err) {
      setError(err instanceof Error ? err : new Error('Fehler beim Laden der Daten'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  // Silent background refresh (no loading state change → no flicker)
  useEffect(() => {
    async function silentRefresh() {
      try {
        const [konsolenData, spieleData, meineSammlungData] = await Promise.all([
          LivingAppsService.getKonsolen(),
          LivingAppsService.getSpiele(),
          LivingAppsService.getMeineSammlung(),
        ]);
        setKonsolen(konsolenData);
        setSpiele(spieleData);
        setMeineSammlung(meineSammlungData);
      } catch {
        // silently ignore — stale data is better than no data
      }
    }
    function handleRefresh() { void silentRefresh(); }
    window.addEventListener('dashboard-refresh', handleRefresh);
    return () => window.removeEventListener('dashboard-refresh', handleRefresh);
  }, []);

  const konsolenMap = useMemo(() => {
    const m = new Map<string, Konsolen>();
    konsolen.forEach(r => m.set(r.record_id, r));
    return m;
  }, [konsolen]);

  const spieleMap = useMemo(() => {
    const m = new Map<string, Spiele>();
    spiele.forEach(r => m.set(r.record_id, r));
    return m;
  }, [spiele]);

  return { konsolen, setKonsolen, spiele, setSpiele, meineSammlung, setMeineSammlung, loading, error, fetchAll, konsolenMap, spieleMap };
}