package com.nexus.backend.service;

import com.nexus.backend.model.CrmGoogleCuenta;
import com.nexus.backend.model.CrmInteraccion;
import com.nexus.backend.model.CrmRecordatorio;
import com.nexus.backend.model.SeguimientoRemuestreo;
import com.nexus.backend.model.Users;
import com.nexus.backend.repository.CrmGoogleCuentaRepository;
import com.nexus.backend.repository.UserRepository;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;
import org.springframework.web.util.UriComponentsBuilder;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.time.format.DateTimeFormatter;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

/**
 * Integración con Google Calendar vía OAuth2 Interno (Google Workspace @icays.mx).
 *
 * Sincroniza hacia el calendario principal de la ejecutiva:
 * 1. Vencimientos de Radar de Clientes (SeguimientoRemuestreo)
 * 2. Próximas fechas de contacto en Bitácora (CrmInteraccion)
 * 3. Recordatorios propios del CRM (CrmRecordatorio)
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class GoogleCalendarService {

    private static final String GOOGLE_AUTH_ENDPOINT = "https://accounts.google.com/o/oauth2/v2/auth";
    private static final String GOOGLE_TOKEN_ENDPOINT = "https://oauth2.googleapis.com/token";
    private static final String GOOGLE_USERINFO_ENDPOINT = "https://www.googleapis.com/oauth2/v2/userinfo";
    private static final String GOOGLE_CALENDAR_EVENTS_ENDPOINT = "https://www.googleapis.com/calendar/v3/calendars/primary/events";
    private static final String OAUTH_SCOPES =
            "https://www.googleapis.com/auth/calendar.events "
            + "https://www.googleapis.com/auth/userinfo.email "
            + "https://www.googleapis.com/auth/gmail.send "
            + "https://www.googleapis.com/auth/spreadsheets "
            + "https://www.googleapis.com/auth/drive.file";
    private static final ZoneId ZONA_MEXICO = ZoneId.of("America/Mexico_City");
    private static final DateTimeFormatter FORMATO_LOCAL_ISO = DateTimeFormatter.ofPattern("yyyy-MM-dd'T'HH:mm:ss");
    private static final long STATE_TTL_SECONDS = 600L;

    private static final ParameterizedTypeReference<Map<String, Object>> MAP_TYPE = new ParameterizedTypeReference<>() {};

    private final CrmGoogleCuentaRepository googleCuentaRepository;
    private final UserRepository userRepository;
    private final TokenCryptoService tokenCryptoService;
    private final AuditService auditService;

    private final RestClient restClient = RestClient.create();

    @Value("${google.calendar.client-id:}")
    private String clientId;

    @Value("${google.calendar.client-secret:}")
    private String clientSecret;

    @Value("${google.calendar.redirect-uri:http://localhost:8080/api/crm/google-calendar/callback}")
    private String redirectUri;

    @Value("${google.calendar.hosted-domain:icays.mx}")
    private String hostedDomain;

    @Value("${nexus.frontend.url:http://localhost:5173}")
    private String frontendUrl;

    // =========================================================================
    // ESTADO Y FLUJO OAUTH2
    // =========================================================================

    @Transactional(readOnly = true)
    public Map<String, Object> obtenerEstado(Users currentUser) {
        Optional<CrmGoogleCuenta> opt = googleCuentaRepository.findByUsuarioId(currentUser.getId());
        Map<String, Object> resp = new LinkedHashMap<>();
        if (opt.isPresent() && Boolean.TRUE.equals(opt.get().getConectado())) {
            CrmGoogleCuenta cuenta = opt.get();
            resp.put("conectado", true);
            resp.put("email", cuenta.getGoogleEmail());
            resp.put("conectadoEn", cuenta.getConectadoEn() != null
                    ? cuenta.getConectadoEn().format(FORMATO_LOCAL_ISO)
                    : null);
        } else {
            resp.put("conectado", false);
            resp.put("email", null);
            resp.put("conectadoEn", null);
        }
        return resp;
    }

    public String generarUrlAutorizacion(Users currentUser) {
        if (!estaConfiguradoOAuth()) {
            throw new IllegalStateException(
                    "Google Calendar no está configurado en el servidor (faltan GOOGLE_CLIENT_ID y GOOGLE_CLIENT_SECRET)."
            );
        }

        String state = generarStateFirmado(currentUser.getId());

        UriComponentsBuilder builder = UriComponentsBuilder.fromUriString(GOOGLE_AUTH_ENDPOINT)
                .queryParam("client_id", clientId.trim())
                .queryParam("redirect_uri", redirectUri.trim())
                .queryParam("response_type", "code")
                .queryParam("scope", OAUTH_SCOPES)
                .queryParam("access_type", "offline")
                .queryParam("prompt", "consent")
                .queryParam("include_granted_scopes", "true")
                .queryParam("state", state);

        if (hostedDomain != null && !hostedDomain.isBlank()) {
            builder.queryParam("hd", hostedDomain.trim());
        }

        return builder.encode(StandardCharsets.UTF_8).toUriString();
    }

    @Transactional
    public String procesarCallback(String code, String state, String errorParam, HttpServletRequest httpReq) {
        if (errorParam != null && !errorParam.isBlank()) {
            return construirRedirectError("Autorización cancelada o rechazada por Google.");
        }
        if (code == null || code.isBlank() || state == null || state.isBlank()) {
            return construirRedirectError("Respuesta incompleta de Google OAuth2.");
        }
        if (!estaConfiguradoOAuth()) {
            return construirRedirectError("Google Calendar no está configurado en el servidor.");
        }

        Long usuarioId;
        try {
            usuarioId = validarYExtraerUsuarioDeState(state);
        } catch (IllegalArgumentException e) {
            return construirRedirectError(e.getMessage());
        }

        Users usuario = userRepository.findById(usuarioId).orElse(null);
        if (usuario == null || Boolean.FALSE.equals(usuario.getActivo())) {
            return construirRedirectError("La cuenta de usuario en NEXUS no es válida o está inactiva.");
        }

        try {
            Map<String, Object> tokenResp = intercambiarCodigoPorTokens(code);
            String accessToken = asString(tokenResp.get("access_token"));
            String refreshToken = asString(tokenResp.get("refresh_token"));
            long expiresIn = asLong(tokenResp.get("expires_in"), 3600L);

            if (accessToken == null || accessToken.isBlank()) {
                return construirRedirectError("Google no devolvió un token de acceso válido.");
            }

            String googleEmail = obtenerCorreoGoogle(accessToken);

            CrmGoogleCuenta cuenta = googleCuentaRepository.findByUsuarioId(usuario.getId())
                    .orElseGet(() -> CrmGoogleCuenta.builder().usuario(usuario).build());

            cuenta.setGoogleEmail(googleEmail != null ? googleEmail : usuario.getEmail());
            cuenta.setAccessTokenCifrado(tokenCryptoService.cifrar(accessToken));
            if (refreshToken != null && !refreshToken.isBlank()) {
                cuenta.setRefreshTokenCifrado(tokenCryptoService.cifrar(refreshToken));
            }
            cuenta.setTokenExpiraEn(LocalDateTime.now(ZONA_MEXICO).plusSeconds(Math.max(expiresIn - 60L, 60L)));
            cuenta.setConectado(true);
            cuenta.setConectadoEn(LocalDateTime.now(ZONA_MEXICO));

            googleCuentaRepository.save(cuenta);

            auditService.registrarEvento(
                    usuario,
                    "CONECTAR_GOOGLE_CALENDAR",
                    "CRM",
                    "Cuenta de Google Calendar conectada (" + cuenta.getGoogleEmail() + ").",
                    "SUCCESS",
                    httpReq
            );

            return construirRedirectExito();
        } catch (Exception e) {
            log.warn("Error procesando callback OAuth2 de Google Calendar para usuario {}: {}", usuarioId, e.getMessage());
            return construirRedirectError("No se pudo completar la vinculación con Google.");
        }
    }

    @Transactional
    public void desconectar(Users currentUser, HttpServletRequest httpReq) {
        Optional<CrmGoogleCuenta> opt = googleCuentaRepository.findByUsuarioId(currentUser.getId());
        if (opt.isPresent()) {
            CrmGoogleCuenta cuenta = opt.get();
            String emailPrevio = cuenta.getGoogleEmail();
            cuenta.setConectado(false);
            cuenta.setGoogleEmail(null);
            cuenta.setAccessTokenCifrado(null);
            cuenta.setRefreshTokenCifrado(null);
            cuenta.setTokenExpiraEn(null);
            cuenta.setConectadoEn(null);
            googleCuentaRepository.save(cuenta);

            auditService.registrarEvento(
                    currentUser,
                    "DESCONECTAR_GOOGLE_CALENDAR",
                    "CRM",
                    "Cuenta de Google Calendar desconectada" + (emailPrevio != null ? " (" + emailPrevio + ")" : "") + ".",
                    "SUCCESS",
                    httpReq
            );
        }
    }

    // =========================================================================
    // SINCRONIZACIÓN DE LOS 3 TIPOS DE EVENTOS (NEXUS -> GOOGLE CALENDAR)
    // =========================================================================

    /**
     * 1) Vencimiento de Radar de Clientes (SeguimientoRemuestreo).
     * Duración: 1 hora a partir de fechaVencimiento + horaVencimiento.
     */
    @Transactional
    public String sincronizarSeguimiento(SeguimientoRemuestreo seg) {
        if (seg == null || seg.getEjecutiva() == null || seg.getFechaVencimiento() == null) {
            return seg != null ? seg.getGoogleEventId() : null;
        }
        if (Boolean.FALSE.equals(seg.getActivo()) || "PAUSADO".equalsIgnoreCase(seg.getEstatusCrm())) {
            eliminarEventoSiExiste(seg.getEjecutiva().getId(), seg.getGoogleEventId());
            return null;
        }

        String accessToken = obtenerAccessTokenValido(seg.getEjecutiva().getId());
        if (accessToken == null) {
            return seg.getGoogleEventId();
        }

        LocalTime hora = seg.getHoraVencimiento() != null
                ? seg.getHoraVencimiento()
                : SeguimientoRemuestreo.HORA_VENCIMIENTO_DEFAULT;

        String clienteNombre = seg.getCliente() != null && seg.getCliente().getRazonSocial() != null
                ? seg.getCliente().getRazonSocial()
                : "Cliente";

        String titulo = "[Radar ICAYS] " + seg.getNombreServicio() + " — " + clienteNombre;
        StringBuilder desc = new StringBuilder();
        desc.append("Vencimiento de seguimiento CRM en ICAYS NEXUS.\n");
        desc.append("Cliente: ").append(clienteNombre).append("\n");
        if (seg.getMatriz() != null && !seg.getMatriz().isBlank()) {
            desc.append("Matriz: ").append(seg.getMatriz()).append("\n");
        }
        if (seg.getNorma() != null && !seg.getNorma().isBlank()) {
            desc.append("Norma: ").append(seg.getNorma()).append("\n");
        }
        if (seg.getPeriodicidad() != null) {
            desc.append("Periodicidad: ").append(seg.getPeriodicidad()).append("\n");
        }
        if (seg.getNotasComerciales() != null && !seg.getNotasComerciales().isBlank()) {
            desc.append("Notas: ").append(seg.getNotasComerciales());
        }

        Map<String, Object> eventoBody = construirPayloadEvento(
                titulo,
                desc.toString().trim(),
                seg.getFechaVencimiento(),
                hora,
                60,
                List.of(60, 1440)
        );

        return crearOActualizarEvento(accessToken, seg.getGoogleEventId(), eventoBody);
    }

    /**
     * 2) Próxima fecha de contacto en Bitácora (CrmInteraccion).
     */
    @Transactional
    public String sincronizarInteraccion(CrmInteraccion interaccion) {
        if (interaccion == null
                || interaccion.getEjecutiva() == null
                || interaccion.getProximaFechaContacto() == null) {
            return interaccion != null ? interaccion.getGoogleEventId() : null;
        }

        String accessToken = obtenerAccessTokenValido(interaccion.getEjecutiva().getId());
        if (accessToken == null) {
            return interaccion.getGoogleEventId();
        }

        SeguimientoRemuestreo seg = interaccion.getSeguimiento();
        String clienteNombre = (seg != null && seg.getCliente() != null && seg.getCliente().getRazonSocial() != null)
                ? seg.getCliente().getRazonSocial()
                : "Cliente";
        String servicio = (seg != null && seg.getNombreServicio() != null) ? seg.getNombreServicio() : "Seguimiento";

        String titulo = "[Seguimiento ICAYS] Contactar a " + clienteNombre;
        String desc = "Próximo contacto programado desde bitácora CRM.\n"
                + "Servicio: " + servicio + "\n"
                + "Último contacto: " + interaccion.getTipoContacto() + " (" + interaccion.getResultado() + ")\n"
                + "Comentario: " + (interaccion.getComentario() != null ? interaccion.getComentario() : "");

        Map<String, Object> eventoBody = construirPayloadEvento(
                titulo,
                desc.trim(),
                interaccion.getProximaFechaContacto(),
                LocalTime.of(9, 0),
                30,
                List.of(30)
        );

        return crearOActualizarEvento(accessToken, interaccion.getGoogleEventId(), eventoBody);
    }

    /**
     * 3) Recordatorio propio del CRM (CrmRecordatorio).
     */
    @Transactional
    public String sincronizarRecordatorio(CrmRecordatorio rec) {
        if (rec == null || rec.getEjecutiva() == null || rec.getFecha() == null) {
            return rec != null ? rec.getGoogleEventId() : null;
        }

        String accessToken = obtenerAccessTokenValido(rec.getEjecutiva().getId());
        if (accessToken == null) {
            return rec.getGoogleEventId();
        }

        String prefijo = Boolean.TRUE.equals(rec.getCompletado()) ? "[Completado] " : "[Recordatorio ICAYS] ";
        String titulo = prefijo + rec.getTitulo();

        StringBuilder desc = new StringBuilder();
        if (rec.getCliente() != null && rec.getCliente().getRazonSocial() != null) {
            desc.append("Cliente: ").append(rec.getCliente().getRazonSocial()).append("\n");
        }
        if (rec.getDescripcion() != null && !rec.getDescripcion().isBlank()) {
            desc.append(rec.getDescripcion().trim());
        }

        LocalTime hora = rec.getHora() != null ? rec.getHora() : CrmRecordatorio.HORA_DEFAULT;
        int minutosAviso = rec.getMinutosAntesAviso() != null ? rec.getMinutosAntesAviso() : 60;

        Map<String, Object> eventoBody = construirPayloadEvento(
                titulo,
                desc.toString().trim(),
                rec.getFecha(),
                hora,
                30,
                List.of(minutosAviso)
        );

        return crearOActualizarEvento(accessToken, rec.getGoogleEventId(), eventoBody);
    }

    @Transactional
    public void eliminarEventoSiExiste(Long usuarioId, String googleEventId) {
        if (usuarioId == null || googleEventId == null || googleEventId.isBlank()) {
            return;
        }
        String accessToken = obtenerAccessTokenValido(usuarioId);
        if (accessToken == null) {
            return;
        }
        try {
            restClient.delete()
                    .uri(GOOGLE_CALENDAR_EVENTS_ENDPOINT + "/" + URLEncoder.encode(googleEventId, StandardCharsets.UTF_8))
                    .header(HttpHeaders.AUTHORIZATION, "Bearer " + accessToken)
                    .retrieve()
                    .toBodilessEntity();
        } catch (RestClientResponseException e) {
            if (e.getStatusCode().value() != 404 && e.getStatusCode().value() != 410) {
                log.warn("No se pudo eliminar evento {} de Google Calendar (HTTP {}).", googleEventId, e.getStatusCode().value());
            }
        } catch (Exception e) {
            log.warn("Error al eliminar evento {} de Google Calendar: {}", googleEventId, e.getMessage());
        }
    }

    // =========================================================================
    // AUXILIARES OAUTH2 Y REST
    // =========================================================================

    private boolean estaConfiguradoOAuth() {
        return clientId != null && !clientId.isBlank()
                && clientSecret != null && !clientSecret.isBlank();
    }

    public String obtenerAccessTokenValido(Long usuarioId) {
        if (!estaConfiguradoOAuth()) {
            return null;
        }
        Optional<CrmGoogleCuenta> opt = googleCuentaRepository.findByUsuarioId(usuarioId);
        if (opt.isEmpty() || !Boolean.TRUE.equals(opt.get().getConectado())) {
            return null;
        }

        CrmGoogleCuenta cuenta = opt.get();
        LocalDateTime ahora = LocalDateTime.now(ZONA_MEXICO);

        if (cuenta.getAccessTokenCifrado() != null
                && cuenta.getTokenExpiraEn() != null
                && cuenta.getTokenExpiraEn().isAfter(ahora.plusMinutes(2))) {
            try {
                return tokenCryptoService.descifrar(cuenta.getAccessTokenCifrado());
            } catch (Exception e) {
                log.warn("No se pudo descifrar access_token para usuario {}.", usuarioId);
            }
        }

        if (cuenta.getRefreshTokenCifrado() == null || cuenta.getRefreshTokenCifrado().isBlank()) {
            return null;
        }

        try {
            String refreshToken = tokenCryptoService.descifrar(cuenta.getRefreshTokenCifrado());
            Map<String, Object> tokenResp = refrescarAccessToken(refreshToken);
            String nuevoAccessToken = asString(tokenResp.get("access_token"));
            long expiresIn = asLong(tokenResp.get("expires_in"), 3600L);
            if (nuevoAccessToken == null || nuevoAccessToken.isBlank()) {
                return null;
            }
            cuenta.setAccessTokenCifrado(tokenCryptoService.cifrar(nuevoAccessToken));
            cuenta.setTokenExpiraEn(ahora.plusSeconds(Math.max(expiresIn - 60L, 60L)));
            googleCuentaRepository.save(cuenta);
            return nuevoAccessToken;
        } catch (Exception e) {
            log.warn("No se pudo refrescar token de Google Calendar para usuario {}: {}", usuarioId, e.getMessage());
            return null;
        }
    }

    private Map<String, Object> intercambiarCodigoPorTokens(String code) {
        MultiValueMap<String, String> form = new LinkedMultiValueMap<>();
        form.add("code", code);
        form.add("client_id", clientId.trim());
        form.add("client_secret", clientSecret.trim());
        form.add("redirect_uri", redirectUri.trim());
        form.add("grant_type", "authorization_code");

        Map<String, Object> resp = restClient.post()
                .uri(GOOGLE_TOKEN_ENDPOINT)
                .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                .body(form)
                .retrieve()
                .body(MAP_TYPE);
        return resp != null ? resp : Map.of();
    }

    private Map<String, Object> refrescarAccessToken(String refreshToken) {
        MultiValueMap<String, String> form = new LinkedMultiValueMap<>();
        form.add("refresh_token", refreshToken);
        form.add("client_id", clientId.trim());
        form.add("client_secret", clientSecret.trim());
        form.add("grant_type", "refresh_token");

        Map<String, Object> resp = restClient.post()
                .uri(GOOGLE_TOKEN_ENDPOINT)
                .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                .body(form)
                .retrieve()
                .body(MAP_TYPE);
        return resp != null ? resp : Map.of();
    }

    private String obtenerCorreoGoogle(String accessToken) {
        try {
            Map<String, Object> info = restClient.get()
                    .uri(GOOGLE_USERINFO_ENDPOINT)
                    .header(HttpHeaders.AUTHORIZATION, "Bearer " + accessToken)
                    .retrieve()
                    .body(MAP_TYPE);
            return info != null ? asString(info.get("email")) : null;
        } catch (Exception e) {
            log.warn("No se pudo consultar userinfo de Google: {}", e.getMessage());
            return null;
        }
    }

    private Map<String, Object> construirPayloadEvento(
            String summary,
            String description,
            LocalDate fecha,
            LocalTime hora,
            int duracionMinutos,
            List<Integer> minutosRecordatorio
    ) {
        ZonedDateTime inicio = ZonedDateTime.of(fecha, hora, ZONA_MEXICO);
        ZonedDateTime fin = inicio.plusMinutes(Math.max(duracionMinutos, 15));

        Map<String, Object> startMap = new LinkedHashMap<>();
        startMap.put("dateTime", inicio.format(DateTimeFormatter.ISO_OFFSET_DATE_TIME));
        startMap.put("timeZone", ZONA_MEXICO.getId());

        Map<String, Object> endMap = new LinkedHashMap<>();
        endMap.put("dateTime", fin.format(DateTimeFormatter.ISO_OFFSET_DATE_TIME));
        endMap.put("timeZone", ZONA_MEXICO.getId());

        List<Map<String, Object>> overrides = minutosRecordatorio.stream()
                .filter(m -> m != null && m >= 0 && m <= CrmRecordatorio.MAX_MINUTOS_AVISO)
                .distinct()
                .map(m -> Map.<String, Object>of("method", "popup", "minutes", m))
                .limit(5)
                .toList();

        Map<String, Object> reminders = new LinkedHashMap<>();
        reminders.put("useDefault", overrides.isEmpty());
        if (!overrides.isEmpty()) {
            reminders.put("overrides", overrides);
        }

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("summary", summary);
        if (description != null && !description.isBlank()) {
            body.put("description", description);
        }
        body.put("start", startMap);
        body.put("end", endMap);
        body.put("reminders", reminders);
        return body;
    }

    private String crearOActualizarEvento(String accessToken, String existingEventId, Map<String, Object> body) {
        try {
            Map<String, Object> resp;
            if (existingEventId != null && !existingEventId.isBlank()) {
                try {
                    resp = restClient.put()
                            .uri(GOOGLE_CALENDAR_EVENTS_ENDPOINT + "/" + URLEncoder.encode(existingEventId, StandardCharsets.UTF_8))
                            .header(HttpHeaders.AUTHORIZATION, "Bearer " + accessToken)
                            .contentType(MediaType.APPLICATION_JSON)
                            .body(body)
                            .retrieve()
                            .body(MAP_TYPE);
                    String id = resp != null ? asString(resp.get("id")) : null;
                    if (id != null && !id.isBlank()) {
                        return id;
                    }
                } catch (RestClientResponseException ex) {
                    if (ex.getStatusCode().value() != 404 && ex.getStatusCode().value() != 410) {
                        throw ex;
                    }
                }
            }

            resp = restClient.post()
                    .uri(GOOGLE_CALENDAR_EVENTS_ENDPOINT)
                    .header(HttpHeaders.AUTHORIZATION, "Bearer " + accessToken)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(body)
                    .retrieve()
                    .body(MAP_TYPE);

            String id = resp != null ? asString(resp.get("id")) : null;
            return (id != null && !id.isBlank()) ? id : existingEventId;
        } catch (Exception e) {
            log.warn("No se pudo sincronizar evento con Google Calendar: {}", e.getMessage());
            return existingEventId;
        }
    }

    private String generarStateFirmado(Long usuarioId) {
        long exp = Instant.now().getEpochSecond() + STATE_TTL_SECONDS;
        String nonce = UUID.randomUUID().toString().substring(0, 8);
        String rawPayload = usuarioId + ":" + exp + ":" + nonce;
        String encodedPayload = Base64.getUrlEncoder().withoutPadding()
                .encodeToString(rawPayload.getBytes(StandardCharsets.UTF_8));
        String signature = tokenCryptoService.firmarHmacBase64Url(encodedPayload);
        return encodedPayload + "." + signature;
    }

    private Long validarYExtraerUsuarioDeState(String state) {
        int sep = state.indexOf('.');
        if (sep <= 0 || sep >= state.length() - 1) {
            throw new IllegalArgumentException("Estado OAuth2 inválido.");
        }
        String encodedPayload = state.substring(0, sep);
        String providedSig = state.substring(sep + 1);
        String expectedSig = tokenCryptoService.firmarHmacBase64Url(encodedPayload);

        if (!MessageDigest.isEqual(
                providedSig.getBytes(StandardCharsets.UTF_8),
                expectedSig.getBytes(StandardCharsets.UTF_8))) {
            throw new IllegalArgumentException("Firma de estado OAuth2 inválida.");
        }

        String rawPayload = new String(Base64.getUrlDecoder().decode(encodedPayload), StandardCharsets.UTF_8);
        String[] parts = rawPayload.split(":");
        if (parts.length < 2) {
            throw new IllegalArgumentException("Payload de estado OAuth2 corrupto.");
        }

        long exp = Long.parseLong(parts[1]);
        if (Instant.now().getEpochSecond() > exp) {
            throw new IllegalArgumentException("La solicitud de conexión con Google expiró. Inténtalo de nuevo.");
        }
        return Long.parseLong(parts[0]);
    }

    private String construirRedirectExito() {
        return UriComponentsBuilder.fromUriString(frontendUrl.trim())
                .queryParam("googleCalendar", "conectado")
                .build()
                .toUriString();
    }

    private String construirRedirectError(String motivo) {
        String limpio = motivo != null ? motivo.trim() : "Error de conexión.";
        if (limpio.length() > 180) {
            limpio = limpio.substring(0, 180);
        }
        return UriComponentsBuilder.fromUriString(frontendUrl.trim())
                .queryParam("googleCalendar", "error")
                .queryParam("motivo", limpio)
                .encode(StandardCharsets.UTF_8)
                .toUriString();
    }

    private static String asString(Object value) {
        return value != null ? String.valueOf(value) : null;
    }

    private static long asLong(Object value, long fallback) {
        if (value instanceof Number n) {
            return n.longValue();
        }
        if (value != null) {
            try {
                return Long.parseLong(String.valueOf(value));
            } catch (NumberFormatException ignored) {
                return fallback;
            }
        }
        return fallback;
    }
}
