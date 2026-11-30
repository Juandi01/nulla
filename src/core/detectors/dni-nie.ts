import type { EntityMatch } from '../types';

const DNI_LETTERS = 'TRWAGMYFPDXBNJZSQVHLCKE';
const NIE_PREFIX_MAP: Record<string, string> = {
  X: '0',
  Y: '1',
  Z: '2',
};

function isValidDniOrNie(raw: string): boolean {
  const clean = raw.replace(/[- ]/g, '').toUpperCase();
  if (!/^[XYZ0-9]\d{7}[A-Z]$/.test(clean)) return false;

  const firstChar = clean[0];
  const numericPart =
    firstChar in NIE_PREFIX_MAP
      ? NIE_PREFIX_MAP[firstChar] + clean.slice(1, 8)
      : clean.slice(0, 8);

  const expectedLetter = DNI_LETTERS[Number(numericPart) % 23];
  return clean[8] === expectedLetter;
}

export function detectDniNie(text: string): EntityMatch[] {
  const regex = /\b([XYZxyz][- ]?\d{7}|\d{8})[- ]?([A-Za-z])\b/g;
  const matches: EntityMatch[] = [];

  for (const match of text.matchAll(regex)) {
    const value = match[0];
    const start = match.index ?? 0;

    if (isValidDniOrNie(value)) {
      matches.push({
        type: 'DNI',
        value,
        start,
        end: start + value.length,
        confidence: 1.0,
      });
    }
  }

  return matches;
}