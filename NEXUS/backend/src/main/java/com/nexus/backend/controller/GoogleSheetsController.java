package com.nexus.backend.controller;

import com.nexus.backend.dto.CargarCotizacionSheetRequest;
import com.nexus.backend.dto.VincularFormatoSheetRequest;
import com.nexus.backend.model.Users;
import com.nexus.backend.service.GoogleSheetsService;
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

import java.util.Map;

/**
 * Controlador REST de Formatos con Google Sheets (`/api/crm/google-sheets`).
 * Protegido por {@code SecurityConfig} bajo {@code /api/crm/**}.
 */
@RestController
@RequestMapping("/api/crm/google-sheets")
@RequiredArgsConstructor
@CrossOrigin(
    origins = "http://localhost:5173",
    methods = {RequestMethod.GET, RequestMethod.POST, RequestMethod.PUT, RequestMethod.OPTIONS}
)
public class GoogleSheetsController {

    private static final Map<String, String> UNAUTHORIZED_BODY = Map.of(
            "error", "Tu sesión expiró o no es válida. Inicia sesión de nuevo.",
            "code", "SESSION_EXPIRED"
    );

    private final GoogleSheetsService googleSheetsService;

    @GetMapping("/formatos")
    public ResponseEntity<?> listarFormatos(@AuthenticationPrincipal Users currentUser) {
        if (currentUser == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(UNAUTHORIZED_BODY);
        }
        return ResponseEntity.ok(googleSheetsService.listarFormatos(currentUser));
    }

    @PostMapping("/formatos/{codigo}/crear")
    public ResponseEntity<?> crearSheet(
            @AuthenticationPrincipal Users currentUser,
            @PathVariable String codigo,
            @RequestParam(value = "alcance", required = false) String alcance,
            HttpServletRequest httpReq
    ) {
        if (currentUser == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(UNAUTHORIZED_BODY);
        }
        try {
            return ResponseEntity.status(HttpStatus.CREATED)
                    .body(googleSheetsService.crearSheetParaFormato(codigo, alcance, currentUser, httpReq));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        } catch (IllegalStateException e) {
            return ResponseEntity.status(HttpStatus.PRECONDITION_FAILED).body(Map.of("error", e.getMessage()));
        }
    }

    @PutMapping("/formatos/{codigo}/vincular")
    public ResponseEntity<?> vincularSheet(
            @AuthenticationPrincipal Users currentUser,
            @PathVariable String codigo,
            @Valid @RequestBody VincularFormatoSheetRequest req,
            HttpServletRequest httpReq
    ) {
        if (currentUser == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(UNAUTHORIZED_BODY);
        }
        try {
            return ResponseEntity.ok(googleSheetsService.vincularSheetExistente(codigo, req, currentUser, httpReq));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        } catch (IllegalStateException e) {
            return ResponseEntity.status(HttpStatus.PRECONDITION_FAILED).body(Map.of("error", e.getMessage()));
        }
    }

    /** Aplica la plantilla visual del formato sobre la hoja ya vinculada ({@code ?alcance=COLABORATIVO|INDIVIDUAL}). */
    @PostMapping("/formatos/{codigo}/aplicar-plantilla")
    public ResponseEntity<?> aplicarPlantilla(
            @AuthenticationPrincipal Users currentUser,
            @PathVariable String codigo,
            @RequestParam(value = "alcance", required = false) String alcance,
            HttpServletRequest httpReq
    ) {
        if (currentUser == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(UNAUTHORIZED_BODY);
        }
        try {
            return ResponseEntity.ok(
                    googleSheetsService.aplicarPlantillaEnHojaVinculada(codigo, alcance, currentUser, httpReq));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        } catch (IllegalStateException e) {
            return ResponseEntity.status(HttpStatus.PRECONDITION_FAILED).body(Map.of("error", e.getMessage()));
        }
    }

    /** Limpia la plantilla de la hoja vinculada y la rellena con una cotización existente. */
    @PostMapping("/formatos/{codigo}/cargar-cotizacion")
    public ResponseEntity<?> cargarCotizacion(
            @AuthenticationPrincipal Users currentUser,
            @PathVariable String codigo,
            @Valid @RequestBody CargarCotizacionSheetRequest req,
            HttpServletRequest httpReq
    ) {
        if (currentUser == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(UNAUTHORIZED_BODY);
        }
        try {
            return ResponseEntity.ok(googleSheetsService.cargarCotizacionEnHoja(codigo, req, currentUser, httpReq));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        } catch (IllegalStateException e) {
            return ResponseEntity.status(HttpStatus.PRECONDITION_FAILED).body(Map.of("error", e.getMessage()));
        }
    }
}
