package com.nexus.backend.controller;

import com.nexus.backend.dto.GuiaTecnicaAiRequest;
import com.nexus.backend.model.Users;
import com.nexus.backend.service.VertexAiGeminiService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestMethod;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.util.Map;

/**
 * Controlador REST para el Asistente IA (Vertex AI / Gemini) en NEXUS.
 * El historial siempre es el del usuario autenticado (anti-IDOR): ningún endpoint recibe un usuarioId.
 */
@RestController
@RequestMapping("/api/crm/asistente")
@RequiredArgsConstructor
@CrossOrigin(
    origins = "http://localhost:5173",
    methods = {RequestMethod.GET, RequestMethod.POST, RequestMethod.DELETE, RequestMethod.OPTIONS}
)
public class AiAsistenteController {

    private static final Map<String, String> UNAUTHORIZED_BODY = Map.of(
            "error", "Tu sesión expiró o no es válida. Inicia sesión de nuevo.",
            "code", "SESSION_EXPIRED"
    );

    private final VertexAiGeminiService geminiService;

    @GetMapping("/estado")
    public ResponseEntity<?> estado(@AuthenticationPrincipal Users currentUser) {
        if (currentUser == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(UNAUTHORIZED_BODY);
        }
        return ResponseEntity.ok(geminiService.obtenerEstado());
    }

    @PostMapping("/guia-tecnica")
    public ResponseEntity<?> consultarGuiaTecnica(
            @AuthenticationPrincipal Users currentUser,
            @Valid @RequestBody GuiaTecnicaAiRequest req,
            HttpServletRequest httpReq
    ) {
        if (currentUser == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(UNAUTHORIZED_BODY);
        }
        try {
            return ResponseEntity.ok(
                    geminiService.consultarGuiaTecnica(
                            req.getPregunta(),
                            req.getMatriz(),
                            req.getPantallaActual(),
                            req.getModulo(),
                            currentUser,
                            httpReq
                    )
            );
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        } catch (IllegalStateException e) {
            return ResponseEntity.status(HttpStatus.BAD_GATEWAY).body(Map.of("error", e.getMessage()));
        }
    }

    /** Consulta multimodal con archivo adjunto (PDF o imagen JPG/PNG/WEBP, máx. 10 MB). */
    @PostMapping(value = "/guia-tecnica-archivo", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<?> consultarConArchivo(
            @AuthenticationPrincipal Users currentUser,
            @RequestParam("file") MultipartFile file,
            @RequestParam(value = "pregunta", required = false) String pregunta,
            @RequestParam(value = "matriz", required = false) String matriz,
            @RequestParam(value = "pantallaActual", required = false) String pantallaActual,
            @RequestParam(value = "modulo", required = false) String modulo,
            HttpServletRequest httpReq
    ) {
        if (currentUser == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(UNAUTHORIZED_BODY);
        }
        try {
            return ResponseEntity.ok(
                    geminiService.consultarConArchivo(file, pregunta, matriz, pantallaActual, modulo, currentUser, httpReq)
            );
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        } catch (IllegalStateException e) {
            return ResponseEntity.status(HttpStatus.BAD_GATEWAY).body(Map.of("error", e.getMessage()));
        }
    }

    /** Mensajes activos de la conversación del usuario autenticado en el módulo. */
    @GetMapping("/historial")
    public ResponseEntity<?> historial(
            @AuthenticationPrincipal Users currentUser,
            @RequestParam(name = "modulo", defaultValue = "GUIA_TECNICA") String modulo
    ) {
        if (currentUser == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(UNAUTHORIZED_BODY);
        }
        try {
            return ResponseEntity.ok(geminiService.listarHistorial(currentUser, modulo));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    /** Nueva conversación: archiva (activo = false) los mensajes actuales del usuario autenticado, sin borrarlos. */
    @DeleteMapping("/historial")
    public ResponseEntity<?> nuevaConversacion(
            @AuthenticationPrincipal Users currentUser,
            @RequestParam(name = "modulo", defaultValue = "GUIA_TECNICA") String modulo,
            HttpServletRequest httpReq
    ) {
        if (currentUser == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(UNAUTHORIZED_BODY);
        }
        try {
            return ResponseEntity.ok(geminiService.archivarHistorial(currentUser, modulo, httpReq));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }
}
