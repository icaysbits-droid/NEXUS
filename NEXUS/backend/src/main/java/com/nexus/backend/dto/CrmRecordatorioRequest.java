package com.nexus.backend.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Data;

import java.time.LocalDate;
import java.util.UUID;

/**
 * Payload para crear o actualizar un recordatorio en `/api/crm/recordatorios`.
 */
@Data
public class CrmRecordatorioRequest {

    @NotBlank(message = "Captura el título del recordatorio.")
    @Size(max = 120, message = "El título no puede pasar de 120 caracteres.")
    private String titulo;

    private String descripcion;

    private UUID clienteId;

    @NotNull(message = "Indica la fecha del recordatorio.")
    private LocalDate fecha;

    @NotBlank(message = "Indica la hora del recordatorio (HH:mm).")
    private String hora;

    @NotNull(message = "Indica los minutos de aviso previo.")
    @Min(value = 0, message = "El aviso debe ser un número entero de 0 o más.")
    @Max(value = 40320, message = "El aviso no puede ser de más de 4 semanas (40320 minutos).")
    private Integer minutosAntesAviso;
}
