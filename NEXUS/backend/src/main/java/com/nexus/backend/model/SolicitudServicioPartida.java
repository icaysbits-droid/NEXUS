package com.nexus.backend.model;

import com.fasterxml.jackson.annotation.JsonBackReference;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.util.UUID;

/**
 * Partida / línea de detalle de una Solicitud de Servicio (VEF-01).
 * Soporta tanto conceptos cobrables como filas informativas (puntos de muestreo,
 * parámetros con norma, observaciones de captura y facturación) con precio 0.000.
 */
@Entity
@Table(name = "solicitud_servicio_partidas", indexes = {
    @Index(name = "idx_ss_partidas_solicitud", columnList = "solicitud_id, orden")
})
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class SolicitudServicioPartida {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "id", updatable = false, nullable = false)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "solicitud_id", nullable = false)
    @JsonBackReference
    private SolicitudServicio solicitud;

    @Builder.Default
    @Column(name = "orden", nullable = false)
    private Integer orden = 0;

    @Builder.Default
    @Column(name = "cantidad", nullable = false, precision = 12, scale = 2)
    private BigDecimal cantidad = BigDecimal.ONE;

    @Column(name = "clave", length = 40)
    private String clave;

    @Column(name = "descripcion", nullable = false, columnDefinition = "TEXT")
    private String descripcion;

    @Column(name = "norma", length = 120)
    private String norma;

    @Builder.Default
    @Column(name = "precio_unitario", nullable = false, precision = 14, scale = 3)
    private BigDecimal precioUnitario = BigDecimal.ZERO;

    @Builder.Default
    @Column(name = "importe", nullable = false, precision = 14, scale = 2)
    private BigDecimal importe = BigDecimal.ZERO;
}
