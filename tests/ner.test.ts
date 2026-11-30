import { describe, expect, it } from 'vitest';
import { nerTokensToMatches, type RawNerToken } from '../src/core/detectors/ner-postprocess';
import { anonymizeText } from '../src/core/engine';
import { restoreText } from '../src/core/restore';
import type { AnonymizeConfig } from '../src/core/types';
import { SessionVault } from '../src/core/vault';

describe('Post-procesador NER local (BIO + WordPiece)', () => {
  it('agrupa tokens B-/I- y subpalabras ## localizando posiciones exactas sin offsets', () => {
    const text = 'Firmado por Carlos Mendoza en Telefónica España (Sevilla) con DNI 12345678Z.';

    const mockTokens: RawNerToken[] = [
      { entity: 'B-PER', score: 0.98, word: 'Carlos' },
      { entity: 'I-PER', score: 0.96, word: 'Men' },
      { entity: 'I-PER', score: 0.95, word: '##doza' },
      { entity: 'B-ORG', score: 0.94, word: 'Telefónica' },
      { entity: 'I-ORG', score: 0.91, word: 'España' },
      { entity: 'B-LOC', score: 0.97, word: 'Sevilla' },
      // Ruido de baja confianza que debe descartarse
      { entity: 'B-PER', score: 0.42, word: 'Firmado' },
    ];

    const matches = nerTokensToMatches(text, mockTokens, ['PERSON', 'ORG', 'LOC']);

    expect(matches.map((m) => ({ type: m.type, value: m.value }))).toEqual([
      { type: 'PERSON', value: 'Carlos Mendoza' },
      { type: 'ORG', value: 'Telefónica España' },
      { type: 'LOC', value: 'Sevilla' },
    ]);

    const config: AnonymizeConfig = {
      enabledTypes: ['DNI', 'PERSON', 'ORG', 'LOC'],
      mode: 'token',
      customTerms: [],
      useLocalNer: true,
    };

    const vault = new SessionVault();
    const res = anonymizeText(text, config, vault, matches);

    expect(res.anonymizedText).toBe(
      'Firmado por [PERSON_01] en [ORG_01] ([LOC_01]) con DNI [DNI_01].'
    );
    expect(restoreText(res.anonymizedText, vault.getEntries())).toBe(text);
  });

  it('da prioridad a detectores matemáticos cuando solapan con una predicción NER', () => {
    const text = 'Contacto: ana@empresa.es en Madrid.';
    const nerOverlap: RawNerToken[] = [
      { entity: 'B-ORG', score: 0.99, word: 'empresa', start: 14, end: 21 },
      { entity: 'B-LOC', score: 0.96, word: 'Madrid', start: 28, end: 34 },
    ];

    const nerMatches = nerTokensToMatches(text, nerOverlap, ['ORG', 'LOC']);
    const vault = new SessionVault();
    const res = anonymizeText(
      text,
      { enabledTypes: ['EMAIL', 'ORG', 'LOC'], mode: 'token', customTerms: [] },
      vault,
      nerMatches
    );

    expect(res.anonymizedText).toBe('Contacto: [EMAIL_01] en [LOC_01].');
  });
});