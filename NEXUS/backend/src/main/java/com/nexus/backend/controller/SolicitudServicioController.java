package com.nexus.backend.controller;

import com.nexus.backend.dto.SolicitudServicioRequest;
import com.nexus.backend.model.SolicitudServicio;
import com.nexus.backend.model.Users;
import com.nexus.backend.service.SolicitudServicioService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestMethod;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Controlador REST para Solicitudes de Servicio (Formato Oficial VEF-01).
 */
@RestController
@RequestMapping("/api/solicitudes-servicio")
@RequiredArgsConstructor
@CrossOrigin(
    origins = "http://localhost:5173",
    methods = {RequestMethod.GET, RequestMethod.POST, RequestMethod.PUT, RequestMethod.OPTIONS}
)
public class SolicitudServicioController {

    private static final Map<String, String> UNAUTHORIZED_BODY = Map.of(
            "error", "Tu sesión expiró o no es válida. Inicia sesión de nuevo.",
            "code", "SESSION_EXPIRED"
    );

    private final SolicitudServicioService solicitudService;

    @GetMapping
    public ResponseEntity<?> listar(
            @AuthenticationPrincipal Users currentUser,
            @RequestParam(value = "criterio", required = false) String criterio
    ) {
        if (currentUser == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(UNAUTHORIZED_BODY);
        }
        List<SolicitudServicio> lista = solicitudService.listar(criterio, currentUser);
        return ResponseEntity.ok(lista);
    }

    @GetMapping("/siguiente-folio")
    public ResponseEntity<?> siguienteFolio(@AuthenticationPrincipal Users currentUser) {
        if (currentUser == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(UNAUTHORIZED_BODY);
        }
        return ResponseEntity.ok(solicitudService.sugerirSiguienteFolio());
    }

    @PostMapping
    public ResponseEntity<?> crear(
            @AuthenticationPrincipal Users currentUser,
            @Valid @RequestBody SolicitudServicioRequest req,
            HttpServletRequest httpReq
    ) {
        if (currentUser == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(UNAUTHORIZED_BODY);
        }
        try {
            SolicitudServicio creada = solicitudService.crear(req, currentUser, httpReq);
            return ResponseEntity.status(HttpStatus.CREATED).body(creada);
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    @PutMapping("/{id}")
    public ResponseEntity<?> actualizar(
            @AuthenticationPrincipal Users currentUser,
            @PathVariable UUID id,
            @Valid @RequestBody SolicitudServicioRequest req,
            HttpServletRequest httpReq
    ) {
        if (currentUser == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(UNAUTHORIZED_BODY);
        }
        try {
            SolicitudServicio actualizada = solicitudService.actualizar(id, req, currentUser, httpReq);
            return ResponseEntity.ok(actualizada);
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }
}
