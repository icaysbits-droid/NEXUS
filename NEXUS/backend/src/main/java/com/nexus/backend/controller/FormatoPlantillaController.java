package com.nexus.backend.controller;

import com.nexus.backend.dto.DictamenFormatoRevisionRequest;
import com.nexus.backend.dto.GuardarFormatoPlantillaRequest;
import com.nexus.backend.model.Users;
import com.nexus.backend.service.FormatoPlantillaService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestMethod;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;
import java.util.UUID;
import java.util.function.Supplier;

/**
 * Diseñador Visual de Formatos con Control de Revisiones ({@code /api/crm/formatos-diseno}).
 * Protegido por {@code SecurityConfig} bajo {@code /api/crm/**} (roles comerciales internos, sin CLIENTE).
 *
 * Errores: 400 validación / no encontrado, 403 sin permiso ({@code GlobalExceptionHandler}),
 * 409 revisión ya dictaminada o que no es la vigente.
 */
@RestController
@RequestMapping("/api/crm/formatos-diseno")
@RequiredArgsConstructor
@CrossOrigin(
    origins = "http://localhost:5173",
    methods = {RequestMethod.GET, RequestMethod.POST, RequestMethod.PUT, RequestMethod.PATCH, RequestMethod.OPTIONS}
)
public class FormatoPlantillaController {

    private static final Map<String, String> UNAUTHORIZED_BODY = Map.of(
            "error", "Tu sesión expiró o no es válida. Inicia sesión de nuevo.",
            "code", "SESSION_EXPIRED"
    );

    private final FormatoPlantillaService formatoPlantillaService;

    @GetMapping({"", "/"})
    public ResponseEntity<?> listarPlantillas(@AuthenticationPrincipal Users currentUser) {
        if (currentUser == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(UNAUTHORIZED_BODY);
        }
        return ResponseEntity.ok(formatoPlantillaService.listarPlantillas());
    }

    @GetMapping("/{id}")
    public ResponseEntity<?> obtenerPlantilla(
            @AuthenticationPrincipal Users currentUser,
            @PathVariable String id
    ) {
        if (currentUser == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(UNAUTHORIZED_BODY);
        }
        return responder(HttpStatus.OK, () -> formatoPlantillaService.obtenerPlantilla(parsearId(id)));
    }

    @GetMapping("/{id}/revisiones")
    public ResponseEntity<?> listarRevisiones(
            @AuthenticationPrincipal Users currentUser,
            @PathVariable String id
    ) {
        if (currentUser == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(UNAUTHORIZED_BODY);
        }
        return responder(HttpStatus.OK, () -> formatoPlantillaService.listarRevisiones(parsearId(id)));
    }

    @PostMapping({"", "/"})
    public ResponseEntity<?> crearPlantilla(
            @AuthenticationPrincipal Users currentUser,
            @Valid @RequestBody GuardarFormatoPlantillaRequest req,
            HttpServletRequest httpReq
    ) {
        if (currentUser == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(UNAUTHORIZED_BODY);
        }
        return responder(HttpStatus.CREATED, () -> formatoPlantillaService.crearPlantilla(req, currentUser, httpReq));
    }

    @PutMapping("/{id}")
    public ResponseEntity<?> guardarNuevaRevision(
            @AuthenticationPrincipal Users currentUser,
            @PathVariable String id,
            @Valid @RequestBody GuardarFormatoPlantillaRequest req,
            HttpServletRequest httpReq
    ) {
        if (currentUser == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(UNAUTHORIZED_BODY);
        }
        return responder(HttpStatus.OK,
                () -> formatoPlantillaService.guardarNuevaRevision(parsearId(id), req, currentUser, httpReq));
    }

    @PatchMapping("/{id}/revisiones/{revisionId}/dictaminar")
    public ResponseEntity<?> dictaminarRevision(
            @AuthenticationPrincipal Users currentUser,
            @PathVariable String id,
            @PathVariable String revisionId,
            @Valid @RequestBody DictamenFormatoRevisionRequest req,
            HttpServletRequest httpReq
    ) {
        if (currentUser == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(UNAUTHORIZED_BODY);
        }
        return responder(HttpStatus.OK, () -> formatoPlantillaService.revisarRevision(
                parsearId(id), parsearId(revisionId), req, currentUser, httpReq));
    }

    /** IllegalArgumentException → 400; IllegalStateException → 409. AccessDeniedException sigue al handler (403). */
    private static ResponseEntity<?> responder(HttpStatus exito, Supplier<?> accion) {
        try {
            return ResponseEntity.status(exito).body(accion.get());
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        } catch (IllegalStateException e) {
            return ResponseEntity.status(HttpStatus.CONFLICT).body(Map.of("error", e.getMessage()));
        }
    }

    /** UUID inválido = 400 con mensaje claro (no 500). */
    private static UUID parsearId(String valor) {
        try {
            return UUID.fromString(valor.trim());
        } catch (IllegalArgumentException | NullPointerException e) {
            throw new IllegalArgumentException("El identificador no es válido.");
        }
    }
}
