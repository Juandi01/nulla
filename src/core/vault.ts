import { generateAlias } from './generators/synthetic';
import type { EntityType, VaultEntry } from './types';

function normalizeKey(type: EntityType, raw: string): string {
  switch (type) {
    case 'DNI':
    case 'IBAN':
    case 'CARD':
      return raw.replace(/[- ]/g, '').toUpperCase();
    case 'EMAIL':
    case 'PERSON':
    case 'ORG':
    case 'LOC':
    case 'CUSTOM':
      return raw.trim().toLowerCase();
    case 'PHONE':
      return raw.replace(/[^\d+]/g, '');
    case 'IP':
      return raw.trim();
  }
}

export class SessionVault {
  private readonly byKey = new Map<string, VaultEntry>();
  private readonly counters = new Map<EntityType, number>();

  constructor(initialEntries: VaultEntry[] = []) {
    for (const entry of initialEntries) {
      const key = `${entry.type}:${normalizeKey(entry.type, entry.original)}`;
      this.byKey.set(key, { ...entry });
      const current = this.counters.get(entry.type) ?? 0;
      this.counters.set(entry.type, current + 1);
    }
  }

  getOrCreateAlias(
    type: EntityType,
    original: string,
    mode: 'token' | 'synthetic'
  ): string {
    const key = `${type}:${normalizeKey(type, original)}`;
    const existing = this.byKey.get(key);

    if (existing) {
      existing.occurrences += 1;
      return existing.alias;
    }

    const nextIndex = (this.counters.get(type) ?? 0) + 1;
    this.counters.set(type, nextIndex);

    const alias = generateAlias(type, nextIndex, mode);
    this.byKey.set(key, {
      alias,
      original,
      type,
      occurrences: 1,
    });

    return alias;
  }

  getEntries(): VaultEntry[] {
    return Array.from(this.byKey.values(), (entry) => ({ ...entry }));
  }
}