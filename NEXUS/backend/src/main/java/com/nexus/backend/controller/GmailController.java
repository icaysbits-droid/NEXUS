package com.nexus.backend.controller;

import com.nexus.backend.dto.GmailSeguimientoRequest;
import com.nexus.backend.model.Users;
import com.nexus.backend.service.GmailService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestMethod;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.util.Map;
import java.util.UUID;

/**
 * Controlador REST para envío opcional de correos desde la cuenta @icays.mx conectada (Gmail API).
 */
@RestController
@RequestMapping("/api/crm/gmail")
@RequiredArgsConstructor
@CrossOrigin(
    origins = "http://localhost:5173",
    methods = {RequestMethod.POST, RequestMethod.OPTIONS}
)
public class GmailController {

    private static final Map<String, String> UNAUTHORIZED_BODY = Map.of(
            "error", "Tu sesión expiró o no es válida. Inicia sesión de nuevo.",
            "code", "SESSION_EXPIRED"
    );

    private final GmailService gmailService;

    @PostMapping(value = "/enviar-cotizacion", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<?> enviarCotizacion(
            @AuthenticationPrincipal Users currentUser,
            @RequestParam("cotizacionId") UUID cotizacionId,
            @RequestParam("file") MultipartFile file,
            @RequestParam(value = "destinatario", required = false) String destinatario,
            @RequestParam(value = "asunto", required = false) String asunto,
            @RequestParam(value = "mensaje", required = false) String mensaje,
            HttpServletRequest httpReq
    ) {
        if (currentUser == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(UNAUTHORIZED_BODY);
        }
        try {
            return ResponseEntity.ok(
                    gmailService.enviarCotizacion(cotizacionId, file, destinatario, asunto, mensaje, currentUser, httpReq)
            );
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        } catch (IllegalStateException e) {
            return ResponseEntity.status(HttpStatus.PRECONDITION_FAILED).body(Map.of("error", e.getMessage()));
        }
    }

    @PostMapping("/enviar-seguimiento")
    public ResponseEntity<?> enviarSeguimiento(
            @AuthenticationPrincipal Users currentUser,
            @Valid @RequestBody GmailSeguimientoRequest req,
            HttpServletRequest httpReq
    ) {
        if (currentUser == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(UNAUTHORIZED_BODY);
        }
        try {
            return ResponseEntity.ok(gmailService.enviarSeguimiento(req, currentUser, httpReq));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        } catch (IllegalStateException e) {
            return ResponseEntity.status(HttpStatus.PRECONDITION_FAILED).body(Map.of("error", e.getMessage()));
        }
    }
}
