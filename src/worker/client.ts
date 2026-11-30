import * as Comlink from 'comlink';
import type { AnonymizerWorkerApi } from './anonymizer.worker';

let workerInstance: Worker | null = null;
let proxyInstance: Comlink.Remote<AnonymizerWorkerApi> | null = null;

export function getAnonymizerWorker(): Comlink.Remote<AnonymizerWorkerApi> {
  if (!proxyInstance) {
    workerInstance = new Worker(
      new URL('./anonymizer.worker.ts', import.meta.url),
      { type: 'module' }
    );
    proxyInstance = Comlink.wrap<AnonymizerWorkerApi>(workerInstance);
  }
  return proxyInstance;
}

export function terminateAnonymizerWorker(): void {
  if (workerInstance) {
    workerInstance.terminate();
    workerInstance = null;
    proxyInstance = null;
  }
}