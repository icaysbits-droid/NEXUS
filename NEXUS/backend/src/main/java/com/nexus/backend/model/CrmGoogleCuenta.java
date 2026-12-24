package com.nexus.backend.model;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.OneToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;
import java.util.UUID;

/**
 * Cuenta de Google Calendar (@icays.mx) vinculada vía OAuth2 a un usuario de NEXUS.
 * Los tokens se almacenan cifrados (AES-GCM) y nunca se exponen en respuestas JSON ni logs.
 */
@Entity
@Table(name = "crm_google_cuentas", indexes = {
    @Index(name = "idx_crm_google_cuentas_usuario", columnList = "usuario_id")
})
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class CrmGoogleCuenta {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "id", updatable = false, nullable = false)
    private UUID id;

    @OneToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "usuario_id", nullable = false, unique = true)
    private Users usuario;

    @Column(name = "google_email", length = 255)
    private String googleEmail;

    @JsonIgnore
    @Column(name = "access_token_cifrado", columnDefinition = "TEXT")
    private String accessTokenCifrado;

    @JsonIgnore
    @Column(name = "refresh_token_cifrado", columnDefinition = "TEXT")
    private String refreshTokenCifrado;

    @Column(name = "token_expira_en")
    private LocalDateTime tokenExpiraEn;

    @Builder.Default
    @Column(name = "conectado", nullable = false)
    private Boolean conectado = false;

    @Column(name = "conectado_en")
    private LocalDateTime conectadoEn;

    @Column(name = "created_at", updatable = false, nullable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    @PrePersist
    public void prePersist() {
        LocalDateTime ahora = LocalDateTime.now();
        this.createdAt = ahora;
        this.updatedAt = ahora;
        if (this.conectado == null) {
            this.conectado = false;
        }
    }

    @PreUpdate
    public void preUpdate() {
        this.updatedAt = LocalDateTime.now();
        if (this.conectado == null) {
            this.conectado = false;
        }
    }
}
