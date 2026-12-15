# ADR-003: Hora de Vencimiento en los Seguimientos CRM y Evaluación Intradía del Semáforo

- **Estado:** Aceptado e implementado
- **Fecha:** 2026-12-11
- **Ámbito:** Backend ICAYS NEXUS (`NEXUS/backend`, Spring Boot 4.1.3 / Hibernate 7 / PostgreSQL 16)
- **Script SQL:** [`docs/sql/2026-12-11_crm_hora_vencimiento.sql`](../sql/2026-12-11_crm_hora_vencimiento.sql)

---

## 1. Contexto

`SeguimientoRemuestreo` solo guardaba `fechaVencimiento` (`LocalDate`). El semáforo se evaluaba una vez al día (08:00 h) por días naturales, y el día del vencimiento ya se marcaba `VENCIDO` desde las 08:00 h aunque el compromiso con el cliente fuera más tarde. Las alertas tampoco decían a qué hora vencía el servicio.

## 2. Decisiones

| # | Decisión | Por qué |
|---|----------|---------|
| **D1** | Nueva columna `hora_vencimiento TIME NULL DEFAULT '09:00'` (`SeguimientoRemuestreo.horaVencimiento`, `LocalTime`, JSON `"HH:mm"`). Si no se captura, el backend usa 09:00 h (`HORA_VENCIMIENTO_DEFAULT`, también en `@PrePersist`/`@PreUpdate`). Los registros existentes quedan a las 09:00 h. | Hora de inicio de jornada; no cambia el día de vencimiento de los registros previos. |
| **D2** | `SeguimientoRemuestreoRequest.horaVencimiento` es texto `"HH:mm"` (acepta `"HH:mm:ss"`, se descartan los segundos). Al crear, vacío = 09:00 h. Al editar, `null` o vacío conserva la hora actual. Formato inválido = 400 con mensaje claro. | Igual que el resto de campos opcionales del PUT (solo cambia lo que llega). |
| **D3** | Renovar ciclo (`PATCH /{id}/renovar`) conserva la hora del ciclo anterior. | La hora suele ser un acuerdo fijo con el cliente (p. ej. horario de recepción). |
| **D4** | El vencimiento es el momento `fechaVencimiento + horaVencimiento` en hora de México (`America/Mexico_City`). Reglas (`CrmAlertaSchedulerService.evaluar`, función pura): momento alcanzado o pasado = `VENCIDO` (hito 0); vence hoy y aún no llega la hora = `URGENTE` con hito nuevo **1** ("vence hoy"); 1–15 días = `URGENTE` (hito 7/15); hasta `diasAnticipacion` = `PROXIMO_VENCER` (hito 30); resto `VIGENTE`. | El día del vencimiento se distingue "vence hoy a las 14:30 h" de "ya venció". Los umbrales por días no cambian. |
| **D5** | Además de la pasada diaria (08:00 h, todos los activos), hay una pasada intradía cada 5 minutos (segundo 30) que solo revisa los seguimientos con `fechaVencimiento = hoy` (`findByActivoTrueAndFechaVencimientoAndEstatusCrmNotIn`). | Marcar `VENCIDO` y avisar a la hora capturada, no hasta el día siguiente. La consulta está acotada por índice (`idx_crm_seg_activo_vencimiento`). El scheduler de Spring es de un solo hilo por defecto, y el segundo 30 evita coincidir con la pasada de las 08:00:00. |
| **D6** | Las notificaciones y la bitácora muestran fecha y hora: `dd/MM/yyyy a las HH:mm h`; la alerta "vence hoy" incluye el tiempo restante ("faltan 2 h 15 min"). | Mensajes accionables para la ejecutiva. |

## 3. Consecuencias

- Un seguimiento puede recibir hasta cinco alertas por ciclo (30, 15, 7, 1, 0); `ultimoHitoNotificado` sigue evitando duplicados del mismo hito.
- `calcularEstatusSemaforo(fecha, anticipacion)` se conserva (asume 09:00 h); los flujos de crear y editar usan la sobrecarga con hora.
- Editar solo la hora también recalcula el semáforo (igual que al cambiar la fecha).
- Pruebas: `CrmAlertaSchedulerServiceTest`.

## 4. Aplicación del script

```bash
docker exec -i nexus-database psql -U nexus_user -d nexus_db -v ON_ERROR_STOP=1 < docs/sql/2026-12-11_crm_hora_vencimiento.sql
```

Debe correrse **antes** de desplegar el backend: con `ddl-auto=validate` Hibernate no arranca si falta la columna.
