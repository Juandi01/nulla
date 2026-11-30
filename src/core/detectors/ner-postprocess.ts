import type { EntityMatch, EntityType } from '../types';

export interface RawNerToken {
  entity?: string;
  entity_group?: string;
  score: number;
  word: string;
  start?: number | null;
  end?: number | null;
}

type NerEntityType = Extract<EntityType, 'PERSON' | 'ORG' | 'LOC'>;

function mapLabelToEntityType(rawLabel: string): NerEntityType | null {
  const clean = rawLabel.replace(/^[BI]-/i, '').toUpperCase();
  if (clean === 'PER' || clean === 'PERSON') return 'PERSON';
  if (clean === 'ORG' || clean === 'ORGANIZATION') return 'ORG';
  if (clean === 'LOC' || clean === 'LOCATION') return 'LOC';
  return null;
}

interface GroupedSpan {
  type: NerEntityType;
  words: string[];
  scores: number[];
  start?: number;
  end?: number;
}

function rebuildWordPieceText(words: string[]): string {
  let result = '';
  for (const raw of words) {
    if (raw.startsWith('##')) {
      result += raw.slice(2);
    } else if (result.length === 0 || /^[,.;:!?)\]]$/.test(raw) || /[(/[-]$/.test(result)) {
      result += raw;
    } else {
      result += ` ${raw}`;
    }
  }
  return result.trim();
}

export function nerTokensToMatches(
  text: string,
  tokens: RawNerToken[],
  enabledTypes: EntityType[],
  minScore = 0.7
): EntityMatch[] {
  const enabled = new Set(enabledTypes);
  const groups: GroupedSpan[] = [];

  for (const token of tokens) {
    const label = token.entity_group ?? token.entity ?? '';
    const mappedType = mapLabelToEntityType(label);
    if (!mappedType || !enabled.has(mappedType)) continue;

    const isBeginning = label.startsWith('B-');
    const isSubword = token.word.startsWith('##');
    const prev = groups[groups.length - 1];

    const canMerge =
      prev !== undefined &&
      prev.type === mappedType &&
      (!isBeginning || isSubword) &&
      (token.start == null || prev.end == null || token.start - prev.end <= 2);

    if (canMerge) {
      prev.words.push(token.word);
      prev.scores.push(token.score);
      if (token.end != null) prev.end = token.end;
    } else {
      groups.push({
        type: mappedType,
        words: [token.word],
        scores: [token.score],
        start: token.start ?? undefined,
        end: token.end ?? undefined,
      });
    }
  }

  const matches: EntityMatch[] = [];
  let searchCursor = 0;

  for (const group of groups) {
    const avgScore = group.scores.reduce((acc, s) => acc + s, 0) / group.scores.length;
    if (avgScore < minScore) continue;

    let start = group.start;
    let end = group.end;
    let value = '';

    if (start !== undefined && end !== undefined && start >= 0 && end <= text.length && end > start) {
      value = text.slice(start, end);
    } else {
      const candidate = rebuildWordPieceText(group.words);
      if (candidate.length < 2) continue;

      const foundIdx = text.indexOf(candidate, searchCursor);
      if (foundIdx === -1) continue;

      start = foundIdx;
      end = foundIdx + candidate.length;
      value = text.slice(start, end);
    }

    const trimmed = value.trim();
    if (trimmed.length < 2 || /^[\p{P}\p{S}\d\s]+$/u.test(trimmed)) continue;

    const leadingSpaces = value.length - value.trimStart().length;
    const finalStart = start + leadingSpaces;
    const finalEnd = finalStart + trimmed.length;
    searchCursor = Math.max(searchCursor, finalEnd);

    matches.push({
      type: group.type,
      value: trimmed,
      start: finalStart,
      end: finalEnd,
      // Acotamos a 0.85 para que DNI/IBAN/Email matemáticos (1.0) siempre prevalezcan
      confidence: Math.min(avgScore, 0.85),
    });
  }

  return matches;
}