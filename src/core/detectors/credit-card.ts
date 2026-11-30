import type { EntityMatch } from '../types';

function passesLuhn(raw: string): boolean {
  const digits = raw.replace(/[- ]/g, '');
  if (!/^\d{13,19}$/.test(digits) || /^0+$/.test(digits)) return false;

  let sum = 0;
  let shouldDouble = false;

  for (let i = digits.length - 1; i >= 0; i--) {
    let digit = Number(digits[i]);
    if (shouldDouble) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    shouldDouble = !shouldDouble;
  }

  return sum % 10 === 0;
}

export function detectCreditCard(text: string): EntityMatch[] {
  const regex = /(?<![A-Za-z0-9])(\d{4}(?:[ -]?\d{4}){2,3}(?:[ -]?\d{1,3})?)(?![A-Za-z0-9])/g;
  const matches: EntityMatch[] = [];

  for (const match of text.matchAll(regex)) {
    const value = match[0];
    const start = match.index ?? 0;

    if (passesLuhn(value)) {
      matches.push({
        type: 'CARD',
        value,
        start,
        end: start + value.length,
        confidence: 1.0,
      });
    }
  }

  return matches;
}