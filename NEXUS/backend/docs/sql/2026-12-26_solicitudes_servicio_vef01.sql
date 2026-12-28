-- ============================================================================
-- ICAYS NEXUS — Solicitud de Servicios (Formato Oficial VEF-01)
-- Fecha: 2026-12-26
-- Script idempotente para entornos con spring.jpa.hibernate.ddl-auto=validate
-- ============================================================================

CREATE TABLE IF NOT EXISTS solicitudes_servicio (
    id UUID PRIMARY KEY,
    folio_ss VARCHAR(40) NOT NULL UNIQUE,
    numero_consecutivo BIGINT NULL,
    cotizacion_id UUID NOT NULL REFERENCES cotizaciones(id) ON DELETE RESTRICT,
    cliente_id UUID NOT NULL REFERENCES clientes(id) ON DELETE RESTRICT,
    ejecutiva_id BIGINT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    fecha_emision DATE NOT NULL,
    atencion VARCHAR(180),
    giro VARCHAR(120),
    facturar BOOLEAN NOT NULL DEFAULT TRUE,
    forma_pago VARCHAR(100),
    tiempo_entrega_dias INTEGER NOT NULL DEFAULT 10,
    observaciones_captura TEXT,
    observaciones_facturacion TEXT,
    subtotal NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    descuento NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    impuesto NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    total NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    clave_sgc VARCHAR(30) NOT NULL DEFAULT 'VEF-01',
    revision_sgc VARCHAR(20) NOT NULL DEFAULT '14',
    fecha_sgc VARCHAR(20) NOT NULL DEFAULT '23/07/23',
    actualizacion_sgc VARCHAR(20) NOT NULL DEFAULT '00',
    estatus VARCHAR(30) NOT NULL DEFAULT 'EMITIDA',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_ss_folio
    ON solicitudes_servicio (folio_ss);

CREATE INDEX IF NOT EXISTS idx_ss_cotizacion
    ON solicitudes_servicio (cotizacion_id);

CREATE INDEX IF NOT EXISTS idx_ss_cliente
    ON solicitudes_servicio (cliente_id);

CREATE INDEX IF NOT EXISTS idx_ss_ejecutiva
    ON solicitudes_servicio (ejecutiva_id);

CREATE INDEX IF NOT EXISTS idx_ss_consecutivo
    ON solicitudes_servicio (numero_consecutivo);

CREATE TABLE IF NOT EXISTS solicitud_servicio_partidas (
    id UUID PRIMARY KEY,
    solicitud_id UUID NOT NULL REFERENCES solicitudes_servicio(id) ON DELETE CASCADE,
    orden INTEGER NOT NULL DEFAULT 0,
    cantidad NUMERIC(12, 2) NOT NULL DEFAULT 1.00,
    clave VARCHAR(40),
    descripcion TEXT NOT NULL,
    norma VARCHAR(120),
    precio_unitario NUMERIC(14, 3) NOT NULL DEFAULT 0.000,
    importe NUMERIC(14, 2) NOT NULL DEFAULT 0.00
);

CREATE INDEX IF NOT EXISTS idx_ss_partidas_solicitud
    ON solicitud_servicio_partidas (solicitud_id, orden);
