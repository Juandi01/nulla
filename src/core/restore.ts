import type { VaultEntry } from './types';

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function restoreText(text: string, entries: VaultEntry[]): string {
  if (entries.length === 0 || text.length === 0) return text;

  const sorted = [...entries].sort((a, b) => b.alias.length - a.alias.length);
  const aliasMap = new Map<string, string>();

  for (const entry of sorted) {
    aliasMap.set(entry.alias, entry.original);
  }

  const pattern = sorted.map((e) => escapeRegExp(e.alias)).join('|');
  const regex = new RegExp(pattern, 'g');

  return text.replace(regex, (matched) => aliasMap.get(matched) ?? matched);
}