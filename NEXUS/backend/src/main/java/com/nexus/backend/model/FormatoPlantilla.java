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
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.EqualsAndHashCode;
import lombok.NoArgsConstructor;
import lombok.ToString;

import java.time.LocalDateTime;
import java.util.UUID;

/**
 * Plantilla del Diseñador Visual de Formatos (por bloques), en su versión vigente.
 * {@code esquemaJson} guarda la configuración de página y la lista ordenada de bloques; cada cambio
 * crea una nueva revisión ({@code Rev.}) en {@link FormatoPlantillaRevision}.
 *
 * Esquema en {@code docs/sql/2026-12-23_formatos_disenador_revisiones.sql}.
 */
@Entity
@Table(name = "formato_plantillas")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class FormatoPlantilla {

    /**
     * BORRADOR = Rev. vigente sin dictamen; APROBADO = Rev. vigente aprobada; RECHAZADO = se rechazó la Rev.
     * vigente y no había una Rev. aprobada previa a la cual regresar.
     */
    public enum Estatus {
        BORRADOR,
        APROBADO,
        RECHAZADO
    }

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "id", updatable = false, nullable = false)
    private UUID id;

    @Column(name = "codigo", nullable = false, unique = true, length = 40)
    private String codigo;

    @Column(name = "nombre", nullable = false, length = 150)
    private String nombre;

    @Column(name = "descripcion", columnDefinition = "TEXT")
    private String descripcion;

    @Builder.Default
    @Column(name = "revision_actual", nullable = false)
    private Integer revisionActual = 1;

    @Builder.Default
    @Enumerated(EnumType.STRING)
    @Column(name = "estatus", nullable = false, length = 30)
    private Estatus estatus = Estatus.BORRADOR;

    @Column(name = "esquema_json", nullable = false, columnDefinition = "TEXT")
    private String esquemaJson;

    @ToString.Exclude
    @EqualsAndHashCode.Exclude
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "creado_por_id")
    private Users creadoPor;

    @ToString.Exclude
    @EqualsAndHashCode.Exclude
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "revisado_por_id")
    private Users revisadoPor;

    @Column(name = "revisado_en")
    private LocalDateTime revisadoEn;

    @Builder.Default
    @Column(name = "activo", nullable = false)
    private Boolean activo = true;

    @Column(name = "created_at", updatable = false, nullable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    @PrePersist
    public void prePersist() {
        LocalDateTime ahora = LocalDateTime.now();
        this.createdAt = ahora;
        this.updatedAt = ahora;
        normalizar();
    }

    @PreUpdate
    public void preUpdate() {
        this.updatedAt = LocalDateTime.now();
        normalizar();
    }

    private void normalizar() {
        if (this.revisionActual == null || this.revisionActual < 1) {
            this.revisionActual = 1;
        }
        if (this.estatus == null) {
            this.estatus = Estatus.BORRADOR;
        }
        if (this.activo == null) {
            this.activo = true;
        }
    }
}
