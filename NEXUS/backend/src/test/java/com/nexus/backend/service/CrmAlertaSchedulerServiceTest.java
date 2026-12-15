package com.nexus.backend.service;

import com.nexus.backend.model.Client;
import com.nexus.backend.model.CrmNotificacion;
import com.nexus.backend.model.SeguimientoRemuestreo;
import com.nexus.backend.service.CrmAlertaSchedulerService.EvaluacionVencimiento;
import org.junit.jupiter.api.Test;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * Semáforo CRM con hora de vencimiento: el vencimiento es fecha + hora (hora de México),
 * de modo que el mismo día se distingue "vence hoy a las HH:mm" de "ya venció".
 */
class CrmAlertaSchedulerServiceTest {

    private static final LocalDate HOY = LocalDate.of(2026, 12, 11);
    private static final LocalTime NUEVE = LocalTime.of(9, 0);

    private static EvaluacionVencimiento evaluar(LocalDate fecha, LocalTime hora, LocalDateTime ahora) {
        return CrmAlertaSchedulerService.evaluar(fecha, hora, 30, ahora);
    }

    @Test
    void venceHoyAntesDeLaHoraEsUrgenteConHitoVenceHoy() {
        EvaluacionVencimiento e = evaluar(HOY, LocalTime.of(14, 30), HOY.atTime(8, 0));
        assertEquals("URGENTE", e.estatus());
        assertEquals(CrmAlertaSchedulerService.HITO_VENCE_HOY, e.hito());
        assertEquals("URGENTE", e.nivelAlerta());
        assertEquals(0, e.diasRestantes());
        assertEquals(HOY.atTime(14, 30), e.momento());
    }

    @Test
    void alLlegarLaHoraExactaPasaAVencido() {
        EvaluacionVencimiento e = evaluar(HOY, LocalTime.of(14, 30), HOY.atTime(14, 30));
        assertEquals("VENCIDO", e.estatus());
        assertEquals(CrmAlertaSchedulerService.HITO_VENCIDO, e.hito());
    }

    @Test
    void unMinutoAntesSigueUrgente() {
        EvaluacionVencimiento e = evaluar(HOY, LocalTime.of(14, 30), HOY.atTime(14, 29));
        assertEquals("URGENTE", e.estatus());
    }

    @Test
    void sinHoraUsaNueveDeLaManana() {
        assertEquals("URGENTE", evaluar(HOY, null, HOY.atTime(8, 59)).estatus());
        assertEquals("VENCIDO", evaluar(HOY, null, HOY.atTime(9, 0)).estatus());
        assertEquals(HOY.atTime(NUEVE), evaluar(HOY, null, HOY.atTime(8, 0)).momento());
    }

    @Test
    void fechasPasadasSiguenVencidasConDiasNegativos() {
        EvaluacionVencimiento e = evaluar(HOY.minusDays(3), NUEVE, HOY.atTime(8, 0));
        assertEquals("VENCIDO", e.estatus());
        assertEquals(-3, e.diasRestantes());
    }

    @Test
    void manianaYaNoEsVenceHoySinoUrgenteSiete() {
        // Mañana 06:00 está a menos de 24 h, pero cuenta como 1 día natural (hito 7, no "vence hoy")
        EvaluacionVencimiento e = evaluar(HOY.plusDays(1), LocalTime.of(6, 0), HOY.atTime(23, 0));
        assertEquals("URGENTE", e.estatus());
        assertEquals(CrmAlertaSchedulerService.HITO_URGENTE_7, e.hito());
        assertEquals(1, e.diasRestantes());
    }

    @Test
    void umbralesPorDiasSeConservan() {
        LocalDateTime ahora = HOY.atTime(8, 0);
        assertEquals(CrmAlertaSchedulerService.HITO_URGENTE_7, evaluar(HOY.plusDays(7), NUEVE, ahora).hito());
        assertEquals(CrmAlertaSchedulerService.HITO_URGENTE_15, evaluar(HOY.plusDays(8), NUEVE, ahora).hito());
        assertEquals(CrmAlertaSchedulerService.HITO_URGENTE_15, evaluar(HOY.plusDays(15), NUEVE, ahora).hito());

        EvaluacionVencimiento proximo = evaluar(HOY.plusDays(30), NUEVE, ahora);
        assertEquals("PROXIMO_VENCER", proximo.estatus());
        assertEquals(CrmAlertaSchedulerService.HITO_PROXIMO, proximo.hito());
        assertEquals("PROXIMO", proximo.nivelAlerta());

        EvaluacionVencimiento vigente = evaluar(HOY.plusDays(31), NUEVE, ahora);
        assertEquals("VIGENTE", vigente.estatus());
        assertNull(vigente.hito());
        assertNull(vigente.nivelAlerta());
    }

    @Test
    void diasAnticipacionPersonalizadosAmplianElAvisoPreventivo() {
        EvaluacionVencimiento e = CrmAlertaSchedulerService.evaluar(HOY.plusDays(45), NUEVE, 60, HOY.atTime(8, 0));
        assertEquals("PROXIMO_VENCER", e.estatus());
    }

    @Test
    void mensajesMuestranFechaYHora() {
        SeguimientoRemuestreo seg = SeguimientoRemuestreo.builder()
                .cliente(Client.builder().razonSocial("Aguas del Norte").build())
                .nombreServicio("Análisis de agua residual")
                .build();

        LocalDateTime ahora = HOY.atTime(12, 15);
        EvaluacionVencimiento venceHoy = evaluar(HOY, LocalTime.of(14, 30), ahora);
        CrmNotificacion hoy = CrmAlertaSchedulerService.construirNotificacion(seg, venceHoy, ahora);
        assertTrue(hoy.getTitulo().startsWith("VENCE HOY: Aguas del Norte"), hoy.getTitulo());
        assertTrue(hoy.getMensaje().contains("11/12/2026 a las 14:30 h"), hoy.getMensaje());
        assertTrue(hoy.getMensaje().contains("faltan 2 h 15 min"), hoy.getMensaje());

        EvaluacionVencimiento vencido = evaluar(HOY, LocalTime.of(10, 0), ahora);
        CrmNotificacion venc = CrmAlertaSchedulerService.construirNotificacion(seg, vencido, ahora);
        assertTrue(venc.getMensaje().contains("venció hoy 11/12/2026 a las 10:00 h"), venc.getMensaje());

        EvaluacionVencimiento proximo = evaluar(HOY.plusDays(20), NUEVE, ahora);
        CrmNotificacion prox = CrmAlertaSchedulerService.construirNotificacion(seg, proximo, ahora);
        assertTrue(prox.getMensaje().contains("vencerá el 31/12/2026 a las 09:00 h (en 20 días)"), prox.getMensaje());
    }

    @Test
    void tiempoRestanteLegible() {
        LocalDateTime base = HOY.atTime(10, 0);
        assertEquals("45 min", CrmAlertaSchedulerService.describirTiempoRestante(base, base.plusMinutes(45)));
        assertEquals("3 h", CrmAlertaSchedulerService.describirTiempoRestante(base, base.plusHours(3)));
        assertEquals("1 h 5 min", CrmAlertaSchedulerService.describirTiempoRestante(base, base.plusMinutes(65)));
        assertEquals("menos de 1 min", CrmAlertaSchedulerService.describirTiempoRestante(base, base.plusSeconds(30)));
    }

    @Test
    void parseoDeHoraDelRequest() {
        assertNull(CrmService.parsearHoraVencimiento(null));
        assertNull(CrmService.parsearHoraVencimiento("  "));
        assertEquals(LocalTime.of(9, 0), CrmService.parsearHoraVencimiento("09:00"));
        assertEquals(LocalTime.of(17, 45), CrmService.parsearHoraVencimiento("17:45:59"));
        assertThrows(IllegalArgumentException.class, () -> CrmService.parsearHoraVencimiento("25:00"));
        assertThrows(IllegalArgumentException.class, () -> CrmService.parsearHoraVencimiento("9am"));
    }
}
