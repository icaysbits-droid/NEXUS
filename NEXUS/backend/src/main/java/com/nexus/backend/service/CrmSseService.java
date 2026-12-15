package com.nexus.backend.service;

import com.nexus.backend.model.CrmNotificacion;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.io.IOException;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArrayList;

/**
 * Gestor ligero de conexiones Server-Sent Events (SSE) por usuario autenticado
 * para empujar notificaciones CRM In-App en tiempo real sin dependencias externas.
 */
@Service
@Slf4j
public class CrmSseService {

    private static final long SSE_TIMEOUT_MS = 30L * 60L * 1000L; // 30 minutos

    private final Map<Long, List<SseEmitter>> emittersPorUsuario = new ConcurrentHashMap<>();

    public SseEmitter suscribir(Long usuarioId) {
        SseEmitter emitter = new SseEmitter(SSE_TIMEOUT_MS);
        emittersPorUsuario.computeIfAbsent(usuarioId, k -> new CopyOnWriteArrayList<>()).add(emitter);

        Runnable cleanup = () -> removerEmitter(usuarioId, emitter);
        emitter.onCompletion(cleanup);
        emitter.onTimeout(cleanup);
        emitter.onError(ex -> cleanup.run());

        try {
            emitter.send(SseEmitter.event()
                    .name("connected")
                    .data(Map.of("status", "connected", "usuarioId", usuarioId)));
        } catch (IOException e) {
            cleanup.run();
        }

        return emitter;
    }

    public void enviarNotificacion(Long usuarioId, CrmNotificacion notificacion) {
        if (usuarioId == null || notificacion == null) {
            return;
        }
        List<SseEmitter> emitters = emittersPorUsuario.get(usuarioId);
        if (emitters == null || emitters.isEmpty()) {
            return;
        }

        for (SseEmitter emitter : emitters) {
            try {
                emitter.send(SseEmitter.event()
                        .id(notificacion.getId() != null ? notificacion.getId().toString() : null)
                        .name("crm-notificacion")
                        .data(notificacion));
            } catch (IOException | IllegalStateException e) {
                log.debug("Cerrando emitter SSE inactivo para usuario {}: {}", usuarioId, e.getMessage());
                removerEmitter(usuarioId, emitter);
            }
        }
    }

    private void removerEmitter(Long usuarioId, SseEmitter emitter) {
        List<SseEmitter> emitters = emittersPorUsuario.get(usuarioId);
        if (emitters != null) {
            emitters.remove(emitter);
            if (emitters.isEmpty()) {
                emittersPorUsuario.remove(usuarioId);
            }
        }
    }
}
