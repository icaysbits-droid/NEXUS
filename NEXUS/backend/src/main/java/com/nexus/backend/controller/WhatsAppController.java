package com.nexus.backend.controller;

import com.nexus.backend.dto.ReasignarCanalRequest;
import com.nexus.backend.dto.WhatsAppCanalRequest;
import com.nexus.backend.dto.WhatsAppSendRequest;
import com.nexus.backend.model.Users;
import com.nexus.backend.model.WhatsAppCanal;
import com.nexus.backend.service.AuditService;
import com.nexus.backend.service.WhatsAppService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Controlador REST para el Módulo de WhatsApp Cloud API (Meta)
 * y Gestión de Canales/Líneas Corporativas de ICAYS NEXUS.
 */
@Slf4j
@RestController
@RequestMapping("/api/whatsapp")
@RequiredArgsConstructor
@CrossOrigin(
    origins = "http://localhost:5173",
    methods = {RequestMethod.GET, RequestMethod.POST, RequestMethod.PUT, RequestMethod.PATCH, RequestMethod.DELETE, RequestMethod.OPTIONS}
)
public class WhatsAppController {

    private final WhatsAppService whatsAppService;
    private final AuditService auditService;

    // =========================================================================
    // 1. GESTIÓN DE CANALES CORPORATIVOS
    //    Configuración técnica de Meta (alta, edición, activar/desactivar): solo TI (ADMIN / SUPER_ADMIN).
    //    Consulta y asignación de titular: también Jefa de Ventas.
    // =========================================================================

    /**
     * GET /api/whatsapp/canales
     * Lista todos los canales activos con su ejecutiva asignada y su estado.
     */
    @GetMapping("/canales")
    @PreAuthorize("hasAnyAuthority('ROLE_JEFA_VENTAS', 'JEFA_VENTAS', 'ROLE_SUPER_ADMIN', 'SUPER_ADMIN', 'ROLE_ADMIN', 'ADMIN')")
    public ResponseEntity<List<WhatsAppCanal>> listarCanales() {
        return ResponseEntity.ok(whatsAppService.listarCanalesActivos());
    }

    /**
     * GET /api/whatsapp/canales/todos
     * Lista todas las líneas (activas e inactivas) para administración global.
     */
    @GetMapping("/canales/todos")
    @PreAuthorize("hasAnyAuthority('ROLE_JEFA_VENTAS', 'JEFA_VENTAS', 'ROLE_SUPER_ADMIN', 'SUPER_ADMIN', 'ROLE_ADMIN', 'ADMIN')")
    public ResponseEntity<List<WhatsAppCanal>> listarTodosLosCanales() {
        return ResponseEntity.ok(whatsAppService.listarTodosLosCanales());
    }

    /**
     * POST /api/whatsapp/canales
     * Crea una nueva línea telefónica corporativa.
     */
    @PostMapping("/canales")
    @PreAuthorize("hasAnyAuthority('ROLE_SUPER_ADMIN', 'SUPER_ADMIN', 'ROLE_ADMIN', 'ADMIN')")
    public ResponseEntity<?> crearCanal(
            @Valid @RequestBody WhatsAppCanalRequest request,
            @AuthenticationPrincipal Users currentUser,
            HttpServletRequest httpServletRequest) {
        try {
            WhatsAppCanal creado = whatsAppService.crearCanal(request);

            if (currentUser != null) {
                auditService.registrarEvento(
                        currentUser,
                        "CREAR_CANAL_WHATSAPP",
                        "COMUNICACION",
                        String.format("Línea WhatsApp '%s' (%s) creada exitosamente.", creado.getAliasLinea(), creado.getNumeroTelefono()),
                        "INFO",
                        httpServletRequest
                );
            }
            return ResponseEntity.status(HttpStatus.CREATED).body(creado);
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        } catch (Exception e) {
            log.error("Error al crear canal de WhatsApp: {}", e.getMessage(), e);
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                    .body(Map.of("error", "Error interno al crear canal de WhatsApp: " + e.getMessage()));
        }
    }

    /**
     * PUT /api/whatsapp/canales/{id}
     * Edición técnica de una línea por TI (alias, número, Phone Number ID, WABA ID y línea default).
     * Exclusivo de ADMIN / SUPER_ADMIN: la Jefa de Ventas solo consulta el estatus.
     */
    @PutMapping("/canales/{id}")
    @PreAuthorize("hasAnyAuthority('ROLE_SUPER_ADMIN', 'SUPER_ADMIN', 'ROLE_ADMIN', 'ADMIN')")
    public ResponseEntity<?> actualizarCanal(
            @PathVariable UUID id,
            @Valid @RequestBody WhatsAppCanalRequest request,
            @AuthenticationPrincipal Users currentUser,
            HttpServletRequest httpServletRequest) {
        try {
            WhatsAppService.ResultadoEdicionCanal resultado = whatsAppService.actualizarCanal(id, request);
            WhatsAppCanal canal = resultado.canal();

            if (currentUser != null) {
                String detalle = resultado.cambios().isEmpty()
                        ? "sin cambios"
                        : String.join("; ", resultado.cambios());
                auditService.registrarEvento(
                        currentUser,
                        "EDITAR_CANAL_WHATSAPP",
                        "COMUNICACION",
                        String.format("Línea '%s' (%s) editada por TI: %s.%s",
                                canal.getAliasLinea(),
                                canal.getNumeroTelefono(),
                                detalle,
                                resultado.conexionRestablecida() ? " Conexión con Meta restablecida." : ""),
                        "INFO",
                        httpServletRequest
                );
            }
            return ResponseEntity.ok(canal);
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        } catch (Exception e) {
            log.error("Error al editar canal de WhatsApp {}: {}", id, e.getMessage(), e);
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                    .body(Map.of("error", "Error interno al editar el canal de WhatsApp."));
        }
    }

    /**
     * PUT /api/whatsapp/canales/{id}/reasignar
     * Reasigna la ejecutiva titular de una línea corporativa.
     */
    @PutMapping("/canales/{id}/reasignar")
    @PreAuthorize("hasAnyAuthority('ROLE_JEFA_VENTAS', 'JEFA_VENTAS', 'ROLE_SUPER_ADMIN', 'SUPER_ADMIN', 'ROLE_ADMIN', 'ADMIN')")
    public ResponseEntity<?> reasignarCanal(
            @PathVariable UUID id,
            @RequestBody ReasignarCanalRequest request,
            @AuthenticationPrincipal Users currentUser,
            HttpServletRequest httpServletRequest) {
        try {
            WhatsAppCanal canal = whatsAppService.reasignarCanal(id, request);

            if (currentUser != null) {
                String nuevoTitularEmail = canal.getUsuarioAsignado() != null ? canal.getUsuarioAsignado().getEmail() : "SIN ASIGNAR";
                auditService.registrarEvento(
                        currentUser,
                        "REASIGNAR_CANAL_WHATSAPP",
                        "COMUNICACION",
                        String.format("Línea '%s' reasignada al usuario: %s", canal.getAliasLinea(), nuevoTitularEmail),
                        "INFO",
                        httpServletRequest
                );
            }
            return ResponseEntity.ok(canal);
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                    .body(Map.of("error", "Error al reasignar canal: " + e.getMessage()));
        }
    }

    /**
     * PATCH /api/whatsapp/canales/{id}/toggle-activa
     * Activa o desactiva la línea corporativa.
     */
    @PatchMapping("/canales/{id}/toggle-activa")
    @PreAuthorize("hasAnyAuthority('ROLE_SUPER_ADMIN', 'SUPER_ADMIN', 'ROLE_ADMIN', 'ADMIN')")
    public ResponseEntity<?> toggleActiva(
            @PathVariable UUID id,
            @AuthenticationPrincipal Users currentUser,
            HttpServletRequest httpServletRequest) {
        try {
            WhatsAppCanal canal = whatsAppService.toggleActiva(id);

            if (currentUser != null) {
                auditService.registrarEvento(
                        currentUser,
                        "TOGGLE_CANAL_WHATSAPP",
                        "COMUNICACION",
                        String.format("Línea '%s' cambió estado activa a: %s", canal.getAliasLinea(), canal.isActiva()),
                        "INFO",
                        httpServletRequest
                );
            }
            return ResponseEntity.ok(canal);
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                    .body(Map.of("error", "Error al actualizar estado del canal: " + e.getMessage()));
        }
    }

    // =========================================================================
    // 2. ENVÍO GENÉRICO DE MENSAJES
    // =========================================================================

    @PostMapping("/enviar")
    public ResponseEntity<?> enviarMensaje(
            @Valid @RequestBody WhatsAppSendRequest request,
            @AuthenticationPrincipal Users currentUser,
            HttpServletRequest httpServletRequest) {

        log.info("Usuario '{}' solicitó envío de WhatsApp a '{}' [tipo: {}]",
                currentUser != null ? currentUser.getEmail() : "ANÓNIMO",
                request.getTelefonoDestino(),
                request.getTipo());

        try {
            Map<String, Object> metaResponse = whatsAppService.enviarMensaje(request);

            if (currentUser != null) {
                auditService.registrarEvento(
                        currentUser,
                        "ENVIAR_WHATSAPP",
                        "COMUNICACION",
                        String.format("Envío de mensaje WhatsApp tipo '%s' a '%s' exitoso.",
                                request.getTipo(), request.getTelefonoDestino()),
                        "INFO",
                        httpServletRequest
                );
            }

            return ResponseEntity.ok(metaResponse);
        } catch (Exception e) {
            log.error("Fallo al procesar envío de WhatsApp: {}", e.getMessage());

            if (currentUser != null) {
                auditService.registrarEvento(
                        currentUser,
                        "ENVIAR_WHATSAPP_FALLO",
                        "COMUNICACION",
                        String.format("Fallo al enviar WhatsApp a '%s': %s",
                                request.getTelefonoDestino(), e.getMessage()),
                        "ERROR",
                        httpServletRequest
                );
            }

            return ResponseEntity.badRequest().body(Map.of(
                    "error", "No se pudo enviar el mensaje por WhatsApp",
                    "mensaje", e.getMessage()
            ));
        }
    }
}
