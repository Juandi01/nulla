import { env, pipeline } from '@huggingface/transformers';
import type { EntityMatch, EntityType } from '../types';
import { nerTokensToMatches, type RawNerToken } from './ner-postprocess';

export type NerModelStatus = 'idle' | 'loading' | 'ready' | 'error';

export interface NerProgressEvent {
  status: string;
  file?: string;
  progress?: number;
}

const MODEL_ID = 'Xenova/bert-base-multilingual-cased-ner-hrl';
const MAX_CHUNK_CHARS = 1200;

type NerCallable = (
  text: string,
  options?: { ignore_labels?: string[] }
) => Promise<RawNerToken[]>;

let nerPipeline: NerCallable | null = null;
let loadPromise: Promise<NerCallable> | null = null;
let currentStatus: NerModelStatus = 'idle';

export function getNerModelStatus(): NerModelStatus {
  return currentStatus;
}

export async function initNerModel(
  onProgress?: (event: NerProgressEvent) => void
): Promise<void> {
  if (nerPipeline) {
    currentStatus = 'ready';
    return;
  }

  if (!loadPromise) {
    currentStatus = 'loading';
    env.allowLocalModels = false;
    env.useBrowserCache = true;

    loadPromise = (async () => {
      try {
        const created = await pipeline('token-classification', MODEL_ID, {
          dtype: 'q8',
          progress_callback: (info: Record<string, unknown>) => {
            onProgress?.({
              status: typeof info.status === 'string' ? info.status : 'loading',
              file: typeof info.file === 'string' ? info.file : undefined,
              progress: typeof info.progress === 'number' ? info.progress : undefined,
            });
          },
        });
        nerPipeline = created as unknown as NerCallable;
        currentStatus = 'ready';
        return nerPipeline;
      } catch (err) {
        currentStatus = 'error';
        loadPromise = null;
        throw err;
      }
    })();
  }

  await loadPromise;
}

function splitTextIntoChunks(text: string): Array<{ slice: string; offset: number }> {
  if (text.length <= MAX_CHUNK_CHARS) {
    return [{ slice: text, offset: 0 }];
  }

  const chunks: Array<{ slice: string; offset: number }> = [];
  let offset = 0;

  while (offset < text.length) {
    let end = Math.min(offset + MAX_CHUNK_CHARS, text.length);
    if (end < text.length) {
      const lastBreak = Math.max(text.lastIndexOf('\n', end), text.lastIndexOf(' ', end));
      if (lastBreak > offset + MAX_CHUNK_CHARS * 0.6) {
        end = lastBreak + 1;
      }
    }
    chunks.push({ slice: text.slice(offset, end), offset });
    offset = end;
  }

  return chunks;
}

export async function detectNerEntities(
  text: string,
  enabledTypes: EntityType[]
): Promise<EntityMatch[]> {
  if (!nerPipeline || text.trim().length === 0) return [];

  const hasNerTypeEnabled = enabledTypes.some(
    (t) => t === 'PERSON' || t === 'ORG' || t === 'LOC'
  );
  if (!hasNerTypeEnabled) return [];

  const chunks = splitTextIntoChunks(text);
  const allMatches: EntityMatch[] = [];

  for (const chunk of chunks) {
    const rawTokens = await nerPipeline(chunk.slice, { ignore_labels: ['O'] });
    const chunkMatches = nerTokensToMatches(chunk.slice, rawTokens, enabledTypes);

    for (const match of chunkMatches) {
      allMatches.push({
        ...match,
        start: match.start + chunk.offset,
        end: match.end + chunk.offset,
      });
    }
  }

  return allMatches;
}