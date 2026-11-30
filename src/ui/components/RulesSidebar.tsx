import type { NerModelStatus } from '../../core/detectors/ner-runtime';
import type { AnonymizeConfig, EntityType } from '../../core/types';
import type { InputFormat } from '../../worker/anonymizer.worker';
import { SparklesIcon } from '../icons';
import { ENTITY_COLORS } from '../samples';

interface RulesSidebarProps {
  config: AnonymizeConfig;
  format: InputFormat;
  excludedColumns: string;
  stats: Partial<Record<EntityType, number>>;
  nerStatus: NerModelStatus;
  nerProgress: number | null;
  nerProgressLabel: string;
  nerError: string | null;
  nerAppliesToCurrentView: boolean;
  onConfigChange: (next: AnonymizeConfig) => void;
  onFormatChange: (format: InputFormat) => void;
  onExcludedColumnsChange: (value: string) => void;
  onToggleLocalNer: (enabled: boolean) => void;
}

const PATTERN_LABELS: Array<{ type: EntityType; label: string }> = [
  { type: 'DNI', label: 'DNI / NIE (Mod 23)' },
  { type: 'IBAN', label: 'IBAN (Mod 97)' },
  { type: 'CARD', label: 'Tarjetas (Luhn)' },
  { type: 'EMAIL', label: 'Emails' },
  { type: 'PHONE', label: 'Teléfonos' },
  { type: 'IP', label: 'Direcciones IP' },
  { type: 'CUSTOM', label: 'Términos manuales' },
];

const NER_LABELS: Array<{ type: EntityType; label: string }> = [
  { type: 'PERSON', label: 'Personas (IA)' },
  { type: 'ORG', label: 'Organizaciones (IA)' },
  { type: 'LOC', label: 'Ubicaciones (IA)' },
];

export function RulesSidebar({
  config,
  format,
  excludedColumns,
  stats,
  nerStatus,
  nerProgress,
  nerProgressLabel,
  nerError,
  onConfigChange,
  onFormatChange,
  onExcludedColumnsChange,
  onToggleLocalNer,
}: RulesSidebarProps) {
  function toggleEntity(type: EntityType) {
    const exists = config.enabledTypes.includes(type);
    const enabledTypes = exists
      ? config.enabledTypes.filter((t) => t !== type)
      : [...config.enabledTypes, type];
    onConfigChange({ ...config, enabledTypes });
  }

  function toggleAllPatterns(enable: boolean) {
    const patternTypes = PATTERN_LABELS.map((p) => p.type);
    const kept = config.enabledTypes.filter((t) => !patternTypes.includes(t));
    const enabledTypes = enable ? [...kept, ...patternTypes] : kept;
    onConfigChange({ ...config, enabledTypes });
  }

  function handleCustomTermsChange(raw: string) {
    const customTerms = raw
      .split(/\n|,/)
      .map((s) => s.trim())
      .filter(Boolean);
    onConfigChange({ ...config, customTerms });
  }

  const nerEnabled = Boolean(config.useLocalNer);
  const allPatternsActive = PATTERN_LABELS.every((p) => config.enabledTypes.includes(p.type));

  return (
    <aside className="sidebar">
      <section className="sidebar-section">
        <div className="section-head">
          <h3>Formato de entrada</h3>
        </div>
        <div className="segmented-control">
          {(['text', 'json', 'csv', 'sql'] as InputFormat[]).map((fmt) => (
            <button
              key={fmt}
              type="button"
              className={format === fmt ? 'active' : ''}
              onClick={() => onFormatChange(fmt)}
            >
              {fmt.toUpperCase()}
            </button>
          ))}
        </div>
      </section>

      <section className="sidebar-section">
        <div className="section-head">
          <h3>Modo de reemplazo</h3>
        </div>
        <div className="segmented-control">
          <button
            type="button"
            className={config.mode === 'token' ? 'active' : ''}
            onClick={() => onConfigChange({ ...config, mode: 'token' })}
          >
            Tokens [DNI_01]
          </button>
          <button
            type="button"
            className={config.mode === 'synthetic' ? 'active' : ''}
            onClick={() => onConfigChange({ ...config, mode: 'synthetic' })}
          >
            Sintético
          </button>
        </div>
      </section>

      <section className="sidebar-section">
        <div className="section-head">
          <h3>IA local (NER offline)</h3>
        </div>
        <div className={`ner-card ${nerEnabled ? 'is-active' : ''}`}>
          <label className="switch-row ner-toggle">
            <span className="switch-label-group">
              <SparklesIcon size={14} className="accent-icon" />
              <span>Detectar nombres con IA</span>
            </span>
            <input
              type="checkbox"
              className="switch-input"
              checked={nerEnabled}
              disabled={nerStatus === 'loading'}
              onChange={(e) => onToggleLocalNer(e.target.checked)}
            />
          </label>

          <p className="ner-meta">
            {nerStatus === 'ready'
              ? 'Modelo en caché local (100% offline).'
              : nerStatus === 'loading'
                ? nerProgressLabel || 'Descargando modelo ONNX...'
                : 'Opt-in: descarga ~110 MB una sola vez.'}
          </p>

          {nerStatus === 'loading' && (
            <div className="ner-progress-track">
              <div
                className="ner-progress-fill"
                style={{ width: `${Math.max(4, Math.min(100, nerProgress ?? 10))}%` }}
              />
            </div>
          )}

          {nerError && <p className="ner-error">{nerError}</p>}

          <div className="checkbox-list ner-entities">
            {NER_LABELS.map(({ type, label }) => {
              const count = stats[type] ?? 0;
              return (
                <label
                  key={type}
                  className={`detector-row ${!nerEnabled ? 'disabled-item' : ''}`}
                >
                  <input
                    type="checkbox"
                    className="checkbox-input"
                    checked={config.enabledTypes.includes(type)}
                    disabled={!nerEnabled}
                    onChange={() => toggleEntity(type)}
                  />
                  <span
                    className="entity-dot"
                    style={{ backgroundColor: ENTITY_COLORS[type] }}
                  />
                  <span className="detector-name">{label}</span>
                  {count > 0 && <span className="count-pill">{count}</span>}
                </label>
              );
            })}
          </div>
        </div>
      </section>

      <section className="sidebar-section">
        <div className="section-head">
          <h3>Detectores matemáticos</h3>
          <button
            type="button"
            className="micro-btn"
            onClick={() => toggleAllPatterns(!allPatternsActive)}
          >
            {allPatternsActive ? 'Ninguno' : 'Todos'}
          </button>
        </div>
        <div className="checkbox-list">
          {PATTERN_LABELS.map(({ type, label }) => {
            const count = stats[type] ?? 0;
            return (
              <label key={type} className="detector-row">
                <input
                  type="checkbox"
                  className="checkbox-input"
                  checked={config.enabledTypes.includes(type)}
                  onChange={() => toggleEntity(type)}
                />
                <span
                  className="entity-dot"
                  style={{ backgroundColor: ENTITY_COLORS[type] }}
                />
                <span className="detector-name">{label}</span>
                {count > 0 && <span className="count-pill">{count}</span>}
              </label>
            );
          })}
        </div>
      </section>

      <section className="sidebar-section">
        <div className="section-head">
          <h3>Términos manuales</h3>
        </div>
        <textarea
          rows={3}
          placeholder="Un nombre o empresa por línea&#10;Ej: Laura Gómez&#10;Acme Corp"
          defaultValue={config.customTerms.join('\n')}
          onChange={(e) => handleCustomTermsChange(e.target.value)}
        />
      </section>

      {(format === 'csv' || format === 'sql') && (
        <section className="sidebar-section">
          <div className="section-head">
            <h3>Columnas excluidas ({format.toUpperCase()})</h3>
          </div>
          <input
            type="text"
            placeholder="Ej: id, fecha, codigo"
            value={excludedColumns}
            onChange={(e) => onExcludedColumnsChange(e.target.value)}
          />
        </section>
      )}
    </aside>
  );
}