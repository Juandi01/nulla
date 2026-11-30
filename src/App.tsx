import * as Comlink from 'comlink';
import { useEffect, useState } from 'react';
import './App.css';
import type { NerModelStatus, NerProgressEvent } from './core/detectors/ner-runtime';
import type { AnonymizeConfig, EntityType, VaultEntry } from './core/types';
import { NetworkBadge } from './ui/components/NetworkBadge';
import { PdfPanel } from './ui/components/PdfPanel';
import { RulesSidebar } from './ui/components/RulesSidebar';
import { SplitEditor } from './ui/components/SplitEditor';
import { VaultBar } from './ui/components/VaultBar';
import { MoonIcon, PanelLeftIcon, ShieldIcon, SunIcon } from './ui/icons';
import { FORMAT_SAMPLES } from './ui/samples';
import type { InputFormat } from './worker/anonymizer.worker';
import { getAnonymizerWorker } from './worker/client';

type AppMode = 'anonymize' | 'pdf' | 'restore';
type Theme = 'dark' | 'light';

const DEFAULT_CONFIG: AnonymizeConfig = {
  enabledTypes: [
    'DNI',
    'IBAN',
    'CARD',
    'EMAIL',
    'PHONE',
    'IP',
    'PERSON',
    'ORG',
    'LOC',
    'CUSTOM',
  ],
  mode: 'token',
  customTerms: ['Laura Gómez', 'Acme Corp'],
  useLocalNer: false,
};

export function App() {
  const [theme, setTheme] = useState<Theme>('dark');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [workerReady, setWorkerReady] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [appMode, setAppMode] = useState<AppMode>('anonymize');
  const [format, setFormat] = useState<InputFormat>('text');
  const [config, setConfig] = useState<AnonymizeConfig>(DEFAULT_CONFIG);
  const [excludedColumns, setExcludedColumns] = useState('');

  const [nerStatus, setNerStatus] = useState<NerModelStatus>('idle');
  const [nerProgress, setNerProgress] = useState<number | null>(null);
  const [nerProgressLabel, setNerProgressLabel] = useState('');
  const [nerError, setNerError] = useState<string | null>(null);

  const [sourceInput, setSourceInput] = useState(FORMAT_SAMPLES.text);
  const [restoreInput, setRestoreInput] = useState('');
  const [output, setOutput] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [stats, setStats] = useState<Partial<Record<EntityType, number>>>({});
  const [vaultEntries, setVaultEntries] = useState<VaultEntry[]>([]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  useEffect(() => {
    const worker = getAnonymizerWorker();
    void worker.ping().then(() => setWorkerReady(true));
  }, []);

  function handleToggleLocalNer(enabled: boolean) {
    setNerError(null);
    setConfig((prev) => ({ ...prev, useLocalNer: enabled }));

    if (!enabled || nerStatus === 'ready' || nerStatus === 'loading') return;

    setNerStatus('loading');
    setNerProgress(5);
    setNerProgressLabel('Inicializando modelo NER...');

    const worker = getAnonymizerWorker();
    const onProgress = Comlink.proxy((event: NerProgressEvent) => {
      if (typeof event.progress === 'number') {
        setNerProgress(Math.round(event.progress));
      }
      if (event.file) {
        const pct = typeof event.progress === 'number' ? ` (${Math.round(event.progress)}%)` : '';
        setNerProgressLabel(`Descargando ${event.file}${pct}`);
      } else if (event.status === 'ready') {
        setNerProgressLabel('Modelo listo.');
      }
    });

    void worker
      .loadNerModel(onProgress)
      .then((status) => {
        setNerStatus(status);
        setNerProgress(100);
      })
      .catch((err: unknown) => {
        setNerStatus('error');
        setNerProgress(null);
        setNerError(
          err instanceof Error ? err.message : 'No se pudo cargar el modelo NER local.'
        );
        setConfig((prev) => ({ ...prev, useLocalNer: false }));
      });
  }

  useEffect(() => {
    if (!workerReady || appMode === 'pdf') return;

    let cancelled = false;
    const timer = setTimeout(() => {
      setProcessing(true);
      setError(null);

      const worker = getAnonymizerWorker();

      if (appMode === 'anonymize') {
        const excludedList = excludedColumns
          .split(',')
          .map((c) => c.trim())
          .filter(Boolean);

        void worker
          .processContent(sourceInput, format, config, [], {
            hasHeader: true,
            excludedColumns: excludedList,
          })
          .then((res) => {
            if (cancelled) return;
            setOutput(res.anonymizedText);
            setStats(res.stats);
            setVaultEntries(res.vaultEntries);
          })
          .catch((err: unknown) => {
            if (cancelled) return;
            setError(err instanceof Error ? err.message : 'Error al procesar el documento.');
          })
          .finally(() => {
            if (!cancelled) setProcessing(false);
          });
      } else {
        void worker
          .restoreText(restoreInput, vaultEntries)
          .then((restored) => {
            if (cancelled) return;
            setOutput(restored);
          })
          .catch((err: unknown) => {
            if (cancelled) return;
            setError(err instanceof Error ? err.message : 'Error al restaurar el texto.');
          })
          .finally(() => {
            if (!cancelled) setProcessing(false);
          });
      }
    }, 150);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [
    workerReady,
    appMode,
    sourceInput,
    restoreInput,
    format,
    config,
    excludedColumns,
    nerStatus,
    vaultEntries.length,
  ]);

  function handleClearSession() {
    setSourceInput('');
    setRestoreInput('');
    setOutput('');
    setStats({});
    setVaultEntries([]);
    setError(null);
  }

  const totalDetected = Object.values(stats).reduce((acc, n) => acc + (n ?? 0), 0);

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <button
            type="button"
            className="icon-btn"
            onClick={() => setSidebarOpen((prev) => !prev)}
            title={sidebarOpen ? 'Ocultar panel de reglas' : 'Mostrar panel de reglas'}
            aria-label={sidebarOpen ? 'Ocultar panel de reglas' : 'Mostrar panel de reglas'}
            aria-expanded={sidebarOpen}
          >
            <PanelLeftIcon size={16} />
          </button>
          <div className="logo-mark">
            <ShieldIcon size={18} />
            <h1>Nulla</h1>
          </div>
          <nav className="mode-tabs" aria-label="Modos de trabajo">
            <button
              type="button"
              className={appMode === 'anonymize' ? 'active' : ''}
              onClick={() => setAppMode('anonymize')}
            >
              1. Texto / Datos
            </button>
            <button
              type="button"
              className={appMode === 'pdf' ? 'active' : ''}
              onClick={() => setAppMode('pdf')}
            >
              2. Redactar PDF
            </button>
            <button
              type="button"
              className={appMode === 'restore' ? 'active' : ''}
              onClick={() => {
                if (!restoreInput && output) setRestoreInput(output);
                setAppMode('restore');
              }}
            >
              3. Restaurar respuesta IA
            </button>
          </nav>
        </div>

        <div className="topbar-right">
          <NetworkBadge workerReady={workerReady} processing={processing} />
          <button
            type="button"
            className="icon-btn"
            onClick={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
            title={theme === 'dark' ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro'}
            aria-label={theme === 'dark' ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro'}
          >
            {theme === 'dark' ? <SunIcon size={16} /> : <MoonIcon size={16} />}
          </button>
        </div>
      </header>

      <div className={`workspace ${sidebarOpen ? '' : 'sidebar-collapsed'}`}>
        {sidebarOpen && (
          <RulesSidebar
            config={config}
            format={format}
            excludedColumns={excludedColumns}
            stats={stats}
            nerStatus={nerStatus}
            nerProgress={nerProgress}
            nerProgressLabel={nerProgressLabel}
            nerError={nerError}
            nerAppliesToCurrentView={appMode === 'anonymize' && format === 'text'}
            onConfigChange={setConfig}
            onFormatChange={setFormat}
            onExcludedColumnsChange={setExcludedColumns}
            onToggleLocalNer={handleToggleLocalNer}
          />
        )}

        <main className="main-area">
          {appMode === 'pdf' ? (
            <PdfPanel
              config={config}
              onResultReady={({ stats: pdfStats, vaultEntries: pdfVault, anonymizedText }) => {
                setStats(pdfStats);
                setVaultEntries(pdfVault);
                setOutput(anonymizedText);
              }}
            />
          ) : (
            <SplitEditor
              mode={appMode}
              input={appMode === 'anonymize' ? sourceInput : restoreInput}
              output={output}
              format={format}
              error={error}
              totalDetected={totalDetected}
              vaultEntries={vaultEntries}
              onInputChange={(val) =>
                appMode === 'anonymize' ? setSourceInput(val) : setRestoreInput(val)
              }
              onFileLoaded={(content, detectedFormat) => {
                if (appMode === 'anonymize') {
                  setFormat(detectedFormat);
                  setSourceInput(content);
                } else {
                  setRestoreInput(content);
                }
              }}
              onLoadSample={() => setSourceInput(FORMAT_SAMPLES[format])}
            />
          )}

          <VaultBar
            entries={vaultEntries}
            onVaultImported={(imported) => {
              setVaultEntries(imported);
              setAppMode('restore');
            }}
            onClearSession={handleClearSession}
          />
        </main>
      </div>
    </div>
  );
}

export default App;