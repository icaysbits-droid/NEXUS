# ADR-002: Reglas Frontend de Autorización, Fechas Locales, Sesión y Exportación PDF/Excel

- **Fecha:** 2026-12-03
- **Estado:** Aceptado
- **Relacionado con:** `NEXUS/backend/docs/decisiones/ADR-002-invalidacion-autorizacion-y-sesion.md`

## Contexto

El backend incorporó reglas de invalidación de firmas/autorizaciones al editar cotizaciones (`PUT /api/cotizaciones/{id}`), restricción de estados editables directamente por la ejecutiva (`BORRADOR`, `PENDIENTE`, `VENCIDA`), y respuestas JSON estructuradas para sesión expirada (`401` con `code: "SESSION_EXPIRED"`) y falta de permisos (`403` con `code: "FORBIDDEN"`). Al mismo tiempo, se detectaron errores en frontend por parseo UTC de fechas `YYYY-MM-DD`, anclaje/escala de firmas en Excel, y manejo inconsistente de sesiones expiradas y vistas previas de borrador.

## Decisiones

1. **Invalidación de autorización y confirmación en frontend (`cotizacionReglasService.ts` + `ConfirmarInvalidacionDialog.jsx`):**
   - La edición inline en `CotizacionEjecutiva.jsx` restringe el selector de estatus a `BORRADOR`, `PENDIENTE` y `VENCIDA`. Si la cotización actual está en `APROBADA` o `RECHAZADA`, se muestra como opción actual informativa deshabilitada para no ocultar su estado.
   - Antes de guardar cambios de contenido sobre una cotización con `autorizadaPor`, se solicita confirmación explícita al usuario advirtiendo que se invalidarán la autorización (Firma 2) y la supervisión (Firma 1) regresando a `PENDIENTE`.
   - Si solo existe `supervisadaPor`, se advierte de la invalidación de revisión previa. Si el único cambio es pasar a `VENCIDA` sin alterar contenido, no se muestra advertencia.

2. **Vista previa de borrador sin firmas (`modoVistaPreviaBorrador`):**
   - La vista previa invocada desde el drawer antes de guardar no consulta `/firmas`, muestra `"Vista previa — sin firmas"` (pantalla e impresión), deja Elaboró con solo el nombre de la ejecutiva y Revisó/Autorizó como `"Pendiente de autorización"`.
   - El modo `RAPIDA` tampoco consulta `/firmas`.

3. **Fechas calendario locales (`fechaService.ts`):**
   - Todo parseo de cadenas `YYYY-MM-DD` usa `parsearFechaLocal` (año, mes - 1, día) para evitar desfasamiento de un día por conversión UTC.
   - `formatearFecha` y `formatearFechaHora` centralizan el formateo en `es-MX`.

4. **Sesión expirada vs. permisos (`sesionService.ts`):**
   - Todas las respuestas `401` (excepto `POST /api/auth/login`) y `isTokenExpired(token)` notifican el evento `nexus:sesion-expirada` para limpiar la sesión y mostrar el aviso en `AuthForm` sin confundirlo con errores `403` (`FORBIDDEN`).
   - Cuando falla la carga de firmas con `401` o `403` en `CotizacionPreviewModal`, no se permite imprimir el PDF oficial sin firmas.

5. **Exportación Excel/PDF y firmas (`reporteTrazabilidadExport.ts`, `firmaService.ts`):**
   - En Excel se fija la altura de fila **antes** de `addImage(...)` y se calcula la extensión proporcional a las dimensiones naturales de la imagen (`Image()`).
   - En `prepararImagenFirma` la escala mínima mantiene la relación de aspecto original.
   - Si `window.open` retorna `null` (bloqueador de ventanas), no se imprime el dashboard con `window.print()`, sino que se notifica el error.
   - Los KPIs del encabezado del reporte en `JefaResumenComercial` y `reporteTrazabilidadExport` se alinean con `reporte.filas` del backend.
   - `tieneFirmaRegistrada === undefined` se trata como estado desconocido (indicador neutro), nunca como "sin firma".
