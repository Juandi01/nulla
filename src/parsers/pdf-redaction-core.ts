import { PDFDocument } from 'pdf-lib';
import { runDetectors } from '../core/detectors/registry';
import { resolveOverlaps } from '../core/engine';
import type { AnonymizeConfig, EntityType } from '../core/types';
import { SessionVault } from '../core/vault';

export interface PdfTextSpan {
  str: string;
  x: number;
  y: number;
  width: number;
  height: number;
  hasEOL?: boolean;
}

export interface PdfRedactionBox {
  /** Coordenadas en espacio PDF: [xMin, yMin, xMax, yMax] */
  pdfRect: [number, number, number, number];
  alias: string;
  type: EntityType;
  drawLabel: boolean;
}

export interface PageAnalysisResult {
  anonymizedText: string;
  boxes: PdfRedactionBox[];
  stats: Partial<Record<EntityType, number>>;
}

export interface RasterizedPage {
  pngBytes: Uint8Array;
  widthPt: number;
  heightPt: number;
}

export function analyzePdfPageSpans(
  spans: PdfTextSpan[],
  config: AnonymizeConfig,
  vault: SessionVault
): PageAnalysisResult {
  const indexedSpans: Array<{ span: PdfTextSpan; start: number; end: number }> = [];
  const parts: string[] = [];
  let cursor = 0;

  for (let i = 0; i < spans.length; i++) {
    const span = spans[i];
    if (span.str.length > 0) {
      const start = cursor;
      const end = start + span.str.length;
      indexedSpans.push({ span, start, end });
      parts.push(span.str);
      cursor = end;
    }

    if (i < spans.length - 1) {
      const sep = span.hasEOL ? '\n' : ' ';
      parts.push(sep);
      cursor += sep.length;
    }
  }

  const pageText = parts.join('');
  const matches = resolveOverlaps(runDetectors(pageText, config));

  const outChunks: string[] = [];
  const stats: Partial<Record<EntityType, number>> = {};
  const boxes: PdfRedactionBox[] = [];
  let textCursor = 0;

  for (const match of matches) {
    if (match.start > textCursor) {
      outChunks.push(pageText.slice(textCursor, match.start));
    }

    const alias = vault.getOrCreateAlias(match.type, match.value, config.mode);
    outChunks.push(alias);
    stats[match.type] = (stats[match.type] ?? 0) + 1;
    textCursor = match.end;

    // Localiza todos los fragmentos PDF que se solapan con el match
    let labeled = false;
    for (const item of indexedSpans) {
      if (item.end <= match.start || item.start >= match.end) continue;

      const overlapStart = Math.max(match.start, item.start) - item.start;
      const overlapEnd = Math.min(match.end, item.end) - item.start;
      const charCount = Math.max(1, item.span.str.length);

      const x1 = item.span.x + (overlapStart / charCount) * item.span.width;
      const x2 = item.span.x + (overlapEnd / charCount) * item.span.width;
      const h = Math.max(item.span.height, 8);

      // Margen de seguridad (2 pt) para que no asome ningún borde de glifo
      const padX = 2;
      const descender = h * 0.25;
      const ascender = h * 1.05;

      boxes.push({
        pdfRect: [x1 - padX, item.span.y - descender, x2 + padX, item.span.y + ascender],
        alias,
        type: match.type,
        drawLabel: !labeled,
      });
      labeled = true;
    }
  }

  if (textCursor < pageText.length) {
    outChunks.push(pageText.slice(textCursor));
  }

  return {
    anonymizedText: outChunks.join(''),
    boxes,
    stats,
  };
}

export async function buildRedactedPdfFromImages(
  pages: RasterizedPage[]
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();

  // Eliminación explícita de metadatos para evitar fugas de autor/software
  pdfDoc.setTitle('');
  pdfDoc.setAuthor('');
  pdfDoc.setSubject('');
  pdfDoc.setKeywords([]);
  pdfDoc.setProducer('anon-local');
  pdfDoc.setCreator('');

  for (const pageData of pages) {
    const pngImage = await pdfDoc.embedPng(pageData.pngBytes);
    const page = pdfDoc.addPage([pageData.widthPt, pageData.heightPt]);
    page.drawImage(pngImage, {
      x: 0,
      y: 0,
      width: pageData.widthPt,
      height: pageData.heightPt,
    });
  }

  return pdfDoc.save();
}