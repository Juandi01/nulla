# Nulla

[![CI & Deploy](https://github.com/Juandi01/nulla/actions/workflows/deploy.yml/badge.svg)](https://github.com/Juandi01/nulla/actions/workflows/deploy.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)

**Anonimización y redacción destructiva de documentos 100% local en el navegador.**

Nulla limpia datos personales y sensibles antes de compartir texto, JSON, CSV, volcados SQL o PDFs con modelos de IA o terceros, manteniendo una bóveda cifrada local para restaurar las respuestas de vuelta a los valores originales.

**[Probar demo en vivo →](https://Juandi01.github.io/nulla/)**

![Vista principal de Nulla con resaltado de entidades](./docs/screenshot.png)

---

## Principios de privacidad

- **Red cero por defecto:** Todo el procesamiento ocurre en memoria local dentro de un Web Worker bajo una Content Security Policy (CSP) estricta. No hay backend, telemetría ni cookies.
- **IA local opt-in:** El modelo NER (ONNX vía `@huggingface/transformers`) solo se descarga si el usuario lo activa explícitamente y queda en caché local para trabajar sin conexión.
- **Bóveda cifrada AES-GCM 256-bit:** Los mapas de equivalencia se exportan como `.vault.json` cifrados con Web Crypto API (PBKDF2 + AES-GCM).
- **Redacción destructiva real en PDFs:** Cada página se rasteriza en canvas local, los datos sensibles se queman sobre los píxeles y se reconstruye un PDF limpio sin capa de texto oculta ni metadatos.

## Uso offline (PWA)

Nulla incluye soporte completo como **Progressive Web App (PWA)**:

1. Abre la aplicación en tu navegador (Chrome, Edge, Brave o Safari).
2. Pulsa el icono de **Instalar aplicación** en la barra de direcciones (o *Añadir a pantalla de inicio* en móvil).
3. Una vez instalada, funciona **100% sin conexión a internet**, incluso en modo avión. Si activaste previamente la IA local, el modelo ONNX también permanecerá disponible desde la caché del navegador.

## Capacidades

| Formato | Comportamiento |
| :--- | :--- |
| **Texto plano** | Detectores matemáticos + términos manuales + IA local NER opt-in (`PERSON`, `ORG`, `LOC`). |
| **JSON** | Recorrido recursivo preservando claves, tipos nativos (`boolean`, `number`, `null`) y sintaxis válida. |
| **CSV** | Parsing estructurado (PapaParse) con soporte para excluir columnas específicas. |
| **SQL** | Lexer propio que respeta DDL (`CREATE TABLE`, etc.) y mantiene integridad referencial entre tablas. |
| **PDF** | Rasterizado local (`pdfjs-dist`), quemado destructivo y reconstrucción sin metadatos (`pdf-lib`). |

### Detectores incluidos

- **DNI / NIE** validados con módulo 23.
- **IBAN** validados con módulo 97 (normalización consistente con o sin espacios).
- **Tarjetas bancarias** validadas con algoritmo de Luhn.
- **Emails, teléfonos e IPs.**
- **Términos personalizados** (nombres, empresas, códigos internos).
- **IA local offline (opt-in)** para personas, organizaciones y ubicaciones.

### Modos de reemplazo y flujo bidireccional

- **Tokens deterministas:** `[DNI_01]`, `[IBAN_01]`, `[EMAIL_01]`…
- **Datos sintéticos:** Sustitutos legibles y consistentes en todo el documento.
- **Vista resaltada e interactiva:** Etiquetas codificadas por color con *tooltips* y alternancia instantánea a texto plano.
- **Modo Restaurar:** Pega la respuesta de una IA que contenga los alias y recupera los valores originales usando la bóveda en memoria o importando un `.vault.json`.

## Limitaciones y modelo de amenazas

- **Alcance de la IA local (NER):** La detección neuronal de personas, organizaciones y ubicaciones se aplica únicamente en modo **Texto plano**. En JSON, CSV, SQL y PDF operan los detectores matemáticos y los términos manuales.
- **PDFs rasterizados:** Los documentos PDF redactados se exportan intencionadamente como páginas de imagen para impedir la recuperación de texto subyacente; el texto del PDF final no es seleccionable.
- **Revisión humana:** Ningún sistema de detección automática (heurístico o neuronal) garantiza un 100% de cobertura en todos los idiomas y formatos. Revisa siempre la vista resaltada antes de compartir documentos sensibles.
- **Seguridad del dispositivo:** Nulla protege los datos frente a fugas de red, pero no frente a extensiones maliciosas del navegador o malware con acceso a la memoria local.

## Cómo verificar la garantía de red cero

1. Compila y sirve la versión de producción: `npm run build && npm run preview`.
2. Abre las DevTools del navegador en la pestaña **Network / Red**.
3. Pega o arrastra cualquier documento (texto, JSON, CSV, SQL o PDF): verás **0 peticiones externas** mientras el interruptor de IA local permanezca desactivado.
4. Esta garantía se valida automáticamente en cada ejecución de la suite E2E (`e2e/anon-local.spec.ts`).

## Desarrollo local

### Requisitos previos

- **Node.js 20+** y `npm`
- Para ejecutar los tests E2E por primera vez, instala el navegador de Playwright:

```bash
npx playwright install chromium
```

### Comandos

```bash
# Instalar dependencias
npm install

# Servidor de desarrollo
npm run dev

# Tests unitarios (Vitest)
npm run test:run

# Linter (Oxlint)
npm run lint

# Tests E2E en navegador real (Playwright)
npm run test:e2e

# Modo visual interactivo de Playwright
npm run test:e2e:ui

# Build de producción (con soporte PWA offline y CSP estricta)
npm run build
```

## Stack técnico

React + TypeScript + Vite · Web Workers + Comlink · Web Crypto API · PapaParse · `pdfjs-dist` + `pdf-lib` · `@huggingface/transformers` (ONNX) · `vite-plugin-pwa` · Vitest · Oxlint · Playwright.

## Licencia

[MIT](./LICENSE)