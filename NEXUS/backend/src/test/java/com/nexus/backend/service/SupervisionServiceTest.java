package com.nexus.backend.service;

import com.nexus.backend.model.Cotizacion;
import com.nexus.backend.model.Users;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class SupervisionServiceTest {

    private final SupervisionService supervisionService = new SupervisionService(null, null, null, null);

    @Test
    void esDictamenCerrado_cuandoAprobadaSupervisionYAutorizadaPor() {
        Users jefa = Users.builder().id(4L).email("jefa@nexus.com").build();
        Cotizacion c = Cotizacion.builder()
                .folio("COT-0001")
                .estatus("PENDIENTE")
                .estatusSupervision("APROBADA")
                .autorizadaPor(jefa)
                .build();

        assertTrue(supervisionService.esDictamenCerrado(c));
    }

    @Test
    void esDictamenCerrado_cuandoAprobadaSupervisionYEstatusAprobadaORechazada() {
        Cotizacion aprobada = Cotizacion.builder()
                .estatus("aprobada")
                .estatusSupervision("aprobada")
                .build();
        Cotizacion rechazada = Cotizacion.builder()
                .estatus("RECHAZADA")
                .estatusSupervision("APROBADA")
                .build();

        assertTrue(supervisionService.esDictamenCerrado(aprobada));
        assertTrue(supervisionService.esDictamenCerrado(rechazada));
    }

    @Test
    void noEsDictamenCerrado_cuandoAutorizadaAntesDeRevision() {
        Users jefa = Users.builder().id(4L).build();
        Cotizacion c = Cotizacion.builder()
                .estatus("APROBADA")
                .estatusSupervision(null) // cuenta como PENDIENTE_REVISION
                .autorizadaPor(jefa)
                .build();

        assertFalse(supervisionService.esDictamenCerrado(c));

        c.setEstatusSupervision("CON_OBSERVACIONES");
        assertFalse(supervisionService.esDictamenCerrado(c));
    }

    @Test
    void noEsDictamenCerrado_cuandoVencidaSinAutorizadaPor() {
        Cotizacion c = Cotizacion.builder()
                .estatus("VENCIDA")
                .estatusSupervision("APROBADA")
                .autorizadaPor(null)
                .build();

        assertFalse(supervisionService.esDictamenCerrado(c));
    }

    @Test
    void noEsDictamenCerrado_antesDeFirma2() {
        Cotizacion c = Cotizacion.builder()
                .estatus("PENDIENTE")
                .estatusSupervision("APROBADA")
                .autorizadaPor(null)
                .build();

        assertFalse(supervisionService.esDictamenCerrado(c));
    }
}
