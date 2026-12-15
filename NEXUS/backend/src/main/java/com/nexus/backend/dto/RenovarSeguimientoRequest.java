package com.nexus.backend.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDate;

/**
 * DTO para renovar el ciclo de un seguimiento de re-muestreo.
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class RenovarSeguimientoRequest {

    private LocalDate fechaUltimoServicio; // Si es null, toma LocalDate.now()

    private LocalDate fechaVencimiento; // Si es null, suma diasPeriodicidad

    @Size(max = 30, message = "La periodicidad no puede superar 30 caracteres.")
    private String periodicidad;

    @Min(value = 1, message = "Los días de periodicidad deben ser al menos 1.")
    @Max(value = 3650, message = "Los días de periodicidad no pueden superar 3650.")
    private Integer diasPeriodicidad;

    @Size(max = 4000, message = "Las notas comerciales no pueden superar 4000 caracteres.")
    private String notasComerciales;
}
