import { useMemo, type CSSProperties } from 'react';
import type { VaultEntry } from '../../core/types';
import { ENTITY_COLORS } from '../samples';

interface HighlightedOutputProps {
  text: string;
  entries: VaultEntry[];
  mode: 'anonymize' | 'restore';
  placeholder: string;
}

interface TextSegment {
  text: string;
  entry?: VaultEntry;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function HighlightedOutput({
  text,
  entries,
  mode,
  placeholder,
}: HighlightedOutputProps) {
  const segments = useMemo<TextSegment[]>(() => {
    if (!text) return [];
    if (entries.length === 0) return [{ text }];

    const lookup = new Map<string, VaultEntry>();
    for (const entry of entries) {
      const needle = mode === 'anonymize' ? entry.alias : entry.original;
      if (needle && !lookup.has(needle)) {
        lookup.set(needle, entry);
      }
    }

    const needles = Array.from(lookup.keys()).sort((a, b) => b.length - a.length);
    if (needles.length === 0) return [{ text }];

    const pattern = new RegExp(needles.map(escapeRegExp).join('|'), 'g');
    const result: TextSegment[] = [];
    let lastIndex = 0;

    for (const match of text.matchAll(pattern)) {
      const idx = match.index ?? 0;
      if (idx > lastIndex) {
        result.push({ text: text.slice(lastIndex, idx) });
      }
      const matched = match[0];
      result.push({ text: matched, entry: lookup.get(matched) });
      lastIndex = idx + matched.length;
    }

    if (lastIndex < text.length) {
      result.push({ text: text.slice(lastIndex) });
    }

    return result;
  }, [text, entries, mode]);

  if (!text) {
    return <div className="highlighted-output is-empty">{placeholder}</div>;
  }

  return (
    <div className="highlighted-output" role="region" aria-label="Resultado resaltado">
      {segments.map((seg, i) => {
        if (!seg.entry) {
          return <span key={i}>{seg.text}</span>;
        }

        const color = ENTITY_COLORS[seg.entry.type];
        const tooltip =
          mode === 'anonymize'
            ? `${seg.entry.type} · Original: ${seg.entry.original}`
            : `${seg.entry.type} · Restaurado desde ${seg.entry.alias}`;

        return (
          <span
            key={i}
            className="entity-chip"
            style={{ '--chip-color': color } as CSSProperties}
            data-tooltip={tooltip}
            title={tooltip}
          >
            {seg.text}
          </span>
        );
      })}
    </div>
  );
}