package com.nexus.backend.service;

import com.nexus.backend.dto.AsignarSupervisorRequest;
import com.nexus.backend.dto.DictamenSupervisionRequest;
import com.nexus.backend.dto.SupervisionAsignacionRequest;
import com.nexus.backend.model.Cotizacion;
import com.nexus.backend.model.SupervisionAsignacion;
import com.nexus.backend.model.Users;
import com.nexus.backend.repository.CotizacionRepository;
import com.nexus.backend.repository.SupervisionAsignacionRepository;
import com.nexus.backend.repository.UserRepository;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

/**
 * Servicio de Negocio para Supervisión y Revisión Cruzada de Cotizaciones.
 *
 * Implementa:
 * - Matriz N:M configurada por Jefa de Ventas / Admin (1 revisora -> 1..N ejecutivas revisadas).
 * - Override puntual de supervisor por cotización (revisorAsignado).
 * - Candado estricto contra auto-supervisión (revisora != ejecutiva autora).
 * - Dictamen técnico/comercial (EN_REVISION, APROBADA, CON_OBSERVACIONES) auditado en PostgreSQL.
 */
@Service
@RequiredArgsConstructor
@Slf4j
@Transactional(readOnly = true)
public class SupervisionService {

    private static final Set<String> ESTATUS_SUPERVISION_FILTRO = Set.of(
            "PENDIENTE_REVISION", "EN_REVISION", "APROBADA", "CON_OBSERVACIONES"
    );

    private static final Set<String> ESTATUS_DICTAMEN_PERMITIDOS = Set.of(
            "EN_REVISION", "APROBADA", "CON_OBSERVACIONES"
    );

    private final SupervisionAsignacionRepository supervisionAsignacionRepository;
    private final CotizacionRepository cotizacionRepository;
    private final UserRepository userRepository;
    private final AuditService auditService;

    /**
     * Determina si el usuario es Jefa de Ventas, Admin o Super Admin.
     */
    public boolean tieneAccesoGlobal(Users usuario) {
        if (usuario == null) return false;
        if (Boolean.TRUE.equals(usuario.getSuperUsuario())) return true;
        if (usuario.getRol() == null || usuario.getRol().getNombre() == null) return false;

        String rol = usuario.getRol().getNombre().trim().toUpperCase();
        return rol.equals("SUPER_ADMIN") || rol.equals("ADMIN") || rol.equals("JEFA_VENTAS");
    }

    /**
     * Verifica si una ejecutiva tiene permiso activo para supervisar una cotización específica
     * (ya sea por override puntual o por la matriz activa, respetando el candado de no auto-supervisión).
     */
    public boolean puedeSupervisarCotizacion(Cotizacion cotizacion, Users usuario) {
        if (cotizacion == null || usuario == null || usuario.getId() == null) {
            return false;
        }
        // Candado obligatorio: nadie supervisa su propia cotización como revisora par
        if (cotizacion.getEjecutiva() != null && usuario.getId().equals(cotizacion.getEjecutiva().getId())) {
            return false;
        }
        if (cotizacion.getRevisorAsignado() != null) {
            return usuario.getId().equals(cotizacion.getRevisorAsignado().getId());
        }
        if (cotizacion.getEjecutiva() == null || cotizacion.getEjecutiva().getId() == null) {
            return false;
        }
        return supervisionAsignacionRepository.existsByRevisoraIdAndEjecutivaRevisadaIdAndActivaTrue(
                usuario.getId(),
                cotizacion.getEjecutiva().getId()
        );
    }

    /**
     * 1. Lista las cotizaciones en bandeja de Supervisión según el rol y reglas vigentes.
     */
    public List<Cotizacion> listarSupervision(
            String criterio,
            String estatusSupervision,
            boolean excluirBorradores,
            Users currentUser
    ) {
        String filtro = (criterio != null && !criterio.trim().isEmpty()) ? criterio.trim() : null;

        String estSup = null;
        if (estatusSupervision != null && !estatusSupervision.trim().isEmpty()) {
            String normalizado = estatusSupervision.trim().toUpperCase();
            if (!"TODAS".equals(normalizado) && !"TODOS".equals(normalizado)) {
                if (!ESTATUS_SUPERVISION_FILTRO.contains(normalizado)) {
                    throw new IllegalArgumentException(
                            "Filtro estatusSupervision inválido: " + estatusSupervision
                    );
                }
                estSup = normalizado;
            }
        }

        if (tieneAccesoGlobal(currentUser)) {
            return cotizacionRepository.buscarSupervisionGlobal(filtro, estSup, excluirBorradores);
        }

        return cotizacionRepository.buscarSupervisionPorRevisora(
                currentUser.getId(),
                filtro,
                estSup,
                excluirBorradores
        );
    }

    /**
     * 2A. Lista todas las reglas activas de la matriz de supervisión (Solo Jefa de Ventas / Admin / Super Admin).
     */
    public List<SupervisionAsignacion> listarAsignacionesActivas(Users currentUser) {
        if (!tieneAccesoGlobal(currentUser)) {
            throw new AccessDeniedException("Solo la Jefa de Ventas o Administración pueden consultar la matriz global de supervisión.");
        }
        return supervisionAsignacionRepository.findAllByActivaTrueOrderByCreatedAtDesc();
    }

    /**
     * Lista las asignaciones donde el usuario actual participa como revisora.
     */
    public List<SupervisionAsignacion> listarMisAsignaciones(Users currentUser) {
        return supervisionAsignacionRepository.findByRevisoraIdAndActivaTrueOrderByCreatedAtDesc(currentUser.getId());
    }

    /**
     * Lista el personal comercial activo disponible para configurar la matriz de supervisión.
     */
    public List<Users> listarEjecutivasComerciales(Users currentUser) {
        if (!tieneAccesoGlobal(currentUser)) {
            throw new AccessDeniedException("Solo la Jefa de Ventas o Administración pueden consultar el catálogo de supervisoras.");
        }
        return userRepository.findAll().stream()
                .filter(u -> Boolean.TRUE.equals(u.getActivo()))
                .filter(u -> {
                    if (u.getRol() == null || u.getRol().getNombre() == null) return false;
                    String r = u.getRol().getNombre().trim().toUpperCase();
                    return r.equals("EJECUTIVA") || r.equals("EJECUTIVA_VENTAS") || r.equals("JEFA_VENTAS");
                })
                .toList();
    }

    /**
     * 2B. Crea o reactiva 1 o varias asignaciones de supervisión para una ejecutiva revisora.
     */
    @Transactional
    public List<SupervisionAsignacion> guardarAsignaciones(
            SupervisionAsignacionRequest req,
            Users currentUser,
            HttpServletRequest httpReq
    ) {
        if (!tieneAccesoGlobal(currentUser)) {
            throw new AccessDeniedException("Solo la Jefa de Ventas o Administración pueden configurar asignaciones de supervisión.");
        }
        if (req.getRevisoraId() == null) {
            throw new IllegalArgumentException("El ID de la ejecutiva revisora es obligatorio.");
        }

        Set<Long> revisadasIds = new LinkedHashSet<>();
        if (req.getEjecutivasRevisadasIds() != null) {
            for (Long id : req.getEjecutivasRevisadasIds()) {
                if (id != null) {
                    revisadasIds.add(id);
                }
            }
        }
        if (req.getEjecutivaRevisadaId() != null) {
            revisadasIds.add(req.getEjecutivaRevisadaId());
        }

        boolean modoReemplazo = Boolean.TRUE.equals(req.getReemplazar());
        if (revisadasIds.isEmpty() && !modoReemplazo) {
            throw new IllegalArgumentException("Debe seleccionar al menos una ejecutiva a supervisar.");
        }

        if (revisadasIds.contains(req.getRevisoraId())) {
            throw new IllegalArgumentException("Candado de seguridad: Una ejecutiva no puede ser asignada para supervisarse a sí misma.");
        }

        Users revisora = userRepository.findById(req.getRevisoraId())
                .orElseThrow(() -> new IllegalArgumentException("La ejecutiva revisora seleccionada no existe."));
        if (Boolean.FALSE.equals(revisora.getActivo())) {
            throw new IllegalArgumentException("La ejecutiva revisora seleccionada se encuentra inactiva.");
        }

        if (modoReemplazo) {
            List<SupervisionAsignacion> actuales = supervisionAsignacionRepository
                    .findByRevisoraIdAndActivaTrueOrderByCreatedAtDesc(revisora.getId());
            for (SupervisionAsignacion actual : actuales) {
                if (!revisadasIds.contains(actual.getEjecutivaRevisada().getId())) {
                    actual.setActiva(false);
                    supervisionAsignacionRepository.save(actual);
                }
            }
        }

        for (Long revisadaId : revisadasIds) {
            Users revisada = userRepository.findById(revisadaId)
                    .orElseThrow(() -> new IllegalArgumentException("La ejecutiva a revisar con ID " + revisadaId + " no existe."));
            if (Boolean.FALSE.equals(revisada.getActivo())) {
                throw new IllegalArgumentException("La ejecutiva " + revisada.getNombre() + " se encuentra inactiva.");
            }

            SupervisionAsignacion asignacion = supervisionAsignacionRepository
                    .findByRevisoraIdAndEjecutivaRevisadaId(revisora.getId(), revisada.getId())
                    .map(existente -> {
                        existente.setActiva(true);
                        existente.setAsignadaPor(currentUser);
                        return existente;
                    })
                    .orElseGet(() -> SupervisionAsignacion.builder()
                            .revisora(revisora)
                            .ejecutivaRevisada(revisada)
                            .asignadaPor(currentUser)
                            .activa(true)
                            .build());

            supervisionAsignacionRepository.save(asignacion);
        }

        List<SupervisionAsignacion> vigentes = supervisionAsignacionRepository
                .findByRevisoraIdAndActivaTrueOrderByCreatedAtDesc(revisora.getId());

        String nombresRevisadas = vigentes.stream()
                .map(a -> a.getEjecutivaRevisada().getNombre() + " " + a.getEjecutivaRevisada().getApellido())
                .collect(Collectors.joining(", "));

        auditService.registrarEvento(
                currentUser,
                "ASIGNACION_SUPERVISION",
                "COTIZACIONES",
                String.format("Configuración de supervisión para revisora %s %s -> [%s]",
                        revisora.getNombre(), revisora.getApellido(),
                        nombresRevisadas.isEmpty() ? "Sin asignaciones activas" : nombresRevisadas),
                "SUCCESS",
                httpReq
        );

        return vigentes;
    }

    /**
     * 2C. Desactiva una regla de asignación de supervisión por su UUID.
     */
    @Transactional
    public void desactivarAsignacion(UUID asignacionId, Users currentUser, HttpServletRequest httpReq) {
        if (!tieneAccesoGlobal(currentUser)) {
            throw new AccessDeniedException("Solo la Jefa de Ventas o Administración pueden eliminar asignaciones de supervisión.");
        }

        SupervisionAsignacion asignacion = supervisionAsignacionRepository.findById(asignacionId)
                .orElseThrow(() -> new IllegalArgumentException("La asignación de supervisión no existe."));

        asignacion.setActiva(false);
        supervisionAsignacionRepository.save(asignacion);

        auditService.registrarEvento(
                currentUser,
                "ASIGNACION_SUPERVISION",
                "COTIZACIONES",
                String.format("Desactivación de regla de supervisión: %s %s dejó de supervisar a %s %s",
                        asignacion.getRevisora().getNombre(), asignacion.getRevisora().getApellido(),
                        asignacion.getEjecutivaRevisada().getNombre(), asignacion.getEjecutivaRevisada().getApellido()),
                "WARN",
                httpReq
        );
    }

    /**
     * Determina si el dictamen de supervisión ya está cerrado (ADR-002 Adenda / R11).
     * Se considera cerrado cuando el dictamen es APROBADA y la Jefa ya tomó decisión
     * (autorizadaPor != null o estatus APROBADA/RECHAZADA).
     */
    public boolean esDictamenCerrado(Cotizacion c) {
        if (c == null) {
            return false;
        }
        String estatusSup = (c.getEstatusSupervision() != null && !c.getEstatusSupervision().isBlank())
                ? c.getEstatusSupervision().trim().toUpperCase()
                : "PENDIENTE_REVISION";
        if (!"APROBADA".equals(estatusSup)) {
            return false;
        }
        String estatusCot = (c.getEstatus() != null && !c.getEstatus().isBlank())
                ? c.getEstatus().trim().toUpperCase()
                : "PENDIENTE";
        return c.getAutorizadaPor() != null
                || "APROBADA".equals(estatusCot)
                || "RECHAZADA".equals(estatusCot);
    }

    private void verificarDictamenNoCerrado(Cotizacion cotizacion, Users currentUser, String accion, HttpServletRequest httpReq) {
        if (esDictamenCerrado(cotizacion)) {
            String folio = cotizacion.getFolio() != null ? cotizacion.getFolio() : "S/F";
            auditService.registrarEvento(
                    currentUser,
                    "INTENTO_DICTAMEN_CERRADO",
                    "COTIZACIONES",
                    String.format("Intento bloqueado (%s) sobre cotización cerrada %s por %s.",
                            accion, folio, currentUser != null ? currentUser.getEmail() : "N/D"),
                    "WARN",
                    httpReq
            );
            throw new DictamenCerradoException(String.format(
                    "La revisión de %s ya está cerrada: tiene dictamen APROBADA y ya fue autorizada o rechazada. "
                            + "Para revisarla de nuevo hay que editar la cotización; al guardar regresa a PENDIENTE y la revisión se reinicia.",
                    folio
            ));
        }
    }

    /**
     * 3. Asigna o limpia una supervisora puntual (override) en una cotización específica.
     */
    @Transactional
    public Cotizacion asignarSupervisorPuntual(
            UUID cotizacionId,
            AsignarSupervisorRequest req,
            Users currentUser,
            HttpServletRequest httpReq
    ) {
        if (!tieneAccesoGlobal(currentUser)) {
            throw new AccessDeniedException("Solo la Jefa de Ventas o Administración pueden reasignar el supervisor puntual de una cotización.");
        }

        Cotizacion cotizacion = cotizacionRepository.findById(cotizacionId)
                .orElseThrow(() -> new IllegalArgumentException("La cotización no existe."));

        verificarDictamenNoCerrado(cotizacion, currentUser, "asignar-supervisor", httpReq);

        Long revisorId = (req != null) ? req.getRevisorId() : null;
        String detalleAudit;

        if (revisorId == null) {
            cotizacion.setRevisorAsignado(null);
            detalleAudit = String.format("Se removió el supervisor puntual de la cotización %s (vuelve a matriz general).",
                    cotizacion.getFolio());
        } else {
            if (cotizacion.getEjecutiva() != null && revisorId.equals(cotizacion.getEjecutiva().getId())) {
                throw new IllegalArgumentException("Candado de seguridad: Una ejecutiva nunca puede ser asignada como supervisora de su propia cotización.");
            }
            Users revisor = userRepository.findById(revisorId)
                    .orElseThrow(() -> new IllegalArgumentException("El usuario supervisor indicado no existe."));
            if (Boolean.FALSE.equals(revisor.getActivo())) {
                throw new IllegalArgumentException("No se puede asignar como supervisora a una cuenta inactiva.");
            }
            cotizacion.setRevisorAsignado(revisor);
            detalleAudit = String.format("Cotización %s asignada puntualmente para supervisión a %s %s (%s).",
                    cotizacion.getFolio(), revisor.getNombre(), revisor.getApellido(), revisor.getEmail());
        }

        Cotizacion guardada = cotizacionRepository.save(cotizacion);

        auditService.registrarEvento(
                currentUser,
                "ASIGNACION_SUPERVISION",
                "COTIZACIONES",
                detalleAudit,
                "INFO",
                httpReq
        );

        return guardada;
    }

    /**
     * 4. Registra el dictamen de supervisión (EN_REVISION, APROBADA, CON_OBSERVACIONES) sobre una cotización.
     */
    @Transactional
    public Cotizacion dictaminarSupervision(
            UUID cotizacionId,
            DictamenSupervisionRequest req,
            Users currentUser,
            HttpServletRequest httpReq
    ) {
        Cotizacion cotizacion = cotizacionRepository.findById(cotizacionId)
                .orElseThrow(() -> new IllegalArgumentException("La cotización no existe."));

        // Candado estricto: bloqueo de auto-supervisión (403 Forbidden)
        if (cotizacion.getEjecutiva() != null && cotizacion.getEjecutiva().getId().equals(currentUser.getId())) {
            throw new AccessDeniedException("Candado de seguridad: No está permitido supervisar, aprobar u observar tu propia cotización.");
        }

        // Verificar que tenga acceso global (Jefa/Admin/SuperAdmin) o asignación activa sobre esta cotización
        if (!tieneAccesoGlobal(currentUser) && !puedeSupervisarCotizacion(cotizacion, currentUser)) {
            throw new AccessDeniedException("No tienes permisos ni asignación activa para supervisar esta cotización.");
        }

        // Verificar bloqueo por dictamen cerrado (409) antes de validar el cuerpo de la petición
        verificarDictamenNoCerrado(cotizacion, currentUser, "supervisar", httpReq);

        String nuevoEstatus = (req.getEstatusSupervision() != null)
                ? req.getEstatusSupervision().trim().toUpperCase()
                : "";

        if (!ESTATUS_DICTAMEN_PERMITIDOS.contains(nuevoEstatus)) {
            throw new IllegalArgumentException(
                    "Estatus de supervisión no permitido. Use: EN_REVISION, APROBADA o CON_OBSERVACIONES."
            );
        }

        String observaciones = (req.getObservaciones() != null && !req.getObservaciones().trim().isEmpty())
                ? req.getObservaciones().trim()
                : null;

        if ("CON_OBSERVACIONES".equals(nuevoEstatus) && observaciones == null) {
            throw new IllegalArgumentException(
                    "Las observaciones son obligatorias cuando el dictamen es CON_OBSERVACIONES."
            );
        }

        cotizacion.setEstatusSupervision(nuevoEstatus);
        cotizacion.setObservacionesSupervision(observaciones);
        cotizacion.setSupervisadaPor(currentUser);
        cotizacion.setFechaSupervision(LocalDateTime.now());

        Cotizacion guardada = cotizacionRepository.save(cotizacion);

        String nivelLog = "APROBADA".equals(nuevoEstatus)
                ? "SUCCESS"
                : ("CON_OBSERVACIONES".equals(nuevoEstatus) ? "WARN" : "INFO");

        auditService.registrarEvento(
                currentUser,
                "SUPERVISION_COTIZACION",
                "COTIZACIONES",
                String.format("Dictamen de supervisión [%s] en cotización %s (Autora: %s).%s",
                        nuevoEstatus,
                        guardada.getFolio(),
                        guardada.getEjecutiva() != null ? guardada.getEjecutiva().getEmail() : "N/D",
                        observaciones != null ? " Obs: " + observaciones : ""),
                nivelLog,
                httpReq
        );

        return guardada;
    }

    public static class DictamenCerradoException extends RuntimeException {
        public DictamenCerradoException(String message) {
            super(message);
        }
    }
}
