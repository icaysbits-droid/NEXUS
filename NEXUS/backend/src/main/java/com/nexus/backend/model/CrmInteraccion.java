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
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.UUID;

/**
 * Entidad CrmInteraccion (Bitácora de Contactos Comerciales por Seguimiento).
 *
 * Mapea la tabla `crm_interacciones` para registrar llamadas, mensajes de WhatsApp,
 * correos y visitas asociadas a un seguimiento de re-muestreo.
 */
@Entity
@Table(name = "crm_interacciones", indexes = {
    @Index(name = "idx_crm_int_seguimiento", columnList = "seguimiento_id"),
    @Index(name = "idx_crm_int_ejecutiva", columnList = "ejecutiva_id"),
    @Index(name = "idx_crm_int_created", columnList = "created_at")
})
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class CrmInteraccion {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "id", updatable = false, nullable = false)
    private UUID id;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "seguimiento_id", nullable = false)
    private SeguimientoRemuestreo seguimiento;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "ejecutiva_id", nullable = false)
    private Users ejecutiva;

    @Column(name = "tipo_contacto", nullable = false, length = 30)
    private String tipoContacto; // LLAMADA, WHATSAPP, CORREO, VISITA

    @Column(name = "resultado", nullable = false, length = 60)
    private String resultado; // CONTACTADO, SIN_RESPUESTA, SOLICITA_COTIZACION, REPROGRAMADO

    @Column(name = "comentario", nullable = false, columnDefinition = "TEXT")
    private String comentario;

    @Column(name = "proxima_fecha_contacto")
    private LocalDate proximaFechaContacto;

    @JsonIgnore
    @Column(name = "google_event_id", length = 255)
    private String googleEventId;

    @Column(name = "created_at", updatable = false, nullable = false)
    private LocalDateTime createdAt;

    @PrePersist
    public void prePersist() {
        if (this.createdAt == null) {
            this.createdAt = LocalDateTime.now();
        }
        if (this.tipoContacto != null) {
            this.tipoContacto = this.tipoContacto.trim().toUpperCase();
        }
        if (this.resultado != null) {
            this.resultado = this.resultado.trim().toUpperCase();
        }
    }
}
