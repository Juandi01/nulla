import type { EntityMatch } from '../types';

export function detectEmails(text: string): EntityMatch[] {
  const regex = /\b[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}\b/g;
  return Array.from(text.matchAll(regex), (match) => {
    const value = match[0];
    const start = match.index ?? 0;
    return {
      type: 'EMAIL',
      value,
      start,
      end: start + value.length,
      confidence: 0.95,
    };
  });
}

export function detectPhones(text: string): EntityMatch[] {
  const regex =
    /(?<![\w+.-])((?:\+|00)\d{1,3}[ -.]?(?:\(?\d{1,4}\)?[ -.]?)?\d{2,4}[ -.]?\d{2,4}[ -.]?\d{2,4}|(?:\+34[ -.]?)?[6789]\d{2}[ -.]?\d{2}[ -.]?\d{2}[ -.]?\d{2})(?![\w.-])/g;
  const matches: EntityMatch[] = [];

  for (const match of text.matchAll(regex)) {
    const value = match[0];
    const digitCount = value.replace(/\D/g, '').length;
    if (digitCount < 9 || digitCount > 15) continue;

    const start = match.index ?? 0;
    matches.push({
      type: 'PHONE',
      value,
      start,
      end: start + value.length,
      confidence: 0.9,
    });
  }

  return matches;
}

export function detectIps(text: string): EntityMatch[] {
  const regex =
    /(?<![\d.])((?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.){3}(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(?![\d.])/g;

  return Array.from(text.matchAll(regex), (match) => {
    const value = match[0];
    const start = match.index ?? 0;
    return {
      type: 'IP',
      value,
      start,
      end: start + value.length,
      confidence: 0.95,
    };
  });
}