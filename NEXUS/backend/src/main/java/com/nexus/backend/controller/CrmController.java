package com.nexus.backend.controller;

import com.nexus.backend.dto.CrmInteraccionRequest;
import com.nexus.backend.dto.RenovarSeguimientoRequest;
import com.nexus.backend.dto.SeguimientoRemuestreoRequest;
import com.nexus.backend.dto.VincularCotizacionCrmRequest;
import com.nexus.backend.model.CrmInteraccion;
import com.nexus.backend.model.CrmNotificacion;
import com.nexus.backend.model.SeguimientoRemuestreo;
import com.nexus.backend.model.Users;
import com.nexus.backend.service.AuditService;
import com.nexus.backend.service.CrmAlertaSchedulerService;
import com.nexus.backend.service.CrmService;
import com.nexus.backend.service.CrmSseService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Controlador REST del Módulo CRM — Fase 1:
 * Seguimiento Automático de Vencimientos, Re-muestreo, Interacciones y Notificaciones In-App.
 */
@RestController
@RequestMapping("/api/crm")
@RequiredArgsConstructor
@CrossOrigin(
    origins = "http://localhost:5173",
    methods = {RequestMethod.GET, RequestMethod.POST, RequestMethod.PUT, RequestMethod.PATCH, RequestMethod.DELETE, RequestMethod.OPTIONS}
)
public class CrmController {

    private static final Map<String, String> UNAUTHORIZED_BODY = Map.of(
            "error", "Tu sesión expiró o no es válida. Inicia sesión de nuevo.",
            "code", "SESSION_EXPIRED"
    );

    private final CrmService crmService;
    private final CrmAlertaSchedulerService alertaSchedulerService;
    private final CrmSseService crmSseService;
    private final AuditService auditService;

    // =========================================================================
    // 1. SEGUIMIENTOS DE RE-MUESTREO
    // =========================================================================

    // GET /api/crm/seguimientos?criterio=&estatus=&matriz=
    @GetMapping("/seguimientos")
    public ResponseEntity<?> listarSeguimientos(
            @AuthenticationPrincipal Users currentUser,
            @RequestParam(value = "criterio", required = false) String criterio,
            @RequestParam(value = "estatus", required = false) String estatus,
            @RequestParam(value = "matriz", required = false) String matriz,
            @RequestParam(required = false) Integer page,
            @RequestParam(required = false) Integer size
    ) {
        if (currentUser == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(UNAUTHORIZED_BODY);
        }
        if (page != null && size != null) {
            int safePage = Math.max(page, 0);
            int safeSize = Math.min(Math.max(size, 1), 100);
            Pageable pageable = PageRequest.of(
                    safePage,
                    safeSize,
                    Sort.by(Sort.Order.asc("fechaVencimiento"), Sort.Order.desc("createdAt"))
            );
            return ResponseEntity.ok(crmService.listarSeguimientosPaginado(criterio, estatus, matriz, currentUser, pageable));
        }
        return ResponseEntity.ok(crmService.listarSeguimientos(criterio, estatus, matriz, currentUser));
    }

    // POST /api/crm/seguimientos
    @PostMapping("/seguimientos")
    public ResponseEntity<?> crearSeguimiento(
            @Valid @RequestBody SeguimientoRemuestreoRequest req,
            @AuthenticationPrincipal Users currentUser,
            HttpServletRequest httpReq
    ) {
        if (currentUser == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(UNAUTHORIZED_BODY);
        }
        try {
            SeguimientoRemuestreo creado = crmService.crearSeguimiento(req, currentUser, httpReq);
            return ResponseEntity.status(HttpStatus.CREATED).body(creado);
        } catch (AccessDeniedException e) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", e.getMessage(), "code", "FORBIDDEN"));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    // POST /api/crm/seguimientos/evaluar-alertas (Solo ADMIN / SUPER_ADMIN / JEFA_VENTAS)
    @PostMapping("/seguimientos/evaluar-alertas")
    @PreAuthorize("hasAnyAuthority('ROLE_SUPER_ADMIN', 'SUPER_ADMIN', 'ROLE_ADMIN', 'ADMIN', 'ROLE_JEFA_VENTAS', 'JEFA_VENTAS')")
    public ResponseEntity<?> evaluarAlertasManualmente(
            @AuthenticationPrincipal Users currentUser,
            HttpServletRequest httpReq
    ) {
        if (currentUser == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(UNAUTHORIZED_BODY);
        }
        Map<String, Object> resumen = alertaSchedulerService.evaluarVencimientosYGenerarAlertas();
        auditService.registrarEvento(
                currentUser,
                "EVALUAR_ALERTAS_CRM",
                "CRM",
                String.format("Evaluación manual de alertas de monitoreo ejecutada por %s: evaluados=%s, actualizados=%s, notificaciones=%s.",
                        currentUser.getEmail(),
                        resumen.get("evaluados"),
                        resumen.get("actualizados"),
                        resumen.get("notificacionesGeneradas")),
                "INFO",
                httpReq
        );
        return ResponseEntity.ok(resumen);
    }

    // PUT /api/crm/seguimientos/{id}
    @PutMapping("/seguimientos/{id}")
    public ResponseEntity<?> actualizarSeguimiento(
            @PathVariable UUID id,
            @Valid @RequestBody SeguimientoRemuestreoRequest req,
            @AuthenticationPrincipal Users currentUser,
            HttpServletRequest httpReq
    ) {
        if (currentUser == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(UNAUTHORIZED_BODY);
        }
        try {
            SeguimientoRemuestreo actualizado = crmService.actualizarSeguimiento(id, req, currentUser, httpReq);
            return ResponseEntity.ok(actualizado);
        } catch (AccessDeniedException e) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", e.getMessage(), "code", "FORBIDDEN"));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    // PATCH /api/crm/seguimientos/{id}/renovar
    @PatchMapping("/seguimientos/{id}/renovar")
    public ResponseEntity<?> renovarCiclo(
            @PathVariable UUID id,
            @Valid @RequestBody(required = false) RenovarSeguimientoRequest req,
            @AuthenticationPrincipal Users currentUser,
            HttpServletRequest httpReq
    ) {
        if (currentUser == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(UNAUTHORIZED_BODY);
        }
        try {
            SeguimientoRemuestreo renovado = crmService.renovarCiclo(id, req, currentUser, httpReq);
            return ResponseEntity.ok(renovado);
        } catch (AccessDeniedException e) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", e.getMessage(), "code", "FORBIDDEN"));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    // PATCH /api/crm/seguimientos/{id}/vincular-cotizacion
    @PatchMapping("/seguimientos/{id}/vincular-cotizacion")
    public ResponseEntity<?> vincularCotizacion(
            @PathVariable UUID id,
            @Valid @RequestBody VincularCotizacionCrmRequest req,
            @AuthenticationPrincipal Users currentUser,
            HttpServletRequest httpReq
    ) {
        if (currentUser == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(UNAUTHORIZED_BODY);
        }
        try {
            SeguimientoRemuestreo actualizado = crmService.vincularCotizacion(id, req, currentUser, httpReq);
            return ResponseEntity.ok(actualizado);
        } catch (AccessDeniedException e) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", e.getMessage(), "code", "FORBIDDEN"));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    // =========================================================================
    // 2. BITÁCORA DE INTERACCIONES
    // =========================================================================

    // GET /api/crm/seguimientos/{id}/interacciones
    @GetMapping("/seguimientos/{id}/interacciones")
    public ResponseEntity<?> listarInteracciones(
            @PathVariable UUID id,
            @AuthenticationPrincipal Users currentUser
    ) {
        if (currentUser == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(UNAUTHORIZED_BODY);
        }
        try {
            List<CrmInteraccion> historial = crmService.listarInteracciones(id, currentUser);
            return ResponseEntity.ok(historial);
        } catch (AccessDeniedException e) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", e.getMessage(), "code", "FORBIDDEN"));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    // POST /api/crm/seguimientos/{id}/interacciones
    @PostMapping("/seguimientos/{id}/interacciones")
    public ResponseEntity<?> registrarInteraccion(
            @PathVariable UUID id,
            @Valid @RequestBody CrmInteraccionRequest req,
            @AuthenticationPrincipal Users currentUser,
            HttpServletRequest httpReq
    ) {
        if (currentUser == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(UNAUTHORIZED_BODY);
        }
        try {
            CrmInteraccion creada = crmService.registrarInteraccion(id, req, currentUser, httpReq);
            return ResponseEntity.status(HttpStatus.CREATED).body(creada);
        } catch (AccessDeniedException e) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", e.getMessage(), "code", "FORBIDDEN"));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    // =========================================================================
    // 3. NOTIFICACIONES IN-APP & SSE STREAM
    // =========================================================================

    // GET /api/crm/notificaciones?soloNoLeidas=true
    @GetMapping("/notificaciones")
    public ResponseEntity<?> listarNotificaciones(
            @AuthenticationPrincipal Users currentUser,
            @RequestParam(value = "soloNoLeidas", defaultValue = "true") boolean soloNoLeidas
    ) {
        if (currentUser == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(UNAUTHORIZED_BODY);
        }
        return ResponseEntity.ok(crmService.listarNotificaciones(soloNoLeidas, currentUser));
    }

    // PATCH /api/crm/notificaciones/{id}/leer
    @PatchMapping("/notificaciones/{id}/leer")
    public ResponseEntity<?> marcarLeida(
            @PathVariable UUID id,
            @AuthenticationPrincipal Users currentUser
    ) {
        if (currentUser == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(UNAUTHORIZED_BODY);
        }
        try {
            CrmNotificacion actualizada = crmService.marcarNotificacionLeida(id, currentUser);
            return ResponseEntity.ok(actualizada);
        } catch (AccessDeniedException e) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", e.getMessage(), "code", "FORBIDDEN"));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    // PATCH /api/crm/notificaciones/leer-todas
    @PatchMapping("/notificaciones/leer-todas")
    public ResponseEntity<?> marcarTodasLeidas(@AuthenticationPrincipal Users currentUser) {
        if (currentUser == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(UNAUTHORIZED_BODY);
        }
        return ResponseEntity.ok(crmService.marcarTodasLeidas(currentUser));
    }

    // GET /api/crm/notificaciones/stream (Server-Sent Events en vivo)
    @GetMapping(value = "/notificaciones/stream", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public SseEmitter suscribirStreamNotificaciones(@AuthenticationPrincipal Users currentUser) {
        if (currentUser == null) {
            throw new AccessDeniedException("Debes iniciar sesión para abrir el stream de notificaciones.");
        }
        return crmSseService.suscribir(currentUser.getId());
    }
}
