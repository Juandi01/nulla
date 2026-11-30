import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import type { AnonymizeConfig, EntityType, VaultEntry } from '../core/types';
import { SessionVault } from '../core/vault';
import {
  analyzePdfPageSpans,
  buildRedactedPdfFromImages,
  type PdfTextSpan,
  type RasterizedPage,
} from './pdf-redaction-core';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export interface PdfRedactionResult {
  pdfBytes: Uint8Array;
  previewUrls: string[];
  anonymizedText: string;
  pageCount: number;
  redactedBoxesCount: number;
  stats: Partial<Record<EntityType, number>>;
  vaultEntries: VaultEntry[];
}

function mergeStats(
  target: Partial<Record<EntityType, number>>,
  incoming: Partial<Record<EntityType, number>>
): void {
  for (const [key, count] of Object.entries(incoming) as Array<[EntityType, number]>) {
    target[key] = (target[key] ?? 0) + count;
  }
}

function canvasToPngBytes(canvas: HTMLCanvasElement): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error('No se pudo exportar la página rasterizada.'));
        return;
      }
      void blob.arrayBuffer().then((buf) => resolve(new Uint8Array(buf)));
    }, 'image/png');
  });
}

export async function redactPdfFile(
  fileBytes: ArrayBuffer,
  config: AnonymizeConfig,
  existingEntries: VaultEntry[] = [],
  onProgress?: (currentPage: number, totalPages: number) => void
): Promise<PdfRedactionResult> {
  const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(fileBytes) });
  const pdf = await loadingTask.promise;

  const vault = new SessionVault(existingEntries);
  const totalStats: Partial<Record<EntityType, number>> = {};
  const pageTexts: string[] = [];
  const rasterizedPages: RasterizedPage[] = [];
  const previewUrls: string[] = [];
  let redactedBoxesCount = 0;

  const RENDER_SCALE = 2.0;

  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
    onProgress?.(pageNum, pdf.numPages);

    const page = await pdf.getPage(pageNum);
    const baseViewport = page.getViewport({ scale: 1.0 });
    const renderViewport = page.getViewport({ scale: RENDER_SCALE });

    const textContent = await page.getTextContent();
    const spans: PdfTextSpan[] = [];

    for (const item of textContent.items) {
      if (!('str' in item)) continue;
      const tx = item.transform as number[];
      const fontHeight = Math.hypot(tx[2], tx[3]) || item.height || 10;

      spans.push({
        str: item.str,
        x: tx[4],
        y: tx[5],
        width: item.width,
        height: fontHeight,
        hasEOL: item.hasEOL,
      });
    }

    const analysis = analyzePdfPageSpans(spans, config, vault);
    mergeStats(totalStats, analysis.stats);
    pageTexts.push(`--- Página ${pageNum} ---\n${analysis.anonymizedText}`);
    redactedBoxesCount += analysis.boxes.length;

    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil(renderViewport.width);
    canvas.height = Math.ceil(renderViewport.height);

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('No se pudo inicializar el contexto 2D del navegador.');
    }

    await page.render({ canvasContext: ctx, viewport: renderViewport, canvas }).promise;

    // Quemado destructivo de cada caja redactada sobre los píxeles
    for (const box of analysis.boxes) {
      const [x1, y1, x2, y2] = box.pdfRect;
      const [vx1, vy1] = renderViewport.convertToViewportPoint(x1, y1);
      const [vx2, vy2] = renderViewport.convertToViewportPoint(x2, y2);
      const left = Math.min(vx1, vx2);
      const top = Math.min(vy1, vy2);
      const rectW = Math.max(4, Math.abs(vx2 - vx1));
      const rectH = Math.max(8, Math.abs(vy2 - vy1));

      ctx.fillStyle = '#0f1115';
      ctx.fillRect(left, top, rectW, rectH);

      if (box.drawLabel) {
        const fontSize = Math.max(10, Math.min(rectH * 0.68, 22));
        ctx.font = `600 ${fontSize}px ui-monospace, SFMono-Regular, monospace`;
        ctx.fillStyle = '#f8fafc';
        ctx.textBaseline = 'middle';
        ctx.fillText(box.alias, left + 4, top + rectH / 2, Math.max(10, rectW - 8));
      }
    }

    const pngBytes = await canvasToPngBytes(canvas);
    rasterizedPages.push({
      pngBytes,
      widthPt: baseViewport.width,
      heightPt: baseViewport.height,
    });

    const previewBlob = new Blob([new Uint8Array(pngBytes)], { type: 'image/png' });
    previewUrls.push(URL.createObjectURL(previewBlob));
  }

  const pdfBytes = await buildRedactedPdfFromImages(rasterizedPages);

  return {
    pdfBytes,
    previewUrls,
    anonymizedText: pageTexts.join('\n\n'),
    pageCount: pdf.numPages,
    redactedBoxesCount,
    stats: totalStats,
    vaultEntries: vault.getEntries(),
  };
}