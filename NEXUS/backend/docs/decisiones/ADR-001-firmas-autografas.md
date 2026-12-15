# ADR-001: Resguardo de Firmas Autógrafas, Revisión Cruzada y Reportes de Trazabilidad

- **Estado:** Aceptado e implementado
- **Fecha:** 2026-12-03
- **Ámbito:** Backend ICAYS NEXUS (`NEXUS/backend`, Spring Boot 4.1 / Hibernate 7 / PostgreSQL 16)

> **Actualización ([ADR-002](ADR-002-invalidacion-autorizacion-y-sesion.md)):** Cuando una edición posterior de contenido invalida la autorización (Firma 2) o el dictamen de supervisión cruzada, `revisoAutorizo` (en `GET /api/cotizaciones/{id}/firmas`) y `autorizo`/`superviso` (en `GET /api/cotizaciones/reportes/trazabilidad`) quedan en `null` hasta que se vuelvan a emitir.

---

## 1. Contexto

La firma autógrafa digitalizada (imagen PNG/JPEG en Base64) es un activo sensible: con ella se puede falsificar una cotización o un documento oficial del laboratorio. Antes de este cambio existían los siguientes riesgos y brechas:

1. **Exposición masiva en JSON:** `Users.firmaAutografaUrl` no tenía `@JsonIgnore`. Como `Cotizacion` serializa con `FetchType.EAGER` a `ejecutiva`, `autorizadaPor`, `revisorAsignado` y `supervisadaPor`, cada cotización viajaba con hasta 4 imágenes de firma. También `SupervisionAsignacion` y `GET /api/cotizaciones/supervision/ejecutivas` exponían firmas de terceros.
2. **Sin validación del contenido:** `RegisterUserRequest.firmaAutografaUrl` aceptaba cualquier cadena (URLs externas, SVG con scripts embebidos, cargas arbitrarias). El límite de 5 MB en `application.properties` solo aplica a `multipart/form-data`, no a JSON.
3. **Desfase de esquema en PostgreSQL:** La columna `users.firma_autografa_url` estaba creada como `varchar(500)` mientras la entidad declaraba `columnDefinition = "TEXT"`, provocando HTTP 500 al dar de alta ejecutivas con firma. `spring.jpa.hibernate.ddl-auto=validate` no detecta `varchar` vs `text` y el proyecto no usa Flyway/Liquibase, por lo que todo cambio de esquema debe ir en un script SQL explícito.
4. **Hash sin calcular:** `Users.firmaHashSeguridad` existía en la entidad (`@JsonIgnore`) pero nunca se calculaba ni persistía.
5. **Falta fecha de Firma 2:** `Cotizacion` almacenaba `autorizadaPor` y `estatus`, pero carecía de `fecha_autorizacion` (`LocalDateTime`) para trazabilidad completa.
6. **Reportes sin respaldo de servidor:** Los reportes de trazabilidad/KPIs se calculaban en el frontend sin un endpoint oficial de auditoría.
7. **Dependencia del PDF en el navegador:** El PDF de cotización (VEF-04) leía `firmaAutografaUrl` desde el JSON de la cotización o desde `localStorage` (`nexus_firmas_ejecutivas_cache`). Al ocultar `firmaAutografaUrl` con `@JsonIgnore`, era obligatorio entregar un endpoint dedicado para emitir las firmas únicamente cuando se genera el PDF.

---

## 2. Decisiones

| # | Decisión | Justificación |
|---|----------|---------------|
| **D1** | La imagen de la firma solo sale del backend para documentos oficiales (`/api/cotizaciones/{id}/firmas` y `/api/cotizaciones/reportes/trazabilidad`). Nunca en respuestas normales de la API. | Principio de mínima exposición: reduce riesgo de falsificación y peso de los payloads JSON. |
| **D2** | El PDF de cotización (VEF-04) solo incluye 2 bloques de firma: **Elaboró** (`cotizacion.ejecutiva`) y **Revisó/Autorizó** (`cotizacion.autorizadaPor`, solo cuando `estatus = APROBADA`). La supervisión cruzada **no** lleva imagen en el PDF. | Alinea el documento con el formato oficial VEF-04 de ICAYS. |
| **D3** | En la operación interna, "firmar" la revisión cruzada equivale a registrar el dictamen autenticado (usuario + fecha + bitácora), mostrando nombre completo, nunca la imagen. | La trazabilidad interna se respalda con identidad JWT, marca de tiempo y auditoría, no con imágenes. |
| **D4** | Pueden dictaminar la revisión cruzada la revisora asignada (matriz o asignación puntual) **y** la Jefa de Ventas / Admin / SuperAdmin. Autorizar (Firma 2) sigue restringido a Jefa de Ventas / Admin / SuperAdmin. Se mantiene el candado estricto: **nadie puede supervisar su propia cotización**, incluida la Jefa. Autorizar no queda bloqueado si la supervisión no está aprobada (el frontend advierte). | Permite continuidad operativa en ausencias sin romper ISO/IEC 17025. |
| **D5** | Los reportes de trazabilidad/KPIs incluyen las 3 firmas con imagen (Elaboró, Supervisó, Autorizó) deduplicadas por usuario, con nombre completo y fecha. Acceso exclusivo para Jefa de Ventas / Admin / SuperAdmin. | Evidencia documental completa para auditorías ISO/IEC 17025 con mínimo payload. |
| **D6** | La firma se almacena únicamente en PostgreSQL (nunca en `localStorage`) y toda entrada pasa por `FirmaAutografaValidator` (MIME PNG/JPEG, límite de caracteres configurable, magic bytes, decodificación real con `ImageIO` y dimensiones máximas), calculando `firmaHashSeguridad` (SHA-256 hex). | Evita fuga de firmas en equipos compartidos y previene cargas maliciosas (XSS/SVG/DoS). |

---

## 3. Contrato de API Definitivo

### 3.1 Campo calculado en `Users` (respuestas normales y login)
- `Users.firmaAutografaUrl` lleva `@JsonIgnore`: **nunca** se serializa en respuestas normales (`GET /api/cotizaciones/**`, `GET /api/auth/users`, `GET /api/cotizaciones/supervision/**`, `POST /api/auth/ejecutivas`, etc.).
- `Users` expone la propiedad de solo lectura `@Transient @JsonProperty("tieneFirmaRegistrada")`: `boolean` (`true` si existe firma almacenada, `false` en caso contrario).
- `POST /api/auth/login` incluye `"tieneFirmaRegistrada": boolean` dentro de `user` y nunca incluye `firmaAutografaUrl`.

### 3.2 Guardar o reemplazar firma de un usuario
- **Endpoint:** `PUT /api/auth/usuarios/{id}/firma`
- **Permisos:**
  - Usuario interno autenticado sobre su propio `id` (ej. Jefa de Ventas o Ejecutiva registrando su propia firma).
  - `JEFA_VENTAS` / `ADMIN` sobre usuarios con rol `EJECUTIVA` o `EJECUTIVA_VENTAS`.
  - `SUPER_ADMIN` (o `superUsuario = true`) sobre cualquier usuario.
  - Cualquier otro caso → `403 Forbidden`.
- **Request:**
  ```json
  {
    "firmaAutografaUrl": "data:image/png;base64,iVBORw0KGgo..."
  }
  ```
- **Validaciones (`400 Bad Request` en fallo):**
  - Solo `data:image/png;base64,` o `data:image/jpeg;base64,` (`image/jpg` se normaliza a `image/jpeg`).
  - Máximo `nexus.firma.max-chars` caracteres (default `200000`, ≈ 150 KB).
  - Base64 válido, magic bytes coincidentes (`89 50 4E 47 0D 0A 1A 0A` para PNG; `FF D8 FF` para JPEG), imagen decodificable por `ImageIO` y dimensiones máximas `2000×1000` (`nexus.firma.max-width`, `nexus.firma.max-height`).
  - Calcula `firmaHashSeguridad` = SHA-256 hexadecimal de los bytes decodificados.
- **Response (`200 OK`, sin imagen):**
  ```json
  {
    "id": 3,
    "tieneFirmaRegistrada": true
  }
  ```
- **Bitácora:** Evento `ACTUALIZAR_FIRMA` en módulo `USUARIOS` (sin Base64).

### 3.3 Firmas para el PDF de la cotización (VEF-04)
- **Endpoint:** `GET /api/cotizaciones/{id}/firmas`
- **Permisos:** Únicamente la ejecutiva autora (`cotizacion.ejecutiva.id == currentUser.id`) o `JEFA_VENTAS` / `ADMIN` / `SUPER_ADMIN`. Cualquier otro usuario → `403 Forbidden`.
- **Headers:** `Cache-Control: no-store`.
- **Response (`200 OK`):**
  ```json
  {
    "elaboro": {
      "usuarioId": 3,
      "nombreCompleto": "Nombre Apellido",
      "tituloCargo": "Ejecutiva de Ventas",
      "firma": "data:image/png;base64,..."
    },
    "revisoAutorizo": {
      "usuarioId": 4,
      "nombreCompleto": "Nombre Apellido",
      "tituloCargo": "Jefa de Ventas",
      "fecha": "2026-12-03T10:15:00",
      "firma": "data:image/png;base64,..."
    }
  }
  ```
  - `revisoAutorizo` es `null` cuando `cotizacion.estatus != "APROBADA"` (o si no tiene `autorizadaPor`).
  - `firma` es `null` cuando la persona no tiene firma registrada.
  - `fecha` puede ser `null` en cotizaciones autorizadas antes de agregar `fecha_autorizacion`.
- **Bitácora:** Evento `CONSULTA_FIRMAS_PDF` en módulo `COTIZACIONES` (folio y usuario solicitante, sin imágenes).

### 3.4 Reporte de trazabilidad / KPIs con las 3 firmas
- **Endpoint:** `GET /api/cotizaciones/reportes/trazabilidad?desde=YYYY-MM-DD&hasta=YYYY-MM-DD&ejecutivaId=&estatus=`
- **Permisos:** Exclusivo `JEFA_VENTAS`, `ADMIN`, `SUPER_ADMIN` (`@PreAuthorize`). Cualquier otro → `403 Forbidden`.
- **Headers:** `Cache-Control: no-store`.
- **Response (`200 OK`):**
  ```json
  {
    "generadoEn": "2026-12-03T10:20:00",
    "generadoPor": "Nombre Apellido",
    "filas": [
      {
        "cotizacionId": "uuid",
        "folio": "COT-0007",
        "cliente": "Razón Social",
        "montoTotal": 11600.00,
        "estatus": "APROBADA",
        "estatusSupervision": "APROBADA",
        "elaboro":   { "usuarioId": 3, "nombreCompleto": "...", "fecha": "2026-12-01" },
        "superviso": { "usuarioId": 2, "nombreCompleto": "...", "fecha": "2026-12-02T09:00:00", "dictamen": "APROBADA" },
        "autorizo":  { "usuarioId": 4, "nombreCompleto": "...", "fecha": "2026-12-03T10:15:00", "resultado": "APROBADA" }
      }
    ],
    "firmas": {
      "3": "data:image/png;base64,...",
      "2": "data:image/png;base64,...",
      "4": "data:image/png;base64,..."
    }
  }
  ```
  - `superviso` es `null` si la cotización no ha sido dictaminada (`supervisadaPor == null`).
  - `autorizo` es `null` si la cotización no ha sido autorizada/rechazada (`autorizadaPor == null`).
  - `firmas` contiene únicamente las firmas existentes de los usuarios referenciados en `filas`, deduplicadas por ID de usuario como llave string.
- **Bitácora:** Evento `EXPORTAR_REPORTE_TRAZABILIDAD` en módulo `COTIZACIONES` con rango y filtros (sin Base64).

---

## 4. Consecuencias

### 4.1 Script SQL obligatorio antes de desplegar
Ejecutar `NEXUS/backend/docs/sql/2026-12-03_firmas_trazabilidad.sql` **antes** de reiniciar el contenedor `nexus-backend`, ya que `ddl-auto=validate` impide el arranque si falta la columna `cotizaciones.fecha_autorizacion`.
- Conexión local en Docker (pgAdmin / psql): host `127.0.0.1`, puerto **`5433`**, base de datos `nexus_db` (el puerto `5432` corresponde a un PostgreSQL 17 local de Windows, no al contenedor Docker).

### 4.2 Cambios requeridos en el Frontend (responsabilidad del agente de frontend)
- Dejar de leer `firmaAutografaUrl` en respuestas normales de cotizaciones, supervisión o usuarios.
- Usar `tieneFirmaRegistrada` para indicar si una ejecutiva o jefa ya cuenta con firma registrada.
- Consultar `GET /api/cotizaciones/{id}/firmas` al abrir/imprimir el PDF VEF-04 (`CotizacionPreviewModal.tsx`).
- Consultar `GET /api/cotizaciones/reportes/trazabilidad` para el reporte oficial de trazabilidad/KPIs con las 3 firmas.
- Guardar/reemplazar firmas exclusivamente mediante `PUT /api/auth/usuarios/{id}/firma` (y en el alta `POST /api/auth/ejecutivas`).
- Eliminar por completo el caché local `nexus_firmas_ejecutivas_cache` de `localStorage`.
