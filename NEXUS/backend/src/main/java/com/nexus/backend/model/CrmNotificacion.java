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
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;
import java.util.UUID;

/**
 * Entidad CrmNotificacion (Alertas In-App de Vencimientos y Re-muestreo).
 *
 * Mapea la tabla `crm_notificaciones` preparada para alertas IN_APP y futuras
 * extensiones hacia CORREO y WHATSAPP.
 */
@Entity
@Table(name = "crm_notificaciones", indexes = {
    @Index(name = "idx_crm_not_usuario", columnList = "usuario_destino_id"),
    @Index(name = "idx_crm_not_seguimiento", columnList = "seguimiento_id"),
    @Index(name = "idx_crm_not_leida", columnList = "leida"),
    @Index(name = "idx_crm_not_fecha_envio", columnList = "fecha_envio")
})
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class CrmNotificacion {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "id", updatable = false, nullable = false)
    private UUID id;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "usuario_destino_id", nullable = false)
    private Users usuarioDestino;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "seguimiento_id", nullable = false)
    private SeguimientoRemuestreo seguimiento;

    @Builder.Default
    @Column(name = "canal_alerta", nullable = false, length = 30)
    private String canalAlerta = "IN_APP"; // IN_APP, CORREO, WHATSAPP

    @Column(name = "nivel_alerta", nullable = false, length = 20)
    private String nivelAlerta; // PROXIMO, URGENTE, VENCIDO

    @Column(name = "titulo", nullable = false, length = 150)
    private String titulo;

    @Column(name = "mensaje", nullable = false, columnDefinition = "TEXT")
    private String mensaje;

    @Builder.Default
    @Column(name = "leida", nullable = false)
    private Boolean leida = false;

    @Column(name = "fecha_lectura")
    private LocalDateTime fechaLectura;

    @Column(name = "fecha_envio", nullable = false)
    private LocalDateTime fechaEnvio;

    @PrePersist
    public void prePersist() {
        if (this.fechaEnvio == null) {
            this.fechaEnvio = LocalDateTime.now();
        }
        if (this.canalAlerta == null || this.canalAlerta.isBlank()) {
            this.canalAlerta = "IN_APP";
        } else {
            this.canalAlerta = this.canalAlerta.trim().toUpperCase();
        }
        if (this.nivelAlerta != null) {
            this.nivelAlerta = this.nivelAlerta.trim().toUpperCase();
        }
        if (this.leida == null) {
            this.leida = false;
        }
    }
}
