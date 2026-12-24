package com.nexus.backend.controller;

import com.nexus.backend.dto.CrmRecordatorioRequest;
import com.nexus.backend.model.CrmRecordatorio;
import com.nexus.backend.model.Users;
import com.nexus.backend.service.CrmRecordatorioService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestMethod;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Controlador REST para Recordatorios del CRM (`/api/crm/recordatorios`).
 */
@RestController
@RequestMapping("/api/crm/recordatorios")
@RequiredArgsConstructor
@CrossOrigin(
    origins = "http://localhost:5173",
    methods = {RequestMethod.GET, RequestMethod.POST, RequestMethod.PUT, RequestMethod.PATCH, RequestMethod.DELETE, RequestMethod.OPTIONS}
)
public class CrmRecordatorioController {

    private static final Map<String, String> UNAUTHORIZED_BODY = Map.of(
            "error", "Tu sesión expiró o no es válida. Inicia sesión de nuevo.",
            "code", "SESSION_EXPIRED"
    );

    private final CrmRecordatorioService recordatorioService;

    @GetMapping
    public ResponseEntity<?> listar(
            @AuthenticationPrincipal Users currentUser,
            @RequestParam(value = "desde", required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate desde,
            @RequestParam(value = "hasta", required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate hasta
    ) {
        if (currentUser == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(UNAUTHORIZED_BODY);
        }
        try {
            List<CrmRecordatorio> lista = recordatorioService.listarPorRango(desde, hasta, currentUser);
            return ResponseEntity.ok(lista);
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    @PostMapping
    public ResponseEntity<?> crear(
            @AuthenticationPrincipal Users currentUser,
            @Valid @RequestBody CrmRecordatorioRequest req,
            HttpServletRequest httpReq
    ) {
        if (currentUser == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(UNAUTHORIZED_BODY);
        }
        try {
            CrmRecordatorio creado = recordatorioService.crear(req, currentUser, httpReq);
            return ResponseEntity.status(HttpStatus.CREATED).body(creado);
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    @PutMapping("/{id}")
    public ResponseEntity<?> actualizar(
            @AuthenticationPrincipal Users currentUser,
            @PathVariable UUID id,
            @Valid @RequestBody CrmRecordatorioRequest req,
            HttpServletRequest httpReq
    ) {
        if (currentUser == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(UNAUTHORIZED_BODY);
        }
        try {
            CrmRecordatorio actualizado = recordatorioService.actualizar(id, req, currentUser, httpReq);
            return ResponseEntity.ok(actualizado);
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    @PatchMapping("/{id}/completar")
    public ResponseEntity<?> completar(
            @AuthenticationPrincipal Users currentUser,
            @PathVariable UUID id,
            HttpServletRequest httpReq
    ) {
        if (currentUser == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(UNAUTHORIZED_BODY);
        }
        try {
            CrmRecordatorio completado = recordatorioService.completar(id, currentUser, httpReq);
            return ResponseEntity.ok(completado);
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<?> eliminar(
            @AuthenticationPrincipal Users currentUser,
            @PathVariable UUID id,
            HttpServletRequest httpReq
    ) {
        if (currentUser == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(UNAUTHORIZED_BODY);
        }
        try {
            recordatorioService.eliminar(id, currentUser, httpReq);
            return ResponseEntity.noContent().build();
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }
}
