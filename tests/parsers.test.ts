import Papa from 'papaparse';
import { describe, expect, it } from 'vitest';
import { restoreText } from '../src/core/restore';
import type { AnonymizeConfig } from '../src/core/types';
import { SessionVault } from '../src/core/vault';
import { anonymizeCsv } from '../src/parsers/csv';
import { anonymizeJson } from '../src/parsers/json';

const CONFIG: AnonymizeConfig = {
  enabledTypes: ['DNI', 'IBAN', 'EMAIL', 'PHONE', 'CUSTOM'],
  mode: 'token',
  customTerms: ['Laura Gómez'],
};

describe('Parsers estructurados (JSON y CSV)', () => {
  it('anonimiza solo los valores de un JSON manteniendo las claves intactas', () => {
    const input = JSON.stringify(
      {
        cliente: {
          nombre: 'Laura Gómez',
          dni: '12345678Z',
          contacto: ['laura@acme.es', '+34 612 34 56 78'],
        },
        activo: true,
        edad: 34,
      },
      null,
      2
    );

    const vault = new SessionVault();
    const { anonymizedText, stats } = anonymizeJson(input, CONFIG, vault);
    const parsed = JSON.parse(anonymizedText) as Record<string, unknown>;

    expect(parsed).toHaveProperty('cliente');
    expect(anonymizedText).toContain('"nombre": "[CUSTOM_01]"');
    expect(anonymizedText).toContain('"dni": "[DNI_01]"');
    expect(stats.EMAIL).toBe(1);
    expect(restoreText(anonymizedText, vault.getEntries())).toBe(input);
  });

  it('anonimiza un CSV respetando cabeceras, comillas y columnas excluidas', () => {
    const csv = [
      'id,nombre,email,notas',
      '1,Laura Gómez,laura@acme.es,"DNI: 12345678Z, verificar cuenta"',
      '2,Carlos Ruiz,carlos@acme.es,"Sin incidencias"',
    ].join('\r\n');

    const vault = new SessionVault();
    const { anonymizedText } = anonymizeCsv(csv, CONFIG, vault, {
      hasHeader: true,
      excludedColumns: ['email'],
    });

    expect(anonymizedText).toContain('id,nombre,email,notas');
    expect(anonymizedText).toContain('[CUSTOM_01]');
    expect(anonymizedText).toContain('[DNI_01]');
    // La columna email fue excluida explícitamente
    expect(anonymizedText).toContain('laura@acme.es');

    const restoredCsv = restoreText(anonymizedText, vault.getEntries());
    expect(Papa.parse<string[]>(restoredCsv).data).toEqual(Papa.parse<string[]>(csv).data);
  });
});