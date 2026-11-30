import Papa from 'papaparse';
import { anonymizeText } from '../core/engine';
import type { AnonymizeConfig, AnonymizeResult, EntityType } from '../core/types';
import { SessionVault } from '../core/vault';

export interface CsvOptions {
  hasHeader?: boolean;
  excludedColumns?: string[];
}

function mergeStats(
  target: Partial<Record<EntityType, number>>,
  incoming: Partial<Record<EntityType, number>>
): void {
  for (const [key, count] of Object.entries(incoming) as Array<[EntityType, number]>) {
    target[key] = (target[key] ?? 0) + count;
  }
}

export function anonymizeCsv(
  rawCsv: string,
  config: AnonymizeConfig,
  vault: SessionVault = new SessionVault(),
  options: CsvOptions = {}
): AnonymizeResult {
  const { hasHeader = true, excludedColumns = [] } = options;

  const parsed = Papa.parse<string[]>(rawCsv, {
    header: false,
    skipEmptyLines: 'greedy',
  });

  if (parsed.errors.length > 0 && parsed.data.length === 0) {
    throw new Error(`Error al parsear CSV: ${parsed.errors[0].message}`);
  }

  const rows = parsed.data;
  if (rows.length === 0) {
    return { anonymizedText: '', matches: [], stats: {} };
  }

  const excludedSet = new Set(excludedColumns.map((c) => c.trim().toLowerCase()));
  const excludedIndices = new Set<number>();

  if (hasHeader) {
    rows[0].forEach((headerName, idx) => {
      if (excludedSet.has(headerName.trim().toLowerCase())) {
        excludedIndices.add(idx);
      }
    });
  }

  const stats: Partial<Record<EntityType, number>> = {};

  const anonymizedRows = rows.map((row, rowIndex) => {
    if (hasHeader && rowIndex === 0) return row;

    return row.map((cell, colIndex) => {
      if (excludedIndices.has(colIndex) || cell.length === 0) {
        return cell;
      }

      const result = anonymizeText(cell, config, vault);
      mergeStats(stats, result.stats);
      return result.anonymizedText;
    });
  });

  const anonymizedText = Papa.unparse(anonymizedRows, {
    delimiter: parsed.meta.delimiter || ',',
  });

  return {
    anonymizedText,
    matches: [],
    stats,
  };
}