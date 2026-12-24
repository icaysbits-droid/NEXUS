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
 * Configuración de la hoja de Google Sheets de un formato (p. ej. VEF-04).
 *
 * - {@code COLABORATIVO}: una sola hoja por código, compartida por el equipo ({@code usuario} = null).
 * - {@code INDIVIDUAL}: una hoja por código y usuario ({@code usuario} = dueño).
 *
 * Esquema en {@code docs/sql/2026-12-21_crm_google_formatos_sheets.sql}.
 */
@Entity
@Table(name = "crm_formatos_sheets")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class CrmFormatoSheet {

    public static final String HOJA_NOMBRE_DEFAULT = "Datos";

    public enum Alcance {
        COLABORATIVO,
        INDIVIDUAL
    }

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "id", updatable = false, nullable = false)
    private UUID id;

    @Column(name = "codigo", nullable = false, length = 40)
    private String codigo;

    @Column(name = "nombre", nullable = false, length = 150)
    private String nombre;

    @Column(name = "descripcion", columnDefinition = "TEXT")
    private String descripcion;

    @Enumerated(EnumType.STRING)
    @Column(name = "alcance", nullable = false, length = 20)
    private Alcance alcance;

    @ToString.Exclude
    @EqualsAndHashCode.Exclude
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "usuario_id")
    private Users usuario;

    @Column(name = "spreadsheet_id", length = 255)
    private String spreadsheetId;

    @Column(name = "spreadsheet_url", columnDefinition = "TEXT")
    private String spreadsheetUrl;

    @Builder.Default
    @Column(name = "hoja_nombre", nullable = false, length = 100)
    private String hojaNombre = HOJA_NOMBRE_DEFAULT;

    @ToString.Exclude
    @EqualsAndHashCode.Exclude
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "creado_por_id")
    private Users creadoPor;

    @ToString.Exclude
    @EqualsAndHashCode.Exclude
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "actualizado_por_id")
    private Users actualizadoPor;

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
        if (this.hojaNombre == null || this.hojaNombre.isBlank()) {
            this.hojaNombre = HOJA_NOMBRE_DEFAULT;
        }
        if (this.activo == null) {
            this.activo = true;
        }
    }
}
