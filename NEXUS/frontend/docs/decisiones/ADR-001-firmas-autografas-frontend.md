# ADR-001 (Frontend): Firmas Autógrafas, Revisión Cruzada y Reportes de Trazabilidad

- **Estado:** Aceptado e implementado
- **Fecha:** 2026-12-03
- **Ámbito:** Frontend ICAYS NEXUS (`NEXUS/frontend`, React 19 + Vite 8 + MUI 9 + TypeScript `allowJs`)
- **Contrato Backend (fuente de verdad única):** [`NEXUS/backend/docs/decisiones/ADR-001-firmas-autografas.md`](../../../backend/docs/decisiones/ADR-001-firmas-autografas.md) (secciones 3 y 4.2)

---

## 1. Contexto

La firma autógrafa digitalizada (imagen PNG/JPEG en Base64) es un activo sensible que permite falsificar cotizaciones y documentos oficiales del laboratorio. El backend cerró la exposición aplicando `@JsonIgnore` a `Users.firmaAutografaUrl`, exponiendo `tieneFirmaRegistrada: boolean` en respuestas normales y entregando imágenes únicamente en endpoints dedicados de documentos oficiales (`GET /api/cotizaciones/{id}/firmas` y `GET /api/cotizaciones/reportes/trazabilidad`).

En el frontend existían las siguientes brechas de seguridad y funcionalidad que este ADR resuelve:

1. **Lectura de `firmaAutografaUrl` y caché local inseguro:** `CotizacionPreviewModal.tsx`, `utils/cotizacionVef04.ts`, `utils/firmaAutografa.js`, `JefaEjecutivasManager.jsx` y `AltaDrawer.jsx` leían o guardaban firmas ajenas en `localStorage` (`nexus_firmas_ejecutivas_cache`), exponiéndolas en equipos compartidos mediante DevTools y dejando los PDF sin firma al retirarse el campo del JSON normal.
2. **Guardado solo local en Ejecutivas:** el modal de firma de `JefaEjecutivasManager.jsx` guardaba solo en `localStorage` y bloqueaba el reemplazo de firmas existentes.
3. **Ausencia de captura de Firma 2 para la Jefa de Ventas:** no existía interfaz para que la Jefa registrara o reemplazara su propia firma autógrafa.
4. **Revisión cruzada incompleta para la Jefa:** `JefaCotizacionesAutorizacion.tsx` solo ofrecía Aprobar/Rechazar sin permitir emitir dictamen de revisión cruzada, y `SupervisionEjecutiva.tsx` dejaba el botón de revisión habilitado sobre cotizaciones propias de la Jefa.
5. **Reportes sin respaldo del endpoint de trazabilidad:** `exportarReporteMensual.js` generaba reportes solo con el listado local de cotizaciones, sin la columna de supervisión cruzada ni las 3 imágenes de firma deduplicadas.
6. **Convención TS en servicios:** `createEjecutiva` vivía en `services/coreService.js` en lugar de un servicio TypeScript dedicado.

---

## 2. Decisiones

| # | Decisión | Por qué |
|---|----------|---------|
| **D1** | **La imagen de la firma solo se muestra en documentos oficiales:** PDF VEF-04 (`CotizacionPreviewModal.tsx`) y reportes de trazabilidad/KPIs. Nunca en otras pantallas (tampoco en el modal de firma de Ejecutivas ni en "Mi firma", donde solo se muestra el estado). | Mínima exposición: quien no genera un documento oficial no necesita recibir ni visualizar la imagen. |
| **D2** | **PDF VEF-04 = 2 bloques de firma:** **Elaboró** (ejecutiva autora) y **Revisó/Autorizó** (autorizador, únicamente si `estatus = APROBADA`). La revisión cruzada no lleva imagen en el PDF. | Cumplimiento con el formato oficial VEF-04 de ICAYS. |
| **D3** | **En el sistema, "firmar" la revisión cruzada equivale a registrar el dictamen autenticado.** Se muestra nombre completo + fecha + dictamen, nunca imagen. | La trazabilidad interna se demuestra con identidad JWT, marca de tiempo y bitácora. |
| **D4** | **Dictamen de revisión cruzada:** pueden emitirlo la revisora asignada **y** la Jefa de Ventas / Admin / SuperAdmin. **Autorizar (Firma 2):** exclusivo Jefa / Admin / SuperAdmin. **Candado ISO/IEC 17025 para todos (incluida la Jefa):** nadie puede revisar/dictaminar su propia cotización ni asignarse a sí misma. | Garantiza independencia en la revisión técnica-comercial (ISO/IEC 17025) permitiendo cobertura operativa de la Jefa. |
| **D5** | **Reportes de trazabilidad/KPIs (Excel y PDF) incluyen las 3 firmas con imagen** (Elaboró, Supervisó, Autorizó) con nombre completo y fecha, alimentados por `GET /api/cotizaciones/reportes/trazabilidad`. El CSV se exporta solo en texto (nombres y fechas). Exclusivo Jefa/Admin/SuperAdmin. | Evidencia documental completa para auditoría ISO/IEC 17025 sin persistir imágenes en el navegador. |
| **D6** | **La firma vive únicamente en PostgreSQL.** Cero uso de `localStorage`, `sessionStorage`, contexto global, URLs o `console.*` con Base64. Al arrancar la app y al cerrar sesión se ejecuta `purgarCacheFirmasLocal()`. | Elimina cualquier residuo de firmas ajenas en equipos compartidos y evita migraciones ciegas sin verificación. |
| **D7** | **Convención del proyecto:** templates/UI React en `.jsx` (manteniendo los `.tsx` existentes); funciones, llamadas a API y lógica en TypeScript (`.ts`) dentro de `src/services/`. | Consistencia con `NEXUS/frontend/AGENTS.md`. |

---

## 3. Contrato y Servicios TypeScript

El contrato HTTP exacto (rutas, permisos, validaciones y JSON) está definido en [`NEXUS/backend/docs/decisiones/ADR-001-firmas-autografas.md`](../../../backend/docs/decisiones/ADR-001-firmas-autografas.md) (§3).

### Tipos nuevos (`src/types/firmas.ts`)
- `FirmanteCotizacion`
- `FirmasCotizacion`
- `ActualizarFirmaResponse`
- `PasoElaboroTrazabilidad`, `PasoSupervisoTrazabilidad`, `PasoAutorizoTrazabilidad`
- `FilaTrazabilidad`
- `ReporteTrazabilidad`
- `ReporteTrazabilidadParams`

### Servicios TypeScript nuevos (`src/services/`)
- **`src/services/firmaService.ts`**
  - `class FirmaApiError extends Error { readonly status: number }`
  - `actualizarFirmaUsuario(usuarioId: number, dataUrl: string): Promise<ActualizarFirmaResponse>`
  - `obtenerFirmasCotizacion(cotizacionId: string): Promise<FirmasCotizacion>` (`cache: 'no-store'`, distingue 403 con `FirmaApiError`)
  - `prepararImagenFirma(entrada: File | string): Promise<string>` (solo PNG/JPEG, redimensiona ≤ 1200 px y garantiza ≤ 200 000 chars)
  - `exportTrimmedSignaturePng(canvas: HTMLCanvasElement): string`
  - `purgarCacheFirmasLocal(): void` (única referencia a `nexus_firmas_ejecutivas_cache`)
  - `actualizarTieneFirmaEnSesion(tieneFirmaRegistrada: boolean): void`
- **`src/services/ejecutivasService.ts`**
  - `createEjecutiva(payload: CreateEjecutivaRequest): Promise<EjecutivaCreadaResponse>` (`POST /api/auth/ejecutivas`)
- **`src/services/reportesService.ts`**
  - `obtenerReporteTrazabilidad(params?: ReporteTrazabilidadParams): Promise<ReporteTrazabilidad>` (`GET /api/cotizaciones/reportes/trazabilidad`, `cache: 'no-store'`)
- **`src/services/reporteTrazabilidadExport.ts`**
  - `calcularRangoFechasPeriodo(anio: string, mes: string): { desde: string; hasta: string }`
  - `exportarExcelTrazabilidad(params): Promise<void>` (hoja de detalle con las 3 firmas en imagen deduplicada vía `exceljs`)
  - `exportarCsvTrazabilidad(params): void` (solo texto: nombres y fechas)
  - `imprimirPdfTrazabilidad(params): void` (ventana imprimible con imágenes y texto escapado con `escapeHtml`)

---

## 4. Consecuencias

### Pantallas y módulos actualizados
- `CotizacionPreviewModal.tsx`: consulta `GET /api/cotizaciones/{id}/firmas` al abrir, bloquea impresión hasta recibir y decodificar imágenes, degrada limpio en 403 y muestra 2 bloques (Elaboró + Revisó/Autorizó con fecha o "Sin fecha registrada").
- `JefaEjecutivasManager.jsx`: usa `tieneFirmaRegistrada`, guarda/reemplaza en el servidor con confirmación, nunca muestra imagen almacenada y usa `slotProps` en sus diálogos.
- `AltaDrawer.jsx`: usa `ejecutivasService.createEjecutiva` y `firmaService.prepararImagenFirma`, sin escribir en `localStorage`.
- `JefaVentasNav.jsx` + `JefaVentasShell.jsx` + `components/comun/MiFirmaDialog.jsx`: acceso "Mi firma" para registrar/reemplazar la Firma 2 de la Jefa y actualizar `tieneFirmaRegistrada` en sesión.
- `JefaCotizacionesAutorizacion.tsx` + `SupervisionEjecutiva.tsx`: acción "Revisar" en la pestaña Cotizaciones de la Jefa, candado ISO 17025 unificado para todos (incluida la Jefa), aviso no bloqueante si falta Firma 2 al autorizar y columna de revisión cruzada con nombre + fecha + dictamen.
- `JefaResumenComercial.jsx` + `utils/exportarReporteMensual.js`: delegación a `reportesService.ts` y `reporteTrazabilidadExport.ts` para Excel, CSV y PDF con trazabilidad de 3 firmas.
- `App.jsx` + `services/auth.js`: ejecución de `purgarCacheFirmasLocal()` al arrancar la app y al cerrar sesión.
- Eliminados: `utils/firmaAutografa.js`, `obtenerFirmaEjecutivaLocal` y `FIRMAS_EJECUTIVAS_STORAGE_KEY` de `utils/cotizacionVef04.ts`, y `createEjecutiva` de `services/coreService.js`.

### Acción operativa posterior al despliegue
- **No se migran firmas desde `localStorage` automáticamente** (D6). Después del despliegue, la Jefa de Ventas debe abrir la pestaña **Ejecutivas de Ventas**, identificar quién aparece como **"Sin firma"** y recapturar la firma autógrafa directamente en la base de datos, además de registrar su propia firma desde **"Mi firma"**.
