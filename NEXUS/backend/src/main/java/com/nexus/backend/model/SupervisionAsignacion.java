package com.nexus.backend.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;
import java.util.UUID;

/**
 * Entidad SupervisionAsignacion (Matriz de Revisión Cruzada N:M de Cotizaciones).
 *
 * Permite a la Jefa de Ventas / Administración configurar qué ejecutiva revisora
 * supervisa las cotizaciones de una o varias compañeras ejecutivas, aplicando
 * el candado estricto que prohíbe la auto-supervisión (revisora != ejecutivaRevisada).
 */
@Entity
@Table(
    name = "supervision_asignaciones",
    uniqueConstraints = {
        @UniqueConstraint(
            name = "uk_supervision_revisora_revisada",
            columnNames = {"revisora_id", "ejecutiva_revisada_id"}
        )
    },
    indexes = {
        @Index(name = "idx_sup_asig_revisora", columnList = "revisora_id"),
        @Index(name = "idx_sup_asig_revisada", columnList = "ejecutiva_revisada_id"),
        @Index(name = "idx_sup_asig_activa", columnList = "activa")
    }
)
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class SupervisionAsignacion {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "id", updatable = false, nullable = false)
    private UUID id;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "revisora_id", nullable = false)
    private Users revisora; // Ejecutiva encargada de realizar la supervisión

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "ejecutiva_revisada_id", nullable = false)
    private Users ejecutivaRevisada; // Ejecutiva autora cuyas cotizaciones serán supervisadas

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "asignada_por_id")
    private Users asignadaPor; // Jefa de Ventas o Administrador que configuró la regla

    @Builder.Default
    @Column(name = "activa", nullable = false)
    private Boolean activa = true;

    @Column(name = "created_at", updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    @PrePersist
    public void prePersist() {
        validarNoAutoSupervision();
        this.createdAt = LocalDateTime.now();
        this.updatedAt = LocalDateTime.now();
        if (this.activa == null) {
            this.activa = true;
        }
    }

    @PreUpdate
    public void preUpdate() {
        validarNoAutoSupervision();
        this.updatedAt = LocalDateTime.now();
        if (this.activa == null) {
            this.activa = true;
        }
    }

    private void validarNoAutoSupervision() {
        if (this.revisora != null
                && this.ejecutivaRevisada != null
                && this.revisora.getId() != null
                && this.revisora.getId().equals(this.ejecutivaRevisada.getId())) {
            throw new IllegalArgumentException("Candado de seguridad: Una ejecutiva no puede ser asignada para supervisarse a sí misma.");
        }
    }
}
