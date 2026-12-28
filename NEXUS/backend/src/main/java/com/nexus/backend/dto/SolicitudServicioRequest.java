package com.nexus.backend.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

@Data
public class SolicitudServicioRequest {

    @NotNull(message = "Selecciona la cotización origen.")
    private UUID cotizacionId;

    @NotBlank(message = "Captura el número de Solicitud de Servicio.")
    @Size(max = 40, message = "El folio de SS no puede exceder 40 caracteres.")
    private String folioSs;

    private LocalDate fechaEmision;

    @Size(max = 180)
    private String atencion;

    @Size(max = 120)
    private String giro;

    private Boolean facturar;

    @Size(max = 100)
    private String formaPago;

    @Min(value = 1, message = "El tiempo de entrega debe ser al menos 1 día hábil.")
    private Integer tiempoEntregaDias;

    private String observacionesCaptura;

    private String observacionesFacturacion;

    @DecimalMin(value = "0.00", message = "El descuento no puede ser negativo.")
    private BigDecimal descuento;

    private String claveSgc;
    private String revisionSgc;
    private String fechaSgc;
    private String actualizacionSgc;

    @NotEmpty(message = "Agrega al menos una partida a la Solicitud de Servicio.")
    @Valid
    private List<PartidaRequest> partidas;

    @Data
    public static class PartidaRequest {
        @NotNull(message = "La cantidad es obligatoria.")
        @DecimalMin(value = "0.00", message = "La cantidad no puede ser negativa.")
        private BigDecimal cantidad;

        @Size(max = 40)
        private String clave;

        @NotBlank(message = "La descripción de la partida es obligatoria.")
        private String descripcion;

        @Size(max = 120)
        private String norma;

        @NotNull(message = "El precio unitario es obligatorio.")
        @DecimalMin(value = "0.000", message = "El precio unitario no puede ser negativo.")
        private BigDecimal precioUnitario;
    }
}
