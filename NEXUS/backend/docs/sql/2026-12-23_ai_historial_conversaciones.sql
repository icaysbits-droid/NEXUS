-- ============================================================================
-- ICAYS NEXUS — Asistente IA: historial de conversaciones (memoria multi-turno)
-- Fecha: 2026-12-23
-- Script idempotente para entornos con spring.jpa.hibernate.ddl-auto=validate
-- ============================================================================

-- Mensajes de la conversación de cada usuario con el asistente, por módulo.
-- "Nueva conversación" marca activo = FALSE: oculta el historial anterior sin borrar trazabilidad.
CREATE TABLE IF NOT EXISTS ai_conversaciones_mensajes (
    id UUID PRIMARY KEY,
    usuario_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    modulo VARCHAR(40) NOT NULL DEFAULT 'GUIA_TECNICA',
    rol VARCHAR(20) NOT NULL, -- 'USUARIO' o 'ASISTENTE'
    mensaje TEXT NOT NULL,
    modelo VARCHAR(80),
    activo BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_ai_msg_usuario_modulo_activo
    ON ai_conversaciones_mensajes (usuario_id, modulo, activo, created_at);
