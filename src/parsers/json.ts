import { anonymizeText } from '../core/engine';
import type { AnonymizeConfig, AnonymizeResult, EntityType } from '../core/types';
import { SessionVault } from '../core/vault';

function mergeStats(
  target: Partial<Record<EntityType, number>>,
  incoming: Partial<Record<EntityType, number>>
): void {
  for (const [key, count] of Object.entries(incoming) as Array<[EntityType, number]>) {
    target[key] = (target[key] ?? 0) + count;
  }
}

export function anonymizeJson(
  rawJson: string,
  config: AnonymizeConfig,
  vault: SessionVault = new SessionVault()
): AnonymizeResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    throw new Error('El texto de entrada no es un JSON válido.');
  }

  const stats: Partial<Record<EntityType, number>> = {};

  function walk(node: unknown): unknown {
    if (typeof node === 'string') {
      const result = anonymizeText(node, config, vault);
      mergeStats(stats, result.stats);
      return result.anonymizedText;
    }

    if (Array.isArray(node)) {
      return node.map(walk);
    }

    if (node !== null && typeof node === 'object') {
      const out: Record<string, unknown> = {};
      for (const [key, value] of Object.entries(node)) {
        out[key] = walk(value);
      }
      return out;
    }

    return node;
  }

  const anonymizedData = walk(parsed);

  return {
    anonymizedText: JSON.stringify(anonymizedData, null, 2),
    matches: [],
    stats,
  };
}