-- ============================================================================
-- Migración manual: Firmas autógrafas y fecha de autorización (Firma 2)
-- Fecha: 2026-12-03
-- Referencia: NEXUS/backend/docs/decisiones/ADR-001-firmas-autografas.md
-- Base de datos Docker local: host 127.0.0.1, puerto 5433, BD nexus_db
-- IMPORTANTE: Ejecutar ANTES de levantar el contenedor nexus-backend
--             (spring.jpa.hibernate.ddl-auto=validate requiere las columnas).
-- ============================================================================

-- Ya aplicado a mano en local el 2026-12-03; se deja para otras bases.
ALTER TABLE users ALTER COLUMN firma_autografa_url TYPE TEXT;

-- Nueva columna para registrar la fecha y hora de Firma 2 (aprobación/rechazo).
ALTER TABLE cotizaciones ADD COLUMN IF NOT EXISTS fecha_autorizacion TIMESTAMP NULL;
