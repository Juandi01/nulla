import { expect, test } from '@playwright/test';
import { PDFDocument, StandardFonts } from 'pdf-lib';

test.describe('anon-local E2E', () => {
  test('1. Anonimiza texto plano, mantiene consistencia, cambia a sintético y garantiza 0 peticiones externas', async ({
    page,
  }) => {
    const externalRequests: string[] = [];
    page.on('request', (req) => {
      const url = req.url();
      if (url.startsWith('http://') || url.startsWith('https://')) {
        if (!url.startsWith('http://localhost:4173')) {
          externalRequests.push(url);
        }
      }
    });

    await page.goto('/');
    await expect(page.getByText('100% Local · Red cero')).toBeVisible();

    const output = page.locator('.output-area');

    // El ejemplo inicial debe anonimizarse automáticamente en el Worker
    await expect(output).toHaveValue(/\[DNI_01\]/);
    await expect(output).toHaveValue(/\[IBAN_01\]/);
    await expect(output).not.toHaveValue(/12345678Z/);
    await expect(output).not.toHaveValue(/ES91/);

    // Ambos IBAN (con y sin espacios) deben compartir exactamente el mismo alias [IBAN_01]
    const tokenText = await output.inputValue();
    expect(tokenText.match(/\[IBAN_01\]/g)).toHaveLength(2);

    // Cambiar a modo Sintético
    await page.getByRole('button', { name: 'Sintético' }).click();
    await expect(output).toHaveValue(/persona\.01@ejemplo\.invalid/);
    await expect(output).not.toHaveValue(/\[DNI_01\]/);

    // Verificar red cero mientras la IA opt-in no se activa
    expect(externalRequests).toEqual([]);
  });

  test('2. Procesa JSON, CSV con columnas excluidas y SQL con integridad referencial', async ({
    page,
  }) => {
    await page.goto('/');
    await expect(page.getByText('100% Local · Red cero')).toBeVisible();

    const input = page.locator('.code-area').first();
    const output = page.locator('.output-area');

    // --- JSON ---
    await page.getByRole('button', { name: 'JSON', exact: true }).click();
    await input.fill('{"cliente": "Laura Gómez", "dni": "12345678Z", "activo": true}');
    await expect(output).toHaveValue(/"cliente": "\[CUSTOM_01\]"/);
    await expect(output).toHaveValue(/"dni": "\[DNI_01\]"/);
    await expect(output).toHaveValue(/"activo": true/);

    // --- CSV con columna excluida ---
    await page.getByRole('button', { name: 'CSV', exact: true }).click();
    await input.fill('id,nombre,email\n1,Laura Gómez,laura@acme.es');
    await page.getByPlaceholder('Ej: id, fecha, codigo').fill('email');
    await expect(output).toHaveValue(/\[CUSTOM_01\]/);
    await expect(output).toHaveValue(/laura@acme\.es/);

    // --- SQL con integridad referencial ---
    await page.getByRole('button', { name: 'SQL', exact: true }).click();
    await page.getByPlaceholder('Ej: id, fecha, codigo').fill('');
    await input.fill(
      [
        'CREATE TABLE clientes (dni VARCHAR(12));',
        "INSERT INTO clientes (dni) VALUES ('12345678Z');",
        "INSERT INTO facturas (cliente_dni) VALUES ('12345678Z');",
      ].join('\n')
    );
    await expect(output).toHaveValue(/CREATE TABLE clientes/);
    await expect(output).toHaveValue(/VALUES \('\[DNI_01\]'\)/);
    const sqlOut = await output.inputValue();
    expect(sqlOut.match(/\[DNI_01\]/g)).toHaveLength(2);
  });

  test('3. Exporta bóveda cifrada, rechaza clave errónea, importa con clave válida y restaura el texto', async ({
    page,
  }) => {
    await page.goto('/');
    await expect(page.getByText('100% Local · Red cero')).toBeVisible();

    const input = page.locator('.code-area').first();
    const output = page.locator('.output-area');

    const originalText = 'Cliente Laura Gómez, DNI 12345678Z y email laura@acme.es.';
    await input.fill(originalText);
    await expect(output).toHaveValue('Cliente [CUSTOM_01], DNI [DNI_01] y email [EMAIL_01].');
    const anonymized = await output.inputValue();

    // Exportar bóveda cifrada
    const passwordInput = page.getByPlaceholder('Contraseña para cifrar/abrir');
    await passwordInput.fill('clave-secreta-2026');

    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'Exportar .vault.json' }).click(),
    ]);
    const vaultPath = await download.path();
    expect(vaultPath).not.toBeNull();

    // Limpiar sesión
    await page.getByRole('button', { name: 'Limpiar sesión' }).click();
    await expect(page.getByText('0 entidades únicas')).toBeVisible();

    // Intentar importar con contraseña incorrecta
    await passwordInput.fill('clave-mala');
    const importInput = page.locator('label:has-text("Importar bóveda") input[type="file"]');
    await importInput.setInputFiles(vaultPath!);
    await expect(page.locator('.vault-feedback')).toContainText('Contraseña incorrecta');

    // Importar con contraseña correcta y restaurar
    await passwordInput.fill('clave-secreta-2026');
    await importInput.setInputFiles(vaultPath!);
    await expect(page.locator('.vault-feedback')).toContainText('3 entidades restaurables');

    const restoreInput = page.locator('.code-area').first();
    await restoreInput.fill(anonymized);
    await expect(output).toHaveValue(originalText);
  });

  test('4. Redacta un PDF real, muestra vista previa y genera descarga PDF válida', async ({
    page,
  }) => {
    // Genera un PDF real en memoria con pdf-lib
    const doc = await PDFDocument.create();
    const font = await doc.embedFont(StandardFonts.Helvetica);
    const pdfPage = doc.addPage([595, 842]);
    pdfPage.drawText('Contrato de Laura Gomez - DNI 12345678Z - ana@empresa.es', {
      x: 50,
      y: 750,
      size: 14,
      font,
    });
    const pdfBytes = await doc.save();

    await page.goto('/');
    await page.getByRole('button', { name: '2. Redactar PDF' }).click();

    const pdfInput = page.locator('label:has-text("Seleccionar PDF") input[type="file"]');
    await pdfInput.setInputFiles({
      name: 'contrato-prueba.pdf',
      mimeType: 'application/pdf',
      buffer: Buffer.from(pdfBytes),
    });

    await expect(page.locator('.pdf-badge')).toContainText('1 pág.');
    await expect(page.locator('.pdf-page-card img')).toBeVisible();

    const extracted = page.locator('.pdf-extracted .output-area');
    await expect(extracted).toHaveValue(/\[DNI_01\]/);
    await expect(extracted).toHaveValue(/\[EMAIL_01\]/);
    await expect(extracted).not.toHaveValue(/12345678Z/);

    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'Descargar PDF redactado' }).click(),
    ]);
    expect(download.suggestedFilename()).toBe('contrato-prueba-redactado.pdf');
  });
});