import { ShieldIcon } from '../icons';

interface NetworkBadgeProps {
  workerReady: boolean;
  processing: boolean;
}

export function NetworkBadge({ workerReady, processing }: NetworkBadgeProps) {
  return (
    <div
      className={`network-badge ${workerReady ? 'is-ready' : 'is-loading'}`}
      title="Todo se procesa en memoria local dentro de un Web Worker"
    >
      <span className={`status-dot ${processing ? 'processing' : workerReady ? 'ready' : 'loading'}`} />
      <ShieldIcon size={14} />
      <span>
        {processing
          ? 'Procesando en Worker...'
          : workerReady
            ? '100% Local · Red cero'
            : 'Iniciando Worker...'}
      </span>
    </div>
  );
}