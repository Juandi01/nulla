import type { EntityType } from '../core/types';
import type { InputFormat } from '../worker/anonymizer.worker';

export const FORMAT_SAMPLES: Record<InputFormat, string> = {
  text: `Contrato de servicios — Acme Corp
Cliente: Laura Gómez (DNI 12345678Z)
Email: laura.gomez@acme.es | Teléfono: +34 612 34 56 78
Cuenta de cobro: ES91 2100 0418 4502 0005 1332
Tarjeta respaldo: 4532-0151-1283-0366
IP de firma: 192.168.1.45

Revisión legal realizada por Carlos Mendoza en Sevilla para Iberdrola.
Nota: Laura Gómez autoriza el cargo en la cuenta ES9121000418450200051332.`,

  json: JSON.stringify(
    {
      empresa: 'Acme Corp',
      cliente: {
        nombre: 'Laura Gómez',
        dni: '12345678Z',
        email: 'laura.gomez@acme.es',
        telefono: '+34 612 34 56 78',
      },
      facturacion: {
        iban: 'ES91 2100 0418 4502 0005 1332',
        ip_firma: '192.168.1.45',
        activo: true,
      },
    },
    null,
    2
  ),

  csv: [
    'id,nombre,dni,email,iban',
    '1,Laura Gómez,12345678Z,laura.gomez@acme.es,ES91 2100 0418 4502 0005 1332',
    '2,Carlos Ruiz,X-1234567-L,carlos.ruiz@acme.es,ES9121000418450200051332',
  ].join('\n'),

  sql: `-- Volcado de ejemplo (el DDL queda intacto)
CREATE TABLE clientes (
  dni VARCHAR(12) PRIMARY KEY,
  nombre VARCHAR(100),
  email VARCHAR(120)
);

INSERT INTO clientes (dni, nombre, email) VALUES
  ('12345678Z', 'Laura Gómez', 'laura.gomez@acme.es');

INSERT INTO facturas (id, cliente_dni, iban, notas) VALUES
  (101, '12345678Z', 'ES91 2100 0418 4502 0005 1332', 'Pago autorizado por Laura Gómez');`,
};

export const ENTITY_COLORS: Record<EntityType, string> = {
  DNI: '#3b82f6',
  IBAN: '#10b981',
  CARD: '#f59e0b',
  EMAIL: '#8b5cf6',
  PHONE: '#ec4899',
  IP: '#64748b',
  PERSON: '#06b6d4',
  ORG: '#f97316',
  LOC: '#14b8a6',
  CUSTOM: '#a855f7',
};