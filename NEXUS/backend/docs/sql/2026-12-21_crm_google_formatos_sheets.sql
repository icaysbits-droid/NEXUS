-- ============================================================================
-- ICAYS NEXUS — CRM Formatos con Google Sheets (VEF-04)
-- Fecha: 2026-12-21
-- Script idempotente para entornos con spring.jpa.hibernate.ddl-auto=validate
-- Requiere: tabla users (PostgreSQL 13+ por gen_random_uuid()).
-- ============================================================================

-- 1. Configuración de hojas de Google Sheets por formato
--    alcance = 'COLABORATIVO' -> usuario_id NULL (hoja compartida por el equipo)
--    alcance = 'INDIVIDUAL'   -> usuario_id = usuario dueño de la hoja
CREATE TABLE IF NOT EXISTS crm_formatos_sheets (
    id UUID PRIMARY KEY,
    codigo VARCHAR(40) NOT NULL,
    nombre VARCHAR(150) NOT NULL,
    descripcion TEXT,
    alcance VARCHAR(20) NOT NULL,
    usuario_id BIGINT NULL REFERENCES users(id) ON DELETE CASCADE,
    spreadsheet_id VARCHAR(255),
    spreadsheet_url TEXT,
    hoja_nombre VARCHAR(100) NOT NULL DEFAULT 'Datos',
    creado_por_id BIGINT NULL REFERENCES users(id) ON DELETE SET NULL,
    actualizado_por_id BIGINT NULL REFERENCES users(id) ON DELETE SET NULL,
    activo BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 2. Índices únicos parciales para evitar duplicados
--    Un solo registro COLABORATIVO por código
CREATE UNIQUE INDEX IF NOT EXISTS uq_crm_formatos_sheets_colaborativo
    ON crm_formatos_sheets (codigo)
    WHERE alcance = 'COLABORATIVO' AND usuario_id IS NULL;

--    Un solo registro INDIVIDUAL por código y usuario
CREATE UNIQUE INDEX IF NOT EXISTS uq_crm_formatos_sheets_individual
    ON crm_formatos_sheets (codigo, usuario_id)
    WHERE alcance = 'INDIVIDUAL' AND usuario_id IS NOT NULL;

-- 3. Seed idempotente: registro base del formato VEF-04 (colaborativo, sin hoja vinculada)
INSERT INTO crm_formatos_sheets (id, codigo, nombre, alcance, usuario_id, hoja_nombre, activo, created_at, updated_at)
SELECT gen_random_uuid(), 'VEF-04', 'Formato VEF-04 (Cotización)', 'COLABORATIVO', NULL, 'Datos', TRUE,
       CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
WHERE NOT EXISTS (
    SELECT 1
    FROM crm_formatos_sheets
    WHERE codigo = 'VEF-04'
      AND alcance = 'COLABORATIVO'
      AND usuario_id IS NULL
);
