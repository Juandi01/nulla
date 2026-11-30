import { describe, expect, it } from 'vitest';
import { anonymizeText } from '../src/core/engine';
import { restoreText } from '../src/core/restore';
import type { AnonymizeConfig } from '../src/core/types';
import { SessionVault } from '../src/core/vault';

const ALL_CONFIG: AnonymizeConfig = {
  enabledTypes: ['DNI', 'IBAN', 'CARD', 'EMAIL', 'PHONE', 'IP', 'CUSTOM'],
  mode: 'token',
  customTerms: ['Laura Gómez', 'Acme Corp'],
};

describe('Motor de anonimización y restauración', () => {
  it('mantiene consistencia de alias y pasa el test exacto de ida y vuelta (modo token)', () => {
    const original = [
      'Cliente: Laura Gómez (DNI 12345678Z).',
      'Email: laura@acme.es | Tel: +34 612 34 56 78.',
      'Cuenta IBAN: ES91 2100 0418 4502 0005 1332.',
      'Nota: Laura Gómez autorizó el cargo en Acme Corp desde 192.168.1.10.',
    ].join('\n');

    const vault = new SessionVault();
    const { anonymizedText, stats } = anonymizeText(original, ALL_CONFIG, vault);

    expect(anonymizedText).not.toContain('Laura Gómez');
    expect(anonymizedText).not.toContain('12345678Z');
    expect(anonymizedText).not.toContain('ES91 2100 0418 4502 0005 1332');
    expect(stats.CUSTOM).toBe(3); // Laura Gómez (x2) + Acme Corp (x1)

    const restored = restoreText(anonymizedText, vault.getEntries());
    expect(restored).toBe(original);
  });

  it('pasa el test de ida y vuelta en modo synthetic', () => {
    const original = 'Contacto: ana@empresa.es, tarjeta 4532-0151-1283-0366 y DNI 12345678Z.';
    const vault = new SessionVault();
    const { anonymizedText } = anonymizeText(
      original,
      { ...ALL_CONFIG, mode: 'synthetic' },
      vault
    );

    expect(anonymizedText).toContain('persona.01@ejemplo.invalid');
    expect(restoreText(anonymizedText, vault.getEntries())).toBe(original);
  });

  it('asigna el mismo alias a variantes de formato del mismo IBAN', () => {
    const text = 'IBAN 1: ES91 2100 0418 4502 0005 1332 y sin espacios: ES9121000418450200051332.';
    const vault = new SessionVault();
    const { anonymizedText } = anonymizeText(text, ALL_CONFIG, vault);

    expect(anonymizedText).toBe('IBAN 1: [IBAN_01] y sin espacios: [IBAN_01].');
    expect(vault.getEntries()).toHaveLength(1);
    expect(vault.getEntries()[0].occurrences).toBe(2);
  });
});