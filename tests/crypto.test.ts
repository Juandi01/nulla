import { describe, expect, it } from 'vitest';
import type { VaultEntry } from '../src/core/types';
import { decryptVault, encryptVault } from '../src/crypto/vault-cipher';

const SAMPLE_ENTRIES: VaultEntry[] = [
  { alias: '[DNI_01]', original: '12345678Z', type: 'DNI', occurrences: 2 },
  { alias: '[EMAIL_01]', original: 'ana@empresa.es', type: 'EMAIL', occurrences: 1 },
];

describe('Cifrado de bóveda (AES-GCM + PBKDF2)', () => {
  it('cifra y descifra correctamente con la contraseña válida', async () => {
    const encrypted = await encryptVault(SAMPLE_ENTRIES, 'clave-super-secreta');

    expect(encrypted.ciphertext).not.toContain('12345678Z');
    expect(encrypted.ciphertext).not.toContain('ana@empresa.es');

    const decrypted = await decryptVault(encrypted, 'clave-super-secreta');
    expect(decrypted).toEqual(SAMPLE_ENTRIES);
  });

  it('rechaza contraseñas incorrectas', async () => {
    const encrypted = await encryptVault(SAMPLE_ENTRIES, 'clave-correcta');

    await expect(decryptVault(encrypted, 'clave-erronea')).rejects.toThrow();
  });

  it('detecta manipulación del ciphertext', async () => {
    const encrypted = await encryptVault(SAMPLE_ENTRIES, 'clave-correcta');
    const tampered = {
      ...encrypted,
      ciphertext: 'AAAA' + encrypted.ciphertext.slice(4),
    };

    await expect(decryptVault(tampered, 'clave-correcta')).rejects.toThrow();
  });
});