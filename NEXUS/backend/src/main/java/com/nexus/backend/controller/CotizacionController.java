package com.nexus.backend.controller;

import com.nexus.backend.dto.AsignarSupervisorRequest;
import com.nexus.backend.dto.CotizacionRequest;
import com.nexus.backend.dto.DictamenSupervisionRequest;
import com.nexus.backend.dto.SupervisionAsignacionRequest;
import com.nexus.backend.model.Cotizacion;
import com.nexus.backend.model.SupervisionAsignacion;
import com.nexus.backend.model.Users;
import com.nexus.backend.service.AuditService;
import com.nexus.backend.service.CotizacionService;
import com.nexus.backend.service.SupervisionService;
import com.nexus.backend.service.WhatsAppService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpHeaders;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Controlador REST para el Módulo de Cotizaciones Comerciales y Supervisión Cruzada.
 * Protegido con JWT, aislamiento de cartera, candado anti-autosupervisión y registro de auditoría.
 */
@RestController
@RequestMapping("/api/cotizaciones")
@RequiredArgsConstructor
@CrossOrigin(
    origins = "http://localhost:5173",
    methods = {RequestMethod.GET, RequestMethod.POST, RequestMethod.PUT, RequestMethod.PATCH, RequestMethod.DELETE, RequestMethod.OPTIONS}
)
public class CotizacionController {

    private final CotizacionService cotizacionService;
    private final SupervisionService supervisionService;
    private final WhatsAppService whatsAppService;
    private final AuditService auditService;

    // 1. Listar cotizaciones (filtradas automáticamente según rol del usuario)
    // GET /api/cotizaciones
    @GetMapping
    public ResponseEntity<?> listar(
            @AuthenticationPrincipal Users currentUser,
            @RequestParam(required = false) Integer page,
            @RequestParam(required = false) Integer size,
            @RequestParam(value = "criterio", required = false) String criterio,
            @RequestParam(value = "estatus", required = false) String estatus
    ) {
        if (currentUser == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "No autenticado"));
        }
        if (page != null && size != null) {
            int safePage = Math.max(page, 0);
            int safeSize = Math.min(Math.max(size, 1), 100);
            Pageable pageable = PageRequest.of(safePage, safeSize, Sort.by("createdAt").descending());
            Page<Cotizacion> resultado = cotizacionService.listarPaginadoConFiltros(criterio, estatus, currentUser, pageable);
            return ResponseEntity.ok(resultado);
        }
        List<Cotizacion> cotizaciones = cotizacionService.listar(currentUser);
        return ResponseEntity.ok(cotizaciones);
    }

    // 1.1 KPIs de cotizaciones directo en PostgreSQL
    @GetMapping("/kpis")
    public ResponseEntity<?> obtenerKpis(@AuthenticationPrincipal Users currentUser) {
        if (currentUser == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "No autenticado"));
        }
        return ResponseEntity.ok(cotizacionService.obtenerKpis(currentUser));
    }

    // 2. Búsqueda y filtrado dinámico por folio, cliente o modelo y estatus
    // GET /api/cotizaciones/buscar?criterio=COT&estatus=PENDIENTE
    @GetMapping("/buscar")
    public ResponseEntity<?> buscar(
            @AuthenticationPrincipal Users currentUser,
            @RequestParam(value = "criterio", required = false) String criterio,
            @RequestParam(value = "estatus", required = false) String estatus
    ) {
        if (currentUser == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "No autenticado"));
        }
        List<Cotizacion> resultados = cotizacionService.buscar(criterio, estatus, currentUser);
        return ResponseEntity.ok(resultados);
    }

    // 3. Consultar el próximo folio correlativo de cotización (Ej: COT-0001)
    // Declarado antes de /{id} para evitar colisión de rutas UUID
    @GetMapping("/siguiente-folio")
    public ResponseEntity<?> obtenerSiguienteFolio(@AuthenticationPrincipal Users currentUser) {
        if (currentUser == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "No autenticado"));
        }
        return ResponseEntity.ok(Map.of("siguienteFolio", cotizacionService.generarSiguienteFolio()));
    }

    // =========================================================================
    // MÓDULO DE SUPERVISIÓN / REVISIÓN CRUZADA (Antes de /{id} para evitar colisión)
    // =========================================================================

    // S1. Listar cotizaciones en Supervisión según rol y matriz de asignaciones
    // GET /api/cotizaciones/supervision?criterio=&estatusSupervision=&excluirBorradores=false
    @GetMapping("/supervision")
    public ResponseEntity<?> listarSupervision(
            @AuthenticationPrincipal Users currentUser,
            @RequestParam(value = "criterio", required = false) String criterio,
            @RequestParam(value = "estatusSupervision", required = false) String estatusSupervision,
            @RequestParam(value = "excluirBorradores", defaultValue = "false") boolean excluirBorradores
    ) {
        if (currentUser == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "No autenticado"));
        }
        try {
            List<Cotizacion> resultados = supervisionService.listarSupervision(
                    criterio, estatusSupervision, excluirBorradores, currentUser
            );
            return ResponseEntity.ok(resultados);
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    // S2. Listar todas las asignaciones activas de la matriz de supervisión (Solo Jefa de Ventas / Admin / Super Admin)
    // GET /api/cotizaciones/supervision/asignaciones
    @GetMapping("/supervision/asignaciones")
    @PreAuthorize("hasAnyAuthority('ROLE_JEFA_VENTAS', 'JEFA_VENTAS', 'ROLE_ADMIN', 'ADMIN', 'ROLE_SUPER_ADMIN', 'SUPER_ADMIN')")
    public ResponseEntity<?> listarAsignacionesSupervision(@AuthenticationPrincipal Users currentUser) {
        if (currentUser == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "No autenticado"));
        }
        try {
            List<SupervisionAsignacion> asignaciones = supervisionService.listarAsignacionesActivas(currentUser);
            return ResponseEntity.ok(asignaciones);
        } catch (AccessDeniedException e) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", e.getMessage(), "code", "FORBIDDEN"));
        }
    }

    // S3. Consultar las asignaciones propias donde la ejecutiva actual funge como revisora
    // GET /api/cotizaciones/supervision/mis-asignaciones
    @GetMapping("/supervision/mis-asignaciones")
    public ResponseEntity<?> listarMisAsignacionesSupervision(@AuthenticationPrincipal Users currentUser) {
        if (currentUser == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "No autenticado"));
        }
        return ResponseEntity.ok(supervisionService.listarMisAsignaciones(currentUser));
    }

    // S4. Catálogo de ejecutivas activas para armar la matriz en el panel de Jefa de Ventas
    // GET /api/cotizaciones/supervision/ejecutivas
    @GetMapping("/supervision/ejecutivas")
    @PreAuthorize("hasAnyAuthority('ROLE_JEFA_VENTAS', 'JEFA_VENTAS', 'ROLE_ADMIN', 'ADMIN', 'ROLE_SUPER_ADMIN', 'SUPER_ADMIN')")
    public ResponseEntity<?> listarEjecutivasSupervision(@AuthenticationPrincipal Users currentUser) {
        if (currentUser == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "No autenticado"));
        }
        try {
            return ResponseEntity.ok(supervisionService.listarEjecutivasComerciales(currentUser));
        } catch (AccessDeniedException e) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", e.getMessage(), "code", "FORBIDDEN"));
        }
    }

    // S5. Crear o actualizar asignaciones de supervisión (1 revisora -> 1..N ejecutivas revisadas)
    // POST /api/cotizaciones/supervision/asignaciones
    @PostMapping("/supervision/asignaciones")
    @PreAuthorize("hasAnyAuthority('ROLE_JEFA_VENTAS', 'JEFA_VENTAS', 'ROLE_ADMIN', 'ADMIN', 'ROLE_SUPER_ADMIN', 'SUPER_ADMIN')")
    public ResponseEntity<?> guardarAsignacionesSupervision(
            @Valid @RequestBody SupervisionAsignacionRequest req,
            @AuthenticationPrincipal Users currentUser,
            HttpServletRequest httpReq
    ) {
        if (currentUser == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "No autenticado"));
        }
        try {
            List<SupervisionAsignacion> vigentes = supervisionService.guardarAsignaciones(req, currentUser, httpReq);
            return ResponseEntity.status(HttpStatus.CREATED).body(vigentes);
        } catch (AccessDeniedException e) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", e.getMessage(), "code", "FORBIDDEN"));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    // S6. Desactivar o eliminar una regla de asignación de supervisión
    // DELETE /api/cotizaciones/supervision/asignaciones/{asignacionId}
    @DeleteMapping("/supervision/asignaciones/{asignacionId}")
    @PreAuthorize("hasAnyAuthority('ROLE_JEFA_VENTAS', 'JEFA_VENTAS', 'ROLE_ADMIN', 'ADMIN', 'ROLE_SUPER_ADMIN', 'SUPER_ADMIN')")
    public ResponseEntity<?> eliminarAsignacionSupervision(
            @PathVariable UUID asignacionId,
            @AuthenticationPrincipal Users currentUser,
            HttpServletRequest httpReq
    ) {
        if (currentUser == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "No autenticado"));
        }
        try {
            supervisionService.desactivarAsignacion(asignacionId, currentUser, httpReq);
            return ResponseEntity.ok(Map.of(
                    "mensaje", "Asignación de supervisión desactivada correctamente",
                    "id", asignacionId
            ));
        } catch (AccessDeniedException e) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", e.getMessage(), "code", "FORBIDDEN"));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    // =========================================================================
    // REPORTES DE TRAZABILIDAD / KPIs (Antes de /{id} para evitar colisión)
    // =========================================================================

    // R1. Reporte oficial de trazabilidad con las 3 firmas deduplicadas (Solo Jefa de Ventas / Admin / Super Admin)
    // GET /api/cotizaciones/reportes/trazabilidad?desde=YYYY-MM-DD&hasta=YYYY-MM-DD&ejecutivaId=&estatus=
    @GetMapping("/reportes/trazabilidad")
    @PreAuthorize("hasAnyAuthority('ROLE_JEFA_VENTAS', 'JEFA_VENTAS', 'ROLE_ADMIN', 'ADMIN', 'ROLE_SUPER_ADMIN', 'SUPER_ADMIN')")
    public ResponseEntity<?> obtenerReporteTrazabilidad(
            @AuthenticationPrincipal Users currentUser,
            @RequestParam(value = "desde", required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate desde,
            @RequestParam(value = "hasta", required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate hasta,
            @RequestParam(value = "ejecutivaId", required = false) Long ejecutivaId,
            @RequestParam(value = "estatus", required = false) String estatus,
            HttpServletRequest httpReq
    ) {
        if (currentUser == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "No autenticado"));
        }
        try {
            Map<String, Object> reporte = cotizacionService.generarReporteTrazabilidad(
                    desde, hasta, ejecutivaId, estatus, currentUser, httpReq
            );
            return ResponseEntity.ok()
                    .header(HttpHeaders.CACHE_CONTROL, "no-store")
                    .body(reporte);
        } catch (AccessDeniedException e) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", e.getMessage(), "code", "FORBIDDEN"));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    // =========================================================================
    // OPERACIONES POR COTIZACIÓN INDIVIDUAL (/{id})
    // =========================================================================

    // 4B. Obtener firmas autógrafas para generación de PDF oficial VEF-04 (ADR-001 / T4)
    // GET /api/cotizaciones/{id}/firmas
    @GetMapping("/{id}/firmas")
    public ResponseEntity<?> obtenerFirmasPdf(
            @PathVariable UUID id,
            @AuthenticationPrincipal Users currentUser,
            HttpServletRequest httpReq
    ) {
        if (currentUser == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "No autenticado"));
        }
        try {
            Map<String, Object> firmas = cotizacionService.obtenerFirmasParaPdf(id, currentUser, httpReq);
            return ResponseEntity.ok()
                    .header(HttpHeaders.CACHE_CONTROL, "no-store")
                    .body(firmas);
        } catch (AccessDeniedException e) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", e.getMessage(), "code", "FORBIDDEN"));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", e.getMessage()));
        }
    }

    // 4. Obtener detalle de una cotización por UUID
    // GET /api/cotizaciones/{id}
    @GetMapping("/{id}")
    public ResponseEntity<?> obtenerPorId(
            @PathVariable UUID id,
            @AuthenticationPrincipal Users currentUser
    ) {
        if (currentUser == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "No autenticado"));
        }
        try {
            return cotizacionService.buscarPorId(id, currentUser)
                    .map(ResponseEntity::ok)
                    .orElseGet(() -> ResponseEntity.status(HttpStatus.NOT_FOUND).body(null));
        } catch (AccessDeniedException e) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", e.getMessage(), "code", "FORBIDDEN"));
        }
    }

    // 5. Crear y emitir una nueva cotización
    // POST /api/cotizaciones
    @PostMapping
    public ResponseEntity<?> crear(
            @Valid @RequestBody CotizacionRequest req,
            @AuthenticationPrincipal Users currentUser,
            HttpServletRequest httpReq
    ) {
        if (currentUser == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "No autenticado"));
        }
        try {
            Cotizacion nueva = cotizacionService.crear(req, currentUser, httpReq);
            return ResponseEntity.status(HttpStatus.CREATED).body(nueva);
        } catch (AccessDeniedException e) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", e.getMessage(), "code", "FORBIDDEN"));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                    .body(Map.of("error", "Error interno al generar la cotización."));
        }
    }

    // 6. Actualizar una cotización existente
    // PUT /api/cotizaciones/{id}
    @PutMapping("/{id}")
    public ResponseEntity<?> actualizar(
            @PathVariable UUID id,
            @Valid @RequestBody CotizacionRequest req,
            @AuthenticationPrincipal Users currentUser,
            HttpServletRequest httpReq
    ) {
        if (currentUser == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "No autenticado"));
        }
        try {
            Cotizacion actualizada = cotizacionService.actualizar(id, req, currentUser, httpReq);
            return ResponseEntity.ok(actualizada);
        } catch (AccessDeniedException e) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", e.getMessage(), "code", "FORBIDDEN"));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                    .body(Map.of("error", "Error interno al actualizar la cotización."));
        }
    }

    // 7. Aprobar o rechazar cotización (Firma 2 - Jefa de Ventas / Admin / Super Admin)
    // PATCH /api/cotizaciones/{id}/autorizar?aprobar=true
    @PatchMapping("/{id}/autorizar")
    public ResponseEntity<?> autorizar(
            @PathVariable UUID id,
            @RequestParam(defaultValue = "true") boolean aprobar,
            @AuthenticationPrincipal Users currentUser,
            HttpServletRequest httpReq
    ) {
        if (currentUser == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "No autenticado"));
        }
        try {
            Cotizacion resultado = cotizacionService.autorizarORechazar(id, aprobar, currentUser, httpReq);
            return ResponseEntity.ok(resultado);
        } catch (AccessDeniedException e) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", e.getMessage(), "code", "FORBIDDEN"));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                    .body(Map.of("error", "Error interno al procesar la autorización."));
        }
    }

    // S7. Reasignar o limpiar revisora puntual en una cotización (Solo Jefa de Ventas / Admin / Super Admin)
    // PATCH /api/cotizaciones/{id}/asignar-supervisor
    @PatchMapping("/{id}/asignar-supervisor")
    @PreAuthorize("hasAnyAuthority('ROLE_JEFA_VENTAS', 'JEFA_VENTAS', 'ROLE_ADMIN', 'ADMIN', 'ROLE_SUPER_ADMIN', 'SUPER_ADMIN')")
    public ResponseEntity<?> asignarSupervisorPuntual(
            @PathVariable UUID id,
            @RequestBody(required = false) AsignarSupervisorRequest req,
            @AuthenticationPrincipal Users currentUser,
            HttpServletRequest httpReq
    ) {
        if (currentUser == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "No autenticado"));
        }
        try {
            Cotizacion actualizada = supervisionService.asignarSupervisorPuntual(id, req, currentUser, httpReq);
            return ResponseEntity.ok(actualizada);
        } catch (SupervisionService.DictamenCerradoException e) {
            return ResponseEntity.status(HttpStatus.CONFLICT)
                    .body(Map.of("error", e.getMessage(), "code", "DICTAMEN_CERRADO"));
        } catch (AccessDeniedException e) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", e.getMessage(), "code", "FORBIDDEN"));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    // S8. Dictaminar Supervisión (Ejecutiva revisora asignada o Jefa de Ventas / Admin / Super Admin)
    // PATCH /api/cotizaciones/{id}/supervisar
    @PatchMapping("/{id}/supervisar")
    public ResponseEntity<?> supervisarCotizacion(
            @PathVariable UUID id,
            @Valid @RequestBody DictamenSupervisionRequest req,
            @AuthenticationPrincipal Users currentUser,
            HttpServletRequest httpReq
    ) {
        if (currentUser == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "No autenticado"));
        }
        try {
            Cotizacion dictaminada = supervisionService.dictaminarSupervision(id, req, currentUser, httpReq);
            return ResponseEntity.ok(dictaminada);
        } catch (SupervisionService.DictamenCerradoException e) {
            return ResponseEntity.status(HttpStatus.CONFLICT)
                    .body(Map.of("error", e.getMessage(), "code", "DICTAMEN_CERRADO"));
        } catch (AccessDeniedException e) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", e.getMessage(), "code", "FORBIDDEN"));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    // 8. Eliminar cotización
    // DELETE /api/cotizaciones/{id}
    @DeleteMapping("/{id}")
    public ResponseEntity<?> eliminar(
            @PathVariable UUID id,
            @AuthenticationPrincipal Users currentUser,
            HttpServletRequest httpReq
    ) {
        if (currentUser == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "No autenticado"));
        }
        try {
            cotizacionService.eliminar(id, currentUser, httpReq);
            return ResponseEntity.ok(Map.of("mensaje", "Cotización eliminada correctamente", "id", id));
        } catch (AccessDeniedException e) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", e.getMessage(), "code", "FORBIDDEN"));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                    .body(Map.of("error", "Error interno al eliminar la cotización."));
        }
    }

    // 9. Despacho de cotización por WhatsApp (Meta Cloud API) con el PDF en el header de la plantilla
    // POST /api/cotizaciones/{id}/enviar-whatsapp  (multipart/form-data, parte "pdf")
    // Sin "consumes": una petición sin cuerpo llega con pdf = null y recibe un 400 claro en vez de un 415.
    @PostMapping("/{id}/enviar-whatsapp")
    public ResponseEntity<?> enviarPorWhatsApp(
            @PathVariable UUID id,
            @RequestParam(value = "pdf", required = false) MultipartFile pdf,
            @AuthenticationPrincipal Users currentUser,
            HttpServletRequest httpReq
    ) {
        if (currentUser == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "No autenticado"));
        }
        try {
            // Pertenencia de cartera antes de tocar el archivo o Meta (403 antes que 400).
            if (cotizacionService.buscarParaEnvioAlCliente(id, currentUser).isEmpty()) {
                return ResponseEntity.status(HttpStatus.NOT_FOUND)
                        .body(Map.of("success", false, "error", "No se encontró la cotización."));
            }

            Map<String, Object> resultado = whatsAppService.enviarCotizacionPorWhatsApp(id, pdf);

            auditService.registrarEvento(
                    currentUser,
                    "ENVIAR_COTIZACION_WHATSAPP",
                    "COTIZACIONES",
                    String.format("Cotización ID '%s' despachada por WhatsApp exitosamente con PDF adjunto (%d bytes).",
                            id, pdf != null ? pdf.getSize() : 0),
                    "INFO",
                    httpReq
            );

            return ResponseEntity.ok(resultado);
        } catch (AccessDeniedException e) {
            auditService.registrarEvento(
                    currentUser,
                    "ENVIAR_COTIZACION_WHATSAPP_DENEGADO",
                    "COTIZACIONES",
                    String.format("Intento de enviar por WhatsApp la cotización ID '%s' sin pertenecer a la cartera.", id),
                    "WARN",
                    httpReq
            );
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body(Map.of("success", false, "error", e.getMessage(), "code", "FORBIDDEN"));
        } catch (IllegalArgumentException | IllegalStateException e) {
            return ResponseEntity.badRequest().body(Map.of("success", false, "error", e.getMessage()));
        } catch (Exception e) {
            auditService.registrarEvento(
                    currentUser,
                    "ENVIAR_COTIZACION_WHATSAPP_FALLO",
                    "COTIZACIONES",
                    String.format("Fallo al enviar cotización ID '%s' por WhatsApp: %s", id, e.getMessage()),
                    "ERROR",
                    httpReq
            );
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                    .body(Map.of("success", false, "error", e.getMessage()));
        }
    }
}
