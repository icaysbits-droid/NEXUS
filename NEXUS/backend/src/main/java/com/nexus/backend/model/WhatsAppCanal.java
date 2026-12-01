package com.nexus.backend.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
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
import lombok.NoArgsConstructor;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.LocalDateTime;
import java.util.UUID;

/**
 * Entidad WhatsAppCanal (Líneas corporativas de WhatsApp Cloud API - Meta).
 * Representa los números telefónicos corporativos asignables a ejecutivas o
 * configurados como línea institucional por defecto.
 */
@Entity
@Table(name = "whatsapp_canales")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class WhatsAppCanal {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "alias_linea", nullable = false, length = 100)
    private String aliasLinea; // Ej: "Línea Ventas 1 - Bajío"

    @Column(name = "numero_telefono", nullable = false, unique = true, length = 25)
    private String numeroTelefono; // Ej: "524421234567"

    @Column(name = "phone_number_id", nullable = false, unique = true, length = 50)
    private String phoneNumberId; // ID provisto por Meta Cloud API (Ej: "1500177026510477")

    @Column(name = "waba_id", length = 50)
    private String wabaId; // WhatsApp Business Account ID

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "usuario_asignado_id")
    private Users usuarioAsignado; // Ejecutiva titular (Nullable si está disponible/sin asignar)

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "area_id")
    private Area area; // Área de Ventas (opcional)

    @Builder.Default
    @Column(name = "estatus_meta", length = 25)
    private String estatusMeta = "CONECTADA"; // "CONECTADA", "ERROR", "PENDIENTE"

    @Builder.Default
    @Column(name = "es_linea_default", nullable = false)
    private boolean esLineaDefault = false; // true para la línea institucional de respaldo

    @Builder.Default
    @Column(name = "activa", nullable = false)
    private boolean activa = true;

    @CreationTimestamp
    @Column(name = "created_at", updatable = false)
    private LocalDateTime createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    @PrePersist
    public void prePersist() {
        if (this.estatusMeta == null || this.estatusMeta.isBlank()) {
            this.estatusMeta = "CONECTADA";
        }
    }

    @PreUpdate
    public void preUpdate() {
        if (this.estatusMeta == null || this.estatusMeta.isBlank()) {
            this.estatusMeta = "CONECTADA";
        }
    }
}
