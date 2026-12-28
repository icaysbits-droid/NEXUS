-- ============================================================================
-- ICAYS NEXUS — Diseñador Visual de Formatos (por bloques) con Control de Revisiones (Rev.)
-- Fecha: 2026-12-23
-- Script idempotente para entornos con spring.jpa.hibernate.ddl-auto=validate
-- Requiere: tabla users (PostgreSQL 13+ por gen_random_uuid()).
-- ============================================================================

-- 1. Plantillas de formato (versión vigente)
--    estatus: 'BORRADOR' | 'APROBADO' | 'RECHAZADO'
--    esquema_json: configuración de página (márgenes, colores corporativos, fuente) y lista ordenada de bloques
CREATE TABLE IF NOT EXISTS formato_plantillas (
    id UUID PRIMARY KEY,
    codigo VARCHAR(40) NOT NULL UNIQUE,
    nombre VARCHAR(150) NOT NULL,
    descripcion TEXT,
    revision_actual INTEGER NOT NULL DEFAULT 1,
    estatus VARCHAR(30) NOT NULL DEFAULT 'BORRADOR',
    esquema_json TEXT NOT NULL,
    creado_por_id BIGINT NULL REFERENCES users(id) ON DELETE SET NULL,
    revisado_por_id BIGINT NULL REFERENCES users(id) ON DELETE SET NULL,
    revisado_en TIMESTAMP NULL,
    activo BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 2. Historial de revisiones (Rev.): snapshot completo del esquema en cada revisión
--    estatus_revision: 'BORRADOR' | 'APROBADO' | 'RECHAZADO'
CREATE TABLE IF NOT EXISTS formato_plantilla_revisiones (
    id UUID PRIMARY KEY,
    plantilla_id UUID NOT NULL REFERENCES formato_plantillas(id) ON DELETE CASCADE,
    numero_revision INTEGER NOT NULL,
    motivo_cambio TEXT NOT NULL,
    esquema_json TEXT NOT NULL,
    estatus_revision VARCHAR(30) NOT NULL DEFAULT 'BORRADOR',
    elaborado_por_id BIGINT NULL REFERENCES users(id) ON DELETE SET NULL,
    revisado_por_id BIGINT NULL REFERENCES users(id) ON DELETE SET NULL,
    comentario_revision TEXT,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    revisado_en TIMESTAMP NULL,
    CONSTRAINT uq_formato_plantilla_revisiones_numero UNIQUE (plantilla_id, numero_revision)
);

-- 3. Seed: plantilla inicial VEF-04 (Rev. 1) con encabezado ICAYS, datos del cliente,
--    tabla de partidas, totales y firmas
INSERT INTO formato_plantillas (id, codigo, nombre, descripcion, revision_actual, estatus, esquema_json, activo, created_at, updated_at)
SELECT
    gen_random_uuid(),
    'VEF-04',
    'Formato VEF-04 (Cotización)',
    NULL,
    1,
    'BORRADOR',
    $json${
  "version": 1,
  "pagina": {
    "tamano": "CARTA",
    "orientacion": "VERTICAL",
    "margenesMm": { "superior": 15, "inferior": 15, "izquierdo": 15, "derecho": 15 },
    "fuente": "Inter",
    "colores": { "primario": "#0f2a4a", "secundario": "#0284c7", "texto": "#0f172a" }
  },
  "bloques": [
    {
      "id": "encabezado",
      "tipo": "ENCABEZADO",
      "titulo": "ICAYS · LABORATORIO DE ENSAYOS",
      "claveSgc": "VEF-04",
      "campos": ["Folio", "Fecha de emisión", "Vigencia"]
    },
    {
      "id": "datos-cliente",
      "tipo": "DATOS_CLIENTE",
      "titulo": "Datos del Cliente",
      "campos": ["Cliente / Razón social", "RFC", "Teléfono", "Correo", "Responsable de muestreo", "Ejecutiva comercial"]
    },
    {
      "id": "partidas",
      "tipo": "TABLA_PARTIDAS",
      "columnas": ["Clave", "Descripción del Análisis / Servicio", "Puntos", "Precio Unitario", "Importe"],
      "filas": 6
    },
    {
      "id": "totales",
      "tipo": "TOTALES",
      "conceptos": ["Subtotal", "Descuento (%)", "Monto Descuento", "IVA (16%)", "TOTAL MXN"]
    },
    {
      "id": "firmas",
      "tipo": "FIRMAS",
      "firmantes": ["Elaboró", "Revisó", "Autorizó"]
    }
  ]
}$json$,
    TRUE,
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
WHERE NOT EXISTS (
    SELECT 1 FROM formato_plantillas WHERE codigo = 'VEF-04'
);

-- 4. Seed: Rev. 1 en el historial de la plantilla VEF-04 (mismo esquema que la versión vigente)
INSERT INTO formato_plantilla_revisiones (id, plantilla_id, numero_revision, motivo_cambio, esquema_json, estatus_revision, created_at)
SELECT
    gen_random_uuid(),
    p.id,
    1,
    'Plantilla inicial del formato VEF-04.',
    p.esquema_json,
    'BORRADOR',
    CURRENT_TIMESTAMP
FROM formato_plantillas p
WHERE p.codigo = 'VEF-04'
  AND NOT EXISTS (
      SELECT 1 FROM formato_plantilla_revisiones r
      WHERE r.plantilla_id = p.id AND r.numero_revision = 1
  );
