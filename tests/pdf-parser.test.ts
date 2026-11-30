import { PDFDocument } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import type { AnonymizeConfig } from '../src/core/types';
import { SessionVault } from '../src/core/vault';
import {
  analyzePdfPageSpans,
  buildRedactedPdfFromImages,
  type PdfTextSpan,
} from '../src/parsers/pdf-redaction-core';

const CONFIG: AnonymizeConfig = {
  enabledTypes: ['DNI', 'IBAN', 'EMAIL', 'CUSTOM'],
  mode: 'token',
  customTerms: ['Laura Gómez'],
};

const TINY_PNG = Uint8Array.from(
  atob(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='
  ),
  (c) => c.charCodeAt(0)
);

describe('Motor de redacción real de PDF', () => {
  it('detecta entidades divididas en varios fragmentos y calcula sus cajas exactas', () => {
    const spans: PdfTextSpan[] = [
      { str: 'Titular: Laura Gómez - DNI 12345678Z', x: 50, y: 700, width: 220, height: 12, hasEOL: true },
      // IBAN partido en dos fragmentos internos (muy habitual en PDFs reales)
      { str: 'Cuenta: ES91 2100', x: 50, y: 680, width: 100, height: 12, hasEOL: false },
      { str: '0418 4502 0005 1332', x: 155, y: 680, width: 120, height: 12, hasEOL: true },
    ];

    const vault = new SessionVault();
    const res = analyzePdfPageSpans(spans, CONFIG, vault);

    expect(res.anonymizedText).toContain('[CUSTOM_01]');
    expect(res.anonymizedText).toContain('[DNI_01]');
    expect(res.anonymizedText).toContain('[IBAN_01]');
    expect(res.stats).toEqual({ CUSTOM: 1, DNI: 1, IBAN: 1 });

    // 1 caja para Laura Gómez + 1 para DNI + 2 cajas (una por cada fragmento del IBAN partido)
    expect(res.boxes).toHaveLength(4);
    const ibanBoxes = res.boxes.filter((b) => b.type === 'IBAN');
    expect(ibanBoxes).toHaveLength(2);
    expect(ibanBoxes[0].drawLabel).toBe(true);
    expect(ibanBoxes[1].drawLabel).toBe(false);
  });

  it('construye un PDF válido sin metadatos de autor ni título', async () => {
    const bytes = await buildRedactedPdfFromImages([
      { pngBytes: TINY_PNG, widthPt: 595, heightPt: 842 },
    ]);

    const header = new TextDecoder().decode(bytes.slice(0, 5));
    expect(header).toBe('%PDF-');

    const loaded = await PDFDocument.load(bytes);
    expect(loaded.getPageCount()).toBe(1);
    expect(loaded.getAuthor()).toBe('');
    expect(loaded.getTitle()).toBe('');
  });
});