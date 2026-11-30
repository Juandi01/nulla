import * as Comlink from 'comlink';
import {
  detectNerEntities,
  getNerModelStatus,
  initNerModel,
  type NerModelStatus,
  type NerProgressEvent,
} from '../core/detectors/ner-runtime';
import { anonymizeText } from '../core/engine';
import { restoreText } from '../core/restore';
import type { AnonymizeConfig, AnonymizeResult, VaultEntry } from '../core/types';
import { SessionVault } from '../core/vault';
import { decryptVault, encryptVault, type EncryptedVaultFile } from '../crypto/vault-cipher';
import { anonymizeCsv, type CsvOptions } from '../parsers/csv';
import { anonymizeJson } from '../parsers/json';
import { anonymizeSql, type SqlOptions } from '../parsers/sql';

export type InputFormat = 'text' | 'json' | 'csv' | 'sql';

export interface WorkerAnonymizeOutput extends AnonymizeResult {
  vaultEntries: VaultEntry[];
}

const workerApi = {
  ping(): string {
    return `pong desde Web Worker (${new Date().toISOString()})`;
  },

  getNerStatus(): NerModelStatus {
    return getNerModelStatus();
  },

  async loadNerModel(onProgress?: (event: NerProgressEvent) => void): Promise<NerModelStatus> {
    await initNerModel(onProgress);
    return getNerModelStatus();
  },

  async processContent(
    content: string,
    format: InputFormat,
    config: AnonymizeConfig,
    existingEntries: VaultEntry[] = [],
    tabularOptions?: CsvOptions & SqlOptions
  ): Promise<WorkerAnonymizeOutput> {
    const vault = new SessionVault(existingEntries);

    if (format === 'text') {
      const nerMatches =
        config.useLocalNer && getNerModelStatus() === 'ready'
          ? await detectNerEntities(content, config.enabledTypes)
          : [];
      const result = anonymizeText(content, config, vault, nerMatches);
      return {
        ...result,
        vaultEntries: vault.getEntries(),
      };
    }

    const result =
      format === 'json'
        ? anonymizeJson(content, config, vault)
        : format === 'csv'
          ? anonymizeCsv(content, config, vault, tabularOptions)
          : anonymizeSql(content, config, vault, {
              excludedColumns: tabularOptions?.excludedColumns,
            });

    return {
      ...result,
      vaultEntries: vault.getEntries(),
    };
  },

  restoreText(text: string, entries: VaultEntry[]): string {
    return restoreText(text, entries);
  },

  async encryptVault(entries: VaultEntry[], password: string): Promise<EncryptedVaultFile> {
    return encryptVault(entries, password);
  },

  async decryptVault(file: EncryptedVaultFile, password: string): Promise<VaultEntry[]> {
    return decryptVault(file, password);
  },
};

export type AnonymizerWorkerApi = typeof workerApi;

Comlink.expose(workerApi);