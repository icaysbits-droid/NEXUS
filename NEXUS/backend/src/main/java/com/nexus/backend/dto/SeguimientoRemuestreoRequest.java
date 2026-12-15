package com.nexus.backend.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDate;
import java.util.UUID;

/**
 * DTO para crear y actualizar un Seguimiento de Re-muestreo / Vencimiento CRM.
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class SeguimientoRemuestreoRequest {

    private UUID clienteId;

    // Solo roles globales (Jefa/Admin/SuperAdmin) pueden asignar o reasignar otra ejecutiva
    private Long ejecutivaId;

    private UUID modeloId;

    private UUID cotizacionOrigenId;

    @Size(max = 200, message = "El nombre del servicio no puede superar 200 caracteres.")
    private String nombreServicio;

    @Size(max = 50, message = "La matriz no puede superar 50 caracteres.")
    private String matriz;

    @Size(max = 100, message = "La norma no puede superar 100 caracteres.")
    private String norma;

    @Size(max = 30, message = "La periodicidad no puede superar 30 caracteres.")
    private String periodicidad; // MENSUAL, BIMESTRAL, TRIMESTRAL, SEMESTRAL, ANUAL, PERSONALIZADA

    @Min(value = 1, message = "Los días de periodicidad deben ser al menos 1.")
    @Max(value = 3650, message = "Los días de periodicidad no pueden superar 3650.")
    private Integer diasPeriodicidad;

    private LocalDate fechaUltimoServicio;

    private LocalDate fechaVencimiento; // Opcional: si es null se calcula sumando diasPeriodicidad

    // "HH:mm" (24 h, hora de México). Opcional: al crear se usa 09:00; al editar, null o vacío conserva la actual.
    @Pattern(regexp = "^$|^([01]\\d|2[0-3]):[0-5]\\d(:[0-5]\\d)?$",
            message = "La hora de vencimiento debe tener formato HH:mm (24 horas).")
    private String horaVencimiento;

    @Min(value = 1, message = "Los días de anticipación deben ser al menos 1.")
    @Max(value = 365, message = "Los días de anticipación no pueden superar 365.")
    private Integer diasAnticipacion;

    @Size(max = 30, message = "El estatus CRM no puede superar 30 caracteres.")
    private String estatusCrm;

    @Size(max = 4000, message = "Las notas comerciales no pueden superar 4000 caracteres.")
    private String notasComerciales;

    private Boolean activo;
}
