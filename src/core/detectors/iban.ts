import type { EntityMatch } from '../types';

function isValidIban(raw: string): boolean {
  const clean = raw.replace(/[- ]/g, '').toUpperCase();
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(clean)) return false;
  if (clean.startsWith('ES') && clean.length !== 24) return false;

  const rearranged = clean.slice(4) + clean.slice(0, 4);
  let remainder = 0;

  for (const char of rearranged) {
    const code = char.charCodeAt(0);
    const numeric = code >= 65 && code <= 90 ? String(code - 55) : char;
    for (const digit of numeric) {
      remainder = (remainder * 10 + Number(digit)) % 97;
    }
  }

  return remainder === 1;
}

export function detectIban(text: string): EntityMatch[] {
  const regex = /\b[A-Za-z]{2}\d{2}(?:[ -]?[A-Za-z0-9]{4}){2,7}(?:[ -]?[A-Za-z0-9]{1,4})?\b/g;
  const matches: EntityMatch[] = [];

  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    const start = match.index;
    let candidate = match[0];

    while (candidate.length >= 15) {
      if (isValidIban(candidate)) {
        matches.push({
          type: 'IBAN',
          value: candidate,
          start,
          end: start + candidate.length,
          confidence: 1.0,
        });
        regex.lastIndex = start + candidate.length;
        break;
      }

      const trimmed = candidate.replace(/[ -][A-Za-z0-9]{1,4}$/, '');
      if (trimmed === candidate) break;
      candidate = trimmed;
    }
  }

  return matches;
}