import { describe, expect, it } from 'vitest';
import { restoreText } from '../src/core/restore';
import type { AnonymizeConfig } from '../src/core/types';
import { SessionVault } from '../src/core/vault';
import { anonymizeSql } from '../src/parsers/sql';

const CONFIG: AnonymizeConfig = {
  enabledTypes: ['DNI', 'IBAN', 'EMAIL', 'PHONE', 'CUSTOM'],
  mode: 'token',
  customTerms: ['Laura Gómez'],
};

describe('Parser de volcados SQL', () => {
  it('mantiene intacto el DDL y conserva integridad referencial entre tablas', () => {
    const sql = `-- Volcado de prueba con comentario '12345678Z'
CREATE TABLE clientes (
  dni VARCHAR(12) PRIMARY KEY,
  nombre VARCHAR(100),
  email VARCHAR(120)
);

INSERT INTO clientes (dni, nombre, email) VALUES
  ('12345678Z', 'Laura Gómez', 'laura@acme.es'),
  ('X-1234567-L', 'O''Brien', 'obrien@acme.es');

INSERT INTO facturas ("id", "cliente_dni", "iban", "notas") VALUES
  (101, '12345678Z', 'ES91 2100 0418 4502 0005 1332', 'Pago de Laura Gómez');`;

    const vault = new SessionVault();
    const { anonymizedText, stats } = anonymizeSql(sql, CONFIG, vault);

    // DDL y comentario intactos
    expect(anonymizedText).toContain("CREATE TABLE clientes");
    expect(anonymizedText).toContain("-- Volcado de prueba con comentario '12345678Z'");
    // Comilla escapada SQL preservada cuando no hay match
    expect(anonymizedText).toContain("'O''Brien'");
    // Integridad referencial: el mismo DNI recibe exactamente [DNI_01] en clientes y facturas
    expect(anonymizedText).toContain("('[DNI_01]', '[CUSTOM_01]', '[EMAIL_01]')");
    expect(anonymizedText).toContain("(101, '[DNI_01]', '[IBAN_01]', 'Pago de [CUSTOM_01]')");
    expect(stats.DNI).toBe(3);

    // Ida y vuelta exacta
    expect(restoreText(anonymizedText, vault.getEntries())).toBe(sql);
  });

  it('respeta columnas excluidas en sentencias INSERT', () => {
    const sql = `INSERT INTO usuarios (id, email, telefono) VALUES (1, 'laura@acme.es', '+34 612 34 56 78');`;
    const vault = new SessionVault();
    const { anonymizedText } = anonymizeSql(sql, CONFIG, vault, {
      excludedColumns: ['email'],
    });

    expect(anonymizedText).toContain("'laura@acme.es'");
    expect(anonymizedText).toContain("'[PHONE_01]'");
  });
});