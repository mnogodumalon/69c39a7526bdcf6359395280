import type { Spiele, Konsolen } from '@/types/app';
import { extractRecordId } from '@/services/livingAppsService';
import {
  Dialog, DialogContent, DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { IconPencil, IconFileText } from '@tabler/icons-react';

interface SpieleViewDialogProps {
  open: boolean;
  onClose: () => void;
  record: Spiele | null;
  onEdit: (record: Spiele) => void;
  konsolenList: Konsolen[];
}

export function SpieleViewDialog({ open, onClose, record, onEdit, konsolenList }: SpieleViewDialogProps) {
  function getKonsolenDisplayName(url?: unknown) {
    if (!url) return '—';
    const id = extractRecordId(url);
    return konsolenList.find(r => r.record_id === id)?.fields.konsole_name ?? '—';
  }

  if (!record) return null;

  return (
    <Dialog open={open} onOpenChange={v => !v && onClose()}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Spiele anzeigen</DialogTitle>
        </DialogHeader>
        <div className="flex justify-end">
          <Button size="sm" onClick={() => { onClose(); onEdit(record); }}>
            <IconPencil className="h-3.5 w-3.5 mr-1.5" />
            Bearbeiten
          </Button>
        </div>

        <div className="space-y-4">
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Pokémon-Generation</Label>
            <Badge variant="secondary">{record.fields.pokemon_generation?.label ?? '—'}</Badge>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Erscheinungsjahr</Label>
            <p className="text-sm">{record.fields.spiel_erscheinungsjahr ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Region</Label>
            <Badge variant="secondary">{record.fields.spiel_region?.label ?? '—'}</Badge>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Spieltyp</Label>
            <Badge variant="secondary">{record.fields.spiel_typ?.label ?? '—'}</Badge>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Beschreibung</Label>
            <p className="text-sm whitespace-pre-wrap">{record.fields.spiel_beschreibung ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Cover-Bild</Label>
            {record.fields.spiel_cover ? (
              <div className="relative w-full rounded-lg bg-muted overflow-hidden border">
                <img src={record.fields.spiel_cover} alt="" className="w-full h-auto object-contain" />
              </div>
            ) : <p className="text-sm text-muted-foreground">—</p>}
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Spieltitel</Label>
            <p className="text-sm">{record.fields.spiel_titel ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Konsole</Label>
            <p className="text-sm">{getKonsolenDisplayName(record.fields.konsole_ref)}</p>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}