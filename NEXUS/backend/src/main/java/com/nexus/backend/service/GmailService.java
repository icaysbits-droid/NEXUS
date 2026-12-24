package com.nexus.backend.service;

import com.nexus.backend.dto.GmailSeguimientoRequest;
import com.nexus.backend.model.Client;
import com.nexus.backend.model.Cotizacion;
import com.nexus.backend.model.SeguimientoRemuestreo;
import com.nexus.backend.model.Users;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;
import org.springframework.web.multipart.MultipartFile;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;
import java.util.regex.Pattern;

/**
 * Envío opcional de correos corporativos (@icays.mx) vía Gmail API
 * reutilizando la sesión OAuth2 conectada en `crm_google_cuentas`.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class GmailService {

    private static final String GMAIL_SEND_ENDPOINT = "https://gmail.googleapis.com/gmail/v1/users/me/messages/send";
    private static final Pattern EMAIL_PATTERN = Pattern.compile("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$");
    private static final long MAX_PDF_BYTES = 10L * 1024L * 1024L;
    private static final ParameterizedTypeReference<Map<String, Object>> MAP_TYPE = new ParameterizedTypeReference<>() {};

    private final GoogleCalendarService googleCalendarService;
    private final CotizacionService cotizacionService;
    private final CrmService crmService;
    private final AuditService auditService;

    private final RestClient restClient = RestClient.create();

    public Map<String, Object> enviarCotizacion(
            UUID cotizacionId,
            MultipartFile pdfFile,
            String destinatarioOpcional,
            String asuntoOpcional,
            String mensajeOpcional,
            Users currentUser,
            HttpServletRequest httpReq
    ) {
        if (pdfFile == null || pdfFile.isEmpty()) {
            throw new IllegalArgumentException("El archivo PDF de la cotización es obligatorio.");
        }
        if (pdfFile.getSize() > MAX_PDF_BYTES) {
            throw new IllegalArgumentException("El PDF supera el límite permitido de 10 MB.");
        }

        Cotizacion cotizacion = cotizacionService.buscarPorId(cotizacionId, currentUser)
                .orElseThrow(() -> new IllegalArgumentException("La cotización no existe o no pertenece a tu cartera."));

        Client cliente = cotizacion.getCliente();
        String correoDestino = resolverCorreoDestino(destinatarioOpcional, null);

        String folio = cotizacion.getFolio() != null ? cotizacion.getFolio() : "Cotización";
        String nombreCliente = (cliente != null && cliente.getRazonSocial() != null)
                ? cliente.getRazonSocial()
                : "Cliente";

        String asunto = (asuntoOpcional != null && !asuntoOpcional.isBlank())
                ? asuntoOpcional.trim()
                : "Cotización " + folio + " — ICAYS";

        String cuerpo = (mensajeOpcional != null && !mensajeOpcional.isBlank())
                ? mensajeOpcional.trim()
                : "Estimado(a) " + nombreCliente + ",\n\nAdjuntamos la cotización " + folio + " para su revisión.\n\nQuedamos atentos a cualquier duda o comentario.\nSaludos cordiales,\n" + nombreEjecutiva(currentUser);

        String nombreArchivo = (pdfFile.getOriginalFilename() != null && !pdfFile.getOriginalFilename().isBlank())
                ? pdfFile.getOriginalFilename().replaceAll("[\\r\\n\"]", "_")
                : folio + ".pdf";

        byte[] pdfBytes;
        try {
            pdfBytes = pdfFile.getBytes();
        } catch (IOException e) {
            throw new IllegalStateException("No se pudo leer el PDF generado para enviarlo por correo.", e);
        }

        String accessToken = exigirTokenGoogle(currentUser.getId());
        String rawMime = construirMimeConAdjunto(correoDestino, asunto, cuerpo, nombreArchivo, pdfBytes);
        String messageId = enviarMensajeRaw(accessToken, rawMime);

        auditService.registrarEvento(
                currentUser,
                "ENVIAR_COTIZACION_CORREO",
                "COMUNICACION",
                String.format("Cotización %s enviada por correo (%s) a %s.", folio, messageId, correoDestino),
                "SUCCESS",
                httpReq
        );

        Map<String, Object> resp = new LinkedHashMap<>();
        resp.put("ok", true);
        resp.put("messageId", messageId);
        resp.put("destinatario", correoDestino);
        resp.put("mensaje", "Cotización enviada por correo a " + correoDestino + ".");
        return resp;
    }

    public Map<String, Object> enviarSeguimiento(
            GmailSeguimientoRequest req,
            Users currentUser,
            HttpServletRequest httpReq
    ) {
        SeguimientoRemuestreo seg = crmService.obtenerYValidarAccesoSeguimiento(req.getSeguimientoId(), currentUser);
        Client cliente = seg.getCliente();
        String correoDestino = resolverCorreoDestino(req.getDestinatario(), null);

        String accessToken = exigirTokenGoogle(currentUser.getId());
        String rawMime = construirMimeTextoPlano(correoDestino, req.getAsunto().trim(), req.getMensaje().trim());
        String messageId = enviarMensajeRaw(accessToken, rawMime);

        auditService.registrarEvento(
                currentUser,
                "ENVIAR_SEGUIMIENTO_CORREO",
                "CRM",
                String.format("Aviso de seguimiento '%s' enviado por correo (%s) a %s.",
                        seg.getNombreServicio(), messageId, correoDestino),
                "SUCCESS",
                httpReq
        );

        Map<String, Object> resp = new LinkedHashMap<>();
        resp.put("ok", true);
        resp.put("messageId", messageId);
        resp.put("destinatario", correoDestino);
        resp.put("mensaje", "Correo enviado a " + correoDestino + ".");
        return resp;
    }

    private String exigirTokenGoogle(Long usuarioId) {
        String token = googleCalendarService.obtenerAccessTokenValido(usuarioId);
        if (token == null || token.isBlank()) {
            throw new IllegalStateException(
                    "Conecta tu cuenta @icays.mx en Radar de clientes (Google Calendar / Workspace) para enviar correos."
            );
        }
        return token;
    }

    private String resolverCorreoDestino(String override, String correoCliente) {
        String candidato = (override != null && !override.isBlank())
                ? override.trim()
                : (correoCliente != null ? correoCliente.trim() : "");
        if (candidato.isBlank()) {
            throw new IllegalArgumentException("El cliente no tiene un correo electrónico registrado.");
        }
        if (candidato.contains("\r") || candidato.contains("\n") || !EMAIL_PATTERN.matcher(candidato).matches()) {
            throw new IllegalArgumentException("El correo electrónico de destino no tiene un formato válido.");
        }
        return candidato;
    }

    private String enviarMensajeRaw(String accessToken, String rawMime) {
        String encoded = Base64.getUrlEncoder().withoutPadding()
                .encodeToString(rawMime.getBytes(StandardCharsets.UTF_8));
        try {
            Map<String, Object> resp = restClient.post()
                    .uri(GMAIL_SEND_ENDPOINT)
                    .header(HttpHeaders.AUTHORIZATION, "Bearer " + accessToken)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(Map.of("raw", encoded))
                    .retrieve()
                    .body(MAP_TYPE);
            return resp != null && resp.get("id") != null ? String.valueOf(resp.get("id")) : "sent";
        } catch (RestClientResponseException ex) {
            if (ex.getStatusCode().value() == 401 || ex.getStatusCode().value() == 403) {
                throw new IllegalStateException(
                        "Tu conexión con Google no tiene permiso de envío de correo. Desconecta y vuelve a conectar tu cuenta @icays.mx."
                );
            }
            log.warn("Error de Gmail API (HTTP {}): {}", ex.getStatusCode().value(), ex.getResponseBodyAsString());
            throw new IllegalStateException("Google rechazó el envío del correo (HTTP " + ex.getStatusCode().value() + ").");
        }
    }

    private String construirMimeTextoPlano(String to, String subject, String bodyText) {
        String subjectEncoded = codificarHeaderUtf8(subject);
        return "To: " + to + "\r\n"
                + "Subject: " + subjectEncoded + "\r\n"
                + "MIME-Version: 1.0\r\n"
                + "Content-Type: text/plain; charset=\"UTF-8\"\r\n"
                + "Content-Transfer-Encoding: base64\r\n\r\n"
                + Base64.getMimeEncoder(76, "\r\n".getBytes(StandardCharsets.US_ASCII))
                        .encodeToString(bodyText.getBytes(StandardCharsets.UTF_8));
    }

    private String construirMimeConAdjunto(
            String to,
            String subject,
            String bodyText,
            String filename,
            byte[] pdfBytes
    ) {
        String boundary = "nexus_boundary_" + UUID.randomUUID().toString().replace("-", "");
        String subjectEncoded = codificarHeaderUtf8(subject);

        ByteArrayOutputStream out = new ByteArrayOutputStream();
        try {
            StringBuilder headers = new StringBuilder();
            headers.append("To: ").append(to).append("\r\n");
            headers.append("Subject: ").append(subjectEncoded).append("\r\n");
            headers.append("MIME-Version: 1.0\r\n");
            headers.append("Content-Type: multipart/mixed; boundary=\"").append(boundary).append("\"\r\n\r\n");

            headers.append("--").append(boundary).append("\r\n");
            headers.append("Content-Type: text/plain; charset=\"UTF-8\"\r\n");
            headers.append("Content-Transfer-Encoding: base64\r\n\r\n");
            headers.append(Base64.getMimeEncoder(76, "\r\n".getBytes(StandardCharsets.US_ASCII))
                    .encodeToString(bodyText.getBytes(StandardCharsets.UTF_8)));
            headers.append("\r\n\r\n");

            headers.append("--").append(boundary).append("\r\n");
            headers.append("Content-Type: application/pdf; name=\"").append(filename).append("\"\r\n");
            headers.append("Content-Disposition: attachment; filename=\"").append(filename).append("\"\r\n");
            headers.append("Content-Transfer-Encoding: base64\r\n\r\n");
            headers.append(Base64.getMimeEncoder(76, "\r\n".getBytes(StandardCharsets.US_ASCII))
                    .encodeToString(pdfBytes));
            headers.append("\r\n--").append(boundary).append("--\r\n");

            out.write(headers.toString().getBytes(StandardCharsets.UTF_8));
        } catch (IOException e) {
            throw new IllegalStateException("No se pudo construir el correo MIME.", e);
        }
        return out.toString(StandardCharsets.UTF_8);
    }

    private static String codificarHeaderUtf8(String value) {
        String limpio = value.replace("\r", " ").replace("\n", " ").trim();
        String b64 = Base64.getEncoder().encodeToString(limpio.getBytes(StandardCharsets.UTF_8));
        return "=?UTF-8?B?" + b64 + "?=";
    }

    private static String nombreEjecutiva(Users u) {
        if (u == null) return "ICAYS";
        String n = u.getNombre() != null ? u.getNombre().trim() : "";
        String a = u.getApellido() != null ? u.getApellido().trim() : "";
        String full = (n + " " + a).trim();
        return full.isBlank() ? (u.getEmail() != null ? u.getEmail() : "ICAYS") : full;
    }
}
