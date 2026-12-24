package com.nexus.backend.service;

import com.nexus.backend.dto.DictamenFormatoRevisionRequest;
import com.nexus.backend.dto.GuardarFormatoPlantillaRequest;
import com.nexus.backend.model.FormatoPlantilla;
import com.nexus.backend.model.FormatoPlantillaRevision;
import com.nexus.backend.model.Users;
import com.nexus.backend.repository.FormatoPlantillaRepository;
import com.nexus.backend.repository.FormatoPlantillaRevisionRepository;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;

/**
 * Diseñador Visual de Formatos (por bloques) con Control de Revisiones ({@code Rev.}) —
 * {@code /api/crm/formatos-diseno}.
 *
 * - Cada guardado crea una nueva revisión con el snapshot completo del esquema; la plantilla conserva la
 *   versión vigente ({@code revisionActual}, {@code esquemaJson}).
 * - Quién elaboró la revisión es siempre el usuario autenticado (nunca un ID del request).
 * - Aprobar o rechazar una revisión es exclusivo de Jefa de Ventas, Admin y Super Admin, y nadie dictamina
 *   una revisión que elaboró (mismo candado que la revisión cruzada de cotizaciones, ISO/IEC 17025).
 * - Rechazar exige comentario. Si hay una Rev. aprobada anterior, la plantilla regresa a ella (esquema,
 *   número de Rev. vigente y quién la aprobó); si no, queda en {@code RECHAZADO}.
 * - El esquema es un objeto JSON de máximo 500 KB (UTF-8).
 */
@Service
@RequiredArgsConstructor
public class FormatoPlantillaService {

    private static final List<String> ROLES_DICTAMEN = List.of("JEFA_VENTAS", "ADMIN", "SUPER_ADMIN");
    private static final String MODULO_AUDITORIA = "CRM";
    private static final int LARGO_MAXIMO_MOTIVO_EN_BITACORA = 200;
    /** 500 KB (decisión del usuario, 2026-12-23). */
    static final int TAMANO_MAXIMO_ESQUEMA_BYTES = 500 * 1024;

    private final FormatoPlantillaRepository plantillaRepository;
    private final FormatoPlantillaRevisionRepository revisionRepository;
    private final AuditService auditService;
    private final ObjectMapper objectMapper;

    // =========================================================================
    // CONSULTAS
    // =========================================================================

    /** Plantillas activas ordenadas por código y nombre (sin el esquema; el detalle lo trae). */
    @Transactional(readOnly = true)
    public List<Map<String, Object>> listarPlantillas() {
        return plantillaRepository.findByActivoTrueOrderByCodigoAscNombreAsc().stream()
                .map(p -> describirPlantilla(p, false))
                .toList();
    }

    /** Detalle de la plantilla vigente, con su esquema. */
    @Transactional(readOnly = true)
    public Map<String, Object> obtenerPlantilla(UUID id) {
        return describirPlantilla(buscarActiva(id), true);
    }

    /** Historial de Rev. de la plantilla, de la más reciente a la más antigua. */
    @Transactional(readOnly = true)
    public List<Map<String, Object>> listarRevisiones(UUID plantillaId) {
        FormatoPlantilla plantilla = buscarActiva(plantillaId);
        return revisionRepository.findByPlantilla_IdOrderByNumeroRevisionDesc(plantilla.getId()).stream()
                .map(this::describirRevision)
                .toList();
    }

    // =========================================================================
    // CREAR PLANTILLA (Rev. 1)
    // =========================================================================

    @Transactional
    public Map<String, Object> crearPlantilla(
            GuardarFormatoPlantillaRequest req,
            Users currentUser,
            HttpServletRequest httpReq
    ) {
        String codigo = normalizarCodigo(req.getCodigo());
        String nombre = textoObligatorio(req.getNombre(), "Indica el nombre de la plantilla.");
        String motivo = textoObligatorio(req.getMotivoCambio(), "Indica el motivo del cambio de la revisión.");
        String esquema = validarEsquemaJson(req.getEsquemaJson());

        if (plantillaRepository.existsByCodigo(codigo)) {
            throw new IllegalArgumentException("Ya existe una plantilla con el código " + codigo + ".");
        }

        FormatoPlantilla plantilla = FormatoPlantilla.builder()
                .codigo(codigo)
                .nombre(nombre)
                .descripcion(textoOpcional(req.getDescripcion()))
                .revisionActual(1)
                .estatus(FormatoPlantilla.Estatus.BORRADOR)
                .esquemaJson(esquema)
                .creadoPor(currentUser)
                .activo(true)
                .build();

        FormatoPlantilla guardada;
        try {
            guardada = plantillaRepository.saveAndFlush(plantilla);
        } catch (DataIntegrityViolationException e) {
            // Otra persona creó el mismo código al mismo tiempo (UNIQUE en codigo)
            throw new IllegalArgumentException("Ya existe una plantilla con el código " + codigo + ".");
        }

        FormatoPlantillaRevision revision = revisionRepository.save(nuevaRevision(guardada, 1, motivo, esquema, currentUser));

        auditService.registrarEvento(
                currentUser,
                "CREAR_FORMATO_PLANTILLA",
                MODULO_AUDITORIA,
                String.format("Plantilla de formato %s (%s) creada con la Rev. %d. Motivo: %s",
                        guardada.getCodigo(), guardada.getNombre(), revision.getNumeroRevision(), motivoParaBitacora(motivo)),
                "SUCCESS",
                httpReq
        );

        return describirPlantilla(guardada, true);
    }

    // =========================================================================
    // GUARDAR CAMBIOS (nueva Rev.)
    // =========================================================================

    /**
     * Guarda los cambios como una nueva revisión en {@code BORRADOR}, con el siguiente número del historial
     * (el más alto + 1: después de un rechazo que regresó a una Rev. aprobada anterior, la Rev. rechazada sigue
     * ocupando su número). La plantilla vuelve a {@code BORRADOR} y pierde el revisor anterior, porque su
     * esquema vigente ya no es el que se revisó. No se bloquea aunque la Rev. anterior siga sin dictamen.
     */
    @Transactional
    public Map<String, Object> guardarNuevaRevision(
            UUID id,
            GuardarFormatoPlantillaRequest req,
            Users currentUser,
            HttpServletRequest httpReq
    ) {
        FormatoPlantilla plantilla = plantillaRepository.findActivaParaActualizar(id)
                .orElseThrow(FormatoPlantillaService::plantillaNoEncontrada);

        if (req.getCodigo() != null && !req.getCodigo().isBlank()
                && !normalizarCodigo(req.getCodigo()).equals(plantilla.getCodigo())) {
            throw new IllegalArgumentException("El código de la plantilla no se puede cambiar.");
        }
        String motivo = textoObligatorio(req.getMotivoCambio(), "Indica el motivo del cambio de la revisión.");
        String esquema = validarEsquemaJson(req.getEsquemaJson());

        int vigente = plantilla.getRevisionActual() != null ? plantilla.getRevisionActual() : 0;
        int numero = Math.max(vigente, revisionRepository.maxNumeroRevision(plantilla.getId())) + 1;

        if (req.getNombre() != null && !req.getNombre().isBlank()) {
            plantilla.setNombre(req.getNombre().trim());
        }
        if (req.getDescripcion() != null) {
            plantilla.setDescripcion(textoOpcional(req.getDescripcion()));
        }
        plantilla.setRevisionActual(numero);
        plantilla.setEsquemaJson(esquema);
        plantilla.setEstatus(FormatoPlantilla.Estatus.BORRADOR);
        plantilla.setRevisadoPor(null);
        plantilla.setRevisadoEn(null);
        FormatoPlantilla guardada = plantillaRepository.save(plantilla);

        revisionRepository.save(nuevaRevision(guardada, numero, motivo, esquema, currentUser));

        auditService.registrarEvento(
                currentUser,
                "GUARDAR_REVISION_FORMATO_PLANTILLA",
                MODULO_AUDITORIA,
                String.format("Rev. %d de la plantilla de formato %s guardada en BORRADOR. Motivo: %s",
                        numero, guardada.getCodigo(), motivoParaBitacora(motivo)),
                "SUCCESS",
                httpReq
        );

        return describirPlantilla(guardada, true);
    }

    // =========================================================================
    // DICTAMINAR REVISIÓN (Jefa de Ventas / Admin / Super Admin)
    // =========================================================================

    /**
     * Aprueba o rechaza la revisión vigente de la plantilla (solo la vigente y una sola vez).
     * <ul>
     *   <li>Aprobada: la plantilla queda en {@code APROBADO}.</li>
     *   <li>Rechazada (comentario obligatorio): si hay una Rev. aprobada anterior, la plantilla regresa a ella
     *       (esquema, {@code revisionActual} y quién la aprobó, en {@code APROBADO}); si no, queda en
     *       {@code RECHAZADO} con el esquema rechazado.</li>
     * </ul>
     */
    @Transactional
    public Map<String, Object> revisarRevision(
            UUID plantillaId,
            UUID revisionId,
            DictamenFormatoRevisionRequest req,
            Users currentUser,
            HttpServletRequest httpReq
    ) {
        if (!puedeDictaminar(currentUser)) {
            throw new AccessDeniedException(
                    "Solo la Jefa de Ventas o Administración pueden aprobar o rechazar revisiones de formatos.");
        }
        FormatoPlantillaRevision.EstatusRevision dictamen = parsearDictamen(req.getEstatusRevision());
        String comentario = textoOpcional(req.getComentarioRevision());
        if (dictamen == FormatoPlantillaRevision.EstatusRevision.RECHAZADO && comentario == null) {
            throw new IllegalArgumentException("Indica en el comentario el motivo del rechazo de la revisión.");
        }

        FormatoPlantilla plantilla = plantillaRepository.findActivaParaActualizar(plantillaId)
                .orElseThrow(FormatoPlantillaService::plantillaNoEncontrada);
        FormatoPlantillaRevision revision = revisionRepository.findByIdAndPlantilla_Id(revisionId, plantilla.getId())
                .orElseThrow(() -> new IllegalArgumentException("La revisión solicitada no existe en esta plantilla."));

        if (revision.getEstatusRevision() != FormatoPlantillaRevision.EstatusRevision.BORRADOR) {
            throw new IllegalStateException(
                    "La Rev. " + revision.getNumeroRevision() + " ya fue dictaminada ("
                            + revision.getEstatusRevision().name() + ").");
        }
        if (!revision.getNumeroRevision().equals(plantilla.getRevisionActual())) {
            throw new IllegalStateException(
                    "Solo se puede dictaminar la revisión vigente (Rev. " + plantilla.getRevisionActual() + ").");
        }
        if (revision.getElaboradoPor() != null && revision.getElaboradoPor().getId() != null
                && revision.getElaboradoPor().getId().equals(currentUser.getId())) {
            throw new AccessDeniedException("No puedes dictaminar una revisión que tú elaboraste.");
        }

        LocalDateTime ahora = LocalDateTime.now();
        revision.setEstatusRevision(dictamen);
        revision.setRevisadoPor(currentUser);
        revision.setRevisadoEn(ahora);
        revision.setComentarioRevision(comentario);
        FormatoPlantillaRevision guardada = revisionRepository.save(revision);

        String detalleBitacora;
        if (dictamen == FormatoPlantillaRevision.EstatusRevision.APROBADO) {
            plantilla.setEstatus(FormatoPlantilla.Estatus.APROBADO);
            plantilla.setRevisadoPor(currentUser);
            plantilla.setRevisadoEn(ahora);
            detalleBitacora = String.format("Rev. %d de la plantilla de formato %s dictaminada como APROBADO.",
                    guardada.getNumeroRevision(), plantilla.getCodigo());
        } else {
            FormatoPlantillaRevision ultimaAprobada = revisionRepository
                    .findFirstByPlantilla_IdAndEstatusRevisionAndNumeroRevisionLessThanOrderByNumeroRevisionDesc(
                            plantilla.getId(), FormatoPlantillaRevision.EstatusRevision.APROBADO, guardada.getNumeroRevision())
                    .orElse(null);
            if (ultimaAprobada != null) {
                plantilla.setEsquemaJson(ultimaAprobada.getEsquemaJson());
                plantilla.setRevisionActual(ultimaAprobada.getNumeroRevision());
                plantilla.setEstatus(FormatoPlantilla.Estatus.APROBADO);
                plantilla.setRevisadoPor(ultimaAprobada.getRevisadoPor());
                plantilla.setRevisadoEn(ultimaAprobada.getRevisadoEn());
            } else {
                plantilla.setEstatus(FormatoPlantilla.Estatus.RECHAZADO);
                plantilla.setRevisadoPor(currentUser);
                plantilla.setRevisadoEn(ahora);
            }
            detalleBitacora = String.format("Rev. %d de la plantilla de formato %s dictaminada como RECHAZADO.%s Comentario: %s",
                    guardada.getNumeroRevision(), plantilla.getCodigo(),
                    ultimaAprobada != null
                            ? " El esquema vigente regresa a la Rev. " + ultimaAprobada.getNumeroRevision() + " (aprobada)."
                            : " No hay una Rev. aprobada anterior; la plantilla queda en RECHAZADO.",
                    motivoParaBitacora(comentario));
        }
        plantillaRepository.save(plantilla);

        auditService.registrarEvento(
                currentUser,
                "DICTAMINAR_REVISION_FORMATO_PLANTILLA",
                MODULO_AUDITORIA,
                detalleBitacora,
                "SUCCESS",
                httpReq
        );

        return describirRevision(guardada);
    }

    // =========================================================================
    // AUXILIARES
    // =========================================================================

    static boolean puedeDictaminar(Users usuario) {
        if (usuario == null) {
            return false;
        }
        if (Boolean.TRUE.equals(usuario.getSuperUsuario())) {
            return true;
        }
        String rol = usuario.getRol() != null && usuario.getRol().getNombre() != null
                ? usuario.getRol().getNombre().trim().toUpperCase(Locale.ROOT)
                : "";
        return ROLES_DICTAMEN.contains(rol);
    }

    private FormatoPlantilla buscarActiva(UUID id) {
        return plantillaRepository.findByIdAndActivoTrue(id)
                .orElseThrow(FormatoPlantillaService::plantillaNoEncontrada);
    }

    private static IllegalArgumentException plantillaNoEncontrada() {
        return new IllegalArgumentException("La plantilla solicitada no existe.");
    }

    private static FormatoPlantillaRevision nuevaRevision(
            FormatoPlantilla plantilla,
            int numero,
            String motivo,
            String esquema,
            Users elaboradoPor
    ) {
        return FormatoPlantillaRevision.builder()
                .plantilla(plantilla)
                .numeroRevision(numero)
                .motivoCambio(motivo)
                .esquemaJson(esquema)
                .estatusRevision(FormatoPlantillaRevision.EstatusRevision.BORRADOR)
                .elaboradoPor(elaboradoPor)
                .build();
    }

    /** El esquema debe ser un objeto JSON válido de máximo 500 KB; se guarda tal cual (sin reformatear). */
    String validarEsquemaJson(String esquema) {
        if (esquema == null || esquema.isBlank()) {
            throw new IllegalArgumentException("Captura el esquema JSON de la plantilla.");
        }
        if (esquema.getBytes(StandardCharsets.UTF_8).length > TAMANO_MAXIMO_ESQUEMA_BYTES) {
            throw new IllegalArgumentException("El esquema de la plantilla no puede pasar de 500 KB.");
        }
        JsonNode nodo;
        try {
            nodo = objectMapper.readTree(esquema);
        } catch (JacksonException e) {
            throw new IllegalArgumentException("El esquema de la plantilla no es un JSON válido.");
        }
        if (nodo == null || !nodo.isObject()) {
            throw new IllegalArgumentException("El esquema de la plantilla debe ser un objeto JSON.");
        }
        return esquema.trim();
    }

    static String normalizarCodigo(String codigo) {
        if (codigo == null || codigo.isBlank()) {
            throw new IllegalArgumentException("Indica el código de la plantilla.");
        }
        String limpio = codigo.trim().toUpperCase(Locale.ROOT);
        if (limpio.length() > 40) {
            throw new IllegalArgumentException("El código no puede pasar de 40 caracteres.");
        }
        return limpio;
    }

    private static FormatoPlantillaRevision.EstatusRevision parsearDictamen(String valor) {
        String limpio = valor != null ? valor.trim().toUpperCase(Locale.ROOT) : "";
        return switch (limpio) {
            case "APROBADO" -> FormatoPlantillaRevision.EstatusRevision.APROBADO;
            case "RECHAZADO" -> FormatoPlantillaRevision.EstatusRevision.RECHAZADO;
            default -> throw new IllegalArgumentException("El dictamen debe ser APROBADO o RECHAZADO.");
        };
    }

    private static String textoObligatorio(String valor, String mensaje) {
        if (valor == null || valor.isBlank()) {
            throw new IllegalArgumentException(mensaje);
        }
        return valor.trim();
    }

    private static String textoOpcional(String valor) {
        return valor != null && !valor.isBlank() ? valor.trim() : null;
    }

    private static String motivoParaBitacora(String motivo) {
        String limpio = motivo.replaceAll("\\s+", " ").trim();
        return limpio.length() > LARGO_MAXIMO_MOTIVO_EN_BITACORA
                ? limpio.substring(0, LARGO_MAXIMO_MOTIVO_EN_BITACORA) + "…"
                : limpio;
    }

    private static String nombreCompleto(Users usuario) {
        if (usuario == null) {
            return null;
        }
        String nombre = usuario.getNombre() != null ? usuario.getNombre().trim() : "";
        String apellido = usuario.getApellido() != null ? usuario.getApellido().trim() : "";
        String completo = (nombre + " " + apellido).trim();
        return !completo.isEmpty() ? completo : usuario.getEmail();
    }

    private static Long idUsuario(Users usuario) {
        return usuario != null ? usuario.getId() : null;
    }

    private Map<String, Object> describirPlantilla(FormatoPlantilla p, boolean incluirEsquema) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", p.getId());
        m.put("codigo", p.getCodigo());
        m.put("nombre", p.getNombre());
        m.put("descripcion", p.getDescripcion());
        m.put("revisionActual", p.getRevisionActual());
        m.put("estatus", p.getEstatus() != null ? p.getEstatus().name() : null);
        if (incluirEsquema) {
            m.put("esquemaJson", p.getEsquemaJson());
        }
        m.put("creadoPorId", idUsuario(p.getCreadoPor()));
        m.put("creadoPorNombre", nombreCompleto(p.getCreadoPor()));
        m.put("revisadoPorId", idUsuario(p.getRevisadoPor()));
        m.put("revisadoPorNombre", nombreCompleto(p.getRevisadoPor()));
        m.put("revisadoEn", p.getRevisadoEn());
        m.put("createdAt", p.getCreatedAt());
        m.put("updatedAt", p.getUpdatedAt());
        return m;
    }

    private Map<String, Object> describirRevision(FormatoPlantillaRevision r) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", r.getId());
        m.put("plantillaId", r.getPlantilla() != null ? r.getPlantilla().getId() : null);
        m.put("numeroRevision", r.getNumeroRevision());
        m.put("motivoCambio", r.getMotivoCambio());
        m.put("esquemaJson", r.getEsquemaJson());
        m.put("estatusRevision", r.getEstatusRevision() != null ? r.getEstatusRevision().name() : null);
        m.put("elaboradoPorId", idUsuario(r.getElaboradoPor()));
        m.put("elaboradoPorNombre", nombreCompleto(r.getElaboradoPor()));
        m.put("revisadoPorId", idUsuario(r.getRevisadoPor()));
        m.put("revisadoPorNombre", nombreCompleto(r.getRevisadoPor()));
        m.put("comentarioRevision", r.getComentarioRevision());
        m.put("createdAt", r.getCreatedAt());
        m.put("revisadoEn", r.getRevisadoEn());
        return m;
    }
}
