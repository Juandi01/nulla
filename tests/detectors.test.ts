import { describe, expect, it } from 'vitest';
import { detectCreditCard } from '../src/core/detectors/credit-card';
import { detectCustomTerms } from '../src/core/detectors/custom-terms';
import { detectDniNie } from '../src/core/detectors/dni-nie';
import { detectEmails, detectIps, detectPhones } from '../src/core/detectors/email-phone';
import { detectIban } from '../src/core/detectors/iban';

describe('Detectores matemáticos y de patrones', () => {
  it('valida DNI y NIE reales e ignora letras de control erróneas', () => {
    const text = 'Válidos: 12345678Z y X-1234567-L. Falso: 12345678A y 99999999X.';
    const matches = detectDniNie(text);

    expect(matches.map((m) => m.value)).toEqual(['12345678Z', 'X-1234567-L']);
  });

  it('valida IBAN con módulo 97 y descarta dígitos de control manipulados', () => {
    const text = 'Cuenta buena: ES91 2100 0418 4502 0005 1332. Manipulada: ES92 2100 0418 4502 0005 1332.';
    const matches = detectIban(text);

    expect(matches.map((m) => m.value)).toEqual(['ES91 2100 0418 4502 0005 1332']);
  });

  it('valida tarjetas mediante Luhn e ignora números aleatorios de 16 dígitos', () => {
    const text = 'Visa test: 4532-0151-1283-0366. Pedido: 1234-5678-9012-3456.';
    const matches = detectCreditCard(text);

    expect(matches.map((m) => m.value)).toEqual(['4532-0151-1283-0366']);
  });

  it('detecta emails, teléfonos e IPs válidas sin falsos positivos de versión', () => {
    const text = 'Contacto: ana.lopez@empresa.es, tel +34 612 34 56 78, nodo 192.168.1.45, versión 999.1.2.3';

    expect(detectEmails(text).map((m) => m.value)).toEqual(['ana.lopez@empresa.es']);
    expect(detectPhones(text).map((m) => m.value)).toEqual(['+34 612 34 56 78']);
    expect(detectIps(text).map((m) => m.value)).toEqual(['192.168.1.45']);
  });

  it('detecta términos personalizados con tildes sin romper palabras mayores', () => {
    const text = 'El contrato de María José incluye a María pero no a Marianela.';
    const matches = detectCustomTerms(text, ['María', 'María José']);

    expect(matches.map((m) => m.value)).toEqual(['María José', 'María']);
  });
});