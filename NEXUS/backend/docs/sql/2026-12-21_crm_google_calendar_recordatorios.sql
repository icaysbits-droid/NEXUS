-- ============================================================================
-- ICAYS NEXUS — CRM Google Calendar (OAuth2 Interno @icays.mx) y Recordatorios
-- Fecha: 2026-12-21
-- Script idempotente para entornos con spring.jpa.hibernate.ddl-auto=validate
-- ============================================================================

-- 1. Cuentas de Google Calendar conectadas por usuario (tokens cifrados AES-GCM)
CREATE TABLE IF NOT EXISTS crm_google_cuentas (
    id UUID PRIMARY KEY,
    usuario_id BIGINT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
    google_email VARCHAR(255),
    access_token_cifrado TEXT,
    refresh_token_cifrado TEXT,
    token_expira_en TIMESTAMP,
    conectado BOOLEAN NOT NULL DEFAULT FALSE,
    conectado_en TIMESTAMP,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_crm_google_cuentas_usuario
    ON crm_google_cuentas (usuario_id);

-- 2. Recordatorios propios del CRM (Radar de clientes / Calendario)
CREATE TABLE IF NOT EXISTS crm_recordatorios (
    id UUID PRIMARY KEY,
    ejecutiva_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    cliente_id UUID NULL REFERENCES clients(id) ON DELETE SET NULL,
    titulo VARCHAR(120) NOT NULL,
    descripcion TEXT,
    fecha DATE NOT NULL,
    hora TIME NOT NULL DEFAULT '09:00:00',
    minutos_antes_aviso INTEGER NOT NULL DEFAULT 60,
    completado BOOLEAN NOT NULL DEFAULT FALSE,
    completado_en TIMESTAMP,
    google_event_id VARCHAR(255),
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_crm_rec_ejecutiva
    ON crm_recordatorios (ejecutiva_id);

CREATE INDEX IF NOT EXISTS idx_crm_rec_cliente
    ON crm_recordatorios (cliente_id);

CREATE INDEX IF NOT EXISTS idx_crm_rec_fecha
    ON crm_recordatorios (fecha);

-- 3. Vinculación de eventos de Google Calendar para evitar duplicados al editar/renovar
ALTER TABLE crm_seguimientos_remuestreo
    ADD COLUMN IF NOT EXISTS google_event_id VARCHAR(255);

ALTER TABLE crm_interacciones
    ADD COLUMN IF NOT EXISTS google_event_id VARCHAR(255);
