import { anonymizeText } from '../core/engine';
import type { AnonymizeConfig, AnonymizeResult, EntityType } from '../core/types';
import { SessionVault } from '../core/vault';

export interface SqlOptions {
  excludedColumns?: string[];
}

type ParserState =
  | 'IDLE'
  | 'AFTER_INSERT'
  | 'AFTER_INTO'
  | 'IN_COLUMNS'
  | 'EXPECT_VALUES'
  | 'IN_VALUES';

function mergeStats(
  target: Partial<Record<EntityType, number>>,
  incoming: Partial<Record<EntityType, number>>
): void {
  for (const [key, count] of Object.entries(incoming) as Array<[EntityType, number]>) {
    target[key] = (target[key] ?? 0) + count;
  }
}

function unescapeSqlString(inner: string): string {
  return inner.replace(/''/g, "'").replace(/\\'/g, "'");
}

function escapeSqlString(value: string): string {
  return value.replace(/'/g, "''");
}

function isWordStart(ch: string): boolean {
  return /[A-Za-z_]/.test(ch);
}

function isWordPart(ch: string): boolean {
  return /[A-Za-z0-9_$]/.test(ch);
}

export function anonymizeSql(
  rawSql: string,
  config: AnonymizeConfig,
  vault: SessionVault = new SessionVault(),
  options: SqlOptions = {}
): AnonymizeResult {
  const excludedSet = new Set(
    (options.excludedColumns ?? []).map((c) => c.trim().toLowerCase()).filter(Boolean)
  );

  const output: string[] = [];
  const stats: Partial<Record<EntityType, number>> = {};

  let state: ParserState = 'IDLE';
  let columns: string[] = [];
  let parenDepth = 0;
  let colIndex = 0;

  let i = 0;
  const len = rawSql.length;

  while (i < len) {
    const ch = rawSql[i];
    const next = rawSql[i + 1];

    // 1. Comentario de línea (-- ...)
    if (ch === '-' && next === '-') {
      const start = i;
      i += 2;
      while (i < len && rawSql[i] !== '\n') i++;
      output.push(rawSql.slice(start, i));
      continue;
    }

    // 2. Comentario de bloque (/* ... */)
    if (ch === '/' && next === '*') {
      const start = i;
      i += 2;
      while (i < len && !(rawSql[i] === '*' && rawSql[i + 1] === '/')) i++;
      if (i < len) i += 2;
      output.push(rawSql.slice(start, i));
      continue;
    }

    // 3. Identificadores entrecomillados ("col" o `col`)
    if (ch === '"' || ch === '`') {
      const quote = ch;
      const start = i;
      i++;
      while (i < len) {
        if (rawSql[i] === quote) {
          if (rawSql[i + 1] === quote) {
            i += 2;
            continue;
          }
          i++;
          break;
        }
        i++;
      }
      const token = rawSql.slice(start, i);
      if (state === 'IN_COLUMNS') {
        columns.push(token.slice(1, -1).trim().toLowerCase());
      }
      output.push(token);
      continue;
    }

    // 4. Literal de cadena SQL ('...')
    if (ch === "'") {
      const start = i;
      i++;
      while (i < len) {
        if (rawSql[i] === '\\' && i + 1 < len) {
          i += 2;
          continue;
        }
        if (rawSql[i] === "'") {
          if (rawSql[i + 1] === "'") {
            i += 2;
            continue;
          }
          i++;
          break;
        }
        i++;
      }

      const rawLiteral = rawSql.slice(start, i);
      const currentCol = columns[colIndex];
      const isExcluded = currentCol !== undefined && excludedSet.has(currentCol);

      if (state === 'IN_VALUES' && parenDepth >= 1 && !isExcluded) {
        const inner = rawLiteral.slice(1, -1);
        const unescaped = unescapeSqlString(inner);
        const result = anonymizeText(unescaped, config, vault);

        if (result.matches.length > 0) {
          mergeStats(stats, result.stats);
          output.push(`'${escapeSqlString(result.anonymizedText)}'`);
        } else {
          output.push(rawLiteral);
        }
      } else {
        output.push(rawLiteral);
      }
      continue;
    }

    // 5. Palabras clave e identificadores sin comillas
    if (isWordStart(ch)) {
      const start = i;
      i++;
      while (i < len && isWordPart(rawSql[i])) i++;
      const word = rawSql.slice(start, i);
      const upper = word.toUpperCase();

      if (state === 'IDLE' && upper === 'INSERT') {
        state = 'AFTER_INSERT';
        columns = [];
      } else if (state === 'AFTER_INSERT' && upper === 'INTO') {
        state = 'AFTER_INTO';
      } else if (state === 'IN_COLUMNS') {
        columns.push(word.toLowerCase());
      } else if ((state === 'AFTER_INTO' || state === 'EXPECT_VALUES') && upper === 'VALUES') {
        state = 'IN_VALUES';
        parenDepth = 0;
        colIndex = 0;
      }

      output.push(word);
      continue;
    }

    // 6. Puntuación estructural
    if (ch === '(') {
      if (state === 'AFTER_INTO') {
        state = 'IN_COLUMNS';
        columns = [];
      } else if (state === 'IN_VALUES') {
        if (parenDepth === 0) colIndex = 0;
        parenDepth++;
      }
      output.push(ch);
      i++;
      continue;
    }

    if (ch === ')') {
      if (state === 'IN_COLUMNS') {
        state = 'EXPECT_VALUES';
      } else if (state === 'IN_VALUES') {
        parenDepth = Math.max(0, parenDepth - 1);
      }
      output.push(ch);
      i++;
      continue;
    }

    if (ch === ',') {
      if (state === 'IN_VALUES' && parenDepth === 1) {
        colIndex++;
      }
      output.push(ch);
      i++;
      continue;
    }

    if (ch === ';') {
      if (parenDepth === 0) {
        state = 'IDLE';
        columns = [];
      }
      output.push(ch);
      i++;
      continue;
    }

    output.push(ch);
    i++;
  }

  return {
    anonymizedText: output.join(''),
    matches: [],
    stats,
  };
}