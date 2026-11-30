import { runDetectors } from './detectors/registry';
import type { AnonymizeConfig, AnonymizeResult, EntityMatch, EntityType } from './types';
import { SessionVault } from './vault';

export function resolveOverlaps(matches: EntityMatch[]): EntityMatch[] {
  if (matches.length <= 1) return matches;

  const sorted = [...matches].sort((a, b) => {
    if (a.start !== b.start) return a.start - b.start;
    const lenDiff = (b.end - b.start) - (a.end - a.start);
    if (lenDiff !== 0) return lenDiff;
    return b.confidence - a.confidence;
  });

  const resolved: EntityMatch[] = [];
  let lastEnd = -1;

  for (const match of sorted) {
    if (match.start >= lastEnd) {
      resolved.push(match);
      lastEnd = match.end;
    }
  }

  return resolved;
}

export function anonymizeText(
  text: string,
  config: AnonymizeConfig,
  vault: SessionVault = new SessionVault(),
  extraMatches: EntityMatch[] = []
): AnonymizeResult {
  const rawMatches = [...runDetectors(text, config), ...extraMatches];
  const matches = resolveOverlaps(rawMatches);

  const chunks: string[] = [];
  const stats: Partial<Record<EntityType, number>> = {};
  let cursor = 0;

  for (const match of matches) {
    if (match.start > cursor) {
      chunks.push(text.slice(cursor, match.start));
    }

    const alias = vault.getOrCreateAlias(match.type, match.value, config.mode);
    chunks.push(alias);

    stats[match.type] = (stats[match.type] ?? 0) + 1;
    cursor = match.end;
  }

  if (cursor < text.length) {
    chunks.push(text.slice(cursor));
  }

  return {
    anonymizedText: chunks.join(''),
    matches,
    stats,
  };
}