package com.nexus.backend.model;

import com.fasterxml.jackson.annotation.JsonManagedReference;
import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OrderBy;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

/**
 * Entidad SolicitudServicio (Formato Oficial VEF-01 — Solicitud de Servicios).
 */
@Entity
@Table(name = "solicitudes_servicio", indexes = {
    @Index(name = "idx_ss_folio", columnList = "folio_ss"),
    @Index(name = "idx_ss_cotizacion", columnList = "cotizacion_id"),
    @Index(name = "idx_ss_cliente", columnList = "cliente_id"),
    @Index(name = "idx_ss_ejecutiva", columnList = "ejecutiva_id"),
    @Index(name = "idx_ss_consecutivo", columnList = "numero_consecutivo")
})
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class SolicitudServicio {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "id", updatable = false, nullable = false)
    private UUID id;

    @Column(name = "folio_ss", nullable = false, unique = true, length = 40)
    private String folioSs;

    @Column(name = "numero_consecutivo")
    private Long numeroConsecutivo;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "cotizacion_id", nullable = false)
    private Cotizacion cotizacion;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "cliente_id", nullable = false)
    private Client cliente;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "ejecutiva_id", nullable = false)
    private Users ejecutiva;

    @Column(name = "fecha_emision", nullable = false)
    private LocalDate fechaEmision;

    @Column(name = "atencion", length = 180)
    private String atencion;

    @Column(name = "giro", length = 120)
    private String giro;

    @Builder.Default
    @Column(name = "facturar", nullable = false)
    private Boolean facturar = true;

    @Column(name = "forma_pago", length = 100)
    private String formaPago;

    @Builder.Default
    @Column(name = "tiempo_entrega_dias", nullable = false)
    private Integer tiempoEntregaDias = 10;

    @Column(name = "observaciones_captura", columnDefinition = "TEXT")
    private String observacionesCaptura;

    @Column(name = "observaciones_facturacion", columnDefinition = "TEXT")
    private String observacionesFacturacion;

    @Builder.Default
    @Column(name = "subtotal", nullable = false, precision = 14, scale = 2)
    private BigDecimal subtotal = BigDecimal.ZERO;

    @Builder.Default
    @Column(name = "descuento", nullable = false, precision = 14, scale = 2)
    private BigDecimal descuento = BigDecimal.ZERO;

    @Builder.Default
    @Column(name = "impuesto", nullable = false, precision = 14, scale = 2)
    private BigDecimal impuesto = BigDecimal.ZERO;

    @Builder.Default
    @Column(name = "total", nullable = false, precision = 14, scale = 2)
    private BigDecimal total = BigDecimal.ZERO;

    @Builder.Default
    @Column(name = "clave_sgc", nullable = false, length = 30)
    private String claveSgc = "VEF-01";

    @Builder.Default
    @Column(name = "revision_sgc", nullable = false, length = 20)
    private String revisionSgc = "14";

    @Builder.Default
    @Column(name = "fecha_sgc", nullable = false, length = 20)
    private String fechaSgc = "23/07/23";

    @Builder.Default
    @Column(name = "actualizacion_sgc", nullable = false, length = 20)
    private String actualizacionSgc = "00";

    @Builder.Default
    @Column(name = "estatus", nullable = false, length = 30)
    private String estatus = "EMITIDA";

    @Builder.Default
    @OneToMany(mappedBy = "solicitud", cascade = CascadeType.ALL, orphanRemoval = true, fetch = FetchType.EAGER)
    @OrderBy("orden ASC")
    @JsonManagedReference
    private List<SolicitudServicioPartida> partidas = new ArrayList<>();

    @Column(name = "created_at", updatable = false, nullable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    @PrePersist
    public void prePersist() {
        LocalDateTime ahora = LocalDateTime.now();
        this.createdAt = ahora;
        this.updatedAt = ahora;
        if (this.fechaEmision == null) this.fechaEmision = LocalDate.now();
        if (this.facturar == null) this.facturar = true;
        if (this.tiempoEntregaDias == null || this.tiempoEntregaDias < 1) this.tiempoEntregaDias = 10;
        if (this.claveSgc == null || this.claveSgc.isBlank()) this.claveSgc = "VEF-01";
        if (this.revisionSgc == null || this.revisionSgc.isBlank()) this.revisionSgc = "14";
        if (this.fechaSgc == null || this.fechaSgc.isBlank()) this.fechaSgc = "23/07/23";
        if (this.actualizacionSgc == null || this.actualizacionSgc.isBlank()) this.actualizacionSgc = "00";
        if (this.estatus == null || this.estatus.isBlank()) this.estatus = "EMITIDA";
    }

    @PreUpdate
    public void preUpdate() {
        this.updatedAt = LocalDateTime.now();
    }
}
