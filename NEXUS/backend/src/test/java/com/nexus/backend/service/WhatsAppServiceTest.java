package com.nexus.backend.service;

import com.nexus.backend.dto.WhatsAppCanalRequest;
import com.nexus.backend.model.WhatsAppCanal;
import com.nexus.backend.repository.WhatsAppCanalRepository;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockMultipartFile;

import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertArrayEquals;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class WhatsAppServiceTest {

    private static final byte[] PDF_MINIMO = "%PDF-1.7\n%%EOF".getBytes(StandardCharsets.US_ASCII);

    private static MockMultipartFile archivo(String contentType, byte[] contenido) {
        return new MockMultipartFile("pdf", "cotizacion.pdf", contentType, contenido);
    }

    @Test
    void validarPdf_aceptaPdfValidoYDevuelveSusBytes() {
        byte[] bytes = WhatsAppService.validarPdfCotizacion(archivo("application/pdf", PDF_MINIMO));
        assertArrayEquals(PDF_MINIMO, bytes);
    }

    @Test
    void validarPdf_aceptaContentTypeConParametros() {
        byte[] bytes = WhatsAppService.validarPdfCotizacion(archivo("application/pdf; charset=binary", PDF_MINIMO));
        assertArrayEquals(PDF_MINIMO, bytes);
    }

    @Test
    void validarPdf_rechazaSiFaltaOEstaVacio() {
        IllegalArgumentException sinArchivo = assertThrows(IllegalArgumentException.class,
                () -> WhatsAppService.validarPdfCotizacion(null));
        assertEquals("Es obligatorio adjuntar el PDF de la cotización para enviarlo por WhatsApp.", sinArchivo.getMessage());

        assertThrows(IllegalArgumentException.class,
                () -> WhatsAppService.validarPdfCotizacion(archivo("application/pdf", new byte[0])));
    }

    @Test
    void validarPdf_rechazaMasDe10Mb() {
        byte[] grande = Arrays.copyOf(PDF_MINIMO, (int) WhatsAppService.MAX_PDF_WHATSAPP_BYTES + 1);
        IllegalArgumentException e = assertThrows(IllegalArgumentException.class,
                () -> WhatsAppService.validarPdfCotizacion(archivo("application/pdf", grande)));
        assertEquals("El PDF de la cotización excede el tamaño máximo permitido (10 MB).", e.getMessage());
    }

    @Test
    void validarPdf_rechazaContentTypeDistintoDePdf() {
        assertThrows(IllegalArgumentException.class,
                () -> WhatsAppService.validarPdfCotizacion(archivo("image/png", PDF_MINIMO)));
        assertThrows(IllegalArgumentException.class,
                () -> WhatsAppService.validarPdfCotizacion(archivo(null, PDF_MINIMO)));
        assertThrows(IllegalArgumentException.class,
                () -> WhatsAppService.validarPdfCotizacion(archivo("no es un mime", PDF_MINIMO)));
    }

    @Test
    void validarPdf_rechazaArchivoSinFirmaPdfAunqueDigaApplicationPdf() {
        byte[] html = "<html><body>no soy pdf</body></html>".getBytes(StandardCharsets.UTF_8);
        IllegalArgumentException e = assertThrows(IllegalArgumentException.class,
                () -> WhatsAppService.validarPdfCotizacion(archivo("application/pdf", html)));
        assertEquals("El archivo adjunto no corresponde a un documento PDF válido.", e.getMessage());

        assertThrows(IllegalArgumentException.class,
                () -> WhatsAppService.validarPdfCotizacion(archivo("application/pdf", "%PD".getBytes(StandardCharsets.US_ASCII))));
    }

    @Test
    void nombreArchivoPdf_usaElFolioYLimpiaCaracteresInseguros() {
        assertEquals("Cotizacion_COT-0001_ICAYS.pdf", WhatsAppService.nombreArchivoPdf("COT-0001"));
        assertEquals("Cotizacion_COT-S_F_ICAYS.pdf", WhatsAppService.nombreArchivoPdf("COT-S/F"));
        assertEquals("Cotizacion____x_ICAYS.pdf", WhatsAppService.nombreArchivoPdf("../x"));
        assertEquals("Cotizacion_SF_ICAYS.pdf", WhatsAppService.nombreArchivoPdf(null));
    }

    // ---------------------------------------------------------------------
    // Edición técnica de canales (TI)
    // ---------------------------------------------------------------------

    private static WhatsAppCanal canal(UUID id, String alias, String numero, String phoneId, boolean esDefault, String estatus) {
        return WhatsAppCanal.builder()
                .id(id).aliasLinea(alias).numeroTelefono(numero).phoneNumberId(phoneId)
                .esLineaDefault(esDefault).estatusMeta(estatus).activa(true).build();
    }

    private static WhatsAppCanalRequest edicion(String alias, String numero, String phoneId, String waba, Boolean esDefault) {
        return WhatsAppCanalRequest.builder()
                .aliasLinea(alias).numeroTelefono(numero).phoneNumberId(phoneId).wabaId(waba).esLineaDefault(esDefault).build();
    }

    @Test
    void actualizarCanal_marcarDefaultDesmarcaLaAnteriorYRestableceConexion() {
        WhatsAppCanalRepository repo = mock(WhatsAppCanalRepository.class);
        WhatsAppService service = new WhatsAppService(repo, null, null, null);
        UUID idNueva = UUID.randomUUID();
        UUID idAnterior = UUID.randomUUID();
        WhatsAppCanal nueva = canal(idNueva, "Provisional", "524420000001", "phone-524420000001", false, "ERROR");
        WhatsAppCanal anterior = canal(idAnterior, "Vieja default", "524420000002", "111111", true, "CONECTADA");

        when(repo.findById(idNueva)).thenReturn(Optional.of(nueva));
        when(repo.findAllByEsLineaDefaultTrue()).thenReturn(List.of(anterior));
        when(repo.save(any(WhatsAppCanal.class))).thenAnswer(inv -> inv.getArgument(0));

        WhatsAppService.ResultadoEdicionCanal r = service.actualizarCanal(idNueva,
                edicion(" ICAYS Cotizaciones Oficial ", "4420000001", "1500177026510477", "109827364512398", true));

        assertTrue(r.canal().isEsLineaDefault());
        assertFalse(anterior.isEsLineaDefault());
        assertEquals("ICAYS Cotizaciones Oficial", r.canal().getAliasLinea());
        assertEquals("1500177026510477", r.canal().getPhoneNumberId());
        assertEquals("CONECTADA", r.canal().getEstatusMeta());
        assertTrue(r.conexionRestablecida());
        verify(repo).save(anterior);
    }

    @Test
    void actualizarCanal_rechazaIdsDeMetaNoNumericosYDuplicados() {
        WhatsAppCanalRepository repo = mock(WhatsAppCanalRepository.class);
        WhatsAppService service = new WhatsAppService(repo, null, null, null);
        UUID id = UUID.randomUUID();
        when(repo.findById(id)).thenReturn(Optional.of(canal(id, "Línea", "524420000001", "222222", false, "CONECTADA")));

        IllegalArgumentException noNumerico = assertThrows(IllegalArgumentException.class,
                () -> service.actualizarCanal(id, edicion("Línea", "4420000001", "abc-123", null, null)));
        assertEquals("El Phone Number ID de Meta debe contener solo dígitos.", noNumerico.getMessage());

        when(repo.existsByPhoneNumberIdAndIdNot("333333", id)).thenReturn(true);
        assertThrows(IllegalArgumentException.class,
                () -> service.actualizarCanal(id, edicion("Línea", "4420000001", "333333", null, null)));

        when(repo.existsByNumeroTelefonoAndIdNot("524429999999", id)).thenReturn(true);
        assertThrows(IllegalArgumentException.class,
                () -> service.actualizarCanal(id, edicion("Línea", "4429999999", null, null, null)));

        verify(repo, never()).save(any(WhatsAppCanal.class));
    }

    @Test
    void actualizarCanal_sinPhoneIdConservaElActual() {
        WhatsAppCanalRepository repo = mock(WhatsAppCanalRepository.class);
        WhatsAppService service = new WhatsAppService(repo, null, null, null);
        UUID id = UUID.randomUUID();
        when(repo.findById(id)).thenReturn(Optional.of(canal(id, "Línea", "524420000001", "222222", true, "CONECTADA")));
        when(repo.save(any(WhatsAppCanal.class))).thenAnswer(inv -> inv.getArgument(0));

        WhatsAppService.ResultadoEdicionCanal r = service.actualizarCanal(id, edicion("Línea", "524420000001", "  ", "", null));

        assertEquals("222222", r.canal().getPhoneNumberId());
        assertTrue(r.canal().isEsLineaDefault());
        assertTrue(r.cambios().isEmpty());
        assertFalse(r.conexionRestablecida());
    }

    @Test
    @SuppressWarnings("unchecked")
    void componentesPlantilla_headerDocumentoAntesDelBody() {
        List<Map<String, Object>> componentes = WhatsAppService.construirComponentesPlantilla(
                "media-123",
                "Cotizacion_COT-0001_ICAYS.pdf",
                List.of("Cliente SA", "COT-0001", "$1,000.00 MXN", "Ana López"));

        assertEquals(2, componentes.size());

        Map<String, Object> header = componentes.get(0);
        assertEquals("header", header.get("type"));
        Map<String, Object> paramHeader = ((List<Map<String, Object>>) header.get("parameters")).get(0);
        assertEquals("document", paramHeader.get("type"));
        assertEquals(Map.of("id", "media-123", "filename", "Cotizacion_COT-0001_ICAYS.pdf"), paramHeader.get("document"));

        Map<String, Object> body = componentes.get(1);
        assertEquals("body", body.get("type"));
        List<Map<String, Object>> paramsBody = (List<Map<String, Object>>) body.get("parameters");
        assertEquals(4, paramsBody.size());
        assertEquals(Map.of("type", "text", "text", "COT-0001"), paramsBody.get(1));
    }
}
