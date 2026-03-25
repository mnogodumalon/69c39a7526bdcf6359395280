import { useState, useMemo } from 'react';
import { useDashboardData } from '@/hooks/useDashboardData';
import { enrichSpiele, enrichMeineSammlung } from '@/lib/enrich';
import type { EnrichedSpiele, EnrichedMeineSammlung } from '@/types/enriched';
import type { Konsolen } from '@/types/app';
import { APP_IDS } from '@/types/app';
import { LivingAppsService, extractRecordId, createRecordUrl } from '@/services/livingAppsService';
import { formatDate, formatCurrency } from '@/lib/formatters';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { StatCard } from '@/components/StatCard';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { KonsolenDialog } from '@/components/dialogs/KonsolenDialog';
import { SpieleDialog } from '@/components/dialogs/SpieleDialog';
import { MeineSammlungDialog } from '@/components/dialogs/MeineSammlungDialog';
import { AI_PHOTO_SCAN } from '@/config/ai-features';
import {
  IconAlertCircle, IconPlus, IconPencil, IconTrash, IconDeviceGamepad, IconDeviceGamepad2,
  IconPackage, IconStar, IconChevronDown, IconChevronRight, IconCheck,
  IconBoxMultiple, IconBook2, IconSearch, IconX, IconPhoto
} from '@tabler/icons-react';

// ─── Helpers ────────────────────────────────────────────────────────────────

function conditionColor(key: string | undefined) {
  switch (key) {
    case 'neu_versiegelt': return 'bg-emerald-100 text-emerald-700 border-emerald-200';
    case 'neu_geoeffnet': return 'bg-green-100 text-green-700 border-green-200';
    case 'sehr_gut': return 'bg-blue-100 text-blue-700 border-blue-200';
    case 'gut': return 'bg-sky-100 text-sky-700 border-sky-200';
    case 'akzeptabel': return 'bg-amber-100 text-amber-700 border-amber-200';
    case 'beschaedigt': return 'bg-red-100 text-red-700 border-red-200';
    default: return 'bg-muted text-muted-foreground border-border';
  }
}

function genColor(key: string | undefined) {
  const map: Record<string, string> = {
    gen1: 'bg-red-100 text-red-700', gen2: 'bg-amber-100 text-amber-700',
    gen3: 'bg-green-100 text-green-700', gen4: 'bg-blue-100 text-blue-700',
    gen5: 'bg-slate-100 text-slate-700', gen6: 'bg-purple-100 text-purple-700',
    gen7: 'bg-orange-100 text-orange-700', gen8: 'bg-cyan-100 text-cyan-700',
    gen9: 'bg-rose-100 text-rose-700',
  };
  return map[key ?? ''] ?? 'bg-muted text-muted-foreground';
}

function ProgressBar({ value }: { value: number }) {
  const pct = Math.min(100, Math.max(0, value));
  return (
    <div className="w-full h-1.5 rounded-full bg-muted overflow-hidden">
      <div
        className="h-full rounded-full bg-primary transition-all"
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

// ─── Main Component ──────────────────────────────────────────────────────────

export default function DashboardOverview() {
  const {
    konsolen, spiele, meineSammlung,
    konsolenMap, spieleMap,
    loading, error, fetchAll,
  } = useDashboardData();

  const enrichedSpiele = enrichSpiele(spiele, { konsolenMap });
  const enrichedMeineSammlung = enrichMeineSammlung(meineSammlung, { spieleMap });

  // ─── UI State ─────────────────────────────────────────────────────────────
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedKonsoleId, setSelectedKonsoleId] = useState<string | 'all'>('all');
  const [expandedKonsolen, setExpandedKonsolen] = useState<Set<string>>(new Set());

  // ─── Dialog State ─────────────────────────────────────────────────────────
  const [konsolenDialog, setKonsolenDialog] = useState(false);
  const [editKonsole, setEditKonsole] = useState<Konsolen | null>(null);
  const [spieleDialog, setSpieleDialog] = useState(false);
  const [editSpiel, setEditSpiel] = useState<EnrichedSpiele | null>(null);
  const [sammlungDialog, setSammlungDialog] = useState(false);
  const [editSammlung, setEditSammlung] = useState<EnrichedMeineSammlung | null>(null);
  const [preselectedSpieleId, setPreselectedSpieleId] = useState<string | null>(null);

  // ─── Delete State ─────────────────────────────────────────────────────────
  const [deleteTarget, setDeleteTarget] = useState<{ type: 'konsole' | 'spiel' | 'sammlung'; id: string } | null>(null);

  // ─── Computed Stats ───────────────────────────────────────────────────────
  const totalSpiele = spiele.length;
  const totalInSammlung = meineSammlung.length;
  const durchgespielt = meineSammlung.filter(s => s.fields.durchgespielt).length;
  const totalWert = meineSammlung.reduce((sum, s) => sum + (s.fields.kaufpreis ?? 0), 0);

  // ─── Filtered/Grouped Data ────────────────────────────────────────────────
  const filteredSammlung = useMemo(() => {
    let items = enrichedMeineSammlung;
    const q = searchQuery.toLowerCase().trim();
    if (q) {
      items = items.filter(s => s.spiel_refName.toLowerCase().includes(q));
    }
    if (selectedKonsoleId !== 'all') {
      const spieleIds = new Set(
        enrichedSpiele
          .filter(sp => {
            const id = extractRecordId(sp.fields.konsole_ref);
            return id === selectedKonsoleId;
          })
          .map(sp => sp.record_id)
      );
      items = items.filter(s => {
        const spId = extractRecordId(s.fields.spiel_ref);
        return spId ? spieleIds.has(spId) : false;
      });
    }
    return items;
  }, [enrichedMeineSammlung, enrichedSpiele, searchQuery, selectedKonsoleId]);

  // Group sammlung by konsole
  const sammlungByKonsole = useMemo(() => {
    const groups = new Map<string, { konsole: Konsolen | null; konsoleId: string; items: EnrichedMeineSammlung[] }>();

    filteredSammlung.forEach(s => {
      const spId = extractRecordId(s.fields.spiel_ref);
      const spiel = spId ? spieleMap.get(spId) : null;
      const konsoleId = spiel ? (extractRecordId(spiel.fields.konsole_ref) ?? '__none__') : '__none__';
      const konsole = konsoleId !== '__none__' ? (konsolenMap.get(konsoleId) ?? null) : null;

      if (!groups.has(konsoleId)) {
        groups.set(konsoleId, { konsole, konsoleId, items: [] });
      }
      groups.get(konsoleId)!.items.push(s);
    });

    return Array.from(groups.values()).sort((a, b) => {
      const nameA = a.konsole?.fields.konsole_name ?? 'Unbekannt';
      const nameB = b.konsole?.fields.konsole_name ?? 'Unbekannt';
      return nameA.localeCompare(nameB);
    });
  }, [filteredSammlung, spieleMap, konsolenMap]);

  function toggleKonsoleExpanded(id: string) {
    setExpandedKonsolen(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  // ─── CRUD Handlers ────────────────────────────────────────────────────────
  async function handleDelete() {
    if (!deleteTarget) return;
    if (deleteTarget.type === 'konsole') await LivingAppsService.deleteKonsolenEntry(deleteTarget.id);
    else if (deleteTarget.type === 'spiel') await LivingAppsService.deleteSpieleEntry(deleteTarget.id);
    else await LivingAppsService.deleteMeineSammlungEntry(deleteTarget.id);
    setDeleteTarget(null);
    fetchAll();
  }

  if (loading) return <DashboardSkeleton />;
  if (error) return <DashboardError error={error} onRetry={fetchAll} />;

  return (
    <div className="space-y-6 pb-8">
      {/* ─── KPI Stats ─────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard
          title="Konsolen"
          value={String(konsolen.length)}
          description="In der Sammlung"
          icon={<IconDeviceGamepad2 size={18} className="text-muted-foreground" />}
        />
        <StatCard
          title="Spiele"
          value={String(totalSpiele)}
          description="Katalogisiert"
          icon={<IconDeviceGamepad size={18} className="text-muted-foreground" />}
        />
        <StatCard
          title="Meine Sammlung"
          value={String(totalInSammlung)}
          description={`${durchgespielt} durchgespielt`}
          icon={<IconBoxMultiple size={18} className="text-muted-foreground" />}
        />
        <StatCard
          title="Gesamtwert"
          value={totalWert > 0 ? formatCurrency(totalWert) : '—'}
          description="Kaufpreise"
          icon={<IconStar size={18} className="text-muted-foreground" />}
        />
      </div>

      {/* ─── Main Workspace ────────────────────────────────────────── */}
      <div className="grid grid-cols-1 xl:grid-cols-[280px_1fr] gap-4">
        {/* Left Panel: Konsolen Sidebar */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-sm text-muted-foreground uppercase tracking-wide">Konsolen</h2>
            <Button
              size="sm"
              variant="ghost"
              className="h-7 px-2 text-xs"
              onClick={() => { setEditKonsole(null); setKonsolenDialog(true); }}
            >
              <IconPlus size={14} className="shrink-0 mr-1" />
              Neu
            </Button>
          </div>

          {/* All filter */}
          <button
            onClick={() => setSelectedKonsoleId('all')}
            className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm transition-colors ${
              selectedKonsoleId === 'all'
                ? 'bg-primary text-primary-foreground font-medium'
                : 'bg-card hover:bg-accent border border-border'
            }`}
          >
            <span className="flex items-center gap-2">
              <IconBoxMultiple size={15} className="shrink-0" />
              Alle Konsolen
            </span>
            <span className={`text-xs px-1.5 py-0.5 rounded-md ${selectedKonsoleId === 'all' ? 'bg-white/20 text-white' : 'bg-muted text-muted-foreground'}`}>
              {meineSammlung.length}
            </span>
          </button>

          {konsolen.map(k => {
            const spieleForK = enrichedSpiele.filter(sp => extractRecordId(sp.fields.konsole_ref) === k.record_id);
            const sammlungCount = enrichedMeineSammlung.filter(s => {
              const spId = extractRecordId(s.fields.spiel_ref);
              const sp = spId ? spieleMap.get(spId) : null;
              return sp ? extractRecordId(sp.fields.konsole_ref) === k.record_id : false;
            }).length;
            const isSelected = selectedKonsoleId === k.record_id;

            return (
              <div key={k.record_id} className={`rounded-xl border transition-colors ${isSelected ? 'border-primary/40 bg-primary/5' : 'border-border bg-card'}`}>
                <button
                  onClick={() => setSelectedKonsoleId(isSelected ? 'all' : k.record_id)}
                  className="w-full flex items-center gap-3 px-3 py-2.5 text-sm"
                >
                  {k.fields.konsole_bild ? (
                    <img src={k.fields.konsole_bild} alt={k.fields.konsole_name} className="w-8 h-8 object-contain rounded-lg bg-muted shrink-0" />
                  ) : (
                    <div className="w-8 h-8 rounded-lg bg-muted flex items-center justify-center shrink-0">
                      <IconDeviceGamepad2 size={16} className="text-muted-foreground" />
                    </div>
                  )}
                  <div className="flex-1 min-w-0 text-left">
                    <div className={`font-medium truncate ${isSelected ? 'text-primary' : 'text-foreground'}`}>
                      {k.fields.konsole_name ?? 'Unbenannt'}
                    </div>
                    <div className="text-xs text-muted-foreground truncate">
                      {k.fields.hersteller ?? ''}{k.fields.erscheinungsjahr ? ` · ${k.fields.erscheinungsjahr}` : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-xs text-muted-foreground">{spieleForK.length} Sp.</span>
                    {sammlungCount > 0 && (
                      <span className="text-xs bg-primary/10 text-primary px-1.5 py-0.5 rounded-md font-medium">{sammlungCount}</span>
                    )}
                  </div>
                </button>
                <div className="flex gap-1 px-3 pb-2">
                  <button
                    onClick={() => { setEditKonsole(k); setKonsolenDialog(true); }}
                    className="flex items-center justify-center w-7 h-7 rounded-lg hover:bg-accent text-muted-foreground transition-colors"
                    title="Bearbeiten"
                  >
                    <IconPencil size={13} />
                  </button>
                  <button
                    onClick={() => setDeleteTarget({ type: 'konsole', id: k.record_id })}
                    className="flex items-center justify-center w-7 h-7 rounded-lg hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors"
                    title="Löschen"
                  >
                    <IconTrash size={13} />
                  </button>
                </div>
              </div>
            );
          })}

          {konsolen.length === 0 && (
            <div className="flex flex-col items-center justify-center py-8 text-center gap-2">
              <IconDeviceGamepad2 size={32} className="text-muted-foreground" stroke={1.5} />
              <p className="text-sm text-muted-foreground">Noch keine Konsolen</p>
              <Button size="sm" variant="outline" onClick={() => { setEditKonsole(null); setKonsolenDialog(true); }}>
                <IconPlus size={14} className="mr-1" />
                Konsole hinzufügen
              </Button>
            </div>
          )}
        </div>

        {/* Right Panel: Sammlung */}
        <div className="space-y-4">
          {/* Toolbar */}
          <div className="flex flex-wrap gap-2 items-center">
            <div className="relative flex-1 min-w-0 max-w-xs">
              <IconSearch size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <input
                type="text"
                placeholder="Spiel suchen…"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="w-full pl-8 pr-8 py-2 text-sm bg-card border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/30 transition"
              />
              {searchQuery && (
                <button onClick={() => setSearchQuery('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                  <IconX size={14} />
                </button>
              )}
            </div>
            <div className="flex gap-2 flex-wrap">
              <Button
                size="sm"
                variant="outline"
                onClick={() => { setEditSpiel(null); setSpieleDialog(true); }}
              >
                <IconPlus size={14} className="shrink-0 mr-1" />
                <span className="hidden sm:inline">Spiel</span>
              </Button>
              <Button
                size="sm"
                onClick={() => { setPreselectedSpieleId(null); setEditSammlung(null); setSammlungDialog(true); }}
              >
                <IconPlus size={14} className="shrink-0 mr-1" />
                <span className="hidden sm:inline">Zur Sammlung</span>
              </Button>
            </div>
          </div>

          {/* Sammlung grouped by konsole */}
          {filteredSammlung.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 gap-3 bg-card rounded-2xl border border-border">
              <IconPackage size={48} className="text-muted-foreground" stroke={1.5} />
              <p className="text-sm text-muted-foreground font-medium">
                {searchQuery ? 'Keine Ergebnisse gefunden' : 'Sammlung ist leer'}
              </p>
              {!searchQuery && (
                <Button size="sm" onClick={() => { setPreselectedSpieleId(null); setEditSammlung(null); setSammlungDialog(true); }}>
                  <IconPlus size={14} className="mr-1" />
                  Spiel hinzufügen
                </Button>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              {sammlungByKonsole.map(({ konsole, konsoleId, items }) => {
                const isExpanded = expandedKonsolen.has(konsoleId) || sammlungByKonsole.length <= 2;
                const label = konsole?.fields.konsole_name ?? 'Ohne Konsole';

                return (
                  <div key={konsoleId} className="bg-card rounded-2xl border border-border overflow-hidden">
                    {/* Group header */}
                    <button
                      onClick={() => toggleKonsoleExpanded(konsoleId)}
                      className="w-full flex items-center gap-3 px-4 py-3 hover:bg-accent/50 transition-colors"
                    >
                      {konsole?.fields.konsole_bild ? (
                        <img src={konsole.fields.konsole_bild} alt={label} className="w-7 h-7 object-contain rounded-lg bg-muted shrink-0" />
                      ) : (
                        <IconDeviceGamepad2 size={16} className="text-muted-foreground shrink-0" />
                      )}
                      <span className="font-semibold text-sm flex-1 text-left truncate">{label}</span>
                      <span className="text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded-full">{items.length}</span>
                      {isExpanded ? <IconChevronDown size={16} className="text-muted-foreground shrink-0" /> : <IconChevronRight size={16} className="text-muted-foreground shrink-0" />}
                    </button>

                    {isExpanded && (
                      <div className="divide-y divide-border">
                        {items.map(s => {
                          const spId = extractRecordId(s.fields.spiel_ref);
                          const spiel = spId ? spieleMap.get(spId) as EnrichedSpiele | undefined : null;
                          const hasProgress = s.fields.spielstand_prozent != null;
                          const progress = s.fields.spielstand_prozent ?? 0;

                          return (
                            <div key={s.record_id} className="flex items-start gap-3 px-4 py-3">
                              {/* Cover or placeholder */}
                              <div className="shrink-0 w-12 h-16 rounded-lg overflow-hidden bg-muted flex items-center justify-center">
                                {spiel?.fields.spiel_cover ? (
                                  <img src={spiel.fields.spiel_cover} alt={s.spiel_refName} className="w-full h-full object-cover" />
                                ) : s.fields.foto_exemplar ? (
                                  <img src={s.fields.foto_exemplar} alt={s.spiel_refName} className="w-full h-full object-cover" />
                                ) : (
                                  <IconPhoto size={20} className="text-muted-foreground" stroke={1.5} />
                                )}
                              </div>

                              {/* Info */}
                              <div className="flex-1 min-w-0">
                                <div className="flex items-start gap-2 flex-wrap">
                                  <span className="font-medium text-sm text-foreground truncate">{s.spiel_refName || '—'}</span>
                                  {s.fields.durchgespielt && (
                                    <span className="shrink-0 inline-flex items-center gap-1 text-xs bg-emerald-100 text-emerald-700 px-1.5 py-0.5 rounded-full">
                                      <IconCheck size={10} />
                                      Durch
                                    </span>
                                  )}
                                </div>

                                <div className="flex flex-wrap gap-1.5 mt-1">
                                  {s.fields.zustand && (
                                    <span className={`text-xs px-1.5 py-0.5 rounded-md border font-medium ${conditionColor(s.fields.zustand.key)}`}>
                                      {s.fields.zustand.label}
                                    </span>
                                  )}
                                  {spiel?.fields.pokemon_generation && (
                                    <span className={`text-xs px-1.5 py-0.5 rounded-md font-medium ${genColor(spiel.fields.pokemon_generation.key)}`}>
                                      {spiel.fields.pokemon_generation.label}
                                    </span>
                                  )}
                                  {s.fields.mit_verpackung && (
                                    <span className="text-xs px-1.5 py-0.5 rounded-md bg-muted text-muted-foreground">OVP</span>
                                  )}
                                  {s.fields.mit_anleitung && (
                                    <span className="text-xs px-1.5 py-0.5 rounded-md bg-muted text-muted-foreground">Anleitung</span>
                                  )}
                                </div>

                                {hasProgress && !s.fields.durchgespielt && (
                                  <div className="mt-2 flex items-center gap-2">
                                    <div className="flex-1 min-w-0">
                                      <ProgressBar value={progress} />
                                    </div>
                                    <span className="text-xs text-muted-foreground shrink-0">{progress}%</span>
                                  </div>
                                )}

                                <div className="flex items-center gap-3 mt-1.5 flex-wrap">
                                  {s.fields.kaufpreis != null && (
                                    <span className="text-xs text-muted-foreground">{formatCurrency(s.fields.kaufpreis)}</span>
                                  )}
                                  {s.fields.kaufdatum && (
                                    <span className="text-xs text-muted-foreground">{formatDate(s.fields.kaufdatum)}</span>
                                  )}
                                  {s.fields.gekauft_bei && (
                                    <span className="text-xs text-muted-foreground truncate max-w-[100px]">{s.fields.gekauft_bei}</span>
                                  )}
                                </div>
                              </div>

                              {/* Actions */}
                              <div className="flex gap-1 shrink-0">
                                <button
                                  onClick={() => { setEditSammlung(s); setSammlungDialog(true); }}
                                  className="flex items-center justify-center w-7 h-7 rounded-lg hover:bg-accent text-muted-foreground transition-colors"
                                  title="Bearbeiten"
                                >
                                  <IconPencil size={13} />
                                </button>
                                <button
                                  onClick={() => setDeleteTarget({ type: 'sammlung', id: s.record_id })}
                                  className="flex items-center justify-center w-7 h-7 rounded-lg hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors"
                                  title="Löschen"
                                >
                                  <IconTrash size={13} />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* ─── Spiele Catalog (collapsible) ──────────────────────────── */}
      <SpieleCatalog
        enrichedSpiele={enrichedSpiele}
        meineSammlung={meineSammlung}
        konsolen={konsolen}
        onEditSpiel={sp => { setEditSpiel(sp); setSpieleDialog(true); }}
        onDeleteSpiel={id => setDeleteTarget({ type: 'spiel', id })}
        onAddToSammlung={(spielId) => {
          setPreselectedSpieleId(spielId);
          setEditSammlung(null);
          setSammlungDialog(true);
        }}
      />

      {/* ─── Dialogs ───────────────────────────────────────────────── */}
      <KonsolenDialog
        open={konsolenDialog}
        onClose={() => { setKonsolenDialog(false); setEditKonsole(null); }}
        onSubmit={async (fields) => {
          if (editKonsole) {
            await LivingAppsService.updateKonsolenEntry(editKonsole.record_id, fields);
          } else {
            await LivingAppsService.createKonsolenEntry(fields);
          }
          fetchAll();
        }}
        defaultValues={editKonsole?.fields}
        enablePhotoScan={AI_PHOTO_SCAN['Konsolen']}
      />

      <SpieleDialog
        open={spieleDialog}
        onClose={() => { setSpieleDialog(false); setEditSpiel(null); }}
        onSubmit={async (fields) => {
          if (editSpiel) {
            await LivingAppsService.updateSpieleEntry(editSpiel.record_id, fields);
          } else {
            await LivingAppsService.createSpieleEntry(fields);
          }
          fetchAll();
        }}
        defaultValues={editSpiel?.fields}
        konsolenList={konsolen}
        enablePhotoScan={AI_PHOTO_SCAN['Spiele']}
      />

      <MeineSammlungDialog
        open={sammlungDialog}
        onClose={() => { setSammlungDialog(false); setEditSammlung(null); setPreselectedSpieleId(null); }}
        onSubmit={async (fields) => {
          if (editSammlung) {
            await LivingAppsService.updateMeineSammlungEntry(editSammlung.record_id, fields);
          } else {
            await LivingAppsService.createMeineSammlungEntry(fields);
          }
          fetchAll();
        }}
        defaultValues={editSammlung
          ? editSammlung.fields
          : preselectedSpieleId
            ? { spiel_ref: createRecordUrl(APP_IDS.SPIELE, preselectedSpieleId) }
            : undefined
        }
        spieleList={spiele}
        enablePhotoScan={AI_PHOTO_SCAN['MeineSammlung']}
      />

      <ConfirmDialog
        open={!!deleteTarget}
        title="Eintrag löschen"
        description="Möchtest du diesen Eintrag wirklich löschen? Diese Aktion kann nicht rückgängig gemacht werden."
        onConfirm={handleDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}

// ─── Spiele Catalog Section ──────────────────────────────────────────────────

function SpieleCatalog({
  enrichedSpiele,
  meineSammlung,
  konsolen,
  onEditSpiel,
  onDeleteSpiel,
  onAddToSammlung,
}: {
  enrichedSpiele: EnrichedSpiele[];
  meineSammlung: import('@/types/app').MeineSammlung[];
  konsolen: Konsolen[];
  onEditSpiel: (sp: EnrichedSpiele) => void;
  onDeleteSpiel: (id: string) => void;
  onAddToSammlung: (spielId: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [genFilter, setGenFilter] = useState<string>('all');
  const [typFilter, setTypFilter] = useState<string>('all');

  const ownedSpielIds = useMemo(() => {
    return new Set(
      meineSammlung
        .map(s => extractRecordId(s.fields.spiel_ref))
        .filter((id): id is string => id !== null)
    );
  }, [meineSammlung]);

  const generations = useMemo(() => {
    const seen = new Map<string, string>();
    enrichedSpiele.forEach(sp => {
      if (sp.fields.pokemon_generation) {
        seen.set(sp.fields.pokemon_generation.key, sp.fields.pokemon_generation.label);
      }
    });
    return Array.from(seen.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [enrichedSpiele]);

  const types = useMemo(() => {
    const seen = new Map<string, string>();
    enrichedSpiele.forEach(sp => {
      if (sp.fields.spiel_typ) seen.set(sp.fields.spiel_typ.key, sp.fields.spiel_typ.label);
    });
    return Array.from(seen.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [enrichedSpiele]);

  const filtered = useMemo(() => {
    return enrichedSpiele.filter(sp => {
      if (genFilter !== 'all' && sp.fields.pokemon_generation?.key !== genFilter) return false;
      if (typFilter !== 'all' && sp.fields.spiel_typ?.key !== typFilter) return false;
      return true;
    });
  }, [enrichedSpiele, genFilter, typFilter]);

  const konsolenById = useMemo(() => {
    const m = new Map<string, Konsolen>();
    konsolen.forEach(k => m.set(k.record_id, k));
    return m;
  }, [konsolen]);

  return (
    <div className="bg-card rounded-2xl border border-border overflow-hidden">
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center gap-3 px-4 py-4 hover:bg-accent/50 transition-colors"
      >
        <IconBook2 size={18} className="text-primary shrink-0" />
        <span className="font-semibold text-sm flex-1 text-left">Spielekatalog</span>
        <span className="text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded-full">{enrichedSpiele.length} Spiele</span>
        {open ? <IconChevronDown size={16} className="text-muted-foreground shrink-0" /> : <IconChevronRight size={16} className="text-muted-foreground shrink-0" />}
      </button>

      {open && (
        <div>
          {/* Filters */}
          <div className="flex flex-wrap gap-2 px-4 pb-3 border-b border-border">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-xs text-muted-foreground">Generation:</span>
              {[['all', 'Alle'], ...generations].map(([key, label]) => (
                <button
                  key={key}
                  onClick={() => setGenFilter(key)}
                  className={`text-xs px-2 py-1 rounded-lg transition-colors ${genFilter === key ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:bg-accent'}`}
                >
                  {label}
                </button>
              ))}
            </div>
            {types.length > 0 && (
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-xs text-muted-foreground">Typ:</span>
                {[['all', 'Alle'], ...types].map(([key, label]) => (
                  <button
                    key={key}
                    onClick={() => setTypFilter(key)}
                    className={`text-xs px-2 py-1 rounded-lg transition-colors ${typFilter === key ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:bg-accent'}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {filtered.length === 0 ? (
            <div className="py-10 text-center text-sm text-muted-foreground">Keine Spiele gefunden</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border bg-muted/30">
                    <th className="text-left px-4 py-2.5 font-medium text-muted-foreground text-xs">Titel</th>
                    <th className="text-left px-3 py-2.5 font-medium text-muted-foreground text-xs hidden sm:table-cell">Konsole</th>
                    <th className="text-left px-3 py-2.5 font-medium text-muted-foreground text-xs hidden md:table-cell">Generation</th>
                    <th className="text-left px-3 py-2.5 font-medium text-muted-foreground text-xs hidden lg:table-cell">Region</th>
                    <th className="text-left px-3 py-2.5 font-medium text-muted-foreground text-xs hidden lg:table-cell">Typ</th>
                    <th className="text-right px-4 py-2.5 font-medium text-muted-foreground text-xs">Aktionen</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filtered.map(sp => {
                    const isOwned = ownedSpielIds.has(sp.record_id);
                    const konsoleId = extractRecordId(sp.fields.konsole_ref);
                    const konsole = konsoleId ? konsolenById.get(konsoleId) : null;

                    return (
                      <tr key={sp.record_id} className="hover:bg-accent/30 transition-colors">
                        <td className="px-4 py-2.5">
                          <div className="flex items-center gap-2.5 min-w-0">
                            {sp.fields.spiel_cover ? (
                              <img src={sp.fields.spiel_cover} alt={sp.fields.spiel_titel} className="w-8 h-10 object-cover rounded-md shrink-0" />
                            ) : (
                              <div className="w-8 h-10 bg-muted rounded-md flex items-center justify-center shrink-0">
                                <IconDeviceGamepad size={14} className="text-muted-foreground" stroke={1.5} />
                              </div>
                            )}
                            <div className="min-w-0">
                              <div className="font-medium truncate">{sp.fields.spiel_titel ?? '—'}</div>
                              {sp.fields.spiel_erscheinungsjahr && (
                                <div className="text-xs text-muted-foreground">{sp.fields.spiel_erscheinungsjahr}</div>
                              )}
                            </div>
                            {isOwned && (
                              <Badge variant="secondary" className="text-xs shrink-0 hidden xs:inline-flex">Besitze ich</Badge>
                            )}
                          </div>
                        </td>
                        <td className="px-3 py-2.5 hidden sm:table-cell">
                          <span className="text-muted-foreground text-xs truncate max-w-[100px] block">
                            {konsole?.fields.konsole_name ?? sp.konsole_refName ?? '—'}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 hidden md:table-cell">
                          {sp.fields.pokemon_generation && (
                            <span className={`text-xs px-1.5 py-0.5 rounded-md font-medium ${genColor(sp.fields.pokemon_generation.key)}`}>
                              {sp.fields.pokemon_generation.label}
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-2.5 hidden lg:table-cell">
                          <span className="text-xs text-muted-foreground">{sp.fields.spiel_region?.label ?? '—'}</span>
                        </td>
                        <td className="px-3 py-2.5 hidden lg:table-cell">
                          <span className="text-xs text-muted-foreground">{sp.fields.spiel_typ?.label ?? '—'}</span>
                        </td>
                        <td className="px-4 py-2.5">
                          <div className="flex items-center justify-end gap-1">
                            {!isOwned && (
                              <button
                                onClick={() => onAddToSammlung(sp.record_id)}
                                className="flex items-center justify-center w-7 h-7 rounded-lg hover:bg-primary/10 text-primary transition-colors"
                                title="Zur Sammlung hinzufügen"
                              >
                                <IconPlus size={13} />
                              </button>
                            )}
                            <button
                              onClick={() => onEditSpiel(sp)}
                              className="flex items-center justify-center w-7 h-7 rounded-lg hover:bg-accent text-muted-foreground transition-colors"
                              title="Bearbeiten"
                            >
                              <IconPencil size={13} />
                            </button>
                            <button
                              onClick={() => onDeleteSpiel(sp.record_id)}
                              className="flex items-center justify-center w-7 h-7 rounded-lg hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors"
                              title="Löschen"
                            >
                              <IconTrash size={13} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ─── Skeleton / Error ────────────────────────────────────────────────────────

function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-24 rounded-2xl" />)}
      </div>
      <div className="grid grid-cols-1 xl:grid-cols-[280px_1fr] gap-4">
        <div className="space-y-3">
          {[...Array(3)].map((_, i) => <Skeleton key={i} className="h-20 rounded-xl" />)}
        </div>
        <Skeleton className="h-64 rounded-2xl" />
      </div>
    </div>
  );
}

function DashboardError({ error, onRetry }: { error: Error; onRetry: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center py-24 gap-4">
      <div className="w-12 h-12 rounded-2xl bg-destructive/10 flex items-center justify-center">
        <IconAlertCircle size={22} className="text-destructive" />
      </div>
      <div className="text-center">
        <h3 className="font-semibold text-foreground mb-1">Fehler beim Laden</h3>
        <p className="text-sm text-muted-foreground max-w-xs">{error.message}</p>
      </div>
      <Button variant="outline" size="sm" onClick={onRetry}>Erneut versuchen</Button>
    </div>
  );
}
