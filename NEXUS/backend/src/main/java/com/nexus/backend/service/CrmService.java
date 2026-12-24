package com.nexus.backend.service;

import com.nexus.backend.dto.CrmInteraccionRequest;
import com.nexus.backend.dto.RenovarSeguimientoRequest;
import com.nexus.backend.dto.SeguimientoRemuestreoRequest;
import com.nexus.backend.dto.VincularCotizacionCrmRequest;
import com.nexus.backend.model.Client;
import com.nexus.backend.model.Cotizacion;
import com.nexus.backend.model.CrmInteraccion;
import com.nexus.backend.model.CrmNotificacion;
import com.nexus.backend.model.ModeloCotizacion;
import com.nexus.backend.model.SeguimientoRemuestreo;
import com.nexus.backend.model.Users;
import com.nexus.backend.repository.CrmInteraccionRepository;
import com.nexus.backend.repository.CrmNotificacionRepository;
import com.nexus.backend.repository.ModeloCotizacionRepository;
import com.nexus.backend.repository.SeguimientoRemuestreoRepository;
import com.nexus.backend.repository.UserRepository;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;

/**
 * Servicio de Negocio para la Fase 1 del Módulo CRM:
 * - Seguimientos de vencimientos de acreditaciones y re-muestreo.
 * - Bitácora de interacciones comerciales.
 * - Bandeja de notificaciones In-App.
 *
 * Aplica aislamiento estricto por rol (anti-IDOR) y registro en AuditService.
 */
@Service
@RequiredArgsConstructor
@Slf4j
@Transactional(readOnly = true)
public class CrmService {

    private static final Set<String> PERIODICIDADES_VALIDAS = Set.of(
            "MENSUAL", "BIMESTRAL", "TRIMESTRAL", "SEMESTRAL", "ANUAL", "PERSONALIZADA"
    );

    private static final Set<String> ESTATUS_CRM_VALIDOS = Set.of(
            "VIGENTE", "PROXIMO_VENCER", "URGENTE", "VENCIDO", "CONTACTADO", "RECOTIZADO", "PAUSADO"
    );

    private static final Set<String> TIPOS_CONTACTO_VALIDOS = Set.of(
            "LLAMADA", "WHATSAPP", "CORREO", "VISITA"
    );

    private static final DateTimeFormatter FORMATO_VENCIMIENTO_BITACORA = DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm");

    private final SeguimientoRemuestreoRepository seguimientoRepository;
    private final CrmInteraccionRepository interaccionRepository;
    private final CrmNotificacionRepository notificacionRepository;
    private final ClientService clientService;
    private final CotizacionService cotizacionService;
    private final ModeloCotizacionRepository modeloRepository;
    private final UserRepository userRepository;
    private final CrmAlertaSchedulerService alertaSchedulerService;
    private final GoogleCalendarService googleCalendarService;
    private final AuditService auditService;

    public boolean tieneAccesoGlobal(Users usuario) {
        if (usuario == null) return false;
        if (Boolean.TRUE.equals(usuario.getSuperUsuario())) return true;
        if (usuario.getRol() == null || usuario.getRol().getNombre() == null) return false;
        String rol = usuario.getRol().getNombre().trim().toUpperCase();
        return rol.equals("SUPER_ADMIN") || rol.equals("ADMIN") || rol.equals("JEFA_VENTAS");
    }

    // =========================================================================
    // 1. SEGUIMIENTOS DE RE-MUESTREO
    // =========================================================================

    public Map<String, Object> listarSeguimientos(
            String criterio,
            String estatus,
            String matriz,
            Users currentUser
    ) {
        boolean global = tieneAccesoGlobal(currentUser);
        Long ejecutivaFiltro = global ? null : currentUser.getId();

        String filtroNorm = (criterio != null && !criterio.trim().isEmpty()) ? criterio.trim() : null;
        String estatusNorm = normalizarFiltroCatalogo(estatus);
        String matrizNorm = normalizarFiltroCatalogo(matriz);

        List<SeguimientoRemuestreo> seguimientos = seguimientoRepository.buscarSeguimientos(
                ejecutivaFiltro,
                filtroNorm,
                estatusNorm,
                matrizNorm
        );

        Map<String, Object> kpis = calcularKpisDesdePostgres(ejecutivaFiltro);

        Map<String, Object> respuesta = new LinkedHashMap<>();
        respuesta.put("seguimientos", seguimientos);
        respuesta.put("kpis", kpis);
        return respuesta;
    }

    @Transactional
    public SeguimientoRemuestreo crearSeguimiento(
            SeguimientoRemuestreoRequest req,
            Users currentUser,
            HttpServletRequest httpReq
    ) {
        if (req.getClienteId() == null) {
            throw new IllegalArgumentException("El cliente es obligatorio para registrar un seguimiento de monitoreo.");
        }
        if (req.getNombreServicio() == null || req.getNombreServicio().isBlank()) {
            throw new IllegalArgumentException("El nombre del servicio es obligatorio.");
        }
        if (req.getFechaUltimoServicio() == null) {
            throw new IllegalArgumentException("La fecha del último servicio es obligatoria.");
        }

        // Anti-IDOR: validar que el cliente exista y pertenezca a la cartera
        Client cliente = clientService.buscarPorId(req.getClienteId(), currentUser)
                .orElseThrow(() -> new IllegalArgumentException("El cliente especificado no existe o no pertenece a tu cartera."));

        // Ejecutiva responsable: roles globales pueden asignar; ejecutiva siempre se asigna a sí misma
        Users responsable = currentUser;
        if (req.getEjecutivaId() != null) {
            if (!tieneAccesoGlobal(currentUser) && !req.getEjecutivaId().equals(currentUser.getId())) {
                throw new AccessDeniedException("Solo la Jefa de Ventas o Administración pueden asignar seguimientos a otra ejecutiva.");
            }
            responsable = userRepository.findById(req.getEjecutivaId())
                    .orElseThrow(() -> new IllegalArgumentException("La ejecutiva responsable indicada no existe."));
            if (Boolean.FALSE.equals(responsable.getActivo())) {
                throw new IllegalArgumentException("No se puede asignar un seguimiento a una cuenta inactiva.");
            }
        }

        ModeloCotizacion modelo = null;
        if (req.getModeloId() != null) {
            modelo = modeloRepository.findById(req.getModeloId())
                    .orElseThrow(() -> new IllegalArgumentException("El modelo analítico especificado no existe."));
        }

        Cotizacion cotizacionOrigen = null;
        if (req.getCotizacionOrigenId() != null) {
            cotizacionOrigen = cotizacionService.buscarPorId(req.getCotizacionOrigenId(), currentUser)
                    .orElseThrow(() -> new IllegalArgumentException("La cotización origen no existe o no pertenece a tu cartera."));
        }

        String periodicidad = normalizarPeriodicidad(req.getPeriodicidad());
        int diasPeriodicidad = resolverDiasPeriodicidad(periodicidad, req.getDiasPeriodicidad());
        int diasAnticipacion = (req.getDiasAnticipacion() != null && req.getDiasAnticipacion() > 0)
                ? req.getDiasAnticipacion()
                : 30;

        LocalDate fechaUltimo = req.getFechaUltimoServicio();
        LocalDate fechaVencimiento = (req.getFechaVencimiento() != null)
                ? req.getFechaVencimiento()
                : fechaUltimo.plusDays(diasPeriodicidad);
        LocalTime horaSolicitada = parsearHoraVencimiento(req.getHoraVencimiento());
        LocalTime horaVencimiento = horaSolicitada != null ? horaSolicitada : SeguimientoRemuestreo.HORA_VENCIMIENTO_DEFAULT;

        String matriz = (req.getMatriz() != null && !req.getMatriz().isBlank())
                ? req.getMatriz().trim().toUpperCase()
                : (modelo != null ? modelo.getMatriz() : null);

        String norma = (req.getNorma() != null && !req.getNorma().isBlank())
                ? req.getNorma().trim()
                : (modelo != null ? modelo.getNorma() : null);

        String estatusInicial;
        if (req.getEstatusCrm() != null && !req.getEstatusCrm().isBlank()) {
            String pedido = req.getEstatusCrm().trim().toUpperCase();
            if (!ESTATUS_CRM_VALIDOS.contains(pedido)) {
                throw new IllegalArgumentException("Estatus de monitoreo no permitido: " + pedido);
            }
            estatusInicial = "PAUSADO".equals(pedido)
                    ? "PAUSADO"
                    : alertaSchedulerService.calcularEstatusSemaforo(fechaVencimiento, horaVencimiento, diasAnticipacion);
        } else {
            estatusInicial = alertaSchedulerService.calcularEstatusSemaforo(fechaVencimiento, horaVencimiento, diasAnticipacion);
        }

        SeguimientoRemuestreo seguimiento = SeguimientoRemuestreo.builder()
                .cliente(cliente)
                .ejecutiva(responsable)
                .modelo(modelo)
                .cotizacionOrigen(cotizacionOrigen)
                .nombreServicio(req.getNombreServicio().trim())
                .matriz(matriz)
                .norma(norma)
                .periodicidad(periodicidad)
                .diasPeriodicidad(diasPeriodicidad)
                .fechaUltimoServicio(fechaUltimo)
                .fechaVencimiento(fechaVencimiento)
                .horaVencimiento(horaVencimiento)
                .diasAnticipacion(diasAnticipacion)
                .estatusCrm(estatusInicial)
                .ultimoHitoNotificado(null)
                .notasComerciales(req.getNotasComerciales() != null ? req.getNotasComerciales().trim() : null)
                .activo(true)
                .build();

        SeguimientoRemuestreo guardado = seguimientoRepository.save(seguimiento);
        guardado = sincronizarSeguimientoGoogle(guardado);

        auditService.registrarEvento(
                currentUser,
                "CREAR_SEGUIMIENTO_CRM",
                "CRM",
                String.format("Seguimiento '%s' creado para cliente %s (vence %s, responsable: %s).",
                        guardado.getNombreServicio(),
                        cliente.getRazonSocial(),
                        describirVencimiento(guardado),
                        responsable.getEmail()),
                "SUCCESS",
                httpReq
        );

        return guardado;
    }

    @Transactional
    public SeguimientoRemuestreo actualizarSeguimiento(
            UUID id,
            SeguimientoRemuestreoRequest req,
            Users currentUser,
            HttpServletRequest httpReq
    ) {
        SeguimientoRemuestreo existente = obtenerYValidarAccesoSeguimiento(id, currentUser);
        LocalDate fechaVencPrev = existente.getFechaVencimiento();
        LocalTime horaVencPrev = existente.getHoraVencimiento();

        if (req.getClienteId() != null && !req.getClienteId().equals(existente.getCliente().getId())) {
            Client cliente = clientService.buscarPorId(req.getClienteId(), currentUser)
                    .orElseThrow(() -> new IllegalArgumentException("El cliente especificado no existe o no pertenece a tu cartera."));
            existente.setCliente(cliente);
        }

        if (req.getEjecutivaId() != null && !req.getEjecutivaId().equals(existente.getEjecutiva().getId())) {
            if (!tieneAccesoGlobal(currentUser)) {
                throw new AccessDeniedException("Solo la Jefa de Ventas o Administración pueden reasignar el responsable del seguimiento.");
            }
            Users nuevaEjecutiva = userRepository.findById(req.getEjecutivaId())
                    .orElseThrow(() -> new IllegalArgumentException("La ejecutiva responsable indicada no existe."));
            if (Boolean.FALSE.equals(nuevaEjecutiva.getActivo())) {
                throw new IllegalArgumentException("No se puede reasignar a una cuenta inactiva.");
            }
            existente.setEjecutiva(nuevaEjecutiva);
        }

        if (req.getModeloId() != null) {
            ModeloCotizacion modelo = modeloRepository.findById(req.getModeloId())
                    .orElseThrow(() -> new IllegalArgumentException("El modelo analítico especificado no existe."));
            existente.setModelo(modelo);
        }

        if (req.getNombreServicio() != null && !req.getNombreServicio().isBlank()) {
            existente.setNombreServicio(req.getNombreServicio().trim());
        }
        if (req.getMatriz() != null) {
            existente.setMatriz(req.getMatriz().isBlank() ? null : req.getMatriz().trim().toUpperCase());
        }
        if (req.getNorma() != null) {
            existente.setNorma(req.getNorma().isBlank() ? null : req.getNorma().trim());
        }

        boolean recalcularVencimiento = false;
        if (req.getPeriodicidad() != null && !req.getPeriodicidad().isBlank()) {
            String nuevaPeriodicidad = normalizarPeriodicidad(req.getPeriodicidad());
            existente.setPeriodicidad(nuevaPeriodicidad);
            int dias = resolverDiasPeriodicidad(nuevaPeriodicidad, req.getDiasPeriodicidad());
            existente.setDiasPeriodicidad(dias);
            recalcularVencimiento = true;
        } else if (req.getDiasPeriodicidad() != null && req.getDiasPeriodicidad() > 0) {
            existente.setDiasPeriodicidad(req.getDiasPeriodicidad());
            recalcularVencimiento = true;
        }

        if (req.getFechaUltimoServicio() != null) {
            existente.setFechaUltimoServicio(req.getFechaUltimoServicio());
            recalcularVencimiento = true;
        }

        if (req.getFechaVencimiento() != null) {
            existente.setFechaVencimiento(req.getFechaVencimiento());
        } else if (recalcularVencimiento) {
            existente.setFechaVencimiento(existente.getFechaUltimoServicio().plusDays(existente.getDiasPeriodicidad()));
        }

        // Hora: null o vacía conserva la actual; si el registro no tenía, queda en 09:00 h
        LocalTime nuevaHora = parsearHoraVencimiento(req.getHoraVencimiento());
        if (nuevaHora != null) {
            existente.setHoraVencimiento(nuevaHora);
        } else if (existente.getHoraVencimiento() == null) {
            existente.setHoraVencimiento(SeguimientoRemuestreo.HORA_VENCIMIENTO_DEFAULT);
        }

        if (req.getDiasAnticipacion() != null && req.getDiasAnticipacion() > 0) {
            existente.setDiasAnticipacion(req.getDiasAnticipacion());
        }

        if (req.getNotasComerciales() != null) {
            existente.setNotasComerciales(req.getNotasComerciales().trim());
        }

        if (req.getActivo() != null) {
            existente.setActivo(req.getActivo());
        }

        if (req.getEstatusCrm() != null && !req.getEstatusCrm().isBlank()) {
            String nuevoEstatus = req.getEstatusCrm().trim().toUpperCase();
            if (!ESTATUS_CRM_VALIDOS.contains(nuevoEstatus)) {
                throw new IllegalArgumentException("Estatus de monitoreo no permitido: " + nuevoEstatus);
            }
            existente.setEstatusCrm(nuevoEstatus);
        } else if ((!Objects.equals(fechaVencPrev, existente.getFechaVencimiento())
                        || !Objects.equals(horaVencPrev, existente.getHoraVencimiento()))
                && !"PAUSADO".equalsIgnoreCase(existente.getEstatusCrm())
                && !"RECOTIZADO".equalsIgnoreCase(existente.getEstatusCrm())) {
            String estatusCalc = alertaSchedulerService.calcularEstatusSemaforo(
                    existente.getFechaVencimiento(), existente.getHoraVencimiento(), existente.getDiasAnticipacion());
            if (!"CONTACTADO".equalsIgnoreCase(existente.getEstatusCrm()) || "VENCIDO".equals(estatusCalc)) {
                existente.setEstatusCrm(estatusCalc);
            }
            if ("VIGENTE".equals(estatusCalc)) {
                existente.setUltimoHitoNotificado(null);
            }
        }

        SeguimientoRemuestreo actualizado = seguimientoRepository.save(existente);
        actualizado = sincronizarSeguimientoGoogle(actualizado);

        auditService.registrarEvento(
                currentUser,
                "ACTUALIZAR_SEGUIMIENTO_CRM",
                "CRM",
                String.format("Actualización de seguimiento '%s' (%s). Vencimiento: %s, estatus: %s.",
                        actualizado.getNombreServicio(),
                        actualizado.getCliente() != null ? actualizado.getCliente().getRazonSocial() : "N/D",
                        describirVencimiento(actualizado),
                        actualizado.getEstatusCrm()),
                "INFO",
                httpReq
        );

        return actualizado;
    }

    @Transactional
    public SeguimientoRemuestreo renovarCiclo(
            UUID id,
            RenovarSeguimientoRequest req,
            Users currentUser,
            HttpServletRequest httpReq
    ) {
        SeguimientoRemuestreo existente = obtenerYValidarAccesoSeguimiento(id, currentUser);

        if (req != null && req.getPeriodicidad() != null && !req.getPeriodicidad().isBlank()) {
            String nuevaPeriodicidad = normalizarPeriodicidad(req.getPeriodicidad());
            existente.setPeriodicidad(nuevaPeriodicidad);
            existente.setDiasPeriodicidad(resolverDiasPeriodicidad(nuevaPeriodicidad, req.getDiasPeriodicidad()));
        } else if (req != null && req.getDiasPeriodicidad() != null && req.getDiasPeriodicidad() > 0) {
            existente.setDiasPeriodicidad(req.getDiasPeriodicidad());
        }

        LocalDate nuevaFechaUltimo = (req != null && req.getFechaUltimoServicio() != null)
                ? req.getFechaUltimoServicio()
                : LocalDate.now();
        LocalDate nuevaFechaVenc = (req != null && req.getFechaVencimiento() != null)
                ? req.getFechaVencimiento()
                : nuevaFechaUltimo.plusDays(existente.getDiasPeriodicidad());

        existente.setFechaUltimoServicio(nuevaFechaUltimo);
        existente.setFechaVencimiento(nuevaFechaVenc);
        // La hora de vencimiento se conserva entre ciclos (09:00 h si el registro no tenía)
        if (existente.getHoraVencimiento() == null) {
            existente.setHoraVencimiento(SeguimientoRemuestreo.HORA_VENCIMIENTO_DEFAULT);
        }
        existente.setUltimoHitoNotificado(null);
        existente.setEstatusCrm("VIGENTE");

        if (req != null && req.getNotasComerciales() != null) {
            existente.setNotasComerciales(req.getNotasComerciales().trim());
        }

        SeguimientoRemuestreo renovado = seguimientoRepository.save(existente);
        renovado = sincronizarSeguimientoGoogle(renovado);

        auditService.registrarEvento(
                currentUser,
                "RENOVAR_CICLO_CRM",
                "CRM",
                String.format("Ciclo renovado para '%s' (%s). Nuevo último servicio: %s, nuevo vencimiento: %s.",
                        renovado.getNombreServicio(),
                        renovado.getCliente() != null ? renovado.getCliente().getRazonSocial() : "N/D",
                        renovado.getFechaUltimoServicio(),
                        describirVencimiento(renovado)),
                "SUCCESS",
                httpReq
        );

        return renovado;
    }

    @Transactional
    public SeguimientoRemuestreo vincularCotizacion(
            UUID id,
            VincularCotizacionCrmRequest req,
            Users currentUser,
            HttpServletRequest httpReq
    ) {
        SeguimientoRemuestreo existente = obtenerYValidarAccesoSeguimiento(id, currentUser);

        Cotizacion cotizacion = cotizacionService.buscarPorId(req.getCotizacionId(), currentUser)
                .orElseThrow(() -> new IllegalArgumentException("La cotización indicada no existe o no pertenece a tu cartera."));

        existente.setCotizacionOrigen(cotizacion);
        existente.setEstatusCrm("RECOTIZADO");

        SeguimientoRemuestreo actualizado = seguimientoRepository.save(existente);
        actualizado = sincronizarSeguimientoGoogle(actualizado);

        auditService.registrarEvento(
                currentUser,
                "VINCULAR_COTIZACION_CRM",
                "CRM",
                String.format("Seguimiento '%s' vinculado a cotización %s (estatus: RECOTIZADO).",
                        actualizado.getNombreServicio(), cotizacion.getFolio()),
                "SUCCESS",
                httpReq
        );

        return actualizado;
    }

    // =========================================================================
    // 2. BITÁCORA DE INTERACCIONES
    // =========================================================================

    public List<CrmInteraccion> listarInteracciones(UUID seguimientoId, Users currentUser) {
        obtenerYValidarAccesoSeguimiento(seguimientoId, currentUser);
        return interaccionRepository.findBySeguimientoIdOrderByCreatedAtDesc(seguimientoId);
    }

    @Transactional
    public CrmInteraccion registrarInteraccion(
            UUID seguimientoId,
            CrmInteraccionRequest req,
            Users currentUser,
            HttpServletRequest httpReq
    ) {
        SeguimientoRemuestreo seguimiento = obtenerYValidarAccesoSeguimiento(seguimientoId, currentUser);

        String tipoContacto = req.getTipoContacto().trim().toUpperCase();
        if (!TIPOS_CONTACTO_VALIDOS.contains(tipoContacto)) {
            throw new IllegalArgumentException("Tipo de contacto no permitido. Use: LLAMADA, WHATSAPP, CORREO o VISITA.");
        }

        CrmInteraccion interaccion = CrmInteraccion.builder()
                .seguimiento(seguimiento)
                .ejecutiva(currentUser)
                .tipoContacto(tipoContacto)
                .resultado(req.getResultado().trim().toUpperCase())
                .comentario(req.getComentario().trim())
                .proximaFechaContacto(req.getProximaFechaContacto())
                .build();

        CrmInteraccion guardada = interaccionRepository.save(interaccion);
        if (guardada.getProximaFechaContacto() != null) {
            String googleEventId = googleCalendarService.sincronizarInteraccion(guardada);
            if (!Objects.equals(guardada.getGoogleEventId(), googleEventId)) {
                guardada.setGoogleEventId(googleEventId);
                guardada = interaccionRepository.save(guardada);
            }
        }

        if (!"RECOTIZADO".equalsIgnoreCase(seguimiento.getEstatusCrm())) {
            seguimiento.setEstatusCrm("CONTACTADO");
            seguimientoRepository.save(seguimiento);
        }

        auditService.registrarEvento(
                currentUser,
                "CONTACTO_CRM",
                "CRM",
                String.format("Contacto [%s / %s] registrado en seguimiento '%s' (%s).",
                        guardada.getTipoContacto(),
                        guardada.getResultado(),
                        seguimiento.getNombreServicio(),
                        seguimiento.getCliente() != null ? seguimiento.getCliente().getRazonSocial() : "N/D"),
                "INFO",
                httpReq
        );

        return guardada;
    }

    // =========================================================================
    // 3. NOTIFICACIONES IN-APP
    // =========================================================================

    public Map<String, Object> listarNotificaciones(boolean soloNoLeidas, Users currentUser) {
        List<CrmNotificacion> lista = soloNoLeidas
                ? notificacionRepository.findByUsuarioDestinoIdAndLeidaFalseOrderByFechaEnvioDesc(currentUser.getId())
                : notificacionRepository.findByUsuarioDestinoIdOrderByFechaEnvioDesc(currentUser.getId());

        long totalNoLeidas = notificacionRepository.countByUsuarioDestinoIdAndLeidaFalse(currentUser.getId());

        Map<String, Object> resp = new LinkedHashMap<>();
        resp.put("notificaciones", lista);
        resp.put("totalNoLeidas", totalNoLeidas);
        return resp;
    }

    @Transactional
    public CrmNotificacion marcarNotificacionLeida(UUID notificacionId, Users currentUser) {
        CrmNotificacion notificacion = notificacionRepository.findById(notificacionId)
                .orElseThrow(() -> new IllegalArgumentException("La notificación solicitada no existe."));

        if (notificacion.getUsuarioDestino() == null
                || !notificacion.getUsuarioDestino().getId().equals(currentUser.getId())) {
            throw new AccessDeniedException("No tienes permiso para modificar una notificación de otro usuario.");
        }

        if (!Boolean.TRUE.equals(notificacion.getLeida())) {
            notificacion.setLeida(true);
            notificacion.setFechaLectura(LocalDateTime.now());
            notificacion = notificacionRepository.save(notificacion);
        }
        return notificacion;
    }

    @Transactional
    public Map<String, Object> marcarTodasLeidas(Users currentUser) {
        List<CrmNotificacion> pendientes = notificacionRepository
                .findByUsuarioDestinoIdAndLeidaFalseOrderByFechaEnvioDesc(currentUser.getId());

        LocalDateTime ahora = LocalDateTime.now();
        for (CrmNotificacion n : pendientes) {
            n.setLeida(true);
            n.setFechaLectura(ahora);
        }
        notificacionRepository.saveAll(pendientes);

        Map<String, Object> resp = new LinkedHashMap<>();
        resp.put("marcadasComoLeidas", pendientes.size());
        resp.put("totalNoLeidas", 0);
        return resp;
    }

    // =========================================================================
    // AUXILIARES
    // =========================================================================

    private SeguimientoRemuestreo sincronizarSeguimientoGoogle(SeguimientoRemuestreo seg) {
        String googleEventId = googleCalendarService.sincronizarSeguimiento(seg);
        if (!Objects.equals(seg.getGoogleEventId(), googleEventId)) {
            seg.setGoogleEventId(googleEventId);
            return seguimientoRepository.save(seg);
        }
        return seg;
    }

    public SeguimientoRemuestreo obtenerYValidarAccesoSeguimiento(UUID seguimientoId, Users currentUser) {
        SeguimientoRemuestreo seg = seguimientoRepository.findById(seguimientoId)
                .orElseThrow(() -> new IllegalArgumentException("El seguimiento de monitoreo solicitado no existe."));

        if (!tieneAccesoGlobal(currentUser)) {
            if (seg.getEjecutiva() == null || !seg.getEjecutiva().getId().equals(currentUser.getId())) {
                throw new AccessDeniedException("No tienes autorización para acceder a un seguimiento fuera de tu cartera.");
            }
        }
        return seg;
    }

    /**
     * Convierte "HH:mm" (o "HH:mm:ss") a {@link LocalTime} sin segundos. Null o vacío devuelve null
     * para que el llamador decida (09:00 h al crear, conservar la actual al editar).
     */
    static LocalTime parsearHoraVencimiento(String hora) {
        if (hora == null || hora.isBlank()) {
            return null;
        }
        try {
            return LocalTime.parse(hora.trim()).withSecond(0).withNano(0);
        } catch (DateTimeParseException e) {
            throw new IllegalArgumentException("La hora de vencimiento debe tener formato HH:mm (24 horas), por ejemplo 09:00.");
        }
    }

    /** "dd/MM/yyyy HH:mm h" para la bitácora. */
    private static String describirVencimiento(SeguimientoRemuestreo seg) {
        if (seg.getFechaVencimiento() == null) {
            return "sin fecha";
        }
        LocalTime hora = seg.getHoraVencimiento() != null ? seg.getHoraVencimiento() : SeguimientoRemuestreo.HORA_VENCIMIENTO_DEFAULT;
        return seg.getFechaVencimiento().atTime(hora).format(FORMATO_VENCIMIENTO_BITACORA) + " h";
    }

    private String normalizarPeriodicidad(String periodicidad) {
        if (periodicidad == null || periodicidad.isBlank()) {
            return "ANUAL";
        }
        String norm = periodicidad.trim().toUpperCase();
        if (!PERIODICIDADES_VALIDAS.contains(norm)) {
            throw new IllegalArgumentException(
                    "Periodicidad no válida. Use: MENSUAL, BIMESTRAL, TRIMESTRAL, SEMESTRAL, ANUAL o PERSONALIZADA.");
        }
        return norm;
    }

    private int resolverDiasPeriodicidad(String periodicidad, Integer diasSolicitados) {
        if ("PERSONALIZADA".equals(periodicidad)) {
            if (diasSolicitados == null || diasSolicitados < 1) {
                throw new IllegalArgumentException("Para periodicidad PERSONALIZADA debe indicar diasPeriodicidad >= 1.");
            }
            return diasSolicitados;
        }
        if (diasSolicitados != null && diasSolicitados > 0) {
            return diasSolicitados;
        }
        return switch (periodicidad) {
            case "MENSUAL" -> 30;
            case "BIMESTRAL" -> 60;
            case "TRIMESTRAL" -> 90;
            case "SEMESTRAL" -> 180;
            default -> 365;
        };
    }

    private String normalizarFiltroCatalogo(String valor) {
        if (valor == null || valor.trim().isEmpty()) {
            return null;
        }
        String norm = valor.trim().toUpperCase();
        if ("TODOS".equals(norm) || "TODAS".equals(norm)) {
            return null;
        }
        return norm;
    }
    public Map<String, Object> listarSeguimientosPaginado(
            String criterio,
            String estatus,
            String matriz,
            Users currentUser,
            Pageable pageable
    ) {
        boolean global = tieneAccesoGlobal(currentUser);
        Long ejecutivaFiltro = global ? null : currentUser.getId();

        String filtroNorm = (criterio != null && !criterio.trim().isEmpty()) ? criterio.trim() : null;
        String estatusNorm = normalizarFiltroCatalogo(estatus);
        String matrizNorm = normalizarFiltroCatalogo(matriz);

        Page<SeguimientoRemuestreo> pagina = seguimientoRepository.buscarSeguimientosPaginado(
                ejecutivaFiltro,
                filtroNorm,
                estatusNorm,
                matrizNorm,
                pageable
        );

        Map<String, Object> respuesta = new LinkedHashMap<>();
        respuesta.put("seguimientos", pagina.getContent());
        respuesta.put("page", pagina.getNumber());
        respuesta.put("size", pagina.getSize());
        respuesta.put("totalElements", pagina.getTotalElements());
        respuesta.put("totalPages", pagina.getTotalPages());
        respuesta.put("kpis", calcularKpisDesdePostgres(ejecutivaFiltro));
        return respuesta;
    }

    private Map<String, Object> calcularKpisDesdePostgres(Long ejecutivaFiltro) {
        List<Object[]> filas = seguimientoRepository.contarPorEstatusCrm(ejecutivaFiltro);
        long total = 0;
        long vigentes = 0;
        long proximos = 0;
        long urgentes = 0;
        long vencidos = 0;
        long contactados = 0;
        long recotizados = 0;
        long pausados = 0;

        for (Object[] fila : filas) {
            String st = fila[0] != null ? fila[0].toString().trim().toUpperCase() : "VIGENTE";
            long cnt = fila[1] instanceof Number n ? n.longValue() : 0L;
            total += cnt;
            switch (st) {
                case "VIGENTE" -> vigentes += cnt;
                case "PROXIMO_VENCER" -> proximos += cnt;
                case "URGENTE" -> urgentes += cnt;
                case "VENCIDO" -> vencidos += cnt;
                case "CONTACTADO" -> contactados += cnt;
                case "RECOTIZADO" -> recotizados += cnt;
                case "PAUSADO" -> pausados += cnt;
                default -> { }
            }
        }

        Map<String, Object> kpis = new LinkedHashMap<>();
        kpis.put("total", total);
        kpis.put("vigentes", vigentes);
        kpis.put("proximos", proximos);
        kpis.put("urgentes", urgentes);
        kpis.put("vencidos", vencidos);
        kpis.put("contactados", contactados);
        kpis.put("recotizados", recotizados);
        kpis.put("pausados", pausados);
        return kpis;
    }
}