package com.nexus.backend.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.EqualsAndHashCode;
import lombok.NoArgsConstructor;
import lombok.ToString;

import java.time.LocalDateTime;
import java.util.UUID;

/**
 * Revisión ({@code Rev.}) de una plantilla de formato: snapshot completo del esquema, motivo del cambio,
 * quién la elaboró y el dictamen (aprobada / rechazada) de la Jefa de Ventas o Administración.
 *
 * Esquema en {@code docs/sql/2026-12-23_formatos_disenador_revisiones.sql}.
 */
@Entity
@Table(
        name = "formato_plantilla_revisiones",
        uniqueConstraints = @UniqueConstraint(
                name = "uq_formato_plantilla_revisiones_numero",
                columnNames = {"plantilla_id", "numero_revision"}
        )
)
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class FormatoPlantillaRevision {

    public enum EstatusRevision {
        BORRADOR,
        APROBADO,
        RECHAZADO
    }

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "id", updatable = false, nullable = false)
    private UUID id;

    @ToString.Exclude
    @EqualsAndHashCode.Exclude
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "plantilla_id", nullable = false)
    private FormatoPlantilla plantilla;

    @Column(name = "numero_revision", nullable = false)
    private Integer numeroRevision;

    @Column(name = "motivo_cambio", nullable = false, columnDefinition = "TEXT")
    private String motivoCambio;

    @Column(name = "esquema_json", nullable = false, columnDefinition = "TEXT")
    private String esquemaJson;

    @Builder.Default
    @Enumerated(EnumType.STRING)
    @Column(name = "estatus_revision", nullable = false, length = 30)
    private EstatusRevision estatusRevision = EstatusRevision.BORRADOR;

    @ToString.Exclude
    @EqualsAndHashCode.Exclude
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "elaborado_por_id")
    private Users elaboradoPor;

    @ToString.Exclude
    @EqualsAndHashCode.Exclude
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "revisado_por_id")
    private Users revisadoPor;

    @Column(name = "comentario_revision", columnDefinition = "TEXT")
    private String comentarioRevision;

    @Column(name = "created_at", updatable = false, nullable = false)
    private LocalDateTime createdAt;

    @Column(name = "revisado_en")
    private LocalDateTime revisadoEn;

    @PrePersist
    public void prePersist() {
        this.createdAt = LocalDateTime.now();
        if (this.estatusRevision == null) {
            this.estatusRevision = EstatusRevision.BORRADOR;
        }
    }
}
