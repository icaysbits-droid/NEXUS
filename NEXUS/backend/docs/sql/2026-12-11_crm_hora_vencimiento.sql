-- ============================================================================
-- Migración manual: CRM, hora de vencimiento de los seguimientos de re-muestreo
-- Fecha: 2026-12-11
-- Decisión: docs/decisiones/ADR-003-crm-hora-vencimiento.md
-- Idempotente: se puede ejecutar varias veces sin efecto adicional.
--
-- El vencimiento pasa a ser un momento exacto (fecha_vencimiento + hora_vencimiento,
-- hora de México). Los registros existentes quedan a las 09:00 h, el mismo valor
-- que usa el backend cuando no se captura una hora.
-- ============================================================================

ALTER TABLE crm_seguimientos_remuestreo
    ADD COLUMN IF NOT EXISTS hora_vencimiento TIME NULL DEFAULT '09:00';

UPDATE crm_seguimientos_remuestreo
   SET hora_vencimiento = '09:00'
 WHERE hora_vencimiento IS NULL;

-- Pasada intradía del scheduler (activo + fecha de hoy); ya existe idx_crm_seg_vencimiento,
-- este índice compuesto solo acota mejor la consulta cada 5 minutos.
CREATE INDEX IF NOT EXISTS idx_crm_seg_activo_vencimiento
    ON crm_seguimientos_remuestreo (activo, fecha_vencimiento);
