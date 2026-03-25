import type { EnrichedMeineSammlung, EnrichedSpiele } from '@/types/enriched';
import type { Konsolen, MeineSammlung, Spiele } from '@/types/app';
import { extractRecordId } from '@/services/livingAppsService';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function resolveDisplay(url: unknown, map: Map<string, any>, ...fields: string[]): string {
  if (!url) return '';
  const id = extractRecordId(url);
  if (!id) return '';
  const r = map.get(id);
  if (!r) return '';
  return fields.map(f => String(r.fields[f] ?? '')).join(' ').trim();
}

interface SpieleMaps {
  konsolenMap: Map<string, Konsolen>;
}

export function enrichSpiele(
  spiele: Spiele[],
  maps: SpieleMaps
): EnrichedSpiele[] {
  return spiele.map(r => ({
    ...r,
    konsole_refName: resolveDisplay(r.fields.konsole_ref, maps.konsolenMap, 'konsole_name'),
  }));
}

interface MeineSammlungMaps {
  spieleMap: Map<string, Spiele>;
}

export function enrichMeineSammlung(
  meineSammlung: MeineSammlung[],
  maps: MeineSammlungMaps
): EnrichedMeineSammlung[] {
  return meineSammlung.map(r => ({
    ...r,
    spiel_refName: resolveDisplay(r.fields.spiel_ref, maps.spieleMap, 'spiel_titel'),
  }));
}
