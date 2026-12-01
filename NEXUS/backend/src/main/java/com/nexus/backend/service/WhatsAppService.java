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
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;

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

    /**
     * Despacha una cotización vía WhatsApp Cloud API usando la línea corporativa asignada
     * a la ejecutiva titular o la línea default/institucional de respaldo.
     */
    @Transactional
    public Map<String, Object> enviarCotizacionPorWhatsApp(UUID cotizacionId) {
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

        Map<String, Object> bodyParam1 = Map.of("type", "text", "text", clienteRazonSocial);
        Map<String, Object> bodyParam2 = Map.of("type", "text", "text", folioCotizacion);
        Map<String, Object> bodyParam3 = Map.of("type", "text", "text", montoTotalStr);
        Map<String, Object> bodyParam4 = Map.of("type", "text", "text", ejecutivaNombre);

        Map<String, Object> bodyComponent = Map.of(
                "type", "body",
                "parameters", List.of(bodyParam1, bodyParam2, bodyParam3, bodyParam4)
        );

        Map<String, Object> templateObj = Map.of(
                "name", templateName,
                "language", Map.of("code", "es_MX"),
                "components", List.of(bodyComponent)
        );

        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("messaging_product", "whatsapp");
        payload.put("to", telefonoCliente);
        payload.put("type", "template");
        payload.put("template", templateObj);

        String url = String.format("https://graph.facebook.com/%s/%s/messages", apiVersion, targetPhoneNumberId);

        log.info("Despachando cotización {} vía WhatsApp a {} desde línea '{}' (PhoneID: {})",
                folioCotizacion, telefonoCliente, canal.getAliasLinea(), targetPhoneNumberId);

        try {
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
    // 4. MÉTODOS AUXILIARES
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
