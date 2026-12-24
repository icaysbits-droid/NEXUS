package com.nexus.backend.model;

import com.fasterxml.jackson.annotation.JsonFormat;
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
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.UUID;

/**
 * Entidad SeguimientoRemuestreo (CRM Fase 1 — Seguimiento de Vencimientos y Re-muestreo).
 *
 * Mapea la tabla `crm_seguimientos_remuestreo` para monitorear el vencimiento
 * de acreditaciones, servicios periódicos y ciclos de re-muestreo de cada cliente.
 */
@Entity
@Table(name = "crm_seguimientos_remuestreo", indexes = {
    @Index(name = "idx_crm_seg_cliente", columnList = "cliente_id"),
    @Index(name = "idx_crm_seg_ejecutiva", columnList = "ejecutiva_id"),
    @Index(name = "idx_crm_seg_vencimiento", columnList = "fecha_vencimiento"),
    @Index(name = "idx_crm_seg_estatus", columnList = "estatus_crm"),
    @Index(name = "idx_crm_seg_activo", columnList = "activo")
})
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class SeguimientoRemuestreo {

    /** Hora usada cuando no se especifica una (09:00 h). */
    public static final LocalTime HORA_VENCIMIENTO_DEFAULT = LocalTime.of(9, 0);

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "id", updatable = false, nullable = false)
    private UUID id;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "cliente_id", nullable = false)
    private Client cliente;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "ejecutiva_id", nullable = false)
    private Users ejecutiva; // Ejecutiva responsable del seguimiento

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "modelo_id")
    private ModeloCotizacion modelo; // Modelo analítico asociado (opcional)

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "cotizacion_origen_id")
    private Cotizacion cotizacionOrigen; // Cotización origen o última cotización vinculada (opcional)

    @Column(name = "nombre_servicio", nullable = false, length = 200)
    private String nombreServicio; // Ej: "Descarga Planta 1 - NOM-002"

    @Column(name = "matriz", length = 50)
    private String matriz; // AGUAS, ALIMENTOS, EMISIONES, LABORALES, SUELOS

    @Column(name = "norma", length = 100)
    private String norma; // Ej: NOM-002-SEMARNAT-1996

    @Builder.Default
    @Column(name = "periodicidad", nullable = false, length = 30)
    private String periodicidad = "ANUAL"; // MENSUAL, BIMESTRAL, TRIMESTRAL, SEMESTRAL, ANUAL, PERSONALIZADA

    @Builder.Default
    @Column(name = "dias_periodicidad", nullable = false)
    private Integer diasPeriodicidad = 365; // 30, 60, 90, 180, 365 o personalizado

    @Column(name = "fecha_ultimo_servicio", nullable = false)
    private LocalDate fechaUltimoServicio;

    @Column(name = "fecha_vencimiento", nullable = false)
    private LocalDate fechaVencimiento;

    /** Hora de vencimiento (hora de México). Junto con la fecha define el momento exacto del vencimiento. */
    @Builder.Default
    @JsonFormat(pattern = "HH:mm")
    @Column(name = "hora_vencimiento")
    private LocalTime horaVencimiento = HORA_VENCIMIENTO_DEFAULT;

    @Builder.Default
    @Column(name = "dias_anticipacion", nullable = false)
    private Integer diasAnticipacion = 30;

    @Builder.Default
    @Column(name = "estatus_crm", nullable = false, length = 30)
    private String estatusCrm = "VIGENTE"; // VIGENTE, PROXIMO_VENCER, URGENTE, VENCIDO, CONTACTADO, RECOTIZADO, PAUSADO

    @Column(name = "ultimo_hito_notificado")
    private Integer ultimoHitoNotificado; // 30, 15, 7, 1 (vence hoy) o 0 (vencido) para evitar notificaciones duplicadas en el mismo ciclo

    @Column(name = "notas_comerciales", columnDefinition = "TEXT")
    private String notasComerciales;

    @Builder.Default
    @Column(name = "activo", nullable = false)
    private Boolean activo = true;

    @JsonIgnore
    @Column(name = "google_event_id", length = 255)
    private String googleEventId;

    @Column(name = "created_at", updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    @PrePersist
    public void prePersist() {
        this.createdAt = LocalDateTime.now();
        this.updatedAt = LocalDateTime.now();
        normalizarCampos();
    }

    @PreUpdate
    public void preUpdate() {
        this.updatedAt = LocalDateTime.now();
        normalizarCampos();
    }

    private void normalizarCampos() {
        if (this.periodicidad == null || this.periodicidad.isBlank()) {
            this.periodicidad = "ANUAL";
        } else {
            this.periodicidad = this.periodicidad.trim().toUpperCase();
        }
        if (this.diasPeriodicidad == null || this.diasPeriodicidad < 1) {
            this.diasPeriodicidad = 365;
        }
        if (this.diasAnticipacion == null || this.diasAnticipacion < 1) {
            this.diasAnticipacion = 30;
        }
        if (this.fechaUltimoServicio == null) {
            this.fechaUltimoServicio = LocalDate.now();
        }
        if (this.fechaVencimiento == null) {
            this.fechaVencimiento = this.fechaUltimoServicio.plusDays(this.diasPeriodicidad);
        }
        if (this.horaVencimiento == null) {
            this.horaVencimiento = HORA_VENCIMIENTO_DEFAULT;
        }
        if (this.estatusCrm == null || this.estatusCrm.isBlank()) {
            this.estatusCrm = "VIGENTE";
        } else {
            this.estatusCrm = this.estatusCrm.trim().toUpperCase();
        }
        if (this.matriz != null && !this.matriz.isBlank()) {
            this.matriz = this.matriz.trim().toUpperCase();
        }
        if (this.activo == null) {
            this.activo = true;
        }
    }
}
