import type { EntityMatch } from '../types';

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function detectCustomTerms(text: string, terms: string[]): EntityMatch[] {
  const cleanTerms = Array.from(
    new Set(terms.map((t) => t.trim()).filter((t) => t.length > 0))
  ).sort((a, b) => b.length - a.length);

  if (cleanTerms.length === 0) return [];

  const pattern = cleanTerms.map(escapeRegExp).join('|');
  const regex = new RegExp(`(?<![\\p{L}\\p{N}])(${pattern})(?![\\p{L}\\p{N}])`, 'giu');

  return Array.from(text.matchAll(regex), (match) => {
    const value = match[0];
    const start = match.index ?? 0;
    return {
      type: 'CUSTOM',
      value,
      start,
      end: start + value.length,
      confidence: 1.0,
    };
  });
}