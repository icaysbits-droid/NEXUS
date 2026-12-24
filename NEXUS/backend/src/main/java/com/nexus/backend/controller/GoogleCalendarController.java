package com.nexus.backend.controller;

import com.nexus.backend.model.Users;
import com.nexus.backend.service.GoogleCalendarService;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestMethod;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.net.URI;
import java.util.Map;

/**
 * Controlador REST para la conexión OAuth2 de Google Calendar (@icays.mx).
 */
@RestController
@RequestMapping("/api/crm/google-calendar")
@RequiredArgsConstructor
@CrossOrigin(
    origins = "http://localhost:5173",
    methods = {RequestMethod.GET, RequestMethod.DELETE, RequestMethod.OPTIONS}
)
public class GoogleCalendarController {

    private static final Map<String, String> UNAUTHORIZED_BODY = Map.of(
            "error", "Tu sesión expiró o no es válida. Inicia sesión de nuevo.",
            "code", "SESSION_EXPIRED"
    );

    private final GoogleCalendarService googleCalendarService;

    @GetMapping("/estado")
    public ResponseEntity<?> obtenerEstado(@AuthenticationPrincipal Users currentUser) {
        if (currentUser == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(UNAUTHORIZED_BODY);
        }
        return ResponseEntity.ok(googleCalendarService.obtenerEstado(currentUser));
    }

    @GetMapping("/auth-url")
    public ResponseEntity<?> obtenerUrlAutorizacion(@AuthenticationPrincipal Users currentUser) {
        if (currentUser == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(UNAUTHORIZED_BODY);
        }
        try {
            String url = googleCalendarService.generarUrlAutorizacion(currentUser);
            return ResponseEntity.ok(Map.of("url", url));
        } catch (IllegalStateException e) {
            return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE).body(Map.of("error", e.getMessage()));
        }
    }

    @GetMapping("/callback")
    public ResponseEntity<Void> callback(
            @RequestParam(value = "code", required = false) String code,
            @RequestParam(value = "state", required = false) String state,
            @RequestParam(value = "error", required = false) String error,
            HttpServletRequest httpReq
    ) {
        String redirectUrl = googleCalendarService.procesarCallback(code, state, error, httpReq);
        return ResponseEntity.status(HttpStatus.FOUND)
                .location(URI.create(redirectUrl))
                .build();
    }

    @DeleteMapping("/desconectar")
    public ResponseEntity<?> desconectar(
            @AuthenticationPrincipal Users currentUser,
            HttpServletRequest httpReq
    ) {
        if (currentUser == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(UNAUTHORIZED_BODY);
        }
        googleCalendarService.desconectar(currentUser, httpReq);
        return ResponseEntity.ok(Map.of("conectado", false));
    }
}
