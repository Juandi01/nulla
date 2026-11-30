import { useState, type DragEvent } from 'react';
import type { VaultEntry } from '../../core/types';
import type { InputFormat } from '../../worker/anonymizer.worker';
import { CheckIcon, CopyIcon, DownloadIcon, FileTextIcon, UploadIcon, WandIcon } from '../icons';
import { HighlightedOutput } from './HighlightedOutput';

interface SplitEditorProps {
  mode: 'anonymize' | 'restore';
  input: string;
  output: string;
  format: InputFormat;
  error: string | null;
  totalDetected: number;
  vaultEntries: VaultEntry[];
  onInputChange: (value: string) => void;
  onFileLoaded: (content: string, detectedFormat: InputFormat) => void;
  onLoadSample: () => void;
}

function detectFormatFromFilename(filename: string): InputFormat {
  const lower = filename.toLowerCase();
  if (lower.endsWith('.json')) return 'json';
  if (lower.endsWith('.csv')) return 'csv';
  if (lower.endsWith('.sql')) return 'sql';
  return 'text';
}

export function SplitEditor({
  mode,
  input,
  output,
  format,
  error,
  totalDetected,
  vaultEntries,
  onInputChange,
  onFileLoaded,
  onLoadSample,
}: SplitEditorProps) {
  const [dragging, setDragging] = useState(false);
  const [copied, setCopied] = useState(false);
  const [viewMode, setViewMode] = useState<'highlighted' | 'plain'>('highlighted');

  async function readFile(file: File) {
    const content = await file.text();
    onFileLoaded(content, detectFormatFromFilename(file.name));
  }

  function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) {
      void readFile(file);
    }
  }

  async function handleCopy() {
    if (!output) return;
    await navigator.clipboard.writeText(output);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  }

  function handleDownload() {
    if (!output) return;
    const ext =
      format === 'json'
        ? 'json'
        : format === 'csv'
          ? 'csv'
          : format === 'sql'
            ? 'sql'
            : 'txt';
    const suffix = mode === 'anonymize' ? 'anon' : 'restaurado';
    const blob = new Blob([output], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `documento-${suffix}.${ext}`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const lineCount = input ? input.split('\n').length : 0;

  return (
    <div
      className={`split-editor ${dragging ? 'dragging' : ''}`}
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={handleDrop}
    >
      <div className="editor-pane">
        <div className="pane-header">
          <div className="pane-title-group">
            <FileTextIcon size={14} />
            <span className="pane-title">
              {mode === 'anonymize'
                ? 'Original'
                : 'Texto con alias (respuesta IA)'}
            </span>
            <span className="pane-stat">
              {lineCount} lín. · {input.length} car.
            </span>
          </div>
          <div className="pane-actions">
            {mode === 'anonymize' && (
              <button
                type="button"
                className="btn-ghost"
                onClick={onLoadSample}
                title={`Cargar ejemplo de ${format.toUpperCase()}`}
              >
                <WandIcon size={13} />
                <span>Ejemplo {format.toUpperCase()}</span>
              </button>
            )}
            <label className="btn-secondary file-btn">
              <UploadIcon size={13} />
              <span>Abrir archivo</span>
              <input
                type="file"
                accept=".txt,.json,.csv,.sql,.md,.log"
                hidden
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void readFile(file);
                }}
              />
            </label>
          </div>
        </div>
        <textarea
          className="code-area"
          value={input}
          onChange={(e) => onInputChange(e.target.value)}
          placeholder={
            mode === 'anonymize'
              ? 'Pega aquí texto, JSON, CSV o SQL — o arrastra un archivo...'
              : 'Ej: Estimado [CUSTOM_01], hemos revisado su cuenta [IBAN_01]...'
          }
          spellCheck={false}
        />
      </div>

      <div className="editor-pane">
        <div className="pane-header">
          <div className="pane-title-group">
            <span className="pane-title">
              {mode === 'anonymize' ? 'Resultado anonimizado' : 'Texto restaurado'}
            </span>
            {mode === 'anonymize' && totalDetected > 0 && (
              <span className="protected-pill">{totalDetected} protegidos</span>
            )}
          </div>
          <div className="pane-actions">
            <div className="mini-toggle" role="group" aria-label="Vista del resultado">
              <button
                type="button"
                className={viewMode === 'highlighted' ? 'active' : ''}
                onClick={() => setViewMode('highlighted')}
              >
                Resaltado
              </button>
              <button
                type="button"
                className={viewMode === 'plain' ? 'active' : ''}
                onClick={() => setViewMode('plain')}
              >
                Plano
              </button>
            </div>
            <button
              type="button"
              className={`btn-secondary ${copied ? 'is-copied' : ''}`}
              onClick={() => void handleCopy()}
              disabled={!output}
            >
              {copied ? <CheckIcon size={13} /> : <CopyIcon size={13} />}
              <span>{copied ? 'Copiado' : 'Copiar'}</span>
            </button>
            <button
              type="button"
              className="btn-primary"
              onClick={handleDownload}
              disabled={!output}
            >
              <DownloadIcon size={13} />
              <span>Descargar</span>
            </button>
          </div>
        </div>

        {error ? (
          <div className="error-box">{error}</div>
        ) : viewMode === 'highlighted' ? (
          <div className="output-wrap">
            <HighlightedOutput
              text={output}
              entries={vaultEntries}
              mode={mode}
              placeholder="El resultado aparecerá aquí al instante..."
            />
            <textarea
              className="output-area sr-only"
              value={output}
              readOnly
              tabIndex={-1}
              aria-hidden="true"
            />
          </div>
        ) : (
          <textarea
            className="code-area output-area"
            value={output}
            readOnly
            placeholder="El resultado aparecerá aquí al instante..."
            spellCheck={false}
          />
        )}
      </div>
    </div>
  );
}