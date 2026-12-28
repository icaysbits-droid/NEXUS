package com.nexus.backend.service;

import com.google.auth.oauth2.AccessToken;
import com.google.auth.oauth2.GoogleCredentials;
import com.nexus.backend.model.AiConversacionMensaje;
import com.nexus.backend.model.ModeloCotizacion;
import com.nexus.backend.model.Users;
import com.nexus.backend.repository.AiConversacionMensajeRepository;
import com.nexus.backend.repository.ModeloCotizacionRepository;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.core.io.ClassPathResource;
import org.springframework.data.domain.Limit;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Base64;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.regex.Pattern;

/**
 * Servicio de integración con Vertex AI (Gemini) usando la Cuenta de Servicio JSON
 * configurada en `GOOGLE_APPLICATION_CREDENTIALS`.
 * <p>
 * Las instrucciones de Toñito viven en {@code classpath:prompts/}: personalidad y mapa de NEXUS
 * ({@code tonito_personalidad_y_nexus.md}), reglas VEF-04 y catálogo ({@code asistente_icays.md}; el catálogo
 * real de {@link ModeloCotizacion} se inyecta en {@code {{CATALOGO_MODELOS}}}) y guía de laboratorio
 * ({@code tonito_aguas_y_laboratorio.md}). Al final se agrega la pantalla actual si el frontend la envía.
 * La memoria multi-turno se guarda en {@code ai_conversaciones_mensajes}, siempre por usuario autenticado.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class VertexAiGeminiService {

    private static final String CLOUD_PLATFORM_SCOPE = "https://www.googleapis.com/auth/cloud-platform";
    private static final String FALLBACK_LOCAL_JSON = "secrets/icays-nexus-calendar-9aaae0b0201e.json";
    private static final String GEMINI_AI_STUDIO_ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/models/%s:generateContent";
    private static final long MAX_ARCHIVO_BYTES = 10L * 1024L * 1024L;
    private static final Set<String> MIMES_PERMITIDOS = Set.of(
            "application/pdf", "image/jpeg", "image/png", "image/webp"
    );
    private static final ParameterizedTypeReference<Map<String, Object>> MAP_TYPE = new ParameterizedTypeReference<>() {};

    private static final String INSTRUCCIONES_TONITO_PERSONALIDAD = "prompts/tonito_personalidad_y_nexus.md";
    private static final String INSTRUCCIONES_REGLAS_Y_CATALOGO = "prompts/asistente_icays.md";
    private static final String INSTRUCCIONES_TONITO_LABORATORIO = "prompts/tonito_aguas_y_laboratorio.md";
    private static final String SEPARADOR_INSTRUCCIONES = "\n\n---\n\n";
    private static final String MARCADOR_CATALOGO = "{{CATALOGO_MODELOS}}";
    /** Clave corta de pantalla (ej. 'cotizaciones', 'guia-tecnica'): nunca texto libre dentro del systemInstruction. */
    private static final Pattern PATRON_PANTALLA = Pattern.compile("^[a-z0-9_-]{1,40}$");
    /** Mensajes activos previos que se envían a Gemini para mantener el hilo de la conversación. */
    private static final int MAX_MENSAJES_HISTORIAL = 12;
    private static final Set<String> MODULOS_PERMITIDOS = Set.of(
            AiConversacionMensaje.MODULO_GUIA_TECNICA,
            AiConversacionMensaje.MODULO_TONITO_GLOBAL
    );

    private final ModeloCotizacionRepository modeloRepository;
    private final AiConversacionMensajeRepository mensajeRepository;
    private final AiHerramientasLecturaService herramientasLecturaService;
    private final AuditService auditService;

    private final RestClient restClient = RestClient.create();

    @Value("${vertex.ai.credentials-path:}")
    private String credentialsPath;

    @Value("${vertex.ai.project-id:icays-nexus-calendar}")
    private String projectId;

    @Value("${vertex.ai.location:us-central1}")
    private String location;

    @Value("${vertex.ai.model:gemini-3.5-flash-lite}")
    private String model;

    @Value("${gemini.api.key:}")
    private String geminiApiKey;

    private volatile GoogleCredentials cachedCredentials;

    /** Contenido de los .md de prompts/ ya leídos del classpath (se leen una sola vez). */
    private final Map<String, String> instruccionesLeidas = new ConcurrentHashMap<>();

    public Map<String, Object> obtenerEstado() {
        boolean porApiKey = geminiApiKey != null && !geminiApiKey.isBlank();
        Path archivo = resolverArchivoCredenciales();
        Map<String, Object> resp = new LinkedHashMap<>();
        resp.put("disponible", porApiKey || archivo != null);
        resp.put("modelo", model);
        resp.put("ubicacion", porApiKey ? "ai-studio" : location);
        return resp;
    }

    /**
     * @param pantallaActual opcional: clave de la pantalla de NEXUS donde está la persona usuaria
     * @param moduloSolicitado opcional: módulo del historial ({@code TONITO_GLOBAL} o {@code GUIA_TECNICA});
     *                         sin valor se usa {@code GUIA_TECNICA}
     */
    public Map<String, Object> consultarGuiaTecnica(
            String pregunta,
            String matrizOpcional,
            String pantallaActual,
            String moduloSolicitado,
            Users currentUser,
            HttpServletRequest httpReq
    ) {
        String preguntaLimpia = pregunta != null ? pregunta.trim() : "";
        if (preguntaLimpia.isBlank()) {
            throw new IllegalArgumentException("Escribe una pregunta para el asistente.");
        }

        LocalDateTime preguntadaEn = LocalDateTime.now();
        String modulo = normalizarModulo(moduloSolicitado);
        String pantalla = normalizarPantalla(pantallaActual);
        String systemPrompt = construirInstruccionesSistema(
                construirContextoCatalogo(matrizOpcional), pantalla, entornoDe(currentUser)
        );
        List<AiConversacionMensaje> historial = cargarHistorialReciente(currentUser.getId(), modulo);

        String respuesta = invocarGemini(systemPrompt, historial, preguntaLimpia, currentUser);

        guardarIntercambio(currentUser.getId(), modulo, preguntaLimpia, preguntadaEn, respuesta);

        auditService.registrarEvento(
                currentUser,
                "CONSULTA_AGENTE_GUIA_TECNICA",
                "IA",
                "Consulta al asistente Gemini en Guía Técnica Comercial ("
                        + (preguntaLimpia.length() > 100 ? preguntaLimpia.substring(0, 100) + "..." : preguntaLimpia)
                        + ").",
                "INFO",
                httpReq
        );

        Map<String, Object> resp = new LinkedHashMap<>();
        resp.put("respuesta", respuesta);
        resp.put("modelo", model);
        return resp;
    }

    /**
     * Consulta multimodal: permite adjuntar un PDF o imagen (JPG/PNG/WEBP, máx. 10 MB)
     * para que Gemini lo lea directamente. En el historial solo se guarda el texto con el nombre del archivo.
     */
    public Map<String, Object> consultarConArchivo(
            MultipartFile archivo,
            String pregunta,
            String matrizOpcional,
            String pantallaActual,
            String moduloSolicitado,
            Users currentUser,
            HttpServletRequest httpReq
    ) {
        if (archivo == null || archivo.isEmpty()) {
            throw new IllegalArgumentException("Selecciona un archivo PDF o imagen para analizar.");
        }
        if (archivo.getSize() > MAX_ARCHIVO_BYTES) {
            throw new IllegalArgumentException("El archivo supera el límite permitido de 10 MB.");
        }

        String nombreArchivo = archivo.getOriginalFilename() != null && !archivo.getOriginalFilename().isBlank()
                ? archivo.getOriginalFilename().replaceAll("[\\r\\n]", " ").trim()
                : "documento";
        String mimeType = resolverMimeArchivo(archivo.getContentType(), nombreArchivo);
        if (mimeType == null) {
            throw new IllegalArgumentException("Formato no permitido. Sube un archivo PDF o imagen (JPG, PNG o WEBP).");
        }

        byte[] bytes;
        try {
            bytes = archivo.getBytes();
        } catch (IOException e) {
            throw new IllegalStateException("No se pudo leer el archivo adjunto.", e);
        }

        String preguntaLimpia = (pregunta != null && !pregunta.isBlank())
                ? pregunta.trim()
                : "Analiza este documento y resúmeme la información clave.";
        if (preguntaLimpia.length() > 1500) {
            throw new IllegalArgumentException("La pregunta no puede exceder los 1500 caracteres.");
        }

        LocalDateTime preguntadaEn = LocalDateTime.now();
        String modulo = normalizarModulo(moduloSolicitado);
        String pantalla = normalizarPantalla(pantallaActual);
        String systemPrompt = construirInstruccionesSistema(
                construirContextoCatalogo(matrizOpcional), pantalla, entornoDe(currentUser)
        );
        List<AiConversacionMensaje> historial = cargarHistorialReciente(currentUser.getId(), modulo);

        List<Map<String, Object>> partesUsuario = List.of(
                Map.of("text", preguntaLimpia),
                Map.of("inlineData", Map.of(
                        "mimeType", mimeType,
                        "data", Base64.getEncoder().encodeToString(bytes)
                ))
        );

        String respuesta = invocarGeminiConPartes(systemPrompt, historial, partesUsuario, currentUser);
        String textoHistorial = "[Archivo: " + nombreArchivo + "]\n" + preguntaLimpia;
        guardarIntercambio(currentUser.getId(), modulo, textoHistorial, preguntadaEn, respuesta);

        auditService.registrarEvento(
                currentUser,
                "CONSULTA_AGENTE_ARCHIVO",
                "IA",
                "Consulta multimodal con archivo '" + nombreArchivo + "' (" + mimeType + ").",
                "INFO",
                httpReq
        );

        Map<String, Object> resp = new LinkedHashMap<>();
        resp.put("respuesta", respuesta);
        resp.put("modelo", model);
        resp.put("archivo", nombreArchivo);
        return resp;
    }

    private static String resolverMimeArchivo(String contentType, String nombreArchivo) {
        if (contentType != null) {
            String ct = contentType.trim().toLowerCase(Locale.ROOT);
            if ("image/jpg".equals(ct)) return "image/jpeg";
            if (MIMES_PERMITIDOS.contains(ct)) return ct;
        }
        String lower = nombreArchivo.toLowerCase(Locale.ROOT);
        if (lower.endsWith(".pdf")) return "application/pdf";
        if (lower.endsWith(".png")) return "image/png";
        if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
        if (lower.endsWith(".webp")) return "image/webp";
        return null;
    }

    /** Conversación activa del usuario autenticado en el módulo (anti-IDOR: nunca recibe un usuarioId). */
    public List<AiConversacionMensaje> listarHistorial(Users currentUser, String modulo) {
        String moduloValido = normalizarModulo(modulo);
        return mensajeRepository.findByUsuarioIdAndModuloAndActivoTrueOrderByCreatedAtAsc(currentUser.getId(), moduloValido);
    }

    /**
     * "Nueva conversación": marca {@code activo = false} los mensajes activos del usuario autenticado en el módulo.
     * No borra nada (trazabilidad) y queda registrado en la bitácora.
     */
    @Transactional
    public Map<String, Object> archivarHistorial(Users currentUser, String modulo, HttpServletRequest httpReq) {
        String moduloValido = normalizarModulo(modulo);
        int archivados = mensajeRepository.archivarActivos(currentUser.getId(), moduloValido);

        auditService.registrarEvento(
                currentUser,
                "NUEVA_CONVERSACION_ASISTENTE_IA",
                "IA",
                "Nueva conversación con el asistente Gemini (" + moduloValido + "): "
                        + archivados + " mensaje(s) archivado(s) del historial, sin borrarse.",
                "INFO",
                httpReq
        );

        Map<String, Object> resp = new LinkedHashMap<>();
        resp.put("modulo", moduloValido);
        resp.put("mensajesArchivados", archivados);
        return resp;
    }

    private static String normalizarModulo(String modulo) {
        String valor = (modulo == null || modulo.isBlank())
                ? AiConversacionMensaje.MODULO_GUIA_TECNICA
                : modulo.trim().toUpperCase(Locale.ROOT);
        if (!MODULOS_PERMITIDOS.contains(valor)) {
            throw new IllegalArgumentException("Módulo del asistente no válido.");
        }
        return valor;
    }

    /** Últimos {@value #MAX_MENSAJES_HISTORIAL} mensajes activos, del más antiguo al más reciente. */
    private List<AiConversacionMensaje> cargarHistorialReciente(Long usuarioId, String modulo) {
        List<AiConversacionMensaje> recientes = new ArrayList<>(
                mensajeRepository.findByUsuarioIdAndModuloAndActivoTrueOrderByCreatedAtDesc(
                        usuarioId, modulo, Limit.of(MAX_MENSAJES_HISTORIAL)
                )
        );
        Collections.reverse(recientes);
        return recientes;
    }

    /** Guarda la pregunta y la respuesta juntas (saveAll es transaccional): nunca queda una pregunta sin respuesta. */
    private void guardarIntercambio(Long usuarioId, String modulo, String pregunta, LocalDateTime preguntadaEn, String respuesta) {
        AiConversacionMensaje mensajeUsuario = AiConversacionMensaje.builder()
                .usuarioId(usuarioId)
                .modulo(modulo)
                .rol(AiConversacionMensaje.ROL_USUARIO)
                .mensaje(pregunta)
                .createdAt(preguntadaEn)
                .build();
        AiConversacionMensaje mensajeAsistente = AiConversacionMensaje.builder()
                .usuarioId(usuarioId)
                .modulo(modulo)
                .rol(AiConversacionMensaje.ROL_ASISTENTE)
                .mensaje(respuesta)
                .modelo(model)
                .createdAt(LocalDateTime.now())
                .build();
        mensajeRepository.saveAll(List.of(mensajeUsuario, mensajeAsistente));
    }

    /** Sin valor = sin contexto de pantalla. Solo claves cortas (a-z, 0-9, '-', '_'): nada de texto libre. */
    private static String normalizarPantalla(String pantallaActual) {
        if (pantallaActual == null || pantallaActual.isBlank()) {
            return null;
        }
        String valor = pantallaActual.trim().toLowerCase(Locale.ROOT);
        if (!PATRON_PANTALLA.matcher(valor).matches()) {
            throw new IllegalArgumentException("La pantalla actual no es válida.");
        }
        return valor;
    }

    /**
     * Entorno de NEXUS según el rol de la sesión (misma regla que App.jsx para elegir el shell):
     * JEFA_VENTAS o ADMIN = "Jefa de Ventas"; SUPER_ADMIN = Core Control (sin Toñito, sin entorno);
     * cualquier otro rol = "Ejecutiva". Sale del usuario autenticado, nunca del request.
     */
    private static String entornoDe(Users usuario) {
        if (usuario == null) {
            return null;
        }
        String rol = usuario.getRol() != null && usuario.getRol().getNombre() != null
                ? usuario.getRol().getNombre().trim().toUpperCase(Locale.ROOT)
                : "";
        if (Boolean.TRUE.equals(usuario.getSuperUsuario()) || "SUPER_ADMIN".equals(rol)) {
            return null;
        }
        if ("JEFA_VENTAS".equals(rol) || "ADMIN".equals(rol)) {
            return "Jefa de Ventas";
        }
        return "Ejecutiva";
    }

    /**
     * systemInstruction de Toñito: personalidad y mapa de NEXUS, reglas VEF-04 con el catálogo real inyectado en
     * {@value #MARCADOR_CATALOGO}, guía de laboratorio y, al final, el entorno y la pantalla actual (si se conocen).
     */
    private String construirInstruccionesSistema(String contextoCatalogo, String pantalla, String entorno) {
        String reglas = leerInstrucciones(INSTRUCCIONES_REGLAS_Y_CATALOGO);
        String reglasConCatalogo = reglas.contains(MARCADOR_CATALOGO)
                ? reglas.replace(MARCADOR_CATALOGO, contextoCatalogo)
                : reglas + "\n\n" + contextoCatalogo;

        StringBuilder sb = new StringBuilder()
                .append(leerInstrucciones(INSTRUCCIONES_TONITO_PERSONALIDAD))
                .append(SEPARADOR_INSTRUCCIONES)
                .append(reglasConCatalogo)
                .append(SEPARADOR_INSTRUCCIONES)
                .append(leerInstrucciones(INSTRUCCIONES_TONITO_LABORATORIO));
        if (entorno != null || pantalla != null) {
            sb.append(SEPARADOR_INSTRUCCIONES).append("## Contexto actual de la persona usuaria\n");
            if (entorno != null) {
                sb.append("\n- Entorno de NEXUS: ").append(entorno)
                  .append(". Usa solo los nombres de menús y pantallas de ese entorno.");
            }
            if (pantalla != null) {
                sb.append("\n- Pantalla actual: `").append(pantalla)
                  .append("`. Guíala sobre lo que ve en esa pantalla.");
            }
        }
        return sb.toString();
    }

    private String leerInstrucciones(String rutaClasspath) {
        String actual = instruccionesLeidas.get(rutaClasspath);
        if (actual != null) {
            return actual;
        }
        try (InputStream in = new ClassPathResource(rutaClasspath).getInputStream()) {
            String texto = new String(in.readAllBytes(), StandardCharsets.UTF_8).strip();
            if (texto.isBlank()) {
                throw new IllegalStateException("Las instrucciones del asistente están vacías en el servidor.");
            }
            instruccionesLeidas.put(rutaClasspath, texto);
            return texto;
        } catch (IOException e) {
            log.error("No se pudo leer {} del classpath: {}", rutaClasspath, e.getMessage());
            throw new IllegalStateException("No se encontraron las instrucciones del asistente en el servidor.");
        }
    }

    private String invocarGemini(
            String systemInstruction,
            List<AiConversacionMensaje> historial,
            String userPrompt,
            Users currentUser
    ) {
        return invocarGeminiConPartes(systemInstruction, historial, List.of(Map.of("text", userPrompt)), currentUser);
    }

    @SuppressWarnings("unchecked")
    private String invocarGeminiConPartes(
            String systemInstruction,
            List<AiConversacionMensaje> historial,
            List<Map<String, Object>> userParts,
            Users currentUser
    ) {
        List<Map<String, Object>> contents = new ArrayList<>();
        for (AiConversacionMensaje previo : historial) {
            contents.add(Map.of(
                    "role", AiConversacionMensaje.ROL_ASISTENTE.equals(previo.getRol()) ? "model" : "user",
                    "parts", List.of(Map.of("text", previo.getMensaje()))
            ));
        }
        contents.add(Map.of(
                "role", "user",
                "parts", userParts
        ));

        boolean usarApiKey = geminiApiKey != null && !geminiApiKey.isBlank();
        String endpoint = usarApiKey
                ? String.format(GEMINI_AI_STUDIO_ENDPOINT, model.trim())
                : String.format(
                        "https://%s-aiplatform.googleapis.com/v1/projects/%s/locations/%s/publishers/google/models/%s:generateContent",
                        location.trim(), projectId.trim(), location.trim(), model.trim()
                );

        List<Map<String, Object>> tools = herramientasLecturaService.declaracionesGemini();

        for (int ronda = 0; ronda < 4; ronda++) {
            Map<String, Object> payload = new LinkedHashMap<>();
            payload.put("systemInstruction", Map.of(
                    "parts", List.of(Map.of("text", systemInstruction))
            ));
            payload.put("contents", contents);
            payload.put("tools", tools);
            payload.put("generationConfig", Map.of(
                    "temperature", 0.3,
                    "maxOutputTokens", 1200
            ));

            Map<String, Object> body = ejecutarPeticionGemini(endpoint, usarApiKey, payload);
            List<Map<String, Object>> llamadas = extraerFunctionCalls(body);

            if (!llamadas.isEmpty() && ronda < 3) {
                Map<String, Object> contenidoModelo = extraerContenidoModelo(body);
                if (contenidoModelo != null) {
                    contents.add(contenidoModelo);
                }

                List<Map<String, Object>> respuestasHerramientas = new ArrayList<>();
                for (Map<String, Object> call : llamadas) {
                    String nombreFn = call.get("name") != null ? String.valueOf(call.get("name")) : "";
                    Map<String, Object> args = call.get("args") instanceof Map<?, ?> m
                            ? (Map<String, Object>) m
                            : Map.of();
                    Map<String, Object> resultadoFn = herramientasLecturaService.ejecutar(nombreFn, args, currentUser);
                    respuestasHerramientas.add(Map.of(
                            "functionResponse", Map.of(
                                    "name", nombreFn,
                                    "response", resultadoFn
                            )
                    ));
                }

                contents.add(Map.of(
                        "role", "user",
                        "parts", respuestasHerramientas
                ));
                continue;
            }

            String texto = extraerTextoRespuesta(body);
            if (texto == null || texto.isBlank()) {
                throw new IllegalStateException("Gemini no devolvió contenido en la respuesta.");
            }
            return texto.trim();
        }

        throw new IllegalStateException("El asistente excedió el límite de consultas internas.");
    }

    private Map<String, Object> ejecutarPeticionGemini(String endpoint, boolean usarApiKey, Map<String, Object> payload) {
        try {
            RestClient.RequestBodySpec req = restClient.post()
                    .uri(endpoint)
                    .contentType(MediaType.APPLICATION_JSON);

            if (usarApiKey) {
                req = req.header("x-goog-api-key", geminiApiKey.trim());
            } else {
                req = req.header(HttpHeaders.AUTHORIZATION, "Bearer " + obtenerAccessToken());
            }

            return req.body(payload).retrieve().body(MAP_TYPE);
        } catch (RestClientResponseException ex) {
            log.warn("Error de Gemini/Vertex AI (HTTP {}): {}", ex.getStatusCode().value(), ex.getResponseBodyAsString());
            if (ex.getStatusCode().value() == 403 || ex.getStatusCode().value() == 401) {
                throw new IllegalStateException(
                        "Google rechazó la autenticación o permisos de Gemini/Vertex AI."
                );
            }
            if (ex.getStatusCode().value() == 404) {
                throw new IllegalStateException(
                        "El modelo '" + model + "' no está habilitado o no existe."
                );
            }
            throw new IllegalStateException("Error al consultar Gemini (HTTP " + ex.getStatusCode().value() + ").");
        }
    }

    @SuppressWarnings("unchecked")
    private static Map<String, Object> extraerContenidoModelo(Map<String, Object> body) {
        if (body == null || !(body.get("candidates") instanceof List<?> candidates) || candidates.isEmpty()) {
            return null;
        }
        if (candidates.get(0) instanceof Map<?, ?> cand && cand.get("content") instanceof Map<?, ?> content) {
            return (Map<String, Object>) content;
        }
        return null;
    }

    @SuppressWarnings("unchecked")
    private static List<Map<String, Object>> extraerFunctionCalls(Map<String, Object> body) {
        Map<String, Object> content = extraerContenidoModelo(body);
        if (content == null || !(content.get("parts") instanceof List<?> parts)) {
            return List.of();
        }
        List<Map<String, Object>> calls = new ArrayList<>();
        for (Object p : parts) {
            if (p instanceof Map<?, ?> part && part.get("functionCall") instanceof Map<?, ?> fc) {
                calls.add((Map<String, Object>) fc);
            }
        }
        return calls;
    }

    private String obtenerAccessToken() {
        try {
            GoogleCredentials creds = getOrLoadCredentials();
            creds.refreshIfExpired();
            AccessToken token = creds.getAccessToken();
            if (token == null || token.getTokenValue() == null || token.getTokenValue().isBlank()) {
                token = creds.refreshAccessToken();
            }
            return token.getTokenValue();
        } catch (IOException e) {
            log.warn("No se pudo obtener token OAuth de Vertex AI: {}", e.getMessage());
            throw new IllegalStateException("No se pudo autenticar con Vertex AI usando las credenciales configuradas.");
        }
    }

    private GoogleCredentials getOrLoadCredentials() throws IOException {
        GoogleCredentials current = this.cachedCredentials;
        if (current != null) {
            return current;
        }
        synchronized (this) {
            if (this.cachedCredentials != null) {
                return this.cachedCredentials;
            }
            Path archivo = resolverArchivoCredenciales();
            if (archivo == null) {
                throw new IllegalStateException(
                        "No se encontró el archivo JSON de credenciales de Vertex AI en el servidor."
                );
            }
            try (InputStream in = Files.newInputStream(archivo)) {
                this.cachedCredentials = GoogleCredentials.fromStream(in)
                        .createScoped(List.of(CLOUD_PLATFORM_SCOPE));
            }
            return this.cachedCredentials;
        }
    }

    private Path resolverArchivoCredenciales() {
        if (credentialsPath != null && !credentialsPath.isBlank()) {
            Path p = Paths.get(credentialsPath.trim());
            if (Files.isRegularFile(p)) {
                return p;
            }
        }
        Path local = Paths.get(FALLBACK_LOCAL_JSON);
        if (Files.isRegularFile(local)) {
            return local;
        }
        Path backendLocal = Paths.get("backend", FALLBACK_LOCAL_JSON);
        if (Files.isRegularFile(backendLocal)) {
            return backendLocal;
        }
        return null;
    }

    private String construirContextoCatalogo(String matrizOpcional) {
        List<ModeloCotizacion> modelos = (matrizOpcional != null && !matrizOpcional.isBlank() && !"TODAS".equalsIgnoreCase(matrizOpcional))
                ? modeloRepository.findByMatrizIgnoreCaseAndActivoTrueOrderByFolioModeloAsc(matrizOpcional.trim())
                : modeloRepository.findByActivoTrueOrderByFolioModeloAsc();

        if (modelos.isEmpty()) {
            return "Catálogo actual de modelos activos en base de datos: (sin modelos registrados aún).";
        }

        StringBuilder sb = new StringBuilder("Catálogo actual de modelos analíticos activos en ICAYS:\n");
        int max = Math.min(modelos.size(), 150);
        for (int i = 0; i < max; i++) {
            ModeloCotizacion m = modelos.get(i);
            sb.append("- ")
              .append(m.getFolioModelo())
              .append(" | Matriz: ").append(m.getMatriz())
              .append(" | Norma: ").append(m.getNorma());
            if (m.getModalidad() != null && !m.getModalidad().isBlank()) {
                sb.append(" | Modalidad: ").append(m.getModalidad());
            }
            if (m.getPrecioBase() != null) {
                sb.append(" | Precio base MXN: $").append(m.getPrecioBase());
            }
            if (m.getDescripcion() != null && !m.getDescripcion().isBlank()) {
                sb.append(" | ").append(m.getDescripcion());
            }
            sb.append("\n");
        }
        return sb.toString();
    }

    private static String extraerTextoRespuesta(Map<String, Object> body) {
        if (body == null || !(body.get("candidates") instanceof List<?> candidates) || candidates.isEmpty()) {
            return null;
        }
        Object first = candidates.get(0);
        if (!(first instanceof Map<?, ?> cand) || !(cand.get("content") instanceof Map<?, ?> content)) {
            return null;
        }
        if (!(content.get("parts") instanceof List<?> parts) || parts.isEmpty()) {
            return null;
        }
        StringBuilder sb = new StringBuilder();
        for (Object p : parts) {
            if (p instanceof Map<?, ?> part && part.get("text") != null) {
                sb.append(part.get("text"));
            }
        }
        return sb.toString();
    }
}
