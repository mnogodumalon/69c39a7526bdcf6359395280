// AUTOMATICALLY GENERATED TYPES - DO NOT EDIT

export type LookupValue = { key: string; label: string };
export type GeoLocation = { lat: number; long: number; info?: string };

export interface Konsolen {
  record_id: string;
  createdat: string;
  updatedat: string | null;
  fields: {
    konsole_name?: string;
    hersteller?: string;
    generation?: string;
    erscheinungsjahr?: number;
    konsole_beschreibung?: string;
    konsole_bild?: string;
  };
}

export interface Spiele {
  record_id: string;
  createdat: string;
  updatedat: string | null;
  fields: {
    pokemon_generation?: LookupValue;
    spiel_erscheinungsjahr?: number;
    spiel_region?: LookupValue;
    spiel_typ?: LookupValue;
    spiel_beschreibung?: string;
    spiel_cover?: string;
    spiel_titel?: string;
    konsole_ref?: string; // applookup -> URL zu 'Konsolen' Record
  };
}

export interface MeineSammlung {
  record_id: string;
  createdat: string;
  updatedat: string | null;
  fields: {
    spiel_ref?: string; // applookup -> URL zu 'Spiele' Record
    zustand?: LookupValue;
    mit_verpackung?: boolean;
    mit_anleitung?: boolean;
    durchgespielt?: boolean;
    spielstand_prozent?: number;
    kaufdatum?: string; // Format: YYYY-MM-DD oder ISO String
    kaufpreis?: number;
    gekauft_bei?: string;
    notizen?: string;
    foto_exemplar?: string;
  };
}

export const APP_IDS = {
  KONSOLEN: '69c39a5a11801820a311a9d5',
  SPIELE: '69c39a61009055aa9fd78838',
  MEINE_SAMMLUNG: '69c39a6229f81e6046898827',
} as const;


export const LOOKUP_OPTIONS: Record<string, Record<string, {key: string, label: string}[]>> = {
  spiele: {
    pokemon_generation: [{ key: "gen1", label: "Generation I" }, { key: "gen2", label: "Generation II" }, { key: "gen3", label: "Generation III" }, { key: "gen4", label: "Generation IV" }, { key: "gen5", label: "Generation V" }, { key: "gen6", label: "Generation VI" }, { key: "gen7", label: "Generation VII" }, { key: "gen8", label: "Generation VIII" }, { key: "gen9", label: "Generation IX" }],
    spiel_region: [{ key: "kanto", label: "Kanto" }, { key: "johto", label: "Johto" }, { key: "hoenn", label: "Hoenn" }, { key: "sinnoh", label: "Sinnoh" }, { key: "einall", label: "Einall" }, { key: "kalos", label: "Kalos" }, { key: "alola", label: "Alola" }, { key: "galar", label: "Galar" }, { key: "paldea", label: "Paldea" }],
    spiel_typ: [{ key: "hauptspiel", label: "Hauptspiel" }, { key: "spinoff", label: "Spin-off" }, { key: "remake", label: "Remake" }, { key: "dlc", label: "DLC" }],
  },
  meine_sammlung: {
    zustand: [{ key: "neu_versiegelt", label: "Neu (versiegelt)" }, { key: "neu_geoeffnet", label: "Neu (geöffnet)" }, { key: "sehr_gut", label: "Sehr gut" }, { key: "gut", label: "Gut" }, { key: "akzeptabel", label: "Akzeptabel" }, { key: "beschaedigt", label: "Beschädigt" }],
  },
};

export const FIELD_TYPES: Record<string, Record<string, string>> = {
  'konsolen': {
    'konsole_name': 'string/text',
    'hersteller': 'string/text',
    'generation': 'string/text',
    'erscheinungsjahr': 'number',
    'konsole_beschreibung': 'string/textarea',
    'konsole_bild': 'file',
  },
  'spiele': {
    'pokemon_generation': 'lookup/select',
    'spiel_erscheinungsjahr': 'number',
    'spiel_region': 'lookup/select',
    'spiel_typ': 'lookup/radio',
    'spiel_beschreibung': 'string/textarea',
    'spiel_cover': 'file',
    'spiel_titel': 'string/text',
    'konsole_ref': 'applookup/select',
  },
  'meine_sammlung': {
    'spiel_ref': 'applookup/select',
    'zustand': 'lookup/radio',
    'mit_verpackung': 'bool',
    'mit_anleitung': 'bool',
    'durchgespielt': 'bool',
    'spielstand_prozent': 'number',
    'kaufdatum': 'date/date',
    'kaufpreis': 'number',
    'gekauft_bei': 'string/text',
    'notizen': 'string/textarea',
    'foto_exemplar': 'file',
  },
};

type StripLookup<T> = {
  [K in keyof T]: T[K] extends LookupValue | undefined ? string | undefined
    : T[K] extends LookupValue[] | undefined ? string[] | undefined
    : T[K];
};

// Helper Types for creating new records (lookup fields as plain strings for API)
export type CreateKonsolen = StripLookup<Konsolen['fields']>;
export type CreateSpiele = StripLookup<Spiele['fields']>;
export type CreateMeineSammlung = StripLookup<MeineSammlung['fields']>;