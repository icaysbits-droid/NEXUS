# ADR-002: Invalidación de Firma 2 y Dictamen al Editar, Cierre de Autoaprobación y Respuestas 401/403 en JSON

- **Estado:** Aceptado e implementado
- **Fecha:** 2026-12-03
- **Ámbito:** Backend ICAYS NEXUS (`NEXUS/backend`, Spring Boot 4.1.3 / Hibernate 7 / PostgreSQL 16)
- **Antecedente:** [ADR-001: Resguardo de Firmas Autógrafas, Revisión Cruzada y Reportes de Trazabilidad](ADR-001-firmas-autografas.md)

---

## 1. Contexto

Al revisar el ciclo de vida de cotizaciones y la seguridad HTTP tras implementar ADR-001, se detectaron cuatro brechas:

1. **Firma de la Jefa sobre datos no autorizados:** `CotizacionService.actualizar` (`PUT /api/cotizaciones/{id}`) permitía modificar una cotización `APROBADA` sin limpiar `autorizadaPor`, `fechaAutorizacion` ni el dictamen de supervisión (`supervisadaPor`, `fechaSupervision`, `estatusSupervision`). Como resultado, `GET /api/cotizaciones/{id}/firmas` seguía devolviendo `revisoAutorizo` con la firma de la Jefa sobre montos o condiciones editadas posteriormente.
2. **Autoaprobación vía `PUT`:** `ESTADOS_EDITABLES_EJECUTIVA` en `CotizacionService` incluía `APROBADA` y `RECHAZADA`, permitiendo que cualquier ejecutiva aprobara su propia cotización mediante `PUT /api/cotizaciones/{id}` saltándose `PATCH /api/cotizaciones/{id}/autorizar` (Firma 2).
3. **Notas inconsistentes:** `NotaCotizacionService` bloqueaba con 403 a la ejecutiva al agregar o eliminar notas en una cotización `APROBADA`, pero permitía a los roles globales modificar notas sin invalidar la autorización previa.
4. **Sesión vencida respondida con 403 vacío:** `SecurityConfig` no definía `authenticationEntryPoint` ni `accessDeniedHandler`. Cuando `JwtAuthenticationFilter` descartaba un token inválido o expirado, Spring Security respondía `403 Forbidden` con cuerpo vacío. El frontend no podía distinguir entre sesión expirada (`401`) y falta de permisos (`403`).
5. **Observación fuera de alcance (solo reporte):** En `CotizacionService.actualizar`, cambiar `matriz` ejecuta `existente.getModelo().setMatriz(...)` y guarda el `ModeloCotizacion`. Si ese modelo es compartido por otras cotizaciones, les cambia la matriz a todas. Se deja documentado sin modificar en este ADR.

---

## 2. Decisiones

| # | Decisión | Por qué |
|---|----------|---------|
| **D1** | Si cambia el contenido real de una cotización que ya tiene decisión de Firma 2 (`autorizadaPor != null`), regresa a `PENDIENTE` (o `BORRADOR` si el mismo PUT lo pide) y limpia `autorizadaPor = null`, `fechaAutorizacion = null`. Aplica a **todos los roles**, incluida la Jefa. | La Firma 2 avala un contenido concreto; si el contenido cambia, la firma ya no lo respalda (ISO/IEC 17025). |
| **D2** | `APROBADA` y `RECHAZADA` solo se asignan con `PATCH /api/cotizaciones/{id}/autorizar`. `PUT /api/cotizaciones/{id}` solo permite asignar `BORRADOR`, `PENDIENTE` o `VENCIDA` (para cualquier rol). Si el `estatus` del request es igual al actual, se ignora sin error. | Cierra la autoaprobación y deja una sola puerta auditable para la Firma 2. |
| **D3** | Invariante: una cotización en `BORRADOR` o `PENDIENTE` nunca conserva decisión de Firma 2. Si un `PUT` la regresa explícitamente de `APROBADA`/`RECHAZADA` a `PENDIENTE`/`BORRADOR`, también limpia `autorizadaPor` y `fechaAutorizacion`. Pasar a `VENCIDA` sin otros cambios **no** limpia la autorización (es historia). | Evita reportes inconsistentes con "Autorizó: Jefa" sobre cotizaciones pendientes, sin borrar el historial de cotizaciones vencidas. |
| **D4** | Si cambia el contenido real después de un dictamen de revisión cruzada (`supervisadaPor != null`), el dictamen también se invalida: `estatusSupervision = "PENDIENTE_REVISION"`, `supervisadaPor = null`, `fechaSupervision = null`. Se **conservan** `observacionesSupervision` y `revisorAsignado`. | El dictamen anterior ya no corresponde al nuevo contenido, pero las observaciones y la revisora asignada siguen siendo útiles para corregir y re-revisar. |
| **D5** | "Cambio de contenido" = cambio real de valor respecto a lo guardado (no la mera presencia de campos en el JSON). Cuentan: `cliente`, `modelo` (`modeloId`/`modeloExclusivo`), `matriz`, `puntosMuestreo`, `descuentoPorcentaje`, `subtotal` (y por tanto `iva`/`montoTotal`), `fechaEmision`, `fechaVigencia`, `notas` (contenido y orden) y `pdfUrl`. | Evita invalidaciones falsas cuando el frontend reenvía el formulario completo sin cambios. |
| **D6** | En `/api/notas-cotizacion` (agregar o eliminar nota), se elimina el bloqueo 403 a ejecutivas sobre `APROBADA` y se aplica la misma invalidación D1/D4 para todos los roles. | Las notas condicionantes forman parte del contenido oficial que se imprime en el PDF VEF-04. |
| **D7** | Respuestas de seguridad en JSON (`application/json;charset=UTF-8`) con cabeceras CORS: `401` con `{"error":"Tu sesión expiró o no es válida. Inicia sesión de nuevo.","code":"SESSION_EXPIRED"}` y `403` con `{"error":"No tienes permiso para realizar esta acción.","code":"FORBIDDEN"}` (conservando el mensaje propio cuando `AccessDeniedException` trae texto de negocio). | Permite al frontend distinguir sesión vencida de falta de permisos y leer el cuerpo JSON desde el navegador. |

---

## 3. Contrato Final

### 3.1 `PUT /api/cotizaciones/{id}`
- **Estatus asignables en el request:** `BORRADOR`, `PENDIENTE`, `VENCIDA`.
- Si `req.estatus` es `APROBADA` o `RECHAZADA` y es **distinto** al estatus actual → **400 Bad Request**:
  ```json
  { "error": "La aprobación o el rechazo solo se registran con la autorización de la Jefa de Ventas (Firma 2)." }
  ```
- Si `req.estatus` es igual al estatus actual (ej. el drawer reenvía `"APROBADA"` sin cambiar datos), se ignora ese campo sin error.
- Si hubo **cambio real de contenido** (D5) y tenía `autorizadaPor != null` → `estatus` pasa a `PENDIENTE` (o `BORRADOR` si el request pidió `BORRADOR`), `autorizadaPor = null`, `fechaAutorizacion = null`.
- Si hubo **cambio real de contenido** y tenía `supervisadaPor != null` → `estatusSupervision = "PENDIENTE_REVISION"`, `supervisadaPor = null`, `fechaSupervision = null` (conservando `observacionesSupervision` y `revisorAsignado`).
- Si no hubo cambio de contenido, pero el request regresa explícitamente el estatus de `APROBADA`/`RECHAZADA` a `PENDIENTE` o `BORRADOR` → limpia `autorizadaPor = null` y `fechaAutorizacion = null` (D3).
- Si pasa de `APROBADA` a `VENCIDA` sin cambios de contenido → conserva `autorizadaPor` y `fechaAutorizacion` (D3).
- **Respuesta (`200 OK`):** Devuelve la entidad `Cotizacion` actualizada reflejando `estatus`, `autorizadaPor`, `fechaAutorizacion`, `estatusSupervision`, `supervisadaPor` y `fechaSupervision`.
- En consecuencia, `GET /api/cotizaciones/{id}/firmas` devuelve `revisoAutorizo: null` y `GET /api/cotizaciones/reportes/trazabilidad` devuelve `autorizo: null` y/o `superviso: null` según lo invalidado.

### 3.2 Notas (`/api/notas-cotizacion`)
- `POST /api/notas-cotizacion/cotizacion/{cotizacionId}` y `DELETE /api/notas-cotizacion/{notaId}`:
  - Conservan la validación de cartera (ejecutiva solo sobre sus cotizaciones; roles globales sobre cualquiera).
  - Eliminado el `403` por estar `APROBADA`.
  - Si la cotización tenía `autorizadaPor != null` o `supervisadaPor != null`, dispara la misma invalidación que `PUT` (D1, D4) con campo cambiado `"notas"`.

### 3.3 Respuestas 401 y 403 en JSON
- **401 Unauthorized** (sin token, token expirado o firma JWT inválida en endpoints protegidos, y `401` explícito en `AuthController`):
  ```json
  {
    "error": "Tu sesión expiró o no es válida. Inicia sesión de nuevo.",
    "code": "SESSION_EXPIRED"
  }
  ```
- **403 Forbidden** (usuario autenticado sin autoridad suficiente en ruta/`@PreAuthorize` o `AccessDeniedException`):
  - Genérico:
    ```json
    {
      "error": "No tienes permiso para realizar esta acción.",
      "code": "FORBIDDEN"
    }
    ```
  - Con mensaje de negocio (ej. candado de auto-supervisión o cartera):
    ```json
    {
      "error": "<mensaje de negocio>",
      "code": "FORBIDDEN"
    }
    ```
- `POST /api/auth/login` con credenciales inválidas conserva su propio `401` (`"code": "INVALID_CREDENTIALS"`).
- `OPTIONS /**` sigue respondiendo `200` sin autenticación y todas las respuestas `401`/`403` incluyen cabeceras CORS (`Access-Control-Allow-Origin`).

### 3.4 Evento de Bitácora
- **`AUTORIZACION_INVALIDADA_POR_EDICION`** (módulo `COTIZACIONES`, nivel `WARN`):
  - Registra: folio, email de quien editó, quién había autorizado y fecha (o `"sin fecha registrada"`), si se reinició dictamen de supervisión y de quién era, y lista de campos cambiados (ej. `["subtotal", "notas"]`, nunca el texto de las notas ni Base64).

---

## 4. Consecuencias para el Frontend

1. `PUT /api/cotizaciones/{id}` ya no acepta `APROBADA` ni `RECHAZADA` (responde `400`). El selector de edición en línea debe limitarse a `BORRADOR`, `PENDIENTE` y `VENCIDA`, y la aprobación/rechazo debe hacerse únicamente vía `PATCH /api/cotizaciones/{id}/autorizar`.
2. Tras `PUT /api/cotizaciones/{id}`, la fila local debe reemplazarse con la respuesta del backend porque puede haber regresado a `PENDIENTE` / `PENDIENTE_REVISION` con `autorizadaPor: null`, `fechaAutorizacion: null`, `supervisadaPor: null` y `fechaSupervision: null`.
3. Ante `401` con `code: "SESSION_EXPIRED"`, el cliente debe limpiar sesión y pedir iniciar sesión de nuevo. Ante `403` con `code: "FORBIDDEN"`, debe mostrar el campo `error` devuelto por el servidor.
4. Agregar o eliminar notas sobre una cotización `APROBADA` ya no devuelve `403` para la ejecutiva; en su lugar invalida Firma 2 y dictamen, por lo que conviene refrescar la cotización tras modificar notas.

---

## Adenda — Dictamen cerrado (2026-12-03)

### Contexto
En `SupervisionService`, `dictaminarSupervision` y `asignarSupervisorPuntual` no verificaban si la cotización ya había concluido tanto su revisión cruzada (`estatusSupervision = APROBADA`) como su autorización/rechazo por Firma 2 (`autorizadaPor != null` o `estatus` en `APROBADA`/`RECHAZADA`). Esto permitía alterar el dictamen o reasignar revisora después de emitir el PDF firmado, rompiendo la trazabilidad ISO/IEC 17025.

### Decisiones
- **D1 (Definición de dictamen cerrado):** `SupervisionService.esDictamenCerrado(Cotizacion)` es `true` únicamente cuando se cumplen ambas condiciones:
  1. `estatusSupervision` (normalizado; `null` equivale a `PENDIENTE_REVISION`) es `"APROBADA"`, **y**
  2. La Jefa ya decidió: `autorizadaPor != null` **o** `estatus` es `"APROBADA"` o `"RECHAZADA"`.
- **D2 (Casos que siguen permitidos):**
  - Autorizada antes de completar la revisión (`estatusSupervision != APROBADA`): se puede dictaminar para cerrar la traza.
  - Cotización `VENCIDA` sin `autorizadaPor`: no está cerrada.
  - Antes de Firma 2 (`autorizadaPor == null` y `estatus` no terminal): el dictamen puede modificarse normalmente.
- **D3 (Bloqueo 409):** Con dictamen cerrado, tanto `PATCH /api/cotizaciones/{id}/supervisar` como `PATCH /api/cotizaciones/{id}/asignar-supervisor` responden **409 Conflict** sin modificar datos, evaluado **después** de validar existencia, candado de auto-supervisión y permisos (`403`), y **antes** de validar el cuerpo del request.
- **D4 (Reapertura):** Únicamente editando el contenido (R9 / `invalidarAutorizacionYDictamenSiAplica`), lo cual regresa la cotización a `PENDIENTE` y el dictamen a `PENDIENTE_REVISION`. No existe endpoint de reapertura manual.
- **D5 (Bitácora):** Cada intento bloqueado registra `INTENTO_DICTAMEN_CERRADO` (`COTIZACIONES`, nivel `WARN`) en `REQUIRES_NEW` con folio, email y acción (`supervisar` o `asignar-supervisor`), sin copiar observaciones.

### Contrato (409 Conflict)
```json
{
  "error": "La revisión de COT-0007 ya está cerrada: tiene dictamen APROBADA y ya fue autorizada o rechazada. Para revisarla de nuevo hay que editar la cotización; al guardar regresa a PENDIENTE y la revisión se reinicia.",
  "code": "DICTAMEN_CERRADO"
}
```
