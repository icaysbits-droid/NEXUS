-- ============================================================================
-- Migración manual: CRM Fase 1 (Seguimientos de Re-muestreo, Interacciones y Notificaciones)
-- Fecha: 2026-12-11
-- Base de datos Docker local: host 127.0.0.1, puerto 5433, BD nexus_db
-- Idempotente (CREATE TABLE IF NOT EXISTS / CREATE INDEX IF NOT EXISTS)
-- ============================================================================

CREATE TABLE IF NOT EXISTS crm_seguimientos_remuestreo (
    id UUID PRIMARY KEY,
    cliente_id UUID NOT NULL REFERENCES clientes(id),
    ejecutiva_id BIGINT NOT NULL REFERENCES users(id),
    modelo_id UUID NULL REFERENCES modelos_cotizacion(id),
    cotizacion_origen_id UUID NULL REFERENCES cotizaciones(id),
    nombre_servicio VARCHAR(200) NOT NULL,
    matriz VARCHAR(50) NULL,
    norma VARCHAR(100) NULL,
    periodicidad VARCHAR(30) NOT NULL DEFAULT 'ANUAL',
    dias_periodicidad INTEGER NOT NULL DEFAULT 365,
    fecha_ultimo_servicio DATE NOT NULL,
    fecha_vencimiento DATE NOT NULL,
    dias_anticipacion INTEGER NOT NULL DEFAULT 30,
    estatus_crm VARCHAR(30) NOT NULL DEFAULT 'VIGENTE',
    ultimo_hito_notificado INTEGER NULL,
    notas_comerciales TEXT NULL,
    activo BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NULL,
    updated_at TIMESTAMP NULL
);

CREATE INDEX IF NOT EXISTS idx_crm_seg_cliente ON crm_seguimientos_remuestreo (cliente_id);
CREATE INDEX IF NOT EXISTS idx_crm_seg_ejecutiva ON crm_seguimientos_remuestreo (ejecutiva_id);
CREATE INDEX IF NOT EXISTS idx_crm_seg_vencimiento ON crm_seguimientos_remuestreo (fecha_vencimiento);
CREATE INDEX IF NOT EXISTS idx_crm_seg_estatus ON crm_seguimientos_remuestreo (estatus_crm);
CREATE INDEX IF NOT EXISTS idx_crm_seg_activo ON crm_seguimientos_remuestreo (activo);

CREATE TABLE IF NOT EXISTS crm_interacciones (
    id UUID PRIMARY KEY,
    seguimiento_id UUID NOT NULL REFERENCES crm_seguimientos_remuestreo(id) ON DELETE CASCADE,
    ejecutiva_id BIGINT NOT NULL REFERENCES users(id),
    tipo_contacto VARCHAR(30) NOT NULL,
    resultado VARCHAR(60) NOT NULL,
    comentario TEXT NOT NULL,
    proxima_fecha_contacto DATE NULL,
    created_at TIMESTAMP NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_crm_int_seguimiento ON crm_interacciones (seguimiento_id);
CREATE INDEX IF NOT EXISTS idx_crm_int_ejecutiva ON crm_interacciones (ejecutiva_id);
CREATE INDEX IF NOT EXISTS idx_crm_int_created ON crm_interacciones (created_at);

CREATE TABLE IF NOT EXISTS crm_notificaciones (
    id UUID PRIMARY KEY,
    usuario_destino_id BIGINT NOT NULL REFERENCES users(id),
    seguimiento_id UUID NOT NULL REFERENCES crm_seguimientos_remuestreo(id) ON DELETE CASCADE,
    canal_alerta VARCHAR(30) NOT NULL DEFAULT 'IN_APP',
    nivel_alerta VARCHAR(20) NOT NULL,
    titulo VARCHAR(150) NOT NULL,
    mensaje TEXT NOT NULL,
    leida BOOLEAN NOT NULL DEFAULT FALSE,
    fecha_lectura TIMESTAMP NULL,
    fecha_envio TIMESTAMP NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_crm_not_usuario ON crm_notificaciones (usuario_destino_id);
CREATE INDEX IF NOT EXISTS idx_crm_not_seguimiento ON crm_notificaciones (seguimiento_id);
CREATE INDEX IF NOT EXISTS idx_crm_not_leida ON crm_notificaciones (leida);
CREATE INDEX IF NOT EXISTS idx_crm_not_fecha_envio ON crm_notificaciones (fecha_envio);
