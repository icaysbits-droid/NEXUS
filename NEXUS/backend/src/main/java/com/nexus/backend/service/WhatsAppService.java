package com.nexus.backend.service;

import com.nexus.backend.dto.ReasignarCanalRequest;
import com.nexus.backend.dto.WhatsAppCanalRequest;
import com.nexus.backend.dto.WhatsAppSendRequest;
import com.nexus.backend.model.Area;
import com.nexus.backend.model.Cotizacion;
import com.nexus.backend.model.Users;
import com.nexus.backend.model.WhatsAppCanal;
import com.nexus.backend.repository.AreaRepository;
import com.nexus.backend.repository.CotizacionRepository;
import com.nexus.backend.repository.UserRepository;
import com.nexus.backend.repository.WhatsAppCanalRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.*;

/**
 * Servicio integral para WhatsApp Cloud API (Meta Graph API) y gestión de Canales Corporativos.
 * Administra líneas telefónicas corporativas y despacho automático de cotizaciones.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class WhatsAppService {

    @Value("${whatsapp.meta.api-version:${whatsapp.api.version:v21.0}}")
    private String apiVersion;

    @Value("${whatsapp.meta.token:${whatsapp.token:${WHATSAPP_META_TOKEN:${WHATSAPP_TOKEN:${TK_META:}}}}}")
    private String apiToken;

    @Value("${whatsapp.meta.default-template:${WHATSAPP_DEFAULT_TEMPLATE:notificacion_cotizacion}}")
    private String defaultTemplate;

    @Value("${whatsapp.phone-number-id:${WHATSAPP_PHONE_NUMBER_ID:${META_PHONE_NUMBER_ID:}}}")
    private String defaultPhoneNumberId;

    private final WhatsAppCanalRepository canalRepo;
    private final CotizacionRepository cotizacionRepo;
    private final UserRepository usersRepo;
    private final AreaRepository areaRepo;

    private final RestClient restClient = RestClient.create();

    // =========================================================================
    // 1. DESPACHO DE COTIZACIÓN POR WHATSAPP
    // =========================================================================

    /** Límite del PDF adjunto (holgado bajo el tope de 100 MB de Meta para documentos). */
    static final long MAX_PDF_WHATSAPP_BYTES = 10L * 1024 * 1024;

    /** Firma binaria de un PDF: "%PDF-". */
    private static final byte[] FIRMA_PDF = {0x25, 0x50, 0x44, 0x46, 0x2D};

    /**
     * Despacha una cotización vía WhatsApp Cloud API usando la línea corporativa asignada
     * a la ejecutiva titular o la línea default/institucional de respaldo.
     * La plantilla lleva el PDF de la cotización en el header (tipo documento).
     * Teléfono, folio, monto y ejecutiva salen siempre de PostgreSQL, nunca del request.
     */
    @Transactional
    public Map<String, Object> enviarCotizacionPorWhatsApp(UUID cotizacionId, MultipartFile pdf) {
        byte[] pdfBytes = validarPdfCotizacion(pdf);

        Cotizacion cotizacion = cotizacionRepo.findById(cotizacionId)
                .orElseThrow(() -> new IllegalArgumentException("No se encontró la cotización con ID: " + cotizacionId));

        if (cotizacion.getCliente() == null) {
            throw new IllegalStateException("La cotización no tiene un cliente asociado.");
        }

        String rawPhone = cotizacion.getCliente().getTelefono();
        if (rawPhone == null || rawPhone.isBlank()) {
            throw new IllegalArgumentException("El cliente " + cotizacion.getCliente().getRazonSocial() + " no tiene número de teléfono registrado.");
        }

        String telefonoCliente = normalizarTelefono(rawPhone);

        // 1. Resolución de Línea Emisora
        Users ejecutiva = cotizacion.getEjecutiva();
        WhatsAppCanal canal = null;
        if (ejecutiva != null) {
            canal = canalRepo.findByUsuarioAsignadoAndActivaTrue(ejecutiva).orElse(null);
        }
        if (canal == null) {
            canal = canalRepo.findByEsLineaDefaultTrueAndActivaTrue()
                    .orElseThrow(() -> new IllegalStateException("No hay líneas de WhatsApp activas para la ejecutiva ni línea default configurada en el sistema."));
        }

        String targetPhoneNumberId = canal.getPhoneNumberId() != null && !canal.getPhoneNumberId().isBlank()
                ? canal.getPhoneNumberId()
                : defaultPhoneNumberId;

        if (targetPhoneNumberId == null || targetPhoneNumberId.isBlank()) {
            throw new IllegalStateException("El canal seleccionado no tiene un 'phoneNumberId' válido configurado.");
        }

        if (apiToken == null || apiToken.isBlank()) {
            throw new IllegalStateException("Falta configurar el Token de Meta (WHATSAPP_META_TOKEN / WHATSAPP_TOKEN).");
        }

        // 2. Construcción de Parámetros del Template
        String clienteRazonSocial = cotizacion.getCliente().getRazonSocial() != null
                ? cotizacion.getCliente().getRazonSocial() : "Estimado Cliente";
        String folioCotizacion = cotizacion.getFolio() != null ? cotizacion.getFolio() : "COT-S/F";
        java.math.BigDecimal monto = cotizacion.getMontoTotal() != null ? cotizacion.getMontoTotal() : java.math.BigDecimal.ZERO;
        String montoTotalStr = String.format(Locale.US, "$%,.2f MXN", monto.doubleValue());

        String ejecutivaNombre = "Ejecutiva Comercial";
        if (cotizacion.getEjecutiva() != null) {
            String nom = cotizacion.getEjecutiva().getNombre() != null ? cotizacion.getEjecutiva().getNombre() : "";
            String ape = cotizacion.getEjecutiva().getApellido() != null ? cotizacion.getEjecutiva().getApellido() : "";
            String full = (nom + " " + ape).trim();
            if (!full.isBlank()) {
                ejecutivaNombre = full;
            }
        }

        String templateName = defaultTemplate != null && !defaultTemplate.isBlank()
                ? defaultTemplate : "notificacion_cotizacion";

        String nombreArchivoPdf = nombreArchivoPdf(folioCotizacion);

        String url = String.format("https://graph.facebook.com/%s/%s/messages", apiVersion, targetPhoneNumberId);

        log.info("Despachando cotización {} vía WhatsApp a {} desde línea '{}' (PhoneID: {}, PDF: {} bytes)",
                folioCotizacion, telefonoCliente, canal.getAliasLinea(), targetPhoneNumberId, pdfBytes.length);

        try {
            // 3. Subida privada del PDF a la Media API de Meta y armado de la plantilla
            String mediaId = subirPdfAMeta(pdfBytes, nombreArchivoPdf, targetPhoneNumberId);

            Map<String, Object> templateObj = Map.of(
                    "name", templateName,
                    "language", Map.of("code", "es_MX"),
                    "components", construirComponentesPlantilla(
                            mediaId,
                            nombreArchivoPdf,
                            List.of(clienteRazonSocial, folioCotizacion, montoTotalStr, ejecutivaNombre))
            );

            Map<String, Object> payload = new LinkedHashMap<>();
            payload.put("messaging_product", "whatsapp");
            payload.put("to", telefonoCliente);
            payload.put("type", "template");
            payload.put("template", templateObj);

            @SuppressWarnings("unchecked")
            Map<String, Object> metaResponse = restClient.post()
                    .uri(url)
                    .header(HttpHeaders.AUTHORIZATION, "Bearer " + apiToken)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(payload)
                    .retrieve()
                    .body(Map.class);

            String wamid = extraerWamid(metaResponse);

            // 4. Persistencia del Éxito en Cotización
            cotizacion.setCanalWhatsApp(canal);
            cotizacion.setWhatsappEnviado(true);
            cotizacion.setWhatsappMensajeId(wamid);
            cotizacion.setWhatsappFechaEnvio(LocalDateTime.now());
            cotizacionRepo.save(cotizacion);

            log.info("Cotización {} enviada exitosamente por WhatsApp. WAMID: {}", folioCotizacion, wamid);

            return Map.of(
                    "success", true,
                    "mensaje", "Cotización enviada exitosamente a +" + telefonoCliente,
                    "linea", canal.getAliasLinea(),
                    "wamid", wamid != null ? wamid : "DESPACHADO",
                    "metaResponse", metaResponse != null ? metaResponse : Map.of()
            );

        } catch (RestClientResponseException e) {
            log.error("Error devuelto por Meta Graph API al despachar cotización (HTTP {}): {}",
                    e.getStatusCode(), e.getResponseBodyAsString());
            canal.setEstatusMeta("ERROR");
            canalRepo.save(canal);
            throw new RuntimeException("Error devuelto por Meta Cloud API: " + e.getResponseBodyAsString(), e);
        } catch (Exception e) {
            log.error("Fallo inesperado al conectar con Meta Cloud API: {}", e.getMessage(), e);
            throw new RuntimeException("Fallo en la comunicación con WhatsApp: " + e.getMessage(), e);
        }
    }

    // =========================================================================
    // 2. GESTIÓN DE CANALES (LÍNEAS CORPORATIVAS)
    // =========================================================================

    public List<WhatsAppCanal> listarCanalesActivos() {
        return canalRepo.findAllByActivaTrueOrderByCreatedAtDesc();
    }

    public List<WhatsAppCanal> listarTodosLosCanales() {
        return canalRepo.findAllByOrderByCreatedAtDesc();
    }

    @Transactional
    public WhatsAppCanal crearCanal(WhatsAppCanalRequest request) {
        String telLimpio = normalizarTelefono(request.getNumeroTelefono());

        if (canalRepo.existsByNumeroTelefono(telLimpio)) {
            throw new IllegalArgumentException("Ya existe un canal con el número telefónico: " + telLimpio);
        }

        String targetPhoneId = (request.getPhoneNumberId() != null && !request.getPhoneNumberId().isBlank())
                ? request.getPhoneNumberId().trim()
                : (defaultPhoneNumberId != null && !defaultPhoneNumberId.isBlank()
                    ? defaultPhoneNumberId
                    : "phone-" + telLimpio);

        // Si ya existe un canal con ese targetPhoneId y no es la línea por defecto, se evita duplicado
        if (request.getPhoneNumberId() != null && !request.getPhoneNumberId().isBlank() && canalRepo.existsByPhoneNumberId(targetPhoneId)) {
            throw new IllegalArgumentException("Ya existe un canal con el Phone Number ID: " + targetPhoneId);
        }

        Users usuarioAsignado = null;
        if (request.getUsuarioAsignadoId() != null) {
            usuarioAsignado = usersRepo.findById(request.getUsuarioAsignadoId())
                    .orElseThrow(() -> new IllegalArgumentException("Usuario no encontrado con ID: " + request.getUsuarioAsignadoId()));
        }

        Area area = null;
        if (request.getAreaId() != null) {
            area = areaRepo.findById(request.getAreaId())
                    .orElseThrow(() -> new IllegalArgumentException("Área no encontrada con ID: " + request.getAreaId()));
        }

        boolean esDefault = Boolean.TRUE.equals(request.getEsLineaDefault());
        if (esDefault) {
            // Desmarcar cualquier otra línea default existente para garantizar unicidad
            canalRepo.findByEsLineaDefaultTrueAndActivaTrue().ifPresent(c -> {
                c.setEsLineaDefault(false);
                canalRepo.save(c);
            });
        }

        WhatsAppCanal nuevo = WhatsAppCanal.builder()
                .aliasLinea(request.getAliasLinea().trim())
                .numeroTelefono(telLimpio)
                .phoneNumberId(targetPhoneId)
                .wabaId(request.getWabaId() != null && !request.getWabaId().isBlank() ? request.getWabaId().trim() : null)
                .usuarioAsignado(usuarioAsignado)
                .area(area)
                .estatusMeta("CONECTADA")
                .esLineaDefault(esDefault)
                .activa(true)
                .build();

        return canalRepo.save(nuevo);
    }

    /** Resultado de la edición técnica de un canal, para la bitácora del controlador. */
    public record ResultadoEdicionCanal(WhatsAppCanal canal, List<String> cambios, boolean conexionRestablecida) {}

    /**
     * Edición técnica de una línea por TI (ADMIN / SUPER_ADMIN) sin recrearla:
     * alias, número, Phone Number ID y WABA ID de Meta, y marca de Línea Institucional por Defecto.
     * La titular asignada no se toca aquí (eso es PUT /canales/{id}/reasignar).
     */
    @Transactional
    public ResultadoEdicionCanal actualizarCanal(UUID canalId, WhatsAppCanalRequest request) {
        WhatsAppCanal canal = canalRepo.findById(canalId)
                .orElseThrow(() -> new IllegalArgumentException("Canal no encontrado con ID: " + canalId));

        List<String> cambios = new ArrayList<>();

        String alias = request.getAliasLinea().trim();
        if (!alias.equals(canal.getAliasLinea())) {
            cambios.add(String.format("alias '%s' → '%s'", canal.getAliasLinea(), alias));
            canal.setAliasLinea(alias);
        }

        String telefono = normalizarTelefono(request.getNumeroTelefono());
        if (telefono.length() < 10 || telefono.length() > 15) {
            throw new IllegalArgumentException("El número oficial debe tener entre 10 y 15 dígitos (con lada de país).");
        }
        if (!telefono.equals(canal.getNumeroTelefono())) {
            if (canalRepo.existsByNumeroTelefonoAndIdNot(telefono, canalId)) {
                throw new IllegalArgumentException("Ya existe otro canal con el número telefónico: " + telefono);
            }
            cambios.add(String.format("número %s → %s", canal.getNumeroTelefono(), telefono));
            canal.setNumeroTelefono(telefono);
        }

        boolean conexionRestablecida = false;
        String phoneNumberId = limpiarIdMeta(request.getPhoneNumberId(), "Phone Number ID");
        if (phoneNumberId != null) {
            if (!phoneNumberId.equals(canal.getPhoneNumberId())) {
                if (canalRepo.existsByPhoneNumberIdAndIdNot(phoneNumberId, canalId)) {
                    throw new IllegalArgumentException("Ya existe otro canal con el Phone Number ID: " + phoneNumberId);
                }
                cambios.add(String.format("Phone Number ID %s → %s", canal.getPhoneNumberId(), phoneNumberId));
                canal.setPhoneNumberId(phoneNumberId);
            }
            // Un Phone Number ID válido capturado por TI deja la línea lista para despachar.
            if (!"CONECTADA".equalsIgnoreCase(canal.getEstatusMeta())) {
                cambios.add(String.format("estatus Meta %s → CONECTADA", canal.getEstatusMeta()));
                canal.setEstatusMeta("CONECTADA");
                conexionRestablecida = true;
            }
        }

        String wabaId = limpiarIdMeta(request.getWabaId(), "WABA ID");
        if (!Objects.equals(wabaId, canal.getWabaId())) {
            cambios.add(String.format("WABA ID %s → %s", canal.getWabaId(), wabaId));
            canal.setWabaId(wabaId);
        }

        if (request.getEsLineaDefault() != null && request.getEsLineaDefault() != canal.isEsLineaDefault()) {
            boolean esDefault = request.getEsLineaDefault();
            if (esDefault) {
                // Unicidad: solo una Línea Institucional por Defecto
                for (WhatsAppCanal otra : canalRepo.findAllByEsLineaDefaultTrue()) {
                    if (!otra.getId().equals(canalId)) {
                        otra.setEsLineaDefault(false);
                        canalRepo.save(otra);
                        cambios.add(String.format("'%s' deja de ser línea default", otra.getAliasLinea()));
                    }
                }
            }
            canal.setEsLineaDefault(esDefault);
            cambios.add(esDefault ? "marcada como Línea Institucional por Defecto" : "deja de ser Línea Institucional por Defecto");
        }

        return new ResultadoEdicionCanal(canalRepo.save(canal), cambios, conexionRestablecida);
    }

    /** IDs de Meta: vacío → null; si viene, solo dígitos (así los entrega Meta Business). */
    private static String limpiarIdMeta(String valor, String nombreCampo) {
        if (valor == null || valor.isBlank()) {
            return null;
        }
        String limpio = valor.trim();
        if (!limpio.matches("\\d{5,50}")) {
            throw new IllegalArgumentException("El " + nombreCampo + " de Meta debe contener solo dígitos.");
        }
        return limpio;
    }

    @Transactional
    public WhatsAppCanal reasignarCanal(UUID canalId, ReasignarCanalRequest request) {
        WhatsAppCanal canal = canalRepo.findById(canalId)
                .orElseThrow(() -> new IllegalArgumentException("Canal no encontrado con ID: " + canalId));

        if (request.getNuevoUsuarioId() == null) {
            canal.setUsuarioAsignado(null);
        } else {
            Users nuevoTitular = usersRepo.findById(request.getNuevoUsuarioId())
                    .orElseThrow(() -> new IllegalArgumentException("Usuario no encontrado con ID: " + request.getNuevoUsuarioId()));
            canal.setUsuarioAsignado(nuevoTitular);
        }

        return canalRepo.save(canal);
    }

    @Transactional
    public WhatsAppCanal toggleActiva(UUID canalId) {
        WhatsAppCanal canal = canalRepo.findById(canalId)
                .orElseThrow(() -> new IllegalArgumentException("Canal no encontrado con ID: " + canalId));
        canal.setActiva(!canal.isActiva());
        return canalRepo.save(canal);
    }

    // =========================================================================
    // 3. ENVÍO GENÉRICO DE MENSAJES (Soporta DTO original)
    // =========================================================================

    @SuppressWarnings("unchecked")
    public Map<String, Object> enviarMensaje(WhatsAppSendRequest request) {
        if (defaultPhoneNumberId == null || defaultPhoneNumberId.isBlank()) {
            throw new IllegalStateException("Falta configurar 'whatsapp.phone-number-id' en las propiedades.");
        }
        if (apiToken == null || apiToken.isBlank()) {
            throw new IllegalStateException("Falta configurar 'whatsapp.meta.token' en las propiedades.");
        }

        String telefonoFormateado = normalizarTelefono(request.getTelefonoDestino());
        Map<String, Object> payload = construirPayloadGenerico(request, telefonoFormateado);

        String url = String.format("https://graph.facebook.com/%s/%s/messages", apiVersion, defaultPhoneNumberId);

        try {
            Map<String, Object> response = restClient.post()
                    .uri(url)
                    .header(HttpHeaders.AUTHORIZATION, "Bearer " + apiToken)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(payload)
                    .retrieve()
                    .body(Map.class);

            return response != null ? response : Map.of("status", "success");
        } catch (RestClientResponseException e) {
            log.error("Error devuelto por Meta Graph API: {}", e.getResponseBodyAsString());
            throw new RuntimeException("Error devuelto por Meta Cloud API: " + e.getResponseBodyAsString(), e);
        }
    }

    // =========================================================================
    // 4. PDF DE LA COTIZACIÓN (MEDIA API DE META)
    // =========================================================================

    /**
     * Valida el PDF recibido (obligatorio, tamaño, Content-Type y firma binaria %PDF-)
     * y devuelve sus bytes para no leer el archivo dos veces.
     */
    static byte[] validarPdfCotizacion(MultipartFile pdf) {
        if (pdf == null || pdf.isEmpty()) {
            throw new IllegalArgumentException("Es obligatorio adjuntar el PDF de la cotización para enviarlo por WhatsApp.");
        }
        if (pdf.getSize() > MAX_PDF_WHATSAPP_BYTES) {
            throw new IllegalArgumentException("El PDF de la cotización excede el tamaño máximo permitido (10 MB).");
        }
        if (!esContentTypePdf(pdf.getContentType())) {
            throw new IllegalArgumentException("El archivo adjunto debe ser un PDF (application/pdf).");
        }

        byte[] bytes;
        try {
            bytes = pdf.getBytes();
        } catch (IOException e) {
            throw new IllegalArgumentException("No se pudo leer el PDF adjunto.");
        }

        if (bytes.length > MAX_PDF_WHATSAPP_BYTES) {
            throw new IllegalArgumentException("El PDF de la cotización excede el tamaño máximo permitido (10 MB).");
        }
        if (bytes.length < FIRMA_PDF.length
                || !Arrays.equals(Arrays.copyOf(bytes, FIRMA_PDF.length), FIRMA_PDF)) {
            throw new IllegalArgumentException("El archivo adjunto no corresponde a un documento PDF válido.");
        }
        return bytes;
    }

    /** Compara solo tipo/subtipo; los parámetros (";charset=...") se ignoran. */
    private static boolean esContentTypePdf(String contentType) {
        if (contentType == null || contentType.isBlank()) {
            return false;
        }
        String tipoBase = contentType.split(";", 2)[0].trim();
        return MediaType.APPLICATION_PDF_VALUE.equalsIgnoreCase(tipoBase);
    }

    /** Nombre del archivo que verá el cliente; el folio se limpia para que sea un nombre seguro. */
    static String nombreArchivoPdf(String folio) {
        String folioSeguro = (folio == null || folio.isBlank())
                ? "SF"
                : folio.trim().replaceAll("[^A-Za-z0-9_-]", "_");
        return "Cotizacion_" + folioSeguro + "_ICAYS.pdf";
    }

    /**
     * Sube el PDF a la Media API de Meta (POST /{phoneNumberId}/media) y devuelve el media id.
     * El archivo no queda público: solo se referencia por id en el mensaje de plantilla.
     */
    @SuppressWarnings("unchecked")
    private String subirPdfAMeta(byte[] pdfBytes, String nombreArchivo, String phoneNumberId) {
        ByteArrayResource recurso = new ByteArrayResource(pdfBytes) {
            @Override
            public String getFilename() {
                return nombreArchivo;
            }
        };

        HttpHeaders encabezadosArchivo = new HttpHeaders();
        encabezadosArchivo.setContentType(MediaType.APPLICATION_PDF);

        MultiValueMap<String, Object> formulario = new LinkedMultiValueMap<>();
        formulario.add("messaging_product", "whatsapp");
        formulario.add("type", MediaType.APPLICATION_PDF_VALUE);
        formulario.add("file", new HttpEntity<>(recurso, encabezadosArchivo));

        String url = String.format("https://graph.facebook.com/%s/%s/media", apiVersion, phoneNumberId);

        Map<String, Object> respuesta = restClient.post()
                .uri(url)
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + apiToken)
                .contentType(MediaType.MULTIPART_FORM_DATA)
                .body(formulario)
                .retrieve()
                .body(Map.class);

        Object mediaId = respuesta != null ? respuesta.get("id") : null;
        if (mediaId == null || mediaId.toString().isBlank()) {
            throw new IllegalStateException("Meta no devolvió el id del PDF subido. Respuesta: " + respuesta);
        }

        log.info("PDF '{}' subido a Meta Media API (mediaId: {})", nombreArchivo, mediaId);
        return mediaId.toString();
    }

    /** Componentes de la plantilla: header con el PDF (documento) y body con sus 4 parámetros de texto. */
    static List<Map<String, Object>> construirComponentesPlantilla(
            String mediaId, String nombreArchivo, List<String> parametrosBody) {
        Map<String, Object> headerComponent = Map.of(
                "type", "header",
                "parameters", List.of(
                        Map.of(
                                "type", "document",
                                "document", Map.of(
                                        "id", mediaId,
                                        "filename", nombreArchivo
                                )
                        )
                )
        );

        List<Map<String, Object>> parametros = parametrosBody.stream()
                .map(texto -> Map.<String, Object>of("type", "text", "text", texto != null ? texto : ""))
                .toList();

        Map<String, Object> bodyComponent = Map.of(
                "type", "body",
                "parameters", parametros
        );

        return List.of(headerComponent, bodyComponent);
    }

    // =========================================================================
    // 5. MÉTODOS AUXILIARES
    // =========================================================================

    public String normalizarTelefono(String telefono) {
        if (telefono == null) {
            throw new IllegalArgumentException("El número de teléfono no puede ser nulo.");
        }
        String limpio = telefono.replaceAll("[^0-9]", "");
        if (limpio.length() == 10) {
            limpio = "52" + limpio;
        }
        return limpio;
    }

    @SuppressWarnings("unchecked")
    private String extraerWamid(Map<String, Object> metaResponse) {
        if (metaResponse == null) return null;
        try {
            Object messagesObj = metaResponse.get("messages");
            if (messagesObj instanceof List<?> list && !list.isEmpty()) {
                Object first = list.get(0);
                if (first instanceof Map<?, ?> map) {
                    Object id = map.get("id");
                    return id != null ? id.toString() : null;
                }
            }
        } catch (Exception e) {
            log.warn("No se pudo extraer wamid de la respuesta de Meta: {}", e.getMessage());
        }
        return null;
    }

    private Map<String, Object> construirPayloadGenerico(WhatsAppSendRequest request, String telefono) {
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("messaging_product", "whatsapp");
        payload.put("recipient_type", "individual");
        payload.put("to", telefono);

        String tipo = request.getTipo() != null ? request.getTipo().trim().toLowerCase() : "template";

        switch (tipo) {
            case "template" -> {
                payload.put("type", "template");
                Map<String, Object> template = new LinkedHashMap<>();
                template.put("name", request.getNombrePlantilla() != null ? request.getNombrePlantilla() : "notificacion_cotizacion");
                template.put("language", Map.of("code", request.getIdiomaPlantilla() != null ? request.getIdiomaPlantilla() : "es_MX"));

                if (request.getParametros() != null && !request.getParametros().isEmpty()) {
                    List<Map<String, String>> params = request.getParametros().stream()
                            .map(p -> Map.of("type", "text", "text", p != null ? p : ""))
                            .toList();
                    template.put("components", List.of(Map.of("type", "body", "parameters", params)));
                }
                payload.put("template", template);
            }
            case "text" -> {
                payload.put("type", "text");
                payload.put("text", Map.of("preview_url", false, "body", request.getMensaje() != null ? request.getMensaje() : ""));
            }
            case "document" -> {
                payload.put("type", "document");
                Map<String, Object> doc = new HashMap<>();
                doc.put("link", request.getDocumentoUrl());
                if (request.getNombreDocumento() != null && !request.getNombreDocumento().isBlank()) {
                    doc.put("filename", request.getNombreDocumento());
                }
                if (request.getMensaje() != null && !request.getMensaje().isBlank()) {
                    doc.put("caption", request.getMensaje());
                }
                payload.put("document", doc);
            }
            default -> throw new IllegalArgumentException("Tipo no soportado: " + tipo);
        }

        return payload;
    }
}
