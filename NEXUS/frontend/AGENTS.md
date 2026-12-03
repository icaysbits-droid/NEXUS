# REGLAS DEL FRONTEND ICAYS NEXUS

- **Templates visuales en React (`.jsx`):** Los componentes de diseño/UI (pantallas, tablas, drawers, modales, paneles) se escriben y se quedan en **`.jsx`**. No convertir templates existentes a `.tsx`.
- **Funciones y lógica en TypeScript (`.ts`):** Las funciones, llamadas a la API y lógica de negocio (ej. cotización, supervisión, firmas) van en **TypeScript** dentro de `src/services/` (ej. `supervisionService.ts`). No crear nuevos servicios ni utilidades en `.js`; los templates `.jsx` importan esas funciones desde `services/`.
- **Tipado estricto (archivos `.ts` / `.tsx`):** Definir e exportar `interface` o `type` para payloads y respuestas de servicios (`Promise<T>`), y para props y estados (`useState<T>`) en los componentes que ya sean `.tsx`.
- **Compatibilidad con `verbatimModuleSyntax`:** Importar tipos siempre con `import type { ... }` (ej. `import type { AlertColor } from '@mui/material/Alert'`).
- **Higiene de compilación:** Evitar imports o variables sin uso (como `import React` innecesario con `react-jsx`) y usar `slotProps` en componentes MUI en lugar de props obsoletas como `PaperProps`.
- **Verificación:** Validar siempre los cambios ejecutando `npm run build` (`tsc -b && vite build`) sin errores.

## Reglas Permanentes — Firmas Autógrafas, Revisión Cruzada y Trazabilidad

> Referencias obligatorias antes de tocar firmas, el PDF VEF-04 o los reportes de trazabilidad:
> - ADR Backend: `../backend/docs/decisiones/ADR-001-firmas-autografas.md`
> - ADR Frontend: `./docs/decisiones/ADR-001-firmas-autografas-frontend.md`

- **F1.** Nunca leer ni depender de `firmaAutografaUrl` en respuestas normales. Para saber si hay firma, usar `tieneFirmaRegistrada`. Ver ADR-001 (backend y frontend).
- **F2.** La imagen de una firma solo se renderiza en el PDF VEF-04 (`CotizacionPreviewModal.tsx`) y en los reportes de trazabilidad/KPIs. Se pide al backend justo antes (`/firmas`, `/reportes/trazabilidad`), vive en estado local del componente y se descarta. Nunca en `localStorage`, `sessionStorage`, contexto global, URL ni `console.*`.
- **F3.** Las firmas se guardan solo con `PUT /api/auth/usuarios/{id}/firma` o en el alta `POST /api/auth/ejecutivas`. Antes de enviar, pasar por `prepararImagenFirma` (PNG/JPEG, tamaño acotado). El backend es la autoridad: mostrar su mensaje 400 tal cual.
- **F4.** En la UI, la revisión cruzada se "firma" con el dictamen. Se muestra nombre completo + fecha, nunca imagen.
- **F5.** Candado ISO/IEC 17025: nadie dictamina su propia cotización, incluida la Jefa. Autorizar (Firma 2) solo lo hacen Jefa/Admin/SuperAdmin.
- **F6.** Las altas desde Ventas usan `ejecutivasService.createEjecutiva` (`POST /api/auth/ejecutivas`). Nunca `/api/auth/register`.
- **F7.** El HTML generado para imprimir (`document.write`, iframes, ventanas) escapa todo texto que venga de usuarios o de la base de datos.
