export type EntityType =
  | 'DNI'
  | 'IBAN'
  | 'CARD'
  | 'EMAIL'
  | 'PHONE'
  | 'IP'
  | 'PERSON'
  | 'ORG'
  | 'LOC'
  | 'CUSTOM';

export interface EntityMatch {
  type: EntityType;
  value: string;
  start: number;
  end: number;
  confidence: number;
}

export interface VaultEntry {
  alias: string;
  original: string;
  type: EntityType;
  occurrences: number;
}

export interface AnonymizeConfig {
  enabledTypes: EntityType[];
  mode: 'token' | 'synthetic';
  customTerms: string[];
  useLocalNer?: boolean;
}

export interface AnonymizeResult {
  anonymizedText: string;
  matches: EntityMatch[];
  stats: Partial<Record<EntityType, number>>;
}