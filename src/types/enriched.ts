import type { MeineSammlung, Spiele } from './app';

export type EnrichedSpiele = Spiele & {
  konsole_refName: string;
};

export type EnrichedMeineSammlung = MeineSammlung & {
  spiel_refName: string;
};
