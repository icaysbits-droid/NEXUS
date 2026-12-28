package com.nexus.backend.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;
import java.util.UUID;

/**
 * Mensaje de la conversación de un usuario con el Asistente IA (memoria multi-turno).
 * "Nueva conversación" marca {@code activo = false}: el historial anterior se oculta sin borrarse.
 * Script: {@code docs/sql/2026-12-23_ai_historial_conversaciones.sql}.
 */
@Entity
@Table(name = "ai_conversaciones_mensajes", indexes = {
    @Index(name = "idx_ai_msg_usuario_modulo_activo", columnList = "usuario_id, modulo, activo, created_at")
})
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AiConversacionMensaje {

    public static final String MODULO_GUIA_TECNICA = "GUIA_TECNICA";
    public static final String MODULO_TONITO_GLOBAL = "TONITO_GLOBAL";
    public static final String ROL_USUARIO = "USUARIO";
    public static final String ROL_ASISTENTE = "ASISTENTE";

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "id", updatable = false, nullable = false)
    private UUID id;

    @Column(name = "usuario_id", nullable = false, updatable = false)
    private Long usuarioId;

    @Builder.Default
    @Column(name = "modulo", nullable = false, length = 40)
    private String modulo = MODULO_GUIA_TECNICA;

    /** {@link #ROL_USUARIO} o {@link #ROL_ASISTENTE}. */
    @Column(name = "rol", nullable = false, length = 20)
    private String rol;

    @Column(name = "mensaje", nullable = false, columnDefinition = "TEXT")
    private String mensaje;

    @Column(name = "modelo", length = 80)
    private String modelo;

    @Builder.Default
    @Column(name = "activo", nullable = false)
    private Boolean activo = true;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @PrePersist
    public void prePersist() {
        if (this.createdAt == null) {
            this.createdAt = LocalDateTime.now();
        }
        if (this.modulo == null || this.modulo.isBlank()) {
            this.modulo = MODULO_GUIA_TECNICA;
        }
        if (this.activo == null) {
            this.activo = true;
        }
    }
}
