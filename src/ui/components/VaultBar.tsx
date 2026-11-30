import { useState, type ChangeEvent } from 'react';
import type { VaultEntry } from '../../core/types';
import type { EncryptedVaultFile } from '../../crypto/vault-cipher';
import { getAnonymizerWorker } from '../../worker/client';
import { DownloadIcon, EyeIcon, LockIcon, TrashIcon, UploadIcon } from '../icons';
import { ENTITY_COLORS } from '../samples';

interface VaultBarProps {
  entries: VaultEntry[];
  onVaultImported: (entries: VaultEntry[]) => void;
  onClearSession: () => void;
}

export function VaultBar({ entries, onVaultImported, onClearSession }: VaultBarProps) {
  const [password, setPassword] = useState('');
  const [feedback, setFeedback] = useState<{ text: string; isError?: boolean } | null>(null);
  const [showTable, setShowTable] = useState(false);

  async function handleExport() {
    if (entries.length === 0) return;
    if (password.trim().length < 4) {
      setFeedback({
        text: 'Introduce una contraseña de al menos 4 caracteres para cifrar.',
        isError: true,
      });
      return;
    }

    try {
      const worker = getAnonymizerWorker();
      const encrypted = await worker.encryptVault(entries, password);
      const blob = new Blob([JSON.stringify(encrypted, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `boveda-${new Date().toISOString().slice(0, 10)}.vault.json`;
      a.click();
      URL.revokeObjectURL(url);
      setFeedback({ text: 'Bóveda cifrada y descargada (AES-GCM 256-bit).' });
    } catch (err) {
      setFeedback({
        text: err instanceof Error ? err.message : 'Error al cifrar la bóveda.',
        isError: true,
      });
    }
  }

  async function handleImport(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (password.trim().length < 4) {
      setFeedback({
        text: 'Escribe primero la contraseña de la bóveda antes de importarla.',
        isError: true,
      });
      return;
    }

    try {
      const raw = JSON.parse(await file.text()) as EncryptedVaultFile;
      const worker = getAnonymizerWorker();
      const decrypted = await worker.decryptVault(raw, password);
      onVaultImported(decrypted);
      setFeedback({ text: `Bóveda cargada: ${decrypted.length} entidades restaurables.` });
    } catch (err) {
      setFeedback({
        text: err instanceof Error ? err.message : 'No se pudo descifrar el archivo.',
        isError: true,
      });
    }
  }

  return (
    <section className="vault-bar">
      <div className="vault-controls">
        <div className="vault-summary">
          <LockIcon size={14} className="accent-icon" />
          <span>
            <strong>Bóveda en memoria:</strong> {entries.length} entidades únicas
          </span>
          {entries.length > 0 && (
            <button
              type="button"
              className="btn-ghost"
              onClick={() => setShowTable((prev) => !prev)}
            >
              <EyeIcon size={13} />
              <span>{showTable ? 'Ocultar mapa' : 'Ver mapa'}</span>
            </button>
          )}
        </div>

        <div className="vault-actions">
          <input
            type="password"
            placeholder="Contraseña para cifrar/abrir"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <button
            type="button"
            className="btn-secondary"
            onClick={() => void handleExport()}
            disabled={entries.length === 0}
          >
            <DownloadIcon size={13} />
            <span>Exportar .vault.json</span>
          </button>
          <label className="btn-secondary file-btn">
            <UploadIcon size={13} />
            <span>Importar bóveda</span>
            <input type="file" accept=".json" hidden onChange={(e) => void handleImport(e)} />
          </label>
          <button
            type="button"
            className="btn-danger"
            onClick={onClearSession}
            title="Vaciar memoria y editor"
          >
            <TrashIcon size={13} />
            <span>Limpiar sesión</span>
          </button>
        </div>
      </div>

      {feedback && (
        <p className={`vault-feedback ${feedback.isError ? 'is-error' : ''}`}>
          {feedback.text}
        </p>
      )}

      {showTable && entries.length > 0 && (
        <div className="vault-table-wrap">
          <table className="vault-table">
            <thead>
              <tr>
                <th>Tipo</th>
                <th>Alias generado</th>
                <th>Valor original</th>
                <th>Apariciones</th>
              </tr>
            </thead>
            <tbody>
              {entries.map((entry) => (
                <tr key={`${entry.type}-${entry.alias}`}>
                  <td>
                    <span
                      className="type-badge"
                      style={{
                        borderColor: ENTITY_COLORS[entry.type],
                        color: ENTITY_COLORS[entry.type],
                      }}
                    >
                      {entry.type}
                    </span>
                  </td>
                  <td>
                    <code>{entry.alias}</code>
                  </td>
                  <td>
                    <code>{entry.original}</code>
                  </td>
                  <td>{entry.occurrences}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}