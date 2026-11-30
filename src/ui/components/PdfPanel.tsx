import { useEffect, useState, type DragEvent } from 'react';
import type { AnonymizeConfig, EntityType, VaultEntry } from '../../core/types';
import { redactPdfFile, type PdfRedactionResult } from '../../parsers/pdf';
import { CheckIcon, CopyIcon, DownloadIcon, FileTextIcon, ShieldIcon, UploadIcon } from '../icons';

interface PdfPanelProps {
  config: AnonymizeConfig;
  onResultReady: (payload: {
    stats: Partial<Record<EntityType, number>>;
    vaultEntries: VaultEntry[];
    anonymizedText: string;
  }) => void;
}

export function PdfPanel({ config, onResultReady }: PdfPanelProps) {
  const [dragging, setDragging] = useState(false);
  const [copied, setCopied] = useState(false);
  const [fileName, setFileName] = useState<string | null>(null);
  const [fileBuffer, setFileBuffer] = useState<ArrayBuffer | null>(null);
  const [progress, setProgress] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<PdfRedactionResult | null>(null);

  useEffect(() => {
    return () => {
      result?.previewUrls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [result]);

  async function runRedaction(buffer: ArrayBuffer, name: string) {
    setError(null);
    setProgress('Analizando documento PDF...');

    try {
      const output = await redactPdfFile(buffer.slice(0), config, [], (curr, total) => {
        setProgress(`Redactando página ${curr} de ${total}...`);
      });

      setResult((prev) => {
        prev?.previewUrls.forEach((url) => URL.revokeObjectURL(url));
        return output;
      });

      onResultReady({
        stats: output.stats,
        vaultEntries: output.vaultEntries,
        anonymizedText: output.anonymizedText,
      });
      setFileName(name);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo procesar el PDF.');
    } finally {
      setProgress(null);
    }
  }

  async function handleFile(file: File) {
    if (!file.name.toLowerCase().endsWith('.pdf')) {
      setError('Selecciona un archivo con extensión .pdf');
      return;
    }
    const buffer = await file.arrayBuffer();
    setFileBuffer(buffer);
    await runRedaction(buffer, file.name);
  }

  function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) void handleFile(file);
  }

  async function handleCopyText() {
    if (!result?.anonymizedText) return;
    await navigator.clipboard.writeText(result.anonymizedText);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  }

  function handleDownloadPdf() {
    if (!result) return;
    const blob = new Blob([new Uint8Array(result.pdfBytes)], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const base = (fileName ?? 'documento.pdf').replace(/\.pdf$/i, '');
    a.download = `${base}-redactado.pdf`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div
      className={`pdf-panel ${dragging ? 'dragging' : ''}`}
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={handleDrop}
    >
      <div className="pdf-toolbar">
        <div className="pdf-meta">
          <FileTextIcon size={15} />
          <strong>{fileName ?? 'Ningún PDF cargado'}</strong>
          {result && (
            <span className="pdf-badge">
              {result.pageCount} pág. · {result.redactedBoxesCount} zonas destruidas · sin texto oculto
            </span>
          )}
        </div>

        <div className="pane-actions">
          <label className="btn-secondary file-btn">
            <UploadIcon size={13} />
            <span>Seleccionar PDF</span>
            <input
              type="file"
              accept=".pdf,application/pdf"
              hidden
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleFile(file);
                e.target.value = '';
              }}
            />
          </label>
          {fileBuffer && fileName && (
            <button
              type="button"
              className="btn-secondary"
              onClick={() => void runRedaction(fileBuffer, fileName)}
              disabled={progress !== null}
            >
              Reaplicar reglas
            </button>
          )}
          <button
            type="button"
            className="btn-primary"
            onClick={handleDownloadPdf}
            disabled={!result}
          >
            <DownloadIcon size={13} />
            <span>Descargar PDF redactado</span>
          </button>
        </div>
      </div>

      {progress && <div className="pdf-status">{progress}</div>}
      {error && <div className="error-box">{error}</div>}

      {!result && !progress && (
        <div className="pdf-empty">
          <div className="pdf-dropzone-card">
            <div className="pdf-dropzone-icon">
              <ShieldIcon size={28} />
            </div>
            <h3>Redacción destructiva de PDF 100% local</h3>
            <p className="pdf-hint">
              Arrastra un archivo <code>.pdf</code> aquí o pulsa <strong>Seleccionar PDF</strong>.
              Cada página se rasteriza en tu navegador, los datos sensibles se queman sobre los
              píxeles y se elimina la capa de texto oculta y los metadatos.
            </p>
          </div>
        </div>
      )}

      {result && (
        <div className="pdf-workspace">
          <div className="pdf-previews">
            {result.previewUrls.map((url, idx) => (
              <figure key={url} className="pdf-page-card">
                <figcaption>Página {idx + 1}</figcaption>
                <img src={url} alt={`Página ${idx + 1} redactada`} />
              </figure>
            ))}
          </div>
          <div className="pdf-extracted">
            <div className="pane-header">
              <span className="pane-title">Texto anonimizado extraído</span>
              <button
                type="button"
                className={`btn-secondary ${copied ? 'is-copied' : ''}`}
                onClick={() => void handleCopyText()}
              >
                {copied ? <CheckIcon size={13} /> : <CopyIcon size={13} />}
                <span>{copied ? 'Copiado' : 'Copiar texto'}</span>
              </button>
            </div>
            <textarea className="code-area output-area" value={result.anonymizedText} readOnly />
          </div>
        </div>
      )}
    </div>
  );
}