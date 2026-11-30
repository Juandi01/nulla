import type { EntityType } from '../types';

const FAKE_NAMES = [
  'Alex Martín',
  'Lucía Navarro',
  'Diego Herrera',
  'Sara Molina',
  'Pablo Ortega',
  'Elena Castro',
  'Mario Delgado',
  'Nuria Vega',
];

const FAKE_ORGS = [
  'Norte Sistemas S.L.',
  'Vértice Soluciones',
  'Alba Consultoría',
  'Brisa Logística',
  'Cima Ingeniería',
  'Delta Servicios',
];

const FAKE_LOCS = [
  'Calle Mayor 12',
  'Avenida Central 45',
  'Plaza Nueva 8',
  'Paseo del Parque 21',
  'Ronda Sur 33',
  'Calle del Norte 5',
];

function pad(n: number, size = 2): string {
  return String(n).padStart(size, '0');
}

function pickFromList(list: string[], index: number): string {
  const base = list[(index - 1) % list.length];
  return index <= list.length ? base : `${base} ${index}`;
}

export function generateAlias(
  type: EntityType,
  index: number,
  mode: 'token' | 'synthetic'
): string {
  if (mode === 'token') {
    return `[${type}_${pad(index)}]`;
  }

  switch (type) {
    case 'DNI':
      return `0000${pad(index, 4)}X`;
    case 'IBAN':
      return `ES00 0000 0000 0000 0000 ${pad(index, 4)}`;
    case 'CARD':
      return `4000-0000-0000-${pad(index, 4)}`;
    case 'EMAIL':
      return `persona.${pad(index)}@ejemplo.invalid`;
    case 'PHONE':
      return `+34 600 00 ${pad(Math.floor(index / 100))} ${pad(index % 100)}`;
    case 'IP':
      return `198.51.100.${(index % 250) + 1}`;
    case 'PERSON':
    case 'CUSTOM':
      return pickFromList(FAKE_NAMES, index);
    case 'ORG':
      return pickFromList(FAKE_ORGS, index);
    case 'LOC':
      return pickFromList(FAKE_LOCS, index);
  }
}